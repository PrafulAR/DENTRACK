import os
import io
import base64
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, UploadFile, HTTPException, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
import httpx

from ml.inference import run_inference_on_image
from pricing.engine import estimate_repair_cost_api
from db import (
    get_users_collection,
    get_predictions_collection,
    get_cost_estimates_collection,
    close_client,
)


class PredictResponse(BaseModel):
    damage_type: Optional[str]
    severity: Optional[str]
    confidence: Optional[float]
    annotated_image_base64: Optional[str]
    extra_info: Dict[str, Any]


class UserProfile(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    vehicle: Optional[str] = None


class EstimateCostRequest(BaseModel):
    brand: str
    segment: str
    vehicle_part: str
    damage_type: str
    severity: str


class CostRange(BaseModel):
    min_inr: int
    max_inr: int
    avg_inr: int


class EstimateCostResponse(BaseModel):
    brand: str
    segment: str
    vehicle_part: str
    damage_type: str
    severity: str
    cost_estimate: CostRange


class NearbyCenter(BaseModel):
    name: str
    address: Optional[str] = None
    latitude: float
    longitude: float
    rating: Optional[float] = None
    user_ratings_total: Optional[int] = None
    place_id: Optional[str] = None


app = FastAPI(
    title="DENTRACK Vehicle Damage Detection API",
    version="1.0.0",
)

users_collection = get_users_collection()
predictions_collection = get_predictions_collection()
cost_collection = get_cost_estimates_collection()


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
def shutdown_db_client() -> None:
    close_client()


@app.get("/health")
async def health() -> Dict[str, Any]:
    from ml.model_loader import model_loaded, get_device_name

    return {
        "status": "ok" if model_loaded() else "degraded",
        "model_loaded": model_loaded(),
        "device": get_device_name(),
    }


@app.post("/user/profile")
async def save_user_profile(profile: UserProfile) -> Dict[str, Any]:
    data = profile.dict()
    data["updated_at"] = datetime.utcnow()
    try:
        result = await users_collection.update_one(
            {"email": profile.email},
            {"$set": data},
            upsert=True,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save profile: {str(e)}")

    status = "updated" if result.modified_count else "created"
    return {"status": status, "email": profile.email}


@app.post("/predict", response_model=PredictResponse)
async def predict(
    file: UploadFile = File(...),
    distance_m: float = 2.0,
    user_email: Optional[str] = Header(None, alias="x-user-email"),
    user_name: Optional[str] = Header(None, alias="x-user-name"),
) -> PredictResponse:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")

    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read image")

    try:
        # Clamp distance to the same range as notebook UI
        distance_m = max(0.5, min(10.0, distance_m))
        result = run_inference_on_image(image, distance_m=distance_m)
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))

    # Encode annotated image to base64 if present
    annotated_b64: Optional[str] = None
    annotated_image = result.get("annotated_image")
    if annotated_image is not None:
        buf = io.BytesIO()
        annotated_image.save(buf, format="PNG")
        annotated_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    prediction_record = {
        "timestamp": datetime.utcnow(),
        "user": {"email": user_email, "name": user_name} if user_email or user_name else None,
        "distance_m": distance_m,
        "damage_type": result.get("damage_type"),
        "severity": result.get("severity"),
        "confidence": result.get("confidence"),
        "detections": result.get("detections", []),
    }
    try:
        await predictions_collection.insert_one(prediction_record)
    except Exception as e:
        # Log but don't fail the request
        print(f"[mongo] Failed to store prediction: {e}")

    return PredictResponse(
        damage_type=result.get("damage_type"),
        severity=result.get("severity"),
        confidence=result.get("confidence"),
        annotated_image_base64=annotated_b64,
        extra_info={k: v for k, v in result.items() if k not in {"damage_type", "severity", "confidence", "annotated_image"}},
    )


@app.post("/estimate-cost", response_model=EstimateCostResponse)
async def estimate_cost(
    request: EstimateCostRequest,
    user_email: Optional[str] = Header(None, alias="x-user-email"),
    user_name: Optional[str] = Header(None, alias="x-user-name"),
) -> EstimateCostResponse:
    cost = estimate_repair_cost_api(
        brand=request.brand,
        segment=request.segment,
        vehicle_part=request.vehicle_part,
        damage_type=request.damage_type,
        severity=request.severity,
    )

    cost_record = {
        "timestamp": datetime.utcnow(),
        "user": {"email": user_email, "name": user_name} if user_email or user_name else None,
        "request": request.dict(),
        "cost_estimate": cost,
    }
    try:
        await cost_collection.insert_one(cost_record)
    except Exception as e:
        print(f"[mongo] Failed to store cost estimate: {e}")

    return EstimateCostResponse(
        brand=request.brand,
        segment=request.segment,
        vehicle_part=request.vehicle_part,
        damage_type=request.damage_type,
        severity=request.severity,
        cost_estimate=CostRange(
            min_inr=cost["min_inr"],
            max_inr=cost["max_inr"],
            avg_inr=cost["avg_inr"],
        ),
    )


@app.get("/nearby-service-centers", response_model=List[NearbyCenter])
async def nearby_service_centers(
    lat: float = Query(..., description="User latitude"),
    lon: float = Query(..., description="User longitude"),
    radius_m: int = Query(5000, ge=100, le=50000, description="Search radius in meters"),
) -> List[NearbyCenter]:
    """
    Proxy to Google Places Nearby Search for car repair/service locations.
    Requires GOOGLE_PLACES_API_KEY to be set in the environment.
    """
    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="GOOGLE_PLACES_API_KEY environment variable is not set. Please configure it and restart the backend."
        )

    url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json"
    params = {
        "key": api_key,
        "location": f"{lat},{lon}",
        "radius": radius_m,
        "type": "car_repair",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Request to Google Places API timed out")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Network error: {str(e)}")

    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Google Places API returned status {resp.status_code}. Check your API key and billing."
        )

    try:
        data = resp.json()
    except Exception:
        raise HTTPException(status_code=502, detail="Invalid JSON response from Google Places API")

    status = data.get("status")
    if status not in {"OK", "ZERO_RESULTS"}:
        error_message = data.get("error_message", "Unknown error")
        if status == "REQUEST_DENIED":
            raise HTTPException(
                status_code=403,
                detail=f"Google Places API denied request: {error_message}. Check API key permissions."
            )
        elif status == "INVALID_REQUEST":
            raise HTTPException(
                status_code=400,
                detail=f"Invalid request to Google Places: {error_message}"
            )
        else:
            raise HTTPException(
                status_code=502,
                detail=f"Google Places API error ({status}): {error_message}"
            )

    centers: List[NearbyCenter] = []
    for place in data.get("results", []):
        loc = place.get("geometry", {}).get("location", {})
        centers.append(
            NearbyCenter(
                name=place.get("name", "Unknown"),
                address=place.get("vicinity"),
                latitude=loc.get("lat", 0.0),
                longitude=loc.get("lng", 0.0),
                rating=place.get("rating"),
                user_ratings_total=place.get("user_ratings_total"),
                place_id=place.get("place_id"),
            )
        )

    return centers


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")), reload=True)



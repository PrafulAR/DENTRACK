## DENTRACK – Vehicle Damage Detection, Severity & Cost Estimation

This project wraps your existing CarDD Faster R-CNN model (from `dentrack notebook.ipynb`) into a full-stack web app:

- **Backend**: FastAPI, loading the same PyTorch model and preprocessing/inference logic as the notebook.
- **Frontend**: React + Vite + TailwindCSS with a modern automotive UI.

The app:

- Accepts a vehicle image and predicts **damage type**, **severity** (light / moderate / severe), and **confidence**.
- Returns an **annotated image** with bounding boxes.
- Estimates **repair cost in INR** based on brand, segment, vehicle part, damage type and severity.

---

### Backend – FastAPI

Location: `backend/`

#### Python & dependencies

- **Python**: 3.10 or 3.11 recommended

Install dependencies:

```bash
cd backend
pip install -r requirements.txt
```

Make sure the trained weights from your notebook are available at:

- `car_damage_app/backend/static/models/best_model.pth`  
  (this is where the notebook and earlier app stored `best_model.pth`)

or override with:

```bash
set MODEL_PATH=E:\DENTRACK\path\to\best_model.pth  # Windows PowerShell/cmd
```

#### Run the backend

```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

#### API endpoints

- **GET `/health`**

  Simple health check.

  ```bash
  curl http://localhost:8000/health
  ```

- **POST `/predict`**

  - **Input**: multipart form with `file` (image).
  - **Processing**:
    - Uses the same transforms as the notebook (resize → tensor → normalize).
    - Runs your Faster R-CNN model on the image.
    - Computes per-detection severity (Low/Medium/High) as in the notebook and maps to:
      - Low → `light`
      - Medium → `moderate`
      - High → `severe`
  - **Output**:

    ```json
    {
      "damage_type": "Dent",
      "severity": "moderate",
      "confidence": 0.87,
      "annotated_image_base64": "<png-base64-or-null>",
      "extra_info": {
        "detections": [
          {
            "damage_type": "Dent",
            "severity_raw": "Medium",
            "severity_score": 0.63,
            "score": 0.87,
            "box": [x1, y1, x2, y2]
          }
        ]
      }
    }
    ```

  Example `curl`:

  ```bash
  curl -X POST http://localhost:8000/predict ^
    -H "Content-Type: multipart/form-data" ^
    -F "file=@E:\path\to\car_image.jpg"
  ```

- **POST `/estimate-cost`**

  - **Input JSON**:

    ```json
    {
      "brand": "Hyundai",
      "segment": "affordable",
      "vehicle_part": "front_bumper",
      "damage_type": "Dent",
      "severity": "moderate"
    }
    ```

  - Internally uses hard-coded pricing tables in `backend/pricing/engine.py`:
    - Base cost by `(damage_type, severity)` in INR.
    - Multipliers by `segment` (affordable / moderate / expensive).
    - Optional multipliers by `brand` and `vehicle_part`.

  - **Output JSON**:

    ```json
    {
      "brand": "Hyundai",
      "segment": "affordable",
      "vehicle_part": "front_bumper",
      "damage_type": "Dent",
      "severity": "moderate",
      "cost_estimate": {
        "min_inr": 3200,
        "max_inr": 4800,
        "avg_inr": 4000
      }
    }
    ```

  Example `curl`:

  ```bash
  curl -X POST http://localhost:8000/estimate-cost ^
    -H "Content-Type: application/json" ^
    -d "{\"brand\":\"Hyundai\",\"segment\":\"affordable\",\"vehicle_part\":\"front_bumper\",\"damage_type\":\"Dent\",\"severity\":\"moderate\"}"
  ```

---

### Frontend – React + Vite + Tailwind

Location: `frontend/`

#### Node & setup

- **Node**: 18 or 20 recommended

Install dependencies:

```bash
cd frontend
npm install
```

Configure API base URL (default is `http://localhost:8000`):

```bash
cd frontend
echo VITE_API_BASE_URL=http://localhost:8000 > .env.local
```

#### Run the frontend

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

#### UI flow

- **Home / Upload**
  - Drag-and-drop or select an image.
  - Click **“Analyze Damage”**:
    - Calls `POST /predict`.
    - Shows loading states and errors if the API fails.
- **Results**
  - Shows:
    - **Damage type**
    - **Severity** (light / moderate / severe)
    - **Confidence** (%)
    - **Annotated image** from `annotated_image_base64`.
  - Also lists all detections returned in `extra_info.detections`.
- **Cost Estimation Panel**
  - Dropdowns:
    - Brand
    - Segment: `affordable`, `moderate`, `expensive`
    - Vehicle part (front_bumper, rear_bumper, front_door, rear_door, windshield_front, etc.)
  - Auto-fills `damage_type` + `severity` from `/predict`.
  - On submit:
    - Calls `POST /estimate-cost`.
    - Displays INR **min / max / avg** cost with card-style UI.

---

### Docker (optional)

#### Backend

```bash
cd backend
docker build -t dentrack-backend .
docker run -p 8000:8000 --env MODEL_PATH=/models/best_model.pth dentrack-backend
```

Mount your `best_model.pth` into the container if needed.

#### Frontend

```bash
cd frontend
docker build -t dentrack-frontend .
docker run -p 5173:80 dentrack-frontend
```

Configure the backend URL via `VITE_API_BASE_URL` at build time if it differs from `http://localhost:8000`.

---

### Notes on Model Usage

- The backend model loader (`backend/ml/model_loader.py`) mirrors your notebook:
  - Faster R-CNN ResNet-50 FPN with a custom classification head.
  - Loads weights from `best_model.pth` (same file trained in the notebook).
- Preprocessing and severity computation are ported from the Jupyter notebook testing cell so the behavior is preserved, with only a label-mapping step for API-friendly severity strings.



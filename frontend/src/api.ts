import axios from "axios";
import type { PredictResponse, EstimateCostRequest, EstimateCostResponse, NearbyCenter } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function predictDamage(file: File, distanceM: number): Promise<PredictResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await axios.post<PredictResponse>(
    `${API_BASE_URL}/predict?distance_m=${encodeURIComponent(distanceM)}`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" }
    }
  );
  return data;
}

export async function estimateCost(payload: EstimateCostRequest): Promise<EstimateCostResponse> {
  const { data } = await axios.post<EstimateCostResponse>(`${API_BASE_URL}/estimate-cost`, payload);
  return data;
}

export async function fetchNearbyCenters(
  lat: number,
  lon: number,
  radiusM: number = 5000
): Promise<NearbyCenter[]> {
  try {
    const { data } = await axios.get<NearbyCenter[]>(
      `${API_BASE_URL}/nearby-service-centers`,
      {
        params: { lat, lon, radius_m: radiusM }
      }
    );
    return data;
  } catch (err: any) {
    const errorMessage = err?.response?.data?.detail || err?.message || "Failed to fetch nearby centers";
    throw new Error(errorMessage);
  }
}



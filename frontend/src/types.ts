export interface Detection {
  damage_type: string;
  severity_raw: string;
  severity_score: number;
  score: number;
  box: number[];
}

export interface PredictResponse {
  damage_type: string | null;
  severity: "light" | "moderate" | "severe" | null;
  confidence: number | null;
  annotated_image_base64?: string | null;
  extra_info: {
    detections?: Detection[];
  };
}

export interface EstimateCostRequest {
  brand: string;
  segment: "affordable" | "moderate" | "expensive";
  vehicle_part: string;
  damage_type: string;
  severity: "light" | "moderate" | "severe";
}

export interface EstimateCostResponse {
  brand: string;
  segment: string;
  vehicle_part: string;
  damage_type: string;
  severity: string;
  cost_estimate: {
    min_inr: number;
    max_inr: number;
    avg_inr: number;
  };
}

export interface NearbyCenter {
  name: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  rating?: number | null;
  user_ratings_total?: number | null;
  place_id?: string | null;
}



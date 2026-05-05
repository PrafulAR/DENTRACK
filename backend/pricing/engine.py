from typing import Dict


# Base cost in INR by (damage_type, severity_level)
# Severity levels here follow the API mapping: light / moderate / severe
BASE_COST_INR: Dict[str, Dict[str, int]] = {
    "Dent": {"light": 1500, "moderate": 4000, "severe": 8000},
    "Scratch": {"light": 1000, "moderate": 2500, "severe": 5000},
    "Crack": {"light": 3000, "moderate": 8000, "severe": 15000},
    "Glass Break": {"light": 2000, "moderate": 5000, "severe": 15000},
    "Lamp Broken": {"light": 3000, "moderate": 8000, "severe": 20000},
    "Tire Flat": {"light": 500, "moderate": 2000, "severe": 8000},
}


# Multipliers by segment
SEGMENT_MULTIPLIER: Dict[str, float] = {
    "affordable": 1.0,
    "moderate": 1.5,
    "expensive": 2.0,
}


# Optional brand multipliers (relative to neutral 1.0)
BRAND_MULTIPLIER: Dict[str, float] = {
    "maruti": 0.8,
    "hyundai": 1.0,
    "tata": 0.95,
    "mahindra": 0.95,
    "honda": 1.1,
    "toyota": 1.15,
    "kia": 1.05,
    "volkswagen": 1.25,
    "skoda": 1.25,
    "bmw": 1.8,
    "mercedes": 2.0,
    "audi": 1.9,
}


# Multipliers by vehicle part
PART_MULTIPLIER: Dict[str, float] = {
    "front_bumper": 1.0,
    "rear_bumper": 1.0,
    "front_door": 1.2,
    "rear_door": 1.2,
    "fender_front": 1.1,
    "fender_rear": 1.1,
    "windshield_front": 1.4,
    "windshield_rear": 1.3,
    "headlight": 1.2,
    "taillight": 1.1,
    "tyre": 1.0,
    "hood": 1.3,
    "trunk": 1.3,
    "roof": 1.4,
}


def estimate_repair_cost_api(
    brand: str,
    segment: str,
    vehicle_part: str,
    damage_type: str,
    severity: str,
) -> Dict[str, int]:
    """
    Public API used by FastAPI endpoint.

    Returns a dict:
      { "min_inr": int, "max_inr": int, "avg_inr": int }
    """
    damage_type_key = damage_type.strip()
    severity_key = severity.strip().lower()
    segment_key = segment.strip().lower()
    brand_key = brand.strip().lower()
    part_key = vehicle_part.strip().lower()

    base_for_type = BASE_COST_INR.get(
        damage_type_key,
        {"light": 2000, "moderate": 5000, "severe": 10000},
    )
    base_cost = base_for_type.get(severity_key, base_for_type["moderate"])

    seg_mult = SEGMENT_MULTIPLIER.get(segment_key, 1.0)
    brand_mult = BRAND_MULTIPLIER.get(brand_key, 1.0)
    part_mult = PART_MULTIPLIER.get(part_key, 1.0)

    total_mult = seg_mult * brand_mult * part_mult

    # Provide a range around the base * total_mult
    est = base_cost * total_mult
    min_inr = int(est * 0.8)
    max_inr = int(est * 1.2)
    avg_inr = int((min_inr + max_inr) / 2)

    return {
        "min_inr": min_inr,
        "max_inr": max_inr,
        "avg_inr": avg_inr,
    }



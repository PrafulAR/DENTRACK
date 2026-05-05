from typing import Any, Dict, List, Tuple, Optional

import numpy as np
from PIL import Image, ImageDraw, ImageFont
import torch
import torchvision.transforms as T
from torchvision.ops import nms

from .model_loader import get_model_and_device, CLASS_INFO


# Preprocessing pipeline mirrors the notebook:
_transform = T.Compose(
    [
        T.ToTensor(),
        T.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225],
        ),
    ]
)


def _calculate_severity(
    box: np.ndarray,
    label: int,
    score: float,
    img_area: float,
    distance_m: float = 2.0,
) -> Tuple[str, float]:
    """
    Port of calculate_severity from the notebook, keeping behavior aligned.
    Returns (severity_level, severity_score) where severity_level is one of
    'Low', 'Medium', 'High'.
    """
    x1, y1, x2, y2 = box
    damage_area = (x2 - x1) * (y2 - y1)
    area_ratio = damage_area / img_area if img_area > 0 else 0.0

    distance = max(0.5, min(10.0, distance_m))

    base_severity = min(
        1.0,
        area_ratio
        * 80
        * (CLASS_INFO[label]["severity_weight"] ** 0.8)
        * (score ** 0.7),
    )

    if distance < 1.5:
        base_severity *= 0.5
    elif distance > 3.0:
        base_severity *= 1.1

    if area_ratio < 0.01:
        severity = "Low"
    elif area_ratio < 0.03:
        if base_severity > 0.6:
            severity = "Medium"
            base_severity = min(0.7, base_severity)
        else:
            severity = "Low"
    else:
        if base_severity < 0.5:
            severity = "Low"
        elif base_severity < 0.8:
            severity = "Medium"
        else:
            severity = "High"

    return severity, float(max(0.0, min(1.0, base_severity)))


def _severity_to_api_label(severity: str) -> str:
    """
    Map notebook severity labels to API labels.
    Notebook: Low / Medium / High
    API: light / moderate / severe
    """
    mapping = {
        "Low": "light",
        "Medium": "moderate",
        "High": "severe",
    }
    return mapping.get(severity, "light")


def _preprocess_for_model(image: Image.Image) -> Tuple[torch.Tensor, Image.Image]:
    original_size = np.array(image.size)
    target_size = 1200
    scale_factor = min(target_size / max(original_size), 1.0)
    new_size = (original_size * scale_factor).astype(int)

    resized = image.resize(tuple(new_size), Image.BILINEAR)
    tensor = _transform(resized).unsqueeze(0)
    return tensor, image


def _run_model(image: Image.Image) -> Dict[str, Any]:
    model, device = get_model_and_device()
    img_tensor, original = _preprocess_for_model(image)
    img_tensor = img_tensor.to(device)

    with torch.no_grad():
        predictions = model(img_tensor)[0]

    boxes = predictions["boxes"].cpu().numpy()
    scores = predictions["scores"].cpu().numpy()
    labels = predictions["labels"].cpu().numpy()

    if len(boxes) == 0:
        return {
            "image": original,
            "boxes": np.array([]),
            "labels": np.array([]),
            "scores": np.array([]),
        }

    # NMS similar to notebook
    keep = nms(
        torch.tensor(boxes),
        torch.tensor(scores),
        iou_threshold=0.3,
    ).cpu().numpy()

    boxes = boxes[keep]
    scores = scores[keep]
    labels = labels[keep]

    # Confidence filter
    conf_threshold = 0.3
    mask = scores >= conf_threshold
    boxes = boxes[mask]
    scores = scores[mask]
    labels = labels[mask]

    return {
        "image": original,
        "boxes": boxes,
        "labels": labels,
        "scores": scores,
    }


def _annotate_image(
    image: Image.Image,
    detections: List[Dict[str, Any]],
) -> Image.Image:
    annotated = image.copy()
    draw = ImageDraw.Draw(annotated)

    try:
        font = ImageFont.truetype("arial.ttf", 18)
    except Exception:
        font = ImageFont.load_default()

    color_map = {
        "Low": (76, 175, 80),
        "Medium": (255, 193, 7),
        "High": (244, 67, 54),
    }

    for det in detections:
        x1, y1, x2, y2 = det["box"]
        severity = det["severity_raw"]
        label = det["damage_type"]
        score = det["score"]
        color = color_map.get(severity, (0, 255, 0))

        draw.rectangle([x1, y1, x2, y2], outline=color, width=3)
        text = f"{label}: {severity} ({score:.2f})"
        text_bg = [x1, max(0, y1 - 22), x1 + 8 * len(text), y1]
        draw.rectangle(text_bg, fill=color)
        draw.text((x1 + 2, max(0, y1 - 20)), text, fill=(255, 255, 255), font=font)

    return annotated


def run_inference_on_image(image: Image.Image, distance_m: float = 2.0) -> Dict[str, Any]:
    """
    High-level function used by the API.
    Returns a dict containing:
      - damage_type
      - severity (API label)
      - confidence
      - annotated_image (PIL.Image)
      - detections (list with raw details)
    """
    output = _run_model(image)
    boxes = output["boxes"]
    scores = output["scores"]
    labels = output["labels"]
    pil_image: Image.Image = output["image"]

    if len(boxes) == 0:
        return {
            "damage_type": None,
            "severity": None,
            "confidence": None,
            "annotated_image": pil_image,
            "detections": [],
        }

    img_area = pil_image.size[0] * pil_image.size[1]
    detections: List[Dict[str, Any]] = []

    for box, label, score in zip(boxes, labels, scores):
        if int(label) not in CLASS_INFO:
            continue
        severity_raw, severity_score = _calculate_severity(
            box, int(label), float(score), img_area, distance_m=distance_m
        )
        class_name = CLASS_INFO[int(label)]["name"]
        detections.append(
            {
                "damage_type": class_name,
                "severity_raw": severity_raw,
                "severity_score": severity_score,
                "score": float(score),
                "box": [float(x) for x in box.tolist()],
            }
        )

    # Pick primary detection: highest severity, then score
    severity_order = {"High": 2, "Medium": 1, "Low": 0}

    def sort_key(det: Dict[str, Any]) -> Tuple[int, float]:
        return severity_order.get(det["severity_raw"], 0), det["score"]

    primary = max(detections, key=sort_key)

    annotated = _annotate_image(pil_image, detections)

    return {
        "damage_type": primary["damage_type"],
        "severity": _severity_to_api_label(primary["severity_raw"]),
        "confidence": primary["score"],
        "annotated_image": annotated,
        "detections": detections,
    }



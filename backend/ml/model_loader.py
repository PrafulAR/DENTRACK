import os
from functools import lru_cache
from typing import Tuple

import torch
import torchvision
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor


CLASS_INFO = {
    1: {"name": "Dent", "severity_weight": 0.3},
    2: {"name": "Scratch", "severity_weight": 0.2},
    3: {"name": "Crack", "severity_weight": 0.55},
    4: {"name": "Glass Break", "severity_weight": 0.7},
    5: {"name": "Lamp Broken", "severity_weight": 0.3},
    6: {"name": "Tire Flat", "severity_weight": 0.6},
}


def _build_model(num_classes: int) -> torch.nn.Module:
    model = torchvision.models.detection.fasterrcnn_resnet50_fpn(weights=None)
    in_features = model.roi_heads.box_predictor.cls_score.in_features
    model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)
    return model


@lru_cache(maxsize=1)
def get_device() -> torch.device:
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def get_device_name() -> str:
    return str(get_device())


@lru_cache(maxsize=1)
def get_model() -> torch.nn.Module:
    """
    Load the trained model from the same weights used in the notebook.
    This mirrors the architecture and loading logic from the notebook cells.
    """
    device = get_device()
    num_classes = len(CLASS_INFO) + 1  # +1 for background
    model = _build_model(num_classes)

    # Allow overriding via env var, but default to the path used in the project.
    # Project layout root is two levels above this file (E:\DENTRACK).
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    default_path = os.getenv(
        "MODEL_PATH",
        os.path.join(
            root_dir,
            "car_damage_app",
            "backend",
            "static",
            "models",
            "best_model.pth",
        ),
    )

    if not os.path.exists(default_path):
        raise RuntimeError(f"Model weights not found at '{default_path}'")

    checkpoint = torch.load(default_path, map_location=device)
    if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
        state_dict = checkpoint["model_state_dict"]
    else:
        state_dict = checkpoint

    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()
    return model


def model_loaded() -> bool:
    try:
        _ = get_model()
        return True
    except Exception:
        return False


def get_model_and_device() -> Tuple[torch.nn.Module, torch.device]:
    return get_model(), get_device()



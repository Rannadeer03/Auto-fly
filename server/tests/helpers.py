"""Shared synthetic-frame generators for camera_intelligence tests — was
duplicated identically across test_camera_validation.py, test_capture_pipeline.py,
and test_image_quality.py before the pytest conversion; consolidated here."""
import cv2
import numpy as np


def make_sharp_frame(size: int = 480) -> np.ndarray:
    """High-frequency checkerboard — unambiguously "in focus"."""
    frame = np.zeros((size, size, 3), dtype=np.uint8)
    step = 8
    for y in range(0, size, step):
        for x in range(0, size, step):
            if ((x // step) + (y // step)) % 2 == 0:
                frame[y : y + step, x : x + step] = 255
    return frame


def make_blurred_frame(sharp: np.ndarray, ksize: int = 31, sigma: float = 15) -> np.ndarray:
    return cv2.GaussianBlur(sharp, (ksize, ksize), sigmaX=sigma)


def make_flat_frame(size: int = 480) -> np.ndarray:
    """Perfectly uniform — no edges at all, the degenerate blur case."""
    return np.full((size, size, 3), 128, dtype=np.uint8)


class FakeFrameSource:
    """Every call returns a fresh (frame, ts) pair so callers waiting on a
    "new" frame never actually have to sleep."""

    def __init__(self, frame: np.ndarray) -> None:
        self.frame = frame
        self.calls = 0

    def __call__(self):
        self.calls += 1
        return self.frame, float(self.calls)


class NoFrameSource:
    def __call__(self):
        return None, None

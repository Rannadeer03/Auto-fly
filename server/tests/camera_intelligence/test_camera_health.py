"""Unit tests for services/camera_health.py FrameFreezeDetector."""
import numpy as np

from services.camera_health import FrameFreezeDetector


def test_varying_frames_never_trip_detector():
    rng = np.random.default_rng(42)
    detector = FrameFreezeDetector(threshold=5)
    for _ in range(50):
        frame = rng.integers(0, 255, size=(64, 64, 3), dtype=np.uint8)
        assert not detector.update(frame), "Detector tripped on genuinely varying frames."


def test_identical_frames_past_threshold_trip_detector():
    detector = FrameFreezeDetector(threshold=5)
    frozen_frame = np.full((64, 64, 3), 100, dtype=np.uint8)
    results = [detector.update(frozen_frame.copy()) for _ in range(6)]
    assert any(results), "Detector never tripped on 6 identical frames with threshold=5."
    assert results[0] is False, "Detector tripped on the very first frame (no prior to compare against)."


def test_fresh_frame_resets_repeat_streak():
    detector = FrameFreezeDetector(threshold=3)
    same = np.zeros((32, 32, 3), dtype=np.uint8)
    detector.update(same.copy())
    detector.update(same.copy())
    different = np.ones((32, 32, 3), dtype=np.uint8)
    detector.update(different)
    assert detector.repeat_count == 0, f"Repeat streak did not reset after a new frame: {detector.repeat_count}"

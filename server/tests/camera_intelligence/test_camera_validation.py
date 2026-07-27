"""Unit tests for services/camera_validation.py pre-flight validation gate.

Drives the real validate_camera() logic against a stubbed camera_service
singleton (no real camera hardware needed) — this is exactly the gate wired
into mavlink/health.py:HealthChecker.check_auto_ready, so these prove the
"mission must never start on a bad/blurry camera" requirement.
"""
import pytest

from config import settings
from services import camera_validation
from services.camera_service import camera_service
from tests.helpers import FakeFrameSource, make_sharp_frame, make_blurred_frame


@pytest.fixture(autouse=True)
def _validation_settings(monkeypatch):
    monkeypatch.setattr(settings, "CAMERA_VALIDATION_ENABLED", True)
    monkeypatch.setattr(settings, "CAMERA_VALIDATION_FRAME_COUNT", 3)
    monkeypatch.setattr(settings, "CAMERA_VALIDATION_RETRY_LIMIT", 1)
    monkeypatch.setattr(settings, "CAMERA_VALIDATION_FRAME_WAIT_S", 1.0)


def test_unhealthy_camera_fails_fast(monkeypatch):
    monkeypatch.setattr(camera_service, "_healthy", False)
    result = camera_validation.validate_camera()
    assert not result.passed, "Validation passed despite camera reporting unhealthy."
    assert "not healthy" in result.reason.lower(), f"Unexpected failure reason for unhealthy camera: {result.reason}"


def test_sharp_frames_pass(monkeypatch):
    monkeypatch.setattr(camera_service, "_healthy", True)
    monkeypatch.setattr(camera_service, "get_frame_with_ts", FakeFrameSource(make_sharp_frame()))
    result = camera_validation.validate_camera()
    assert result.passed, f"Validation failed on sharp frames: {result.reason}"
    assert result.best_score is not None and result.best_score.passed, (
        "Validation passed but best_score.passed is falsy."
    )


def test_persistently_blurred_frames_fail_after_retries(monkeypatch):
    monkeypatch.setattr(camera_service, "_healthy", True)
    blurred = make_blurred_frame(make_sharp_frame())
    monkeypatch.setattr(camera_service, "get_frame_with_ts", FakeFrameSource(blurred))
    result = camera_validation.validate_camera()
    assert not result.passed, "Validation incorrectly passed on persistently blurred frames."
    expected_attempts = settings.CAMERA_VALIDATION_RETRY_LIMIT + 1
    expected_frames = expected_attempts * settings.CAMERA_VALIDATION_FRAME_COUNT
    assert result.frames_evaluated == expected_frames, (
        f"frames_evaluated={result.frames_evaluated}, expected {expected_frames} "
        f"({expected_attempts} attempts x {settings.CAMERA_VALIDATION_FRAME_COUNT} frames)."
    )


def test_disabled_validation_short_circuits(monkeypatch):
    monkeypatch.setattr(settings, "CAMERA_VALIDATION_ENABLED", False)
    result = camera_validation.validate_camera()
    assert result.passed and result.frames_evaluated == 0, (
        "Disabled validation did not short-circuit to a no-op pass."
    )

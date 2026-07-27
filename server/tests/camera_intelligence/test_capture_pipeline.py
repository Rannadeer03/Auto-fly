"""Integration test: CaptureStrategy._capture_one end to end — frame
selection/retry, disk write, checksum, metadata record, and EXIF embed all
wired together (services/capture_strategies.py, storage_service.py,
exif_service.py, image_quality.py). No camera hardware or MAVLink link
needed: camera_service.get_frame_with_ts is stubbed and drone_state is used
with its real (zeroed) defaults.
"""
import hashlib
import uuid
from pathlib import Path

import piexif
import pytest

from config import settings
from services.camera_service import camera_service
from services.capture_strategies import HoverCaptureStrategy
from services.storage_service import MissionStorage
from tests.helpers import FakeFrameSource, NoFrameSource, make_sharp_frame, make_blurred_frame


@pytest.fixture(autouse=True)
def _capture_retry_limit(monkeypatch):
    monkeypatch.setattr(settings, "CAPTURE_RETRY_LIMIT", 2)


def test_sharp_frame_captured_on_first_attempt(tmp_path, monkeypatch):
    sharp = make_sharp_frame()
    storage = MissionStorage(root=tmp_path / "sharp", mission_id="Test_20260723_000000", mission_name="Test")
    monkeypatch.setattr(camera_service, "get_frame_with_ts", FakeFrameSource(sharp))

    strategy = HoverCaptureStrategy(capture_points={})
    ok = strategy._capture_one(storage, waypoint_number=3)

    assert ok, "Happy-path capture returned False."
    assert strategy.photos_captured == 1, f"photos_captured={strategy.photos_captured}, expected 1"

    photo_path = storage.next_photo_path(1)
    assert photo_path.exists(), f"Photo file was not written: {photo_path}"

    record = storage._image_records[0]
    assert record.get("image_id"), "record missing image_id."
    uuid.UUID(record["image_id"])  # raises ValueError if not a valid UUID
    assert record.get("waypoint_number") == 3, f"waypoint_number mismatch: {record.get('waypoint_number')}"
    assert record.get("quality_passed"), "Sharp frame recorded as quality_passed=False."

    expected_checksum = hashlib.sha256(photo_path.read_bytes()).hexdigest()
    assert record.get("checksum_sha256") == expected_checksum, (
        "checksum_sha256 does not match actual file contents."
    )

    thumb_path = storage.thumb_path_for(photo_path)
    assert thumb_path.exists(), f"Thumbnail not written: {thumb_path}"

    exif = piexif.load(str(photo_path))
    assert piexif.GPSIFD.GPSLatitudeRef in exif["GPS"], "EXIF GPS block missing on captured photo."


def test_persistently_blurred_frame_still_captured_but_flagged(tmp_path, monkeypatch):
    blurred = make_blurred_frame(make_sharp_frame())
    storage = MissionStorage(root=tmp_path / "blurred", mission_id="Test_20260723_000001", mission_name="Test")
    fake_source = FakeFrameSource(blurred)
    monkeypatch.setattr(camera_service, "get_frame_with_ts", fake_source)

    strategy = HoverCaptureStrategy(capture_points={})
    ok = strategy._capture_one(storage, waypoint_number=1)

    assert ok, "Retry-path capture returned False (should accept best-effort frame)."
    expected_calls = settings.CAPTURE_RETRY_LIMIT + 1
    assert fake_source.calls == expected_calls, (
        f"get_frame_with_ts called {fake_source.calls} times, expected {expected_calls}."
    )
    assert storage._image_records and not storage._image_records[0].get("quality_passed"), (
        "Blurred frame incorrectly recorded as quality_passed=True."
    )


def test_no_frame_available_records_failure_and_writes_nothing(tmp_path, monkeypatch):
    storage = MissionStorage(root=tmp_path / "none", mission_id="Test_20260723_000002", mission_name="Test")
    monkeypatch.setattr(camera_service, "get_frame_with_ts", NoFrameSource())

    strategy = HoverCaptureStrategy(capture_points={})
    ok = strategy._capture_one(storage, waypoint_number=1)

    assert not ok, "Capture with no available frame returned True."
    assert strategy.failed_captures == 1, f"failed_captures={strategy.failed_captures}, expected 1"
    assert not storage._image_records, "A metadata record was written despite capture failure."

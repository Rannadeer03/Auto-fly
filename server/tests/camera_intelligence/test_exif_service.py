"""Unit tests for services/exif_service.py — verifies embedded EXIF/GPS
round-trips correctly and stays in sync with the metadata record it came
from (the same dict storage_service.py writes to metadata.json/csv)."""
import json
import os

import cv2
import numpy as np
import piexif
import piexif.helper

from services.exif_service import embed_exif


def make_record() -> dict:
    return {
        "filename": "images/photo_00001.jpg",
        "image_id": "abc-123",
        "mission_name": "North_Field",
        "mission_id": "North_Field_20260723_120000",
        "timestamp": "2026-07-23T12:00:05Z",
        "latitude": 17.385044,
        "longitude": 78.486671,
        "altitude_rel": 30.0,
        "altitude_msl": 512.3,
        "heading_deg": 87.5,
        "pitch_deg": -1.2,
        "roll_deg": 0.4,
        "camera_orientation_deg": -90.0,
        "waypoint_number": 4,
        "capture_sequence": 4,
        "drone_speed_ms": 5.1,
        "gps_fix_quality": "3D Fix",
        "satellites_visible": 11,
        "sharpness_laplacian": 210.4,
        "sharpness_tenengrad": 1800.2,
        "sharpness_brenner": 2900.7,
        "edge_density": 0.12,
        "quality_confidence": 0.61,
        "quality_passed": True,
        "checksum_sha256": "deadbeef",
    }


def test_embed_exif_round_trips_gps_and_metadata(tmp_path):
    frame = np.zeros((240, 320, 3), dtype=np.uint8)
    path = os.path.join(tmp_path, "photo.jpg")
    cv2.imwrite(path, frame, [cv2.IMWRITE_JPEG_QUALITY, 90])

    record = make_record()
    assert embed_exif(path, record, width=320, height=240), "embed_exif() returned False on a valid JPEG."

    loaded = piexif.load(path)

    gps = loaded["GPS"]
    assert gps.get(piexif.GPSIFD.GPSLatitudeRef) == b"N", f"GPSLatitudeRef wrong: {gps.get(piexif.GPSIFD.GPSLatitudeRef)}"
    assert gps.get(piexif.GPSIFD.GPSLongitudeRef) == b"E", f"GPSLongitudeRef wrong: {gps.get(piexif.GPSIFD.GPSLongitudeRef)}"

    d, m, s = gps[piexif.GPSIFD.GPSLatitude]
    recovered_lat = d[0] / d[1] + (m[0] / m[1]) / 60 + (s[0] / s[1]) / 3600
    assert abs(recovered_lat - record["latitude"]) <= 1e-4, (
        f"Latitude round-trip off: {recovered_lat} vs {record['latitude']}"
    )

    exif_ifd = loaded["Exif"]
    comment_raw = exif_ifd.get(piexif.ExifIFD.UserComment)
    assert comment_raw is not None, "UserComment missing from embedded EXIF."

    decoded = piexif.helper.UserComment.load(comment_raw)
    payload = json.loads(decoded)
    assert payload.get("mission_id") == record["mission_id"], "UserComment mission_id did not round-trip."
    assert payload.get("checksum_sha256") == record["checksum_sha256"], "UserComment checksum did not round-trip."
    assert payload.get("quality_confidence") == record["quality_confidence"], (
        "UserComment quality_confidence did not round-trip."
    )

    zeroth = loaded["0th"]
    assert zeroth.get(piexif.ImageIFD.Model) is not None, "Camera Model tag missing from 0th IFD."

"""Unit tests for services/image_quality.py sharpness scoring."""
import cv2

from services.image_quality import score_frame, variance_of_laplacian
from tests.helpers import make_sharp_frame, make_blurred_frame, make_flat_frame


def test_laplacian_and_confidence_ordering():
    sharp = make_sharp_frame()
    blurred = make_blurred_frame(sharp, ksize=25, sigma=12)
    flat = make_flat_frame()

    sharp_score = score_frame(sharp)
    blurred_score = score_frame(blurred)
    flat_score = score_frame(flat)

    assert sharp_score.laplacian > blurred_score.laplacian > flat_score.laplacian, (
        f"Laplacian ordering violated: sharp={sharp_score.laplacian:.2f} "
        f"blurred={blurred_score.laplacian:.2f} flat={flat_score.laplacian:.2f}"
    )
    assert sharp_score.confidence > blurred_score.confidence, (
        f"Confidence ordering violated: sharp={sharp_score.confidence:.3f} "
        f"blurred={blurred_score.confidence:.3f}"
    )
    assert sharp_score.passed, f"Sharp checkerboard failed quality threshold: {sharp_score.confidence:.3f}"
    assert not flat_score.passed, "Flat/edgeless frame incorrectly passed quality threshold."
    assert 0.0 <= sharp_score.confidence <= 1.0, f"Confidence out of [0,1] range: {sharp_score.confidence}"


def test_flat_frame_has_zero_laplacian_variance():
    flat = make_flat_frame()
    assert variance_of_laplacian(cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)) == 0.0, (
        "Flat frame should have exactly zero Laplacian variance."
    )


def test_quality_score_as_dict_has_expected_keys():
    d = score_frame(make_sharp_frame()).as_dict()
    for key in ("sharpness_laplacian", "quality_confidence", "quality_passed"):
        assert key in d, f"QualityScore.as_dict() missing key: {key}"

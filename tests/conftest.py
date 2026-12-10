import pytest

from sfs.synthetic import make_tone_corpus


@pytest.fixture
def tone_corpus(tmp_path):
    return make_tone_corpus(tmp_path / "tones", 24, seed=1)

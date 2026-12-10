import unicodedata

import pytest

from sfs.text import BPETokenizer, CharTokenizer, normalize_text, tokenizer_from_dict


@pytest.mark.parametrize("raw,expected", [
    ("Hello,  World!", "hello world"),
    ("Don't STOP — it's fine.", "don't stop it's fine"),
    ("'quoted' words", "quoted words"),
    ("Dr. Smith paid $5 in 2024.", "dr smith paid $5 in 2024"),
    ("  tabs\tand\nnewlines ", "tabs and newlines"),
])
def test_normalize_english(raw, expected):
    assert normalize_text(raw) == expected


def test_normalize_devanagari_keeps_marks_and_drops_danda():
    assert normalize_text("नमस्ते, दुनिया।") == "नमस्ते दुनिया"
    assert normalize_text("मैं ठीक हूँ॥ धन्यवाद") == "मैं ठीक हूँ धन्यवाद"


def test_normalize_applies_nfc():
    # U+0958 (क़ as one code point) is a composition exclusion: NFC spells it क + nukta.
    precomposed, decomposed = "\u0958", "\u0915\u093c"
    assert normalize_text(precomposed) == normalize_text(decomposed) == decomposed
    assert normalize_text("cafe\u0301") == "café"


def test_normalize_other_indic_scripts():
    assert normalize_text("வணக்கம், உலகம்!") == "வணக்கம் உலகம்"      # Tamil
    assert normalize_text("নমস্কার। পৃথিবী") == "নমস্কার পৃথিবী"        # Bengali


def test_normalize_options():
    assert normalize_text("Hi, There", lowercase=False) == "Hi There"
    assert normalize_text("hi, there", remove_punctuation=False) == "hi, there"


def test_char_tokenizer_roundtrip_and_blank(tmp_path):
    tok = CharTokenizer.from_texts(["hello world", "नमस्ते"])
    assert tok.blank_id == 0 and tok.vocab_size == len(set("hello world") | set("नमस्ते")) + 2
    ids = tok.encode("hello नमस्ते")
    assert 0 not in ids and tok.decode(ids) == "hello नमस्ते"
    assert tok.decode([0] + ids + [0]) == "hello नमस्ते"
    assert tok.encode("z") == [tok.unk_id]
    assert tok.id_to_token(0) == "<blank>"
    tok.save(tmp_path / "tok.json")
    again = CharTokenizer.load(tmp_path / "tok.json")
    assert again.vocab == tok.vocab
    assert tokenizer_from_dict(tok.to_dict()).vocab == tok.vocab


def test_bpe_tokenizer_train_encode_decode(tmp_path):
    texts = ["the cat sat on the mat", "the dog sat on the log", "नमस्ते दुनिया", "दुनिया बहुत बड़ी है"] * 20
    tok = BPETokenizer.train(texts, tmp_path / "bpe", vocab_size=60)
    assert (tmp_path / "bpe.model").exists()
    for text in ["the cat sat", "नमस्ते दुनिया"]:
        ids = tok.encode(text)
        assert ids and min(ids) >= 1 and max(ids) < tok.vocab_size
        assert tok.decode(ids) == text
        assert tok.decode([0] + ids) == text
    assert tok.id_to_token(0) == "<blank>"
    again = tokenizer_from_dict(tok.to_dict())
    assert again.encode("the dog") == tok.encode("the dog")
    assert BPETokenizer(tmp_path / "bpe.model").encode("the dog") == tok.encode("the dog")

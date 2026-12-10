import torch

from sfs.audio import FeatureConfig, load_audio, wave_to_features
from sfs.data import read_manifest
from sfs.seq2seq import (
    IGNORE, Attention, EncoderDecoder, Seq2SeqResult, Seq2SeqTokenizer, build_encoder_decoder,
    make_teacher_forcing_batch,
)
from sfs.text import CharTokenizer


def test_tokenizer_prompt_and_specials():
    tok = Seq2SeqTokenizer(CharTokenizer("abc "), languages=("en", "hi"))
    assert tok.vocab_size == 6 + 8
    prompt = tok.prompt("hi")
    assert [tok.id_to_token(i) for i in prompt] == ["<|startoftranscript|>", "<|hi|>", "<|transcribe|>",
                                                   "<|notimestamps|>"]
    assert len(tok.prompt("en", "translate", timestamps=True)) == 3
    ids = prompt + tok.encode("ab c") + [tok.eot]
    assert tok.decode(ids) == "ab c"
    assert tok.decode(ids, keep_special=True).startswith("<|startoftranscript|><|hi|>")
    assert tok.no_speech != tok.eot and tok.pad_id == 0


def test_teacher_forcing_batch_shifts_and_masks():
    inputs, labels = make_teacher_forcing_batch([10, 11, 12], [[1, 2], [3]], eot=9)
    assert inputs.tolist() == [[10, 11, 12, 1, 2], [10, 11, 12, 3, 0]]
    assert labels.tolist() == [[IGNORE, IGNORE, 1, 2, 9], [IGNORE, IGNORE, 3, 9, IGNORE]]


def test_attention_causal_and_key_mask():
    attn = Attention(16, 2).eval()
    x = torch.randn(1, 5, 16)
    attn(x, causal=True)
    assert attn.last_weights[0, :, 0, 1:].abs().max() == 0
    memory = torch.randn(1, 7, 16)
    attn(x, memory, key_mask=torch.tensor([[True] * 4 + [False] * 3]))
    assert attn.last_weights[0, :, :, 4:].abs().max() == 0


def test_decoder_is_causal():
    torch.manual_seed(0)
    model = build_encoder_decoder(20, n_mels=40, d_model=32, n_layers=1, n_heads=4, conv_kernel=5, dropout=0.0).eval()
    feats, lens = torch.randn(1, 60, 40), torch.tensor([60])
    a = model(feats, lens, torch.tensor([[1, 2, 3, 4]]))
    b = model(feats, lens, torch.tensor([[1, 2, 3, 9]]))
    assert torch.allclose(a[0, :3], b[0, :3], atol=1e-5) and not torch.allclose(a[0, 3], b[0, 3])
    assert isinstance(model, EncoderDecoder) and a.shape == (1, 4, 20)


def test_seq2seq_overfits_a_tiny_set(tone_corpus):
    torch.manual_seed(0)
    entries = read_manifest(tone_corpus)[:8]
    tok = Seq2SeqTokenizer(CharTokenizer.from_texts(e["text"] for e in entries))
    cfg = FeatureConfig(n_mels=40)
    feats = [wave_to_features(load_audio(e["audio_filepath"])[0], cfg) for e in entries]
    lens = torch.tensor([f.shape[0] for f in feats])
    batch = torch.zeros(len(feats), int(lens.max()), 40)
    for i, f in enumerate(feats):
        batch[i, : f.shape[0]] = f
    inputs, labels = make_teacher_forcing_batch(tok.prompt(), [tok.encode(e["text"]) for e in entries], tok.eot)

    model = build_encoder_decoder(tok.vocab_size, n_mels=40, d_model=64, n_layers=2, n_heads=4, conv_kernel=15,
                                  dropout=0.0)
    opt = torch.optim.AdamW(model.parameters(), lr=2e-3)
    for step in range(400):
        loss = model.loss(batch, lens, inputs, labels)
        opt.zero_grad()
        loss.backward()
        opt.step()
    assert loss.item() < 0.05

    model.eval()
    results = model.greedy_decode(batch, lens, tok.prompt(), tok.eot)
    assert [tok.decode(r.tokens) for r in results] == [e["text"] for e in entries]
    r = results[0]
    assert isinstance(r, Seq2SeqResult) and r.tokens[-1] == tok.eot
    assert r.cross_attention.shape == (len(r.tokens), (int(lens[0]) - 1) // 4 + 1)
    assert len(r.choices) == len(r.tokens) and r.choices[0][0][1] > 0.5
    suppressed = model.greedy_decode(batch[:1], lens[:1], tok.prompt(), tok.eot, suppress=[tok.eot], max_tokens=10)
    assert len(suppressed[0].tokens) == 10 and tok.eot not in suppressed[0].tokens


def test_prompt_only_ids_exclude_text_end_and_no_speech():
    tok = Seq2SeqTokenizer(CharTokenizer("ab"), languages=("en", "hi"))
    banned = set(tok.prompt_only_ids)
    assert set(tok.prompt("hi")) <= banned and tok.pad_id in banned
    assert tok.eot not in banned and tok.no_speech not in banned
    assert not banned & set(tok.encode("ab"))

import librosa
import numpy as np
import pytest
import torch

from sfs.audio import (
    FeatureConfig, frame_signal, hz_to_mel, load_audio, log_mel, mel_filterbank, mel_to_hz, normalize_features,
    num_frames, power_spectrogram, pre_emphasis, resample, save_audio, stft, to_numpy, wave_to_features,
)


def sine(freq, sr=16000, seconds=1.0):
    t = torch.arange(int(sr * seconds)) / sr
    return 0.5 * torch.sin(2 * torch.pi * freq * t)


@pytest.fixture
def speechlike():
    g = torch.Generator().manual_seed(0)
    return sine(220) + sine(1250) * 0.3 + 0.05 * torch.randn(16000, generator=g)


def test_save_and_load_roundtrip(tmp_path):
    wave = sine(440)
    save_audio(tmp_path / "a.wav", wave, 16000)
    back, sr = load_audio(tmp_path / "a.wav")
    assert sr == 16000 and back.shape == wave.shape
    assert torch.allclose(back, wave, atol=1 / 2**14)


def test_load_resamples_and_mixes_down(tmp_path):
    stereo = torch.stack([sine(440, 44100), sine(440, 44100)])
    save_audio(tmp_path / "s.flac", stereo, 44100)
    mono, sr = load_audio(tmp_path / "s.flac", sample_rate=16000)
    assert sr == 16000 and mono.dim() == 1 and abs(mono.shape[0] - 16000) <= 1
    raw, _ = load_audio(tmp_path / "s.flac", mono=False)
    assert raw.shape[0] == 2


@pytest.mark.parametrize("orig,new", [(16000, 8000), (44100, 16000), (8000, 16000), (48000, 16000)])
def test_resample_matches_true_sine(orig, new):
    out = resample(sine(440, orig), orig, new)
    expected = sine(440, new)
    assert out.shape == expected.shape
    middle = slice(new // 10, -new // 10)                 # edges see zero padding
    assert torch.allclose(out[middle], expected[middle], atol=2e-3)


def test_resample_removes_content_above_new_nyquist():
    out = resample(sine(6000, 16000), 16000, 8000)          # 6 kHz cannot exist at 8 kHz
    assert out[800:-800].abs().max() < 0.01


def test_resample_agrees_with_librosa():
    x = sine(300, 22050) + sine(3000, 22050) * 0.5
    ours = to_numpy(resample(x, 22050, 16000))
    ref = librosa.resample(x.numpy(), orig_sr=22050, target_sr=16000, res_type="soxr_vhq")
    n = min(len(ours), len(ref))
    assert np.abs(ours[1600:n - 1600] - ref[1600:n - 1600]).max() < 3e-3


def test_pre_emphasis_matches_librosa(speechlike):
    ref = librosa.effects.preemphasis(speechlike.numpy(), coef=0.97)   # differs only in how it treats sample 0
    ours = to_numpy(pre_emphasis(speechlike))
    assert np.allclose(ours[1:], ref[1:], atol=1e-6)
    assert ours[0] == pytest.approx(speechlike[0].item())


def test_frame_signal_matches_librosa(speechlike):
    ours = frame_signal(speechlike, 400, 160)
    padded = np.pad(speechlike.numpy(), 200, mode="reflect")
    ref = librosa.util.frame(padded, frame_length=400, hop_length=160).T
    assert ours.shape == ref.shape and np.allclose(to_numpy(ours), ref)
    assert ours.shape[0] == num_frames(len(speechlike))


def test_stft_matches_librosa(speechlike):
    ours = to_numpy(stft(speechlike, n_fft=512, hop_length=160, win_length=400))
    ref = librosa.stft(speechlike.numpy(), n_fft=512, hop_length=160, win_length=400, window="hann",
                       center=True, pad_mode="reflect")
    assert ours.shape == ref.shape
    assert np.allclose(ours, ref, atol=1e-3)
    power = to_numpy(power_spectrogram(speechlike, 512, 160, 400))
    assert np.allclose(power, np.abs(ref) ** 2, rtol=1e-3, atol=1e-3)


def test_sine_peaks_in_the_right_bin():
    spec = power_spectrogram(sine(1000), n_fft=512)
    assert spec.mean(dim=1).argmax().item() == round(1000 / (16000 / 512))


@pytest.mark.parametrize("htk", [False, True])
def test_mel_scale_matches_librosa(htk):
    freqs = np.array([0.0, 100, 700, 1000, 1500, 4000, 8000])
    assert np.allclose(hz_to_mel(freqs, htk).numpy(), librosa.hz_to_mel(freqs, htk=htk), rtol=1e-6)
    assert np.allclose(mel_to_hz(hz_to_mel(freqs, htk), htk).numpy(), freqs, atol=1e-6)


@pytest.mark.parametrize("n_mels,f_max", [(80, None), (128, None), (40, 7600.0)])
def test_mel_filterbank_matches_librosa(n_mels, f_max):
    ours = mel_filterbank(n_mels, 512, 16000, f_max=f_max).numpy()
    ref = librosa.filters.mel(sr=16000, n_fft=512, n_mels=n_mels, fmax=f_max)
    assert ours.shape == ref.shape
    assert np.allclose(ours, ref, atol=1e-6)


@pytest.mark.parametrize("n_mels", [80, 128])
def test_log_mel_matches_librosa(speechlike, n_mels):
    ours = to_numpy(log_mel(speechlike, preemph=None, n_mels=n_mels))
    mel = librosa.feature.melspectrogram(y=speechlike.numpy(), sr=16000, n_fft=512, hop_length=160, win_length=400,
                                         n_mels=n_mels, power=2.0, center=True, pad_mode="reflect")
    ref = np.log(mel + 1e-6).T
    assert ours.shape == ref.shape == (num_frames(16000), n_mels)
    assert np.abs(ours - ref).max() < 1e-3


def test_log_mel_batched(speechlike):
    batch = torch.stack([speechlike, speechlike * 0.5])
    feats = log_mel(batch)
    assert feats.shape == (2, num_frames(16000), 80)
    assert torch.allclose(feats[0], log_mel(speechlike), atol=1e-4)


def test_normalize_features_ignores_padding():
    g = torch.Generator().manual_seed(0)
    a = torch.randn(50, 8, generator=g) * 3 + 2
    padded = torch.zeros(2, 70, 8)
    padded[0, :50] = a
    padded[1] = torch.randn(70, 8, generator=g)
    out = normalize_features(padded, torch.tensor([50, 70]))
    assert torch.allclose(out[0, :50], normalize_features(a), atol=1e-5)
    assert out[0, 50:].abs().max() == 0
    assert torch.allclose(out[0, :50].mean(0), torch.zeros(8), atol=1e-5)
    assert torch.allclose(out[0, :50].std(0, unbiased=False), torch.ones(8), atol=1e-3)
    whole = normalize_features(a, mode="all_features")
    assert abs(whole.mean().item()) < 1e-5


def test_wave_to_features_and_config():
    cfg = FeatureConfig(n_mels=128)
    feats = wave_to_features(sine(500), cfg)
    assert feats.shape == (101, 128)
    assert cfg.to_dict()["n_mels"] == 128

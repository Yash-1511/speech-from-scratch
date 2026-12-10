"""Audio in, features out.

Everything between a file on disk and the log-mel matrix a model eats:
loading, resampling, pre-emphasis, framing, the short-time Fourier transform,
the mel filterbank and feature normalisation.

Used by lessons:
    m01-l01 what-is-sound      load_audio, save_audio
    m01-l02 sampling           resample
    m01-l03 frequencies        stft, power_spectrogram
    m01-l04 spectrograms       frame_signal, stft, power_spectrogram
    m01-l05 mel-features       hz_to_mel, mel_to_hz, mel_filterbank, log_mel, normalize_features
    m07-l01 augmentation       (speed perturbation in sfs.data builds on resample)

Audio I/O uses `soundfile` (libsndfile). torchaudio's own I/O moved to
TorchCodec in 2.9, so we keep one small dependency and do the signal
processing ourselves with `torch.stft`.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, asdict
from pathlib import Path

import numpy as np
import soundfile as sf
import torch


# ---------------------------------------------------------------------------
# Loading and saving
# ---------------------------------------------------------------------------

def load_audio(path: str | Path, sample_rate: int | None = None, mono: bool = True) -> tuple[torch.Tensor, int]:
    """Read an audio file into a float32 tensor in [-1, 1].

    Returns `(wave, sr)`. `wave` is shape `[samples]` when `mono` is true,
    otherwise `[channels, samples]`. Pass `sample_rate` to resample on load.
    """
    data, sr = sf.read(str(path), dtype="float32", always_2d=True)  # [samples, channels]
    wave = torch.from_numpy(data.T.copy())
    if mono:
        wave = wave.mean(dim=0)
    if sample_rate is not None and sample_rate != sr:
        wave = resample(wave, sr, sample_rate)
        sr = sample_rate
    return wave, sr


def save_audio(path: str | Path, wave: torch.Tensor, sample_rate: int) -> None:
    """Write a `[samples]` or `[channels, samples]` tensor as a 16-bit file (format from the suffix)."""
    data = wave.detach().cpu().float().numpy()
    if data.ndim == 2:
        data = data.T
    sf.write(str(path), data, sample_rate, subtype="PCM_16")


# ---------------------------------------------------------------------------
# Resampling
# ---------------------------------------------------------------------------

def resample(wave: torch.Tensor, orig_sr: int, new_sr: int, zeros: int = 16, rolloff: float = 0.945) -> torch.Tensor:
    """Change the sample rate with band-limited (windowed-sinc) interpolation.

    The ratio is reduced to `new/orig = up/down`. Output sample `j` sits at
    time `j / new_sr`; we evaluate a low-pass sinc, cut off just below the
    lower of the two Nyquist frequencies, at the neighbouring input samples.
    Only `up` distinct filter phases exist, so we build them once and apply
    them all with a single strided convolution.
    """
    if orig_sr == new_sr:
        return wave
    gcd = math.gcd(orig_sr, new_sr)
    down, up = orig_sr // gcd, new_sr // gcd

    cutoff = min(1.0, up / down) * rolloff           # fraction of the input Nyquist
    width = math.ceil(zeros / cutoff)                # taps on each side, in input samples
    # Phase p is output sample j with j % up == p; its centre is at input index j*down/up.
    idx = torch.arange(-width, width + down, dtype=torch.float64)            # input offsets
    phase = torch.arange(up, dtype=torch.float64)[:, None] * down / up       # fractional centres
    t = (idx[None, :] - phase) * cutoff                                     # in units of the cutoff period
    window = torch.cos(t / zeros / 2 * math.pi).clamp(min=0) ** 2           # Hann-shaped, zero beyond `zeros`
    window[t.abs() > zeros] = 0
    kernel = (torch.sinc(t) * window * cutoff).to(wave.dtype)               # [up, taps]

    shape = wave.shape
    x = wave.reshape(-1, 1, shape[-1])
    x = torch.nn.functional.pad(x, (width, width + down))
    y = torch.nn.functional.conv1d(x, kernel[:, None, :], stride=down)       # [N, up, frames]
    y = y.transpose(1, 2).reshape(x.shape[0], -1)                            # interleave phases
    n_out = math.ceil(shape[-1] * up / down)
    return y[:, :n_out].reshape(*shape[:-1], n_out)


# ---------------------------------------------------------------------------
# Time-domain helpers
# ---------------------------------------------------------------------------

def pre_emphasis(wave: torch.Tensor, coef: float = 0.97) -> torch.Tensor:
    """y[n] = x[n] - coef * x[n-1]. Boosts high frequencies, which are quieter in speech."""
    return torch.cat([wave[..., :1], wave[..., 1:] - coef * wave[..., :-1]], dim=-1)


def frame_signal(wave: torch.Tensor, frame_length: int, hop_length: int, center: bool = True) -> torch.Tensor:
    """Cut `[samples]` into overlapping frames `[n_frames, frame_length]`.

    With `center=True` the signal is reflect-padded by half a frame so frame
    `i` is centred on sample `i * hop_length`, the same convention as `stft`.
    """
    if center:
        pad = frame_length // 2
        wave = torch.nn.functional.pad(wave[None, None], (pad, pad), mode="reflect")[0, 0]
    return wave.unfold(-1, frame_length, hop_length)


def stft(wave: torch.Tensor, n_fft: int = 512, hop_length: int = 160, win_length: int = 400,
         window: str = "hann", center: bool = True) -> torch.Tensor:
    """Complex short-time Fourier transform, shape `[..., n_fft // 2 + 1, n_frames]`."""
    win = _window(window, win_length, wave.device, wave.dtype)
    return torch.stft(wave, n_fft=n_fft, hop_length=hop_length, win_length=win_length, window=win,
                      center=center, pad_mode="reflect", return_complex=True)


def power_spectrogram(wave: torch.Tensor, n_fft: int = 512, hop_length: int = 160, win_length: int = 400,
                      power: float = 2.0, center: bool = True) -> torch.Tensor:
    """|STFT|^power: energy per frequency bin per frame, `[..., n_fft // 2 + 1, n_frames]`."""
    return stft(wave, n_fft, hop_length, win_length, center=center).abs() ** power


def _window(name: str, length: int, device, dtype) -> torch.Tensor:
    if name == "hann":
        return torch.hann_window(length, periodic=True, device=device, dtype=dtype)
    if name == "hamming":
        return torch.hamming_window(length, periodic=True, device=device, dtype=dtype)
    raise ValueError(f"unknown window {name!r}")


# ---------------------------------------------------------------------------
# Mel scale
# ---------------------------------------------------------------------------

def hz_to_mel(freq, htk: bool = False):
    """Hertz to mels. Slaney (default, what librosa/Whisper/NeMo use) is linear
    below 1 kHz and logarithmic above; HTK is 2595 * log10(1 + f / 700)."""
    f = torch.as_tensor(freq, dtype=torch.float64)
    if htk:
        return 2595.0 * torch.log10(1.0 + f / 700.0)
    f_sp = 200.0 / 3
    min_log_hz, logstep = 1000.0, math.log(6.4) / 27.0
    min_log_mel = min_log_hz / f_sp
    return torch.where(f >= min_log_hz, min_log_mel + torch.log(f.clamp(min=1e-10) / min_log_hz) / logstep, f / f_sp)


def mel_to_hz(mel, htk: bool = False):
    """Inverse of `hz_to_mel`."""
    m = torch.as_tensor(mel, dtype=torch.float64)
    if htk:
        return 700.0 * (10.0 ** (m / 2595.0) - 1.0)
    f_sp = 200.0 / 3
    min_log_hz, logstep = 1000.0, math.log(6.4) / 27.0
    min_log_mel = min_log_hz / f_sp
    return torch.where(m >= min_log_mel, min_log_hz * torch.exp(logstep * (m - min_log_mel)), f_sp * m)


def mel_filterbank(n_mels: int, n_fft: int, sample_rate: int, f_min: float = 0.0, f_max: float | None = None,
                   htk: bool = False, norm: str | None = "slaney") -> torch.Tensor:
    """Triangular filters `[n_mels, n_fft // 2 + 1]`, evenly spaced on the mel scale.

    Filter `m` rises from mel point `m` to `m + 1` and falls to `m + 2`.
    `norm="slaney"` divides each triangle by its width in Hz so every band
    carries roughly equal energy. Matches `librosa.filters.mel`.
    """
    f_max = sample_rate / 2 if f_max is None else f_max
    fft_freqs = torch.linspace(0, sample_rate / 2, n_fft // 2 + 1, dtype=torch.float64)
    mel_points = torch.linspace(hz_to_mel(f_min, htk), hz_to_mel(f_max, htk), n_mels + 2, dtype=torch.float64)
    hz_points = mel_to_hz(mel_points, htk)

    gaps = hz_points[1:] - hz_points[:-1]                        # [n_mels + 1]
    ramps = hz_points[:, None] - fft_freqs[None, :]              # [n_mels + 2, n_bins]
    lower = -ramps[:-2] / gaps[:-1, None]                        # rising edge
    upper = ramps[2:] / gaps[1:, None]                           # falling edge
    weights = torch.clamp(torch.minimum(lower, upper), min=0.0)

    if norm == "slaney":
        weights *= (2.0 / (hz_points[2:] - hz_points[:-2]))[:, None]
    elif norm is not None:
        raise ValueError(f"unknown norm {norm!r}")
    return weights.float()


# ---------------------------------------------------------------------------
# Log-mel features
# ---------------------------------------------------------------------------

@dataclass
class FeatureConfig:
    """Settings for `log_mel`. Defaults are the common ASR choice: 16 kHz audio,
    25 ms windows every 10 ms (100 frames a second), 80 mel bins."""
    sample_rate: int = 16000
    n_mels: int = 80
    n_fft: int = 512
    win_length: int = 400
    hop_length: int = 160
    f_min: float = 0.0
    f_max: float | None = None
    preemph: float | None = 0.97
    log_floor: float = 1e-6
    normalize: str | None = "per_feature"

    def to_dict(self) -> dict:
        return asdict(self)


def log_mel(wave: torch.Tensor, cfg: FeatureConfig | None = None, **overrides) -> torch.Tensor:
    """Waveform `[samples]` (or `[batch, samples]`) to log-mel features `[..., n_frames, n_mels]`.

    Steps: optional pre-emphasis, power spectrogram, mel filterbank, natural
    log with a small floor so silence doesn't become -inf. Normalisation is
    separate (`normalize_features`) because it needs to know the true length
    of each item in a padded batch.
    """
    cfg = FeatureConfig(**{**(cfg.to_dict() if cfg else {}), **overrides})
    if cfg.preemph:
        wave = pre_emphasis(wave, cfg.preemph)
    spec = power_spectrogram(wave, cfg.n_fft, cfg.hop_length, cfg.win_length)           # [..., bins, frames]
    fb = mel_filterbank(cfg.n_mels, cfg.n_fft, cfg.sample_rate, cfg.f_min, cfg.f_max).to(spec)
    mel = torch.matmul(fb, spec)                                                         # [..., n_mels, frames]
    return torch.log(mel + cfg.log_floor).transpose(-1, -2)


def num_frames(num_samples: int, hop_length: int = 160) -> int:
    """How many frames `log_mel` returns for a signal of this length (center=True)."""
    return num_samples // hop_length + 1


def normalize_features(feats: torch.Tensor, lengths: torch.Tensor | None = None, mode: str = "per_feature",
                       eps: float = 1e-5) -> torch.Tensor:
    """Zero mean, unit variance per utterance.

    `feats` is `[time, n_mels]` or `[batch, time, n_mels]`. `per_feature`
    normalises each mel bin over time; `all_features` uses one mean and std
    for the whole utterance. Padded frames (beyond `lengths`) are ignored in
    the statistics and set to zero.
    """
    single = feats.dim() == 2
    x = feats[None] if single else feats
    if lengths is None:
        lengths = torch.full((x.shape[0],), x.shape[1], device=x.device)
    mask = (torch.arange(x.shape[1], device=x.device)[None, :] < lengths[:, None]).unsqueeze(-1).to(x.dtype)
    dims = (1,) if mode == "per_feature" else (1, 2)
    count = mask.sum(dim=dims, keepdim=True) * (1 if mode == "per_feature" else x.shape[2])
    mean = (x * mask).sum(dim=dims, keepdim=True) / count
    var = (((x - mean) * mask) ** 2).sum(dim=dims, keepdim=True) / count.clamp(min=2)
    out = (x - mean) / (var.sqrt() + eps) * mask
    return out[0] if single else out


def wave_to_features(wave: torch.Tensor, cfg: FeatureConfig) -> torch.Tensor:
    """The full front end used by training and transcription: log-mel, then normalisation."""
    feats = log_mel(wave, cfg)
    if cfg.normalize:
        feats = normalize_features(feats, mode=cfg.normalize)
    return feats


def to_numpy(x: torch.Tensor) -> np.ndarray:
    """Detach and move to a NumPy array, for plotting in notebooks."""
    return x.detach().cpu().numpy()

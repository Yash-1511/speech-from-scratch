"""Streaming recognition: write text while the speaker is still talking.

An offline recogniser waits for the whole utterance, then reads it in one
go. A streaming one gets audio in chunks (say 320 ms at a time) and has to
commit to text as it goes. Each time enough audio has arrived we run the
encoder over a window and keep only the middle of it:

    |<-- left context -->|<---- chunk ---->|<-- lookahead -->|
      heard before,         decode these      peek ahead; decoded
      used only as context  frames now        next time round

The left context gives the chunk's first frames something to look back at;
the lookahead lets its last frames see a little of what comes next. A
chunk's text is ready once its lookahead has arrived, so every piece of text
appears a fixed delay after its audio:

    worst-case delay = chunk + lookahead + compute time
    average delay    = chunk / 2 + lookahead + compute time

(A sound at the start of a chunk waits the whole chunk; one at the end
waits for none of it.)

Remembering the past: recompute or cache
----------------------------------------
This module *recomputes*: every step runs the encoder over the left context
again, so each chunk costs (left + chunk + lookahead) / chunk times the work
of the chunk alone. In exchange it works with any model in `sfs`, unchanged,
and the output equals the offline output once the context covers the
utterance.

The alternative is a *cache*: keep each layer's attention keys and values,
and the last few inputs of each convolution, so a step only computes the new
frames (about 1x the work). That only gives the right answer if the model was
trained to never need the future beyond its lookahead: attention masked to
the left, convolutions that look only backwards, no whole-utterance feature
normalisation. Our Conformer uses centred convolutions and full attention,
so a cache would silently change its output; recompute keeps it honest.

Feature normalisation has the same problem in miniature: offline features
are normalised with the whole utterance's mean and variance, which a stream
never has. Here each window is normalised with its own statistics.

Used by lessons:
    m10-l01 streaming   StreamingConfig, StreamingRecognizer, simulate_stream, expected_latency_ms
    m10-l03 serving     StreamingRecognizer (behind the /stream WebSocket)
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field

import torch

from .audio import log_mel, normalize_features
from .ctc import collapse
from .transcribe import LoadedModel
from .transducer import Transducer


@dataclass
class StreamingConfig:
    """Window sizes in milliseconds. Each is rounded down to whole encoder frames."""
    chunk_ms: int = 320
    left_ms: int = 1280
    lookahead_ms: int = 160


@dataclass
class ChunkResult:
    """What one decoding step produced."""
    index: int
    audio_seconds: float        # audio received when this step ran
    decoded_seconds: float      # text is final up to here
    new_text: str               # text this step added
    text: str                   # everything so far
    compute_ms: float           # encoder + decoder time for this step
    window_frames: int          # feature frames the encoder saw


def expected_latency_ms(cfg: StreamingConfig, compute_ms: float = 0.0) -> dict[str, float]:
    """Average and worst-case delay from a sound to its text, for a given step time."""
    return {"average": cfg.chunk_ms / 2 + cfg.lookahead_ms + compute_ms,
            "worst": cfg.chunk_ms + cfg.lookahead_ms + compute_ms}


@dataclass
class _TransducerState:
    """Where the greedy transducer walk paused at the end of the last chunk."""
    g: torch.Tensor
    state: tuple
    t: int = 0                  # global encoder frame the walk is on
    emitted_here: int = 0


class StreamingRecognizer:
    """Feed audio with `push`, get text back chunk by chunk; call `finish` at the end.

        rec = StreamingRecognizer(loaded, StreamingConfig(chunk_ms=320, lookahead_ms=160))
        for piece in microphone():
            for step in rec.push(piece):
                print(step.text)
        print(rec.finish()[-1].text)

    Works with CTC and transducer (RNN-T or TDT) checkpoints.
    """

    def __init__(self, loaded: LoadedModel, cfg: StreamingConfig | None = None):
        self.loaded, self.cfg = loaded, cfg or StreamingConfig()
        feats = loaded.features
        self.hop = feats.hop_length
        self.frame_ms = 1000 * feats.hop_length / feats.sample_rate
        self.factor = loaded.model.encoder.subsample.factor

        def frames(ms: int) -> int:                                  # whole encoder frames, in feature frames
            return int(ms / self.frame_ms) // self.factor * self.factor

        self.chunk, self.left, self.lookahead = frames(self.cfg.chunk_ms), frames(self.cfg.left_ms), frames(self.cfg.lookahead_ms)
        if self.chunk == 0:
            raise ValueError(f"chunk_ms must be at least one encoder frame ({self.factor * self.frame_ms:.0f} ms)")
        # The last piece of audio can be shorter than one FFT window, which log_mel can't pad; the final
        # step borrows at least this much audio from the left, so we never drop less than this.
        self.tail_left = -(-(feats.n_fft // 2 // self.hop + 1) // self.factor) * self.factor
        self.reset()

    def reset(self) -> None:
        self.audio = torch.zeros(0)
        self.audio_start = 0              # global sample index of self.audio[0]; older audio is dropped
        self.received = 0                 # samples pushed so far
        self.decoded = 0                  # feature frames already turned into text
        self.tokens: list[int] = []
        self.results: list[ChunkResult] = []
        self.prev_symbol: int | None = None
        model = self.loaded.model
        if isinstance(model, Transducer):
            g, state = model.prediction.step(model.blank)
            self.walk = _TransducerState(g, state)

    @property
    def text(self) -> str:
        return self.loaded.tokenizer.decode(self.tokens)

    def push(self, samples: torch.Tensor) -> list[ChunkResult]:
        """Add audio (16 kHz floats) and decode every chunk whose lookahead has now arrived."""
        self.audio = torch.cat([self.audio, samples.float()])
        self.received += samples.shape[0]
        out = []
        while self.received // self.hop >= self.decoded + self.chunk + self.lookahead:
            out.append(self._step(self.decoded + self.chunk, final=False))
        return out

    def finish(self) -> list[ChunkResult]:
        """The audio has ended: decode what is left, with no lookahead to wait for."""
        total = self.received // self.hop + 1             # log_mel's frame count (center=True)
        out = []
        while self.decoded < total:
            out.append(self._step(min(self.decoded + self.chunk, total), final=True))
        return out

    @torch.no_grad()
    def _step(self, end: int, final: bool) -> ChunkResult:
        start = self.decoded
        win_start = max(0, start - (max(self.left, self.tail_left) if final else self.left))
        start_time = time.perf_counter()

        # Features for the window. log_mel pads both ends of the audio it is
        # given; the left context and the lookahead absorb that edge effect.
        a = win_start * self.hop - self.audio_start
        if final:
            wave = self.audio[a:]
        else:
            wave = self.audio[a: (end + self.lookahead) * self.hop - self.audio_start]
        feats = log_mel(wave, self.loaded.features)
        if not final:
            feats = feats[: end + self.lookahead - win_start]
        if self.loaded.features.normalize:
            feats = normalize_features(feats, mode=self.loaded.features.normalize)

        device = self.loaded.device
        lengths = torch.tensor([feats.shape[0]], device=device)
        enc, enc_lengths = self.loaded.model.encoder(feats[None].to(device), lengths)
        # The window starts on an encoder-frame boundary, so window frame j is global frame win_start/f + j.
        first = (start - win_start) // self.factor
        last = min(-(-(end - win_start) // self.factor), int(enc_lengths[0]))
        new = self._decode(enc[0, first:last], start // self.factor)

        self.decoded = end
        keep_from = max(0, end - max(self.left, self.tail_left)) * self.hop     # no later window starts before this
        self.audio = self.audio[keep_from - self.audio_start:]
        self.audio_start = keep_from

        compute_ms = 1000 * (time.perf_counter() - start_time)
        self.tokens += new
        result = ChunkResult(len(self.results), self.received / self.loaded.features.sample_rate,
                             end * self.frame_ms / 1000, self.loaded.tokenizer.decode(new), self.text,
                             compute_ms, feats.shape[0])
        self.results.append(result)
        return result

    def _decode(self, enc: torch.Tensor, first_frame: int) -> list[int]:
        """Turn this chunk's encoder frames into tokens, carrying state across chunks."""
        model = self.loaded.model
        if isinstance(model, Transducer):
            return self._transducer_walk(enc, first_frame)
        best = model.head(enc).argmax(dim=-1).tolist()
        blank = self.loaded.tokenizer.blank_id
        # Collapse as if this chunk were glued onto the last one: a letter that
        # continues across the boundary must not be written twice.
        prefix = [] if self.prev_symbol is None else [self.prev_symbol]
        tokens = collapse(prefix + best, blank)
        if self.prev_symbol is not None and self.prev_symbol != blank:
            tokens = tokens[1:]
        if best:
            self.prev_symbol = best[-1]
        return tokens

    def _transducer_walk(self, enc: torch.Tensor, first_frame: int, max_symbols_per_frame: int = 5) -> list[int]:
        """`Transducer.greedy_decode`'s walk, paused when it runs off the end of the chunk.

        A TDT jump can land past the chunk; `walk.t` is global, so the walk
        simply resumes there when the next chunk arrives.
        """
        model, w, tokens = self.loaded.model, self.walk, []
        end_frame = first_frame + enc.shape[0]
        while w.t < end_frame:
            out = model.joint(enc[w.t - first_frame], w.g)
            token = int(out[: model.vocab_size].argmax())
            d = model.durations[int(out[model.vocab_size:].argmax())] if model.is_tdt else None
            if token != model.blank and w.emitted_here < max_symbols_per_frame:
                tokens.append(token)
                w.g, w.state = model.prediction.step(token, w.state)
                w.emitted_here += 1
                step = d if model.is_tdt else 0
            else:
                step = max(d, 1) if model.is_tdt else 1
            if step:
                w.emitted_here = 0
            w.t += step
        return tokens


@dataclass
class StreamReport:
    text: str
    steps: list[ChunkResult] = field(default_factory=list)

    @property
    def mean_compute_ms(self) -> float:
        return sum(s.compute_ms for s in self.steps) / max(len(self.steps), 1)


def simulate_stream(loaded: LoadedModel, wave: torch.Tensor, cfg: StreamingConfig | None = None,
                    piece_ms: int = 20) -> StreamReport:
    """Play a whole waveform into a `StreamingRecognizer` in `piece_ms` pieces, as a microphone would."""
    rec = StreamingRecognizer(loaded, cfg)
    piece = int(loaded.features.sample_rate * piece_ms / 1000)
    for i in range(0, wave.shape[0], piece):
        rec.push(wave[i: i + piece])
    rec.finish()
    return StreamReport(rec.text, rec.results)

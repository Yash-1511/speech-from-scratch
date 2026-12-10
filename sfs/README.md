# `sfs`: what to import

The public API of the package, module by module, with the lessons that use each piece. Every name here has a test in `tests/`. Lesson notebooks import from these modules; they never copy package code.

Conventions that hold everywhere:
- Audio is a float32 tensor in [-1, 1], shape `[samples]`, 16 kHz unless a function says otherwise.
- Features are `[time, n_mels]`, or `[batch, time, n_mels]` when batched.
- Token id **0 is the CTC blank** for every tokenizer.
- CTC model outputs are log-probabilities `[batch, frames, vocab]`; transducers score a grid `[batch, frames, tokens+1, vocab]`.

## `sfs.audio`: sound to features (m01, m07-l01)
| Name | What it does |
|---|---|
| `load_audio(path, sample_rate=None, mono=True)` | Read any libsndfile format (wav, flac, mp3, ogg) → `(wave, sr)`; resamples if asked |
| `save_audio(path, wave, sample_rate)` | Write 16-bit audio; format from the suffix |
| `resample(wave, orig_sr, new_sr)` | Windowed-sinc band-limited resampling |
| `pre_emphasis(wave, coef=0.97)` | `x[n] - coef·x[n-1]` |
| `frame_signal(wave, frame_length, hop_length, center=True)` | Overlapping frames `[n_frames, frame_length]` |
| `stft(wave, n_fft=512, hop_length=160, win_length=400)` | Complex STFT `[bins, frames]` |
| `power_spectrogram(...)` | `|STFT|²` |
| `hz_to_mel(f, htk=False)`, `mel_to_hz(m, htk=False)` | Slaney (librosa default) or HTK mel scale |
| `mel_filterbank(n_mels, n_fft, sample_rate, f_min=0, f_max=None, norm="slaney")` | Triangular filters `[n_mels, bins]`; matches librosa |
| `FeatureConfig` | Dataclass: sample_rate, n_mels (80 or 128), n_fft, win/hop length, preemph, log_floor, normalize |
| `log_mel(wave, cfg=None, **overrides)` | Log-mel features `[frames, n_mels]` (batched input works) |
| `num_frames(num_samples, hop_length=160)` | Frames `log_mel` returns |
| `normalize_features(feats, lengths=None, mode="per_feature")` | Per-utterance mean/variance normalisation, padding-aware |
| `wave_to_features(wave, cfg)` | The full front end: `log_mel` + normalisation |
| `to_numpy(tensor)` | For plotting |

## `sfs.text`: normalisation and tokenizers (m02-l01, m02-l02)
| Name | What it does |
|---|---|
| `normalize_text(text, lowercase=True, remove_punctuation=True)` | NFC, lowercase, punctuation (incl. danda ।) → space, apostrophes inside words kept, combining marks kept, **numbers left alone** |
| `CharTokenizer(chars)` / `.from_texts(texts)` / `.load(path)` | `encode`, `decode`, `id_to_token`, `vocab_size`, `blank_id`=0, `unk_id`=1, `save`, `to_dict` |
| `BPETokenizer.train(texts, model_prefix, vocab_size=256, character_coverage=1.0)` | Trains SentencePiece BPE; ids shifted +1 so 0 is blank |
| `BPETokenizer(model_path)` | Load a trained `.model`; same methods as `CharTokenizer` |
| `tokenizer_from_dict(d)` | Rebuild either tokenizer from `to_dict()` (checkpoints use this) |

## `sfs.metrics`: WER and CER (m02-l03, m09-l04)
| Name | What it does |
|---|---|
| `edit_distance_table(ref, hyp)` | The full DP table, for the lesson's grid figure |
| `edit_distance(ref, hyp)` | Levenshtein distance of any two sequences |
| `align(ref, hyp)` → `list[EditOp]` | Backtrace: each op is `ok`/`sub`/`del`/`ins` with the aligned items; tie order matches jiwer |
| `error_counts(ref, hyp)` → `ErrorCounts` | hits, substitutions, deletions, insertions, `.errors`, `.rate`, `.ref_length` |
| `corpus_counts(refs, hyps, unit="word"\|"char")` | Summed counts over a corpus |
| `wer(refs, hyps)`, `cer(refs, hyps)` | Corpus-level rates (equal to jiwer's) |

## `sfs.models`: encoders and the CTC model (m03-l04, m05, m09-l01)
| Name | What it does |
|---|---|
| `subsampling.Conv2dSubsampling(n_mels, d_model, factor=4\|8)` | Strided Conv2d stack + linear; `forward(x, lengths)` |
| `subsampling.subsampled_lengths(lengths, factor)` | Frame counts after subsampling |
| `attention.sinusoidal_encoding(positions, d_model)` | Sine/cosine position features |
| `attention.relative_position_encoding(length, d_model)` | Encodings for distances `length-1 … -(length-1)` |
| `attention.padding_mask(lengths, max_len)` | True on real frames |
| `attention.MultiHeadSelfAttention(d_model, n_heads)` | Plain MHSA; `.last_weights` keeps the attention map |
| `attention.RelPositionMultiHeadAttention(d_model, n_heads)` | Transformer-XL relative-position MHSA (Conformer's) |
| `conformer.FeedForward`, `ConvModule`, `ConformerBlock`, `ConformerEncoder` | ½FF → MHSA → conv → ½FF → LayerNorm |
| `transformer.TransformerBlock`, `TransformerEncoder` | Pre-norm Transformer baseline, same interface |
| `ctc_model.CTCModel(encoder, vocab_size)` | Encoder + linear head → `(log_probs, lengths)` |
| `build_ctc_model(vocab_size, n_mels=80, encoder="conformer"\|"transformer", size="tiny", **overrides)` | The one-liner |
| `build_encoder(n_mels=80, encoder="conformer", size="tiny", **overrides)` | Just the encoder; shared by CTC, transducer and seq2seq models |
| `configs.MODEL_SIZES`, `model_config(size, **overrides)`, `count_parameters(model)` | `tiny` 4.66M, `small` 27.3M, `base` 108.8M parameters with a 30-token vocabulary |

All of the above except the submodule-only helpers are also importable straight from `sfs.models`.

## `sfs.ctc`: CTC by hand (m04-l01 to l03)
| Name | What it does |
|---|---|
| `collapse(path, blank=0)` | Merge repeats, drop blanks |
| `extend_with_blanks(target, blank=0)` | `c a t` → `_ c _ a _ t _` |
| `ctc_alpha(log_probs, target)` | Full forward lattice `[T, 2L+1]` (log space), for the trellis figure |
| `ctc_log_likelihood(log_probs, target)` | log P(target \| audio) |
| `ctc_loss_reference(log_probs, targets, input_lengths, target_lengths, reduction="mean")` | Same call and result (and gradient) as `torch.nn.functional.ctc_loss` |
| `greedy_decode(log_probs, lengths=None)` | Best symbol per frame, collapsed |
| `prefix_beam_search(log_probs, beam_size=8, lm=None, lm_weight=0.5, token_bonus=0.0)` | Returns `[(tokens, score), …]`; `lm(prefix, token) -> log p` hook |
| `NGramLM(order=3).fit(sequences)` | Add-k token n-gram LM, usable as the `lm` hook |
| `viterbi_alignment(log_probs, target)` | Best single path (forced alignment) → `(frame_symbols, log_prob)` |
| `alignment_segments(frame_symbols)` | `[(token, start_frame, end_frame), …]` |

## `sfs.transducer`: RNN-T and TDT (m04-l04, m04-l05)
| Name | What it does |
|---|---|
| `PredictionNetwork(vocab_size, dim=256, layers=1)` | Embedding + LSTM over tokens written so far; `.step(token, state)` for decoding |
| `JointNetwork(enc_dim, pred_dim, joint_dim, vocab_size, num_durations=0)` | tanh(enc + pred) → token scores (+ duration scores for TDT) |
| `rnnt_alpha(log_probs, targets)` | Forward grid `[B, T, U+1]` (log space), for the lattice figure |
| `rnnt_log_likelihood(...)`, `rnnt_loss(log_probs, targets, input_lengths, target_lengths, reduction="mean")` | RNN-T loss from scratch; equals a brute-force sum over paths |
| `tdt_alpha(...)`, `tdt_log_likelihood(...)`, `tdt_loss(token_lp, duration_lp, targets, input_lengths, target_lengths, durations)` | TDT loss from scratch (sum over tokens *and* durations) |
| `DEFAULT_DURATIONS` | `(0, 1, 2, 3, 4)`. `docs/research/models.md` doesn't state Parakeet's set, so this is our choice |
| `Transducer(encoder, vocab_size, pred_dim, pred_layers, joint_dim, durations=None)` | `forward(...)` returns the loss; `grid_logits(...)`; `greedy_decode(...)` → `list[Hypothesis]` |
| `Hypothesis` | `.tokens`, `.steps` (decoder steps), `.path` (grid points visited), `.durations` (TDT) |
| `build_transducer(vocab_size, n_mels=80, encoder="conformer", size="tiny", durations=None, **overrides)` | Transducer on a named encoder size; pass `durations` for TDT |

## `sfs.seq2seq`: Whisper-style encoder-decoder (m04-l06, m08-l01)
| Name | What it does |
|---|---|
| `Seq2SeqTokenizer(base, languages=("en",))` | Adds `<\|startoftranscript\|>`, `<\|en\|>`…, `<\|transcribe\|>`, `<\|translate\|>`, `<\|notimestamps\|>`, `<\|nospeech\|>`, `<\|endoftext\|>`; `.prompt(lang, task, timestamps)`, `.eot`, `.no_speech`, `.prompt_only_ids`, `encode`, `decode(keep_special=False)` |
| `make_teacher_forcing_batch(prompt, targets, eot)` | `(inputs, labels)`: shifted by one, prompt and padding labelled `IGNORE` |
| `EncoderDecoder(encoder, vocab_size, n_layers=2, n_heads=4)` | `forward` → logits; `loss(feats, lengths, inputs, labels)`; `greedy_decode(feats, lengths, prompt, eot, suppress=…)` → `list[Seq2SeqResult]` |
| `Seq2SeqResult` | `.tokens`, `.cross_attention [steps, frames]` (the staircase), `.choices` (top-k with probabilities per step) |
| `Attention`, `DecoderBlock` | Self/cross attention with causal and key masks; one pre-norm decoder layer |
| `build_encoder_decoder(vocab_size, n_mels=80, size="tiny", decoder_layers=2, **overrides)` | The one-liner |

## `sfs.synthetic`: tone-alphabet "speech" for lessons and tests
| Name | What it does |
|---|---|
| `ALPHABET`, `FREQS` | `"abcde"`, one tone frequency per letter |
| `tone_utterance(text, rng, gap=(0.03, 0.06))` | A waveform: one tone per letter, silences between |
| `make_tone_corpus(folder, n, seed, gap=…)` | WAV files + `manifest.jsonl` |
| `tone_training_config(run_dir, train_manifest, val_manifest, decoder="ctc"\|"rnnt"\|"tdt", max_steps=300, durations=None)` | A `sfs.train` config for a tiny model that trains on CPU in under a minute |

## `sfs.data`: manifests to batches (m06-l02, m07-l01, m07-l02, m07-l04)
| Name | What it does |
|---|---|
| `manifest_entry(audio_filepath, text, lang="en", duration=None, **extra)` | One NeMo-compatible line (`audio_filepath`, `duration`, `text`, `lang`, optional `offset`) |
| `write_manifest(path, entries)`, `read_manifest(path, max_duration=None, min_duration=None)` | JSONL I/O; relative paths resolve against the manifest's folder |
| `ASRDataset(entries, tokenizer, features=None, speed_factors=None, noise_snr_db=None, noise_prob=0)` | Item: `features`, `tokens`, `text`, `audio_filepath` |
| `LengthBucketSampler(durations, batch_seconds=120, batch_size=None, shuffle=True, num_replicas=1, rank=0)` | Length-bucketed batches, multi-GPU sharding |
| `collate_batch(items)` | Padded `features`, `feature_lengths`, `feature_mask`, `tokens`, `token_lengths`, `texts` |
| `padding_fraction(batches, durations)` | How much of a batching scheme is padding |
| `SpecAugmentConfig`, `spec_augment(feats, lengths, cfg)` | Frequency and time masks, inside each utterance's true length |
| `speed_perturb(wave, factor)`, `add_noise(wave, snr_db, noise=None)` | Waveform augmentation |

## `sfs.train`: training loop (m03-l02, m07-l03, m07-l04, m09-l01)
| Name | What it does |
|---|---|
| `train(cfg)` | The full loop; returns the last evaluation. `model.decoder: ctc \| rnnt \| tdt` picks the model family |
| `build_model(model_cfg, vocab_size, n_mels)`, `training_loss(...)`, `decode_ids(...)` | Model-family dispatch used by the loop |
| `load_config(path=None, overrides=None)`, `DEFAULTS`, `merge(a, b)` | Defaults ← YAML ← `a.b=value` overrides |
| `lr_at(step, base_lr, warmup_steps, max_steps, min_lr_ratio)` | Warmup + cosine schedule |
| `pick_device(name="auto")`, `pick_precision(name, device)` | cuda > mps > cpu; bf16/fp16/fp32 autocast choice |
| `ctc_loss(log_probs, out_lengths, tokens, token_lengths, blank)` | `F.ctc_loss` wrapper (runs on CPU for MPS tensors) |
| `evaluate(model, loader, tokenizer, device)` | Greedy decode → `val_loss`, `wer`, `cer`, `examples` |
| `build_tokenizer(cfg, entries)`, `MetricsLogger`, `save_checkpoint`, `unwrap` | Pieces of the loop |
| CLI `sfs-train --config file.yaml [a.b=value …]` | Also `torchrun --nproc_per_node=N -m sfs.train --config …` |

## `sfs.transcribe`: checkpoint to text (m04-l03, m09-l04, m10-l03)
| Name | What it does |
|---|---|
| `load_model(checkpoint, device="auto")` → `LoadedModel` | `.model`, `.tokenizer`, `.features`, `.device` |
| `transcribe(loaded, audio_path_or_wave, beam_size=1)` | Text for one clip (CTC or transducer checkpoints; beam search is CTC-only) |
| `evaluate_manifest(loaded, manifest, beam_size=1)` | `wer`, `cer`, counts, `(ref, hyp)` pairs |
| CLI `sfs-transcribe --checkpoint ckpt.pt [--beam 8] clip.wav …` or `--manifest m.jsonl` | |

## Data scripts (`data/scripts/`)
- `librispeech.py [--subsets …] [--max-utterances N]`: OpenSLR download (streamed and stopped early with `--max-utterances`) → `data/processed/librispeech/<subset>.jsonl`
- `fleurs.py --config hi_in [--splits …] [--max-utterances N]`: needs `uv sync --extra data`; reads the Parquet branch of `google/fleurs`
- `common_voice.py --lang hi --release-dir <extracted cv-corpus>` or `--hf-dataset <repo>`: Common Voice is distributed through Mozilla Data Collective since October 2025

## Shipping: `sfs.streaming`, `sfs.export`, `sfs.serve` (m10)
`sfs.export` and `sfs.serve` need the `serve` extra: `uv sync --extra serve`.

| Name | What it does |
|---|---|
| `streaming.StreamingConfig(chunk_ms=320, left_ms=1280, lookahead_ms=160)` | Window sizes, rounded down to whole encoder frames |
| `streaming.StreamingRecognizer(loaded, cfg)` | `.push(samples)` → `list[ChunkResult]` once each chunk's lookahead has arrived; `.finish()`; `.text`; `.reset()`. CTC, RNN-T and TDT. Recomputes the left context each step (the module docstring compares this with a cache) |
| `streaming.ChunkResult` | `audio_seconds`, `decoded_seconds`, `new_text`, `text`, `compute_ms`, `window_frames` |
| `streaming.simulate_stream(loaded, wave, cfg, piece_ms=20)` → `StreamReport` | Plays a waveform in microphone-sized pieces; `.text`, `.steps`, `.mean_compute_ms` |
| `streaming.expected_latency_ms(cfg, compute_ms)` | Average (`chunk/2 + lookahead + compute`) and worst-case (`chunk + lookahead + compute`) delay |
| `export.quantize_weights(w, bits=8)` | Symmetric per-tensor quantization → `(q, scale)`, `w ≈ scale * q` |
| `export.quantize_int8(model)` | PyTorch dynamic int8 on every `nn.Linear` (CPU) |
| `export.export_onnx(model, path, n_mels, frames=400)` | CTC model → ONNX with inputs `features [1, frames, n_mels]`, `lengths [1]`. The frame count is fixed because the position code bakes the length into the graph |
| `export.quantize_onnx(src, dst)`, `export.OnnxCTC(path)` | onnxruntime's int8 pass; run an exported model with the `CTCModel` call signature (pads shorter inputs) |
| `export.build_variants`, `measure_variants(model, n_mels, workdir)`, `compare_variants(loaded, manifest, workdir)` | PyTorch float32 / int8 and ONNX float32 / int8: size and speed, plus WER and CER on a manifest |
| `export.state_dict_bytes(model)`, `onnx_bytes(path)`, `time_ms(run, feats)` | Measuring helpers |
| `serve.create_app(loaded, stream_cfg=None, demo_dir=None)` | FastAPI app: `GET /health`, `POST /transcribe` (file → text + timings), WebSocket `/stream` (16 kHz PCM16 in, partial and final JSON out) |
| `serve.read_upload(data, sample_rate)`, `serve.pcm16_to_float(data)` | Audio decoding for the two endpoints |
| CLI `sfs-serve --checkpoint ckpt.pt [--int8] [--chunk-ms 320] [--lookahead-ms 160] [--demo demo]` | Runs the app with uvicorn; `demo/` is the browser client |

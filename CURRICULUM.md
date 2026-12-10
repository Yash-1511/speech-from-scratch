# Curriculum

Speech From Scratch takes a learner from a raw sound wave to a multilingual speech-to-text model they trained themselves. Every lesson has two halves:

- **See it**: an interactive lesson on the site. A stage animates one idea and you step through it with Back/Next.
- **Build it**: a notebook in `notebooks/` that does the same thing in code, using the `sfs` Python package.

The course builds toward three model releases:

| Release | What it is | Where it is built |
|---|---|---|
| `sfs-tiny` | A small Conformer-CTC trained from scratch on about 100 hours of English | Module 09, lessons 1–2 |
| `sfs-indic` | Parakeet v3 fine-tuned to add Hindi and other Indian languages | Module 09, lessons 3–4 |
| `sfs-multilingual` | A FastConformer-TDT trained from scratch on open multilingual data; sponsor-funded | Module 09, lesson 5 |

Lesson ids are `mNN-lNN`. The slug is the URL path on the site: `#/<module-slug>/<lesson-slug>`.

## 01 Sound — `sound`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m01-l01 | what-is-sound | What sound is | Sound is air pressure changing over time; a microphone turns it into a list of numbers. |
| m01-l02 | sampling | Sampling and bit depth | How often you measure (sample rate) and how finely (bit depth) decide what you can keep. Nyquist. |
| m01-l03 | frequencies | From time to frequency | Any sound is a sum of sine waves; the Fourier transform finds them. |
| m01-l04 | spectrograms | Spectrograms | Slice the sound into short windows and take the frequencies of each: time × frequency × energy. |
| m01-l05 | mel-features | Mel scale and log-mel features | Squash frequencies the way ears do, take the log, and you have what every ASR model eats. |

## 02 Text — `text`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m02-l01 | normalization | Text normalization | "Dr. Smith paid $5" has many correct transcripts; pick one written form and stick to it. |
| m02-l02 | tokenizers | Tokenizers | Characters, words or subword pieces (BPE/SentencePiece); one vocabulary for many scripts. |
| m02-l03 | wer | Measuring errors: WER and CER | Edit distance between what was said and what the model wrote. |

## 03 How models learn — `learning`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m03-l01 | neural-networks | A neural network in one picture | Numbers in, weighted sums and bends, numbers out. |
| m03-l02 | training-loop | The training loop | Guess, measure the loss, nudge every weight downhill, repeat. |
| m03-l03 | overfitting | Overfitting and validation | A model that memorises the training set is useless; hold data out to notice. |
| m03-l04 | attention | Attention | Each frame looks at every other frame and decides what to borrow. |

## 04 Turning sound into text — `alignment`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m04-l01 | alignment-problem | The alignment problem | 400 audio frames, 12 letters, and nobody says which frame is which letter. |
| m04-l02 | ctc | CTC | Predict a letter or a blank for every frame, then merge repeats and drop blanks. |
| m04-l03 | ctc-decoding | Decoding CTC | Greedy, beam search, and adding a language model. |
| m04-l04 | transducer | RNN-Transducer | A small decoder remembers what it already wrote; the model emits tokens as audio streams in. |
| m04-l05 | tdt | Token-and-Duration Transducer | Also predict how many frames to skip; this is what makes Parakeet fast. |
| m04-l06 | encoder-decoder | Attention encoder-decoder | Whisper's way: an encoder listens, a decoder writes like a language model. |

## 05 Encoders — `encoders`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m05-l01 | subsampling | Convolutional subsampling | 100 frames a second is too many; strided convolutions shrink it 4–8×. |
| m05-l02 | transformer-encoder | The Transformer encoder | Self-attention plus feed-forward, stacked. |
| m05-l03 | conformer | The Conformer | Add convolution so the model sees both local detail and the whole utterance. |
| m05-l04 | fastconformer | FastConformer and long audio | 8× subsampling and limited-context attention make hour-long audio affordable. |

## 06 Data at scale — `data`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m06-l01 | datasets | The open dataset landscape | What exists, in which languages, how many hours, under which licence. |
| m06-l02 | manifests | Manifests and data loading | One JSON line per utterance: path, duration, text. |
| m06-l03 | forced-alignment | Forced alignment and segmentation | Cut long recordings into clean 5–20 second training pieces. |
| m06-l04 | pseudo-labelling | Pseudo-labelling | Use a good model to transcribe unlabelled audio, keep only what you trust. |
| m06-l05 | filtering | Filtering for quality | Language ID, character-rate checks and agreement filters throw out bad pairs. |
| m06-l06 | multilingual-balance | Balancing many languages | Sample small languages up and big ones down so nobody is drowned out. |

## 07 Training at scale — `training`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m07-l01 | augmentation | SpecAugment and noise | Blank out bands of time and frequency so the model can't lean on any one of them. |
| m07-l02 | bucketing | Batching by length | Pad less by putting similar-length clips together. |
| m07-l03 | memory | Mixed precision and GPU memory | What fills a GPU, and how bf16 cuts activations by about a third. |
| m07-l04 | multi-gpu | Training on many GPUs | Data parallel: every GPU gets a slice of the batch, gradients are averaged. |
| m07-l05 | pretraining | Self-supervised pretraining | Learn from audio with no transcripts by predicting masked pieces. |
| m07-l06 | fine-tuning | Fine-tuning without forgetting | Teach a new language without erasing the old ones. |

## 08 How the labs did it — `case-studies`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m08-l01 | whisper | OpenAI Whisper | 680k hours of weakly labelled web audio and one multitask decoder. |
| m08-l02 | parakeet | NVIDIA Parakeet | FastConformer + TDT trained on open pseudo-labelled data (Granary). |
| m08-l03 | indic | Sarvam and Indian-language ASR | Many scripts, code-switching, and the datasets that made Indic ASR possible. |
| m08-l04 | closed-models | Closed models | ElevenLabs Scribe, gpt-4o-transcribe: what is public, and what we can and cannot infer. |

## 09 Build your model — `build`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m09-l01 | build-tiny | Build sfs-tiny | Train a Conformer-CTC from scratch with the `sfs` package. |
| m09-l02 | runpod | Train on a rented GPU | RunPod from zero: pick a GPU, mount data, train, download weights. |
| m09-l03 | finetune-parakeet | Fine-tune Parakeet for new languages | Build `sfs-indic` with NeMo. |
| m09-l04 | evaluate | Evaluate like a lab | Normalised WER on FLEURS and IndicVoices; compare against public numbers fairly. |
| m09-l05 | flagship | The flagship run | Plan `sfs-multilingual`: data mix, compute, cost, and what a sponsor pays for. |

## 10 Ship it — `ship`
| id | slug | Lesson | The one idea |
|---|---|---|---|
| m10-l01 | streaming | Streaming recognition | Cache what you've heard, emit text with a fixed delay. |
| m10-l02 | quantization | Smaller and faster | int8 shrinks the model, ONNX speeds it up: measure both, because one does not imply the other. |
| m10-l03 | serving | Serving and a demo app | A transcription API and a browser demo. |

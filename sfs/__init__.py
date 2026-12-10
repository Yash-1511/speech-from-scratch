"""Speech From Scratch: every piece of a speech recogniser, in readable PyTorch.

    sfs.audio       sound files to log-mel features
    sfs.text        normalisation and tokenizers
    sfs.metrics     edit distance, WER, CER
    sfs.models      subsampling, attention, Conformer, Transformer, CTC model, sizes
    sfs.ctc         CTC loss by hand, greedy and beam decoding, alignments
    sfs.transducer  RNN-T and TDT: prediction and joint networks, losses by hand, greedy decoding
    sfs.seq2seq     Whisper-style attention encoder-decoder with prompt tokens
    sfs.synthetic   tone-alphabet "speech" that trains in seconds
    sfs.data        manifests, dataset, length bucketing, augmentation
    sfs.train       the training loop (CLI: sfs-train)
    sfs.transcribe  checkpoint to text (CLI: sfs-transcribe)
    sfs.streaming   chunked streaming recognition with left context and lookahead
    sfs.export      int8 quantisation and ONNX export
    sfs.serve       FastAPI server and WebSocket streaming (CLI: sfs-serve)

Each module's docstring lists the lessons that use it.
"""

__version__ = "0.1.0"

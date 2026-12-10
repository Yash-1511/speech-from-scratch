"""Speech From Scratch: every piece of a speech recogniser, in readable PyTorch.

    sfs.audio       sound files to log-mel features
    sfs.text        normalisation and tokenizers
    sfs.metrics     edit distance, WER, CER
    sfs.models      subsampling, attention, Conformer, Transformer, CTC model, sizes
    sfs.ctc         CTC loss by hand, greedy and beam decoding, alignments
    sfs.data        manifests, dataset, length bucketing, augmentation
    sfs.train       the training loop (CLI: sfs-train)
    sfs.transcribe  checkpoint to text (CLI: sfs-transcribe)

Each module's docstring lists the lessons that use it.
"""

__version__ = "0.1.0"

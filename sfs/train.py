"""The training loop: guess, measure, nudge, repeat, and write everything down.

    sfs-train --config recipes/tiny-ctc/config.yaml
    sfs-train --config recipes/tiny-ctc/config.yaml optim.max_steps=200 data.batch_seconds=60

Each step: load a batch, (optionally) mask it with SpecAugment, run the
model under autocast, compute CTC loss, backpropagate, clip the gradient
norm, take an AdamW step and move the learning rate along its
warmup-then-cosine schedule. Every `eval_every` steps the model transcribes
the validation set and we log WER and CER. Checkpoints hold everything
needed to resume exactly: weights, optimizer, scheduler, step and config.

Logs go to `<run_dir>/metrics.csv` and `<run_dir>/metrics.jsonl`.

Multi-GPU (RunPod): launch the same command with torchrun and nothing else
changes; each process reads `RANK`/`WORLD_SIZE`, takes its share of the
batches, and DistributedDataParallel averages gradients.

    torchrun --nproc_per_node=4 -m sfs.train --config recipes/tiny-ctc/config.yaml

Used by lessons:
    m03-l02 training-loop   train, lr_at
    m07-l03 memory          precision settings, pick_precision
    m07-l04 multi-gpu       the torchrun path
    m09-l01 build-tiny      sfs-train
    m04-l04/l05             model.decoder: rnnt | tdt trains a transducer with the same loop
"""

from __future__ import annotations

import argparse
import copy
import csv
import json
import math
import os
import random
import time
from pathlib import Path

import torch
import torch.distributed as dist
import torch.nn.functional as F
import yaml
from torch.utils.data import DataLoader

from .audio import FeatureConfig
from .ctc import greedy_decode
from .data import ASRDataset, LengthBucketSampler, SpecAugmentConfig, collate_batch, read_manifest, spec_augment
from .metrics import corpus_counts
from .models import build_ctc_model, count_parameters
from .text import BPETokenizer, CharTokenizer, tokenizer_from_dict
from .transducer import DEFAULT_DURATIONS, Transducer, build_transducer

DEFAULTS: dict = {
    "run_dir": "runs/default",
    "seed": 0,
    "device": "auto",
    "precision": "auto",           # auto | fp32 | bf16 | fp16
    "resume": "auto",              # auto (use last.pt if present) | none | path/to/checkpoint.pt
    "log_every": 25,
    "eval_every": 500,
    "save_every": 1000,
    "data": {
        "train_manifest": None,
        "val_manifest": None,
        "max_duration": 20.0,
        "min_duration": 0.1,
        "batch_seconds": 120.0,
        "batch_size": None,
        "num_workers": 2,
        "val_max_utterances": 500,
    },
    "features": FeatureConfig().to_dict(),
    "tokenizer": {"type": "char", "path": None, "vocab_size": 256},
    "model": {"encoder": "conformer", "size": "tiny", "decoder": "ctc"},   # decoder: ctc | rnnt | tdt
    "augment": {"spec_augment": SpecAugmentConfig().to_dict(), "speed_factors": None, "noise_prob": 0.0,
                "noise_snr_db": [10, 30]},
    "optim": {"lr": 2e-3, "weight_decay": 1e-3, "betas": [0.9, 0.98], "warmup_steps": 1000, "max_steps": 50000,
              "min_lr_ratio": 0.01, "grad_clip": 1.0},
}


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

def merge(base: dict, override: dict) -> dict:
    out = dict(base)
    for k, v in override.items():
        out[k] = merge(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


def load_config(path: str | Path | None = None, overrides: list[str] | None = None) -> dict:
    """Defaults, then the YAML file, then `a.b=value` overrides from the command line."""
    cfg = copy.deepcopy(DEFAULTS)
    if path:
        cfg = merge(cfg, yaml.safe_load(Path(path).read_text()) or {})
    for item in overrides or []:
        key, value = item.split("=", 1)
        node = cfg
        *parents, leaf = key.split(".")
        for p in parents:
            node = node.setdefault(p, {})
        node[leaf] = yaml.safe_load(value)
    return cfg


# ---------------------------------------------------------------------------
# Device, precision, schedule
# ---------------------------------------------------------------------------

def pick_device(name: str = "auto") -> torch.device:
    if name != "auto":
        return torch.device(name)
    if torch.cuda.is_available():
        return torch.device("cuda", int(os.environ.get("LOCAL_RANK", 0)))
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def pick_precision(name: str, device: torch.device) -> torch.dtype | None:
    """The autocast dtype, or None for plain fp32.

    `auto` picks bf16 on GPUs that support it, fp16 on older CUDA GPUs, and
    fp32 on MPS and CPU, where mixed precision gains little for small models.
    """
    if name == "auto":
        if device.type == "cuda":
            return torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        return None
    return {"fp32": None, "bf16": torch.bfloat16, "fp16": torch.float16}[name]


def lr_at(step: int, base_lr: float, warmup_steps: int, max_steps: int, min_lr_ratio: float = 0.01) -> float:
    """Linear warmup from 0 to `base_lr`, then cosine decay to `min_lr_ratio * base_lr`."""
    if step < warmup_steps:
        return base_lr * (step + 1) / warmup_steps
    progress = min((step - warmup_steps) / max(max_steps - warmup_steps, 1), 1.0)
    return base_lr * (min_lr_ratio + (1 - min_lr_ratio) * 0.5 * (1 + math.cos(math.pi * progress)))


# ---------------------------------------------------------------------------
# Building blocks
# ---------------------------------------------------------------------------

def build_tokenizer(cfg: dict, train_entries: list[dict]):
    t = cfg["tokenizer"]
    if t["type"] == "char":
        if t.get("path") and Path(t["path"]).exists():
            return CharTokenizer.load(t["path"])
        return CharTokenizer.from_texts(e["text"] for e in train_entries)
    if t["type"] == "bpe":
        if t.get("path") and Path(t["path"]).exists():
            return BPETokenizer(t["path"])
        return BPETokenizer.train((e["text"] for e in train_entries), Path(cfg["run_dir"]) / "bpe",
                                  vocab_size=t["vocab_size"])
    raise ValueError(f"unknown tokenizer type {t['type']!r}")


def ctc_loss(log_probs: torch.Tensor, out_lengths: torch.Tensor, tokens: torch.Tensor, token_lengths: torch.Tensor,
             blank: int) -> torch.Tensor:
    """Mean CTC loss per target token. MPS has no CTC kernel, so the loss runs on CPU there
    (gradients still flow back to the MPS tensors)."""
    if log_probs.device.type == "mps":
        log_probs, out_lengths = log_probs.cpu(), out_lengths.cpu()
        tokens, token_lengths = tokens.cpu(), token_lengths.cpu()
    return F.ctc_loss(log_probs.transpose(0, 1), tokens, out_lengths, token_lengths, blank=blank,
                      reduction="mean", zero_infinity=True)


def build_model(model_cfg: dict, vocab_size: int, n_mels: int):
    """A `CTCModel` or a `Transducer` from the `model:` section of a config.

    `decoder: ctc` (default), `rnnt`, or `tdt` (with optional `durations`).
    Transducers also read `pred_dim`, `joint_dim` and `pred_layers`; every
    other key is an encoder override such as `d_model` or `subsampling`.
    """
    m = dict(model_cfg)
    decoder, encoder, size = m.pop("decoder", "ctc"), m.pop("encoder", "conformer"), m.pop("size", "tiny")
    durations = m.pop("durations", None)
    if decoder == "ctc":
        return build_ctc_model(vocab_size, n_mels, encoder, size, **m)
    if decoder in ("rnnt", "tdt"):
        if decoder == "tdt" and durations is None:
            durations = DEFAULT_DURATIONS
        return build_transducer(vocab_size, n_mels, encoder, size, durations if decoder == "tdt" else None, **m)
    raise ValueError(f"unknown decoder {decoder!r}")


def training_loss(model, feats, lengths, tokens, token_lengths, blank: int) -> torch.Tensor:
    """The loss for either model family. Transducers compute their own loss in `forward`."""
    if isinstance(unwrap(model), Transducer):
        return model(feats, lengths, tokens, token_lengths)
    log_probs, out_lens = model(feats, lengths)
    return ctc_loss(log_probs, out_lens, tokens, token_lengths, blank)


def decode_ids(model, feats, lengths, blank: int) -> list[list[int]]:
    """Greedy token ids for a batch, for either model family."""
    if isinstance(model, Transducer):
        return [h.tokens for h in model.greedy_decode(feats, lengths)]
    log_probs, out_lens = model(feats, lengths)
    return greedy_decode(log_probs, out_lens, blank)


@torch.no_grad()
def evaluate(model, loader, tokenizer, device: torch.device, amp_dtype: torch.dtype | None = None,
             max_examples: int = 3) -> dict:
    """Greedy-decode a loader; return loss, WER, CER and a few example transcripts."""
    model.eval()
    refs, hyps, losses = [], [], []
    for batch in loader:
        feats, lens = batch["features"].to(device), batch["feature_lengths"].to(device)
        with torch.autocast(device.type, dtype=amp_dtype, enabled=amp_dtype is not None):
            losses.append(training_loss(model, feats, lens, batch["tokens"].to(device),
                                        batch["token_lengths"].to(device), tokenizer.blank_id).item())
            hyps += [tokenizer.decode(ids) for ids in decode_ids(model, feats, lens, tokenizer.blank_id)]
        refs += batch["texts"]
    model.train()
    words, chars = corpus_counts(refs, hyps, "word"), corpus_counts(refs, hyps, "char")
    return {"val_loss": sum(losses) / max(len(losses), 1), "wer": words.rate, "cer": chars.rate,
            "examples": [{"ref": r, "hyp": h} for r, h in list(zip(refs, hyps))[:max_examples]]}


class MetricsLogger:
    """Appends every record to `metrics.jsonl` and the scalar columns to `metrics.csv`."""

    FIELDS = ["step", "epoch", "split", "loss", "lr", "grad_norm", "val_loss", "wer", "cer", "seconds"]

    def __init__(self, run_dir: Path, enabled: bool = True):
        self.enabled = enabled
        self.jsonl, self.csv = run_dir / "metrics.jsonl", run_dir / "metrics.csv"
        if enabled and not self.csv.exists():
            with self.csv.open("w", newline="") as f:
                csv.writer(f).writerow(self.FIELDS)

    def log(self, record: dict) -> None:
        if not self.enabled:
            return
        with self.jsonl.open("a") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
        with self.csv.open("a", newline="") as f:
            csv.writer(f).writerow([record.get(k, "") for k in self.FIELDS])
        scalars = {k: (round(v, 4) if isinstance(v, float) else v) for k, v in record.items() if k in self.FIELDS}
        print(json.dumps(scalars), flush=True)


def save_checkpoint(path: Path, model, optimizer, scaler, step: int, epoch: int, cfg: dict, tokenizer,
                    best_wer: float) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    torch.save({
        "model": unwrap(model).state_dict(), "optimizer": optimizer.state_dict(),
        "scaler": scaler.state_dict() if scaler else None, "step": step, "epoch": epoch, "config": cfg,
        "tokenizer": tokenizer.to_dict(), "best_wer": best_wer,
    }, tmp)
    tmp.replace(path)


def unwrap(model):
    return model.module if hasattr(model, "module") else model


# ---------------------------------------------------------------------------
# The loop
# ---------------------------------------------------------------------------

def train(cfg: dict) -> dict:
    """Run training as described by `cfg` (see `DEFAULTS`). Returns the last evaluation."""
    world_size = int(os.environ.get("WORLD_SIZE", 1))
    rank = int(os.environ.get("RANK", 0))
    distributed = world_size > 1
    if distributed:
        dist.init_process_group("nccl" if torch.cuda.is_available() else "gloo")
    is_main = rank == 0

    torch.manual_seed(cfg["seed"] + rank)
    random.seed(cfg["seed"] + rank)
    device = pick_device(cfg["device"])
    amp_dtype = pick_precision(cfg["precision"], device)
    run_dir = Path(cfg["run_dir"])
    run_dir.mkdir(parents=True, exist_ok=True)
    ckpt_dir = run_dir / "checkpoints"

    # Resume first, because the checkpoint carries the tokenizer we must keep using.
    resume_path = None
    if cfg["resume"] == "auto" and (ckpt_dir / "last.pt").exists():
        resume_path = ckpt_dir / "last.pt"
    elif cfg["resume"] not in ("auto", "none", None):
        resume_path = Path(cfg["resume"])
    state = torch.load(resume_path, map_location="cpu", weights_only=False) if resume_path else None

    d = cfg["data"]
    feat_cfg = FeatureConfig(**cfg["features"])
    train_entries = read_manifest(d["train_manifest"], d["max_duration"], d["min_duration"])
    val_entries = read_manifest(d["val_manifest"])[: d["val_max_utterances"]] if d.get("val_manifest") else []
    tokenizer = tokenizer_from_dict(state["tokenizer"]) if state else build_tokenizer(cfg, train_entries)
    if is_main and tokenizer.to_dict()["type"] == "char":
        tokenizer.save(run_dir / "tokenizer.json")

    a = cfg["augment"]
    train_ds = ASRDataset(train_entries, tokenizer, feat_cfg, a.get("speed_factors"), a.get("noise_snr_db"),
                          a.get("noise_prob", 0.0))
    sampler = LengthBucketSampler(train_ds.durations(), d["batch_seconds"], d["batch_size"], shuffle=True,
                                  seed=cfg["seed"], num_replicas=world_size, rank=rank)
    loader_kw = dict(collate_fn=collate_batch, num_workers=d["num_workers"],
                     persistent_workers=d["num_workers"] > 0)
    train_loader = DataLoader(train_ds, batch_sampler=sampler, **loader_kw)
    val_loader = None
    if val_entries and is_main:
        val_ds = ASRDataset(val_entries, tokenizer, feat_cfg)
        val_sampler = LengthBucketSampler(val_ds.durations(), d["batch_seconds"], d["batch_size"], shuffle=False)
        val_loader = DataLoader(val_ds, batch_sampler=val_sampler, **loader_kw)

    model = build_model(cfg["model"], tokenizer.vocab_size, feat_cfg.n_mels).to(device)
    o = cfg["optim"]
    decay = [p for p in model.parameters() if p.ndim >= 2]
    no_decay = [p for p in model.parameters() if p.ndim < 2]          # biases and norm scales
    optimizer = torch.optim.AdamW([{"params": decay, "weight_decay": o["weight_decay"]},
                                   {"params": no_decay, "weight_decay": 0.0}], lr=o["lr"], betas=tuple(o["betas"]))
    scaler = torch.amp.GradScaler(device.type) if amp_dtype == torch.float16 else None

    step, epoch, best_wer = 0, 0, float("inf")
    if state:
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        if scaler and state["scaler"]:
            scaler.load_state_dict(state["scaler"])
        step, epoch, best_wer = state["step"], state["epoch"], state["best_wer"]
        if is_main:
            print(f"resumed from {resume_path} at step {step}", flush=True)
    if distributed:
        model = torch.nn.parallel.DistributedDataParallel(model, device_ids=[device.index] if device.type == "cuda" else None)

    logger = MetricsLogger(run_dir, enabled=is_main)
    if is_main:
        (run_dir / "config.yaml").write_text(yaml.safe_dump(cfg, sort_keys=False, allow_unicode=True))
        print(f"device={device} precision={amp_dtype or 'fp32'} params={count_parameters(unwrap(model)):,} "
              f"vocab={tokenizer.vocab_size} train_utts={len(train_entries)} batches/epoch={len(sampler)}", flush=True)

    spec_cfg = SpecAugmentConfig(**a["spec_augment"]) if a.get("spec_augment") else None
    start = time.time()
    result: dict = {}
    model.train()
    while step < o["max_steps"]:
        sampler.set_epoch(epoch)
        for batch in train_loader:
            if step >= o["max_steps"]:
                break
            for group in optimizer.param_groups:
                group["lr"] = lr_at(step, o["lr"], o["warmup_steps"], o["max_steps"], o["min_lr_ratio"])
            feats, lens = batch["features"], batch["feature_lengths"]
            if spec_cfg:
                feats = spec_augment(feats, lens, spec_cfg)
            feats, lens = feats.to(device, non_blocking=True), lens.to(device)

            with torch.autocast(device.type, dtype=amp_dtype, enabled=amp_dtype is not None):
                loss = training_loss(model, feats, lens, batch["tokens"].to(device), batch["token_lengths"].to(device),
                                     tokenizer.blank_id)

            optimizer.zero_grad(set_to_none=True)
            if scaler:
                scaler.scale(loss).backward()
                scaler.unscale_(optimizer)
            else:
                loss.backward()
            grad_norm = torch.nn.utils.clip_grad_norm_(model.parameters(), o["grad_clip"])
            if scaler:
                scaler.step(optimizer)
                scaler.update()
            else:
                optimizer.step()
            step += 1

            if step % cfg["log_every"] == 0 or step == 1:
                logger.log({"step": step, "epoch": epoch, "split": "train", "loss": loss.item(),
                            "lr": optimizer.param_groups[0]["lr"], "grad_norm": float(grad_norm),
                            "seconds": round(time.time() - start, 1)})
            if is_main and val_loader and (step % cfg["eval_every"] == 0 or step == o["max_steps"]):
                result = evaluate(unwrap(model), val_loader, tokenizer, device, amp_dtype)
                logger.log({"step": step, "epoch": epoch, "split": "val", "seconds": round(time.time() - start, 1),
                            **result})
                if result["wer"] < best_wer:
                    best_wer = result["wer"]
                    save_checkpoint(ckpt_dir / "best.pt", model, optimizer, scaler, step, epoch, cfg, tokenizer, best_wer)
            if is_main and (step % cfg["save_every"] == 0 or step == o["max_steps"]):
                save_checkpoint(ckpt_dir / "last.pt", model, optimizer, scaler, step, epoch, cfg, tokenizer, best_wer)
        epoch += 1

    if distributed:
        dist.destroy_process_group()
    return result


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Train an sfs CTC model.")
    parser.add_argument("--config", required=True, help="YAML config (see sfs.train.DEFAULTS for every field)")
    parser.add_argument("overrides", nargs="*", help="dotted overrides, e.g. optim.max_steps=200")
    args = parser.parse_args(argv)
    train(load_config(args.config, args.overrides))


if __name__ == "__main__":
    main()

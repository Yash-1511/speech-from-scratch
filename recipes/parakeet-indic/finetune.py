"""Fine-tune Parakeet v3 on Indian languages with an extended tokenizer (sfs-indic).

    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/finetune.py \
        --config recipes/parakeet-indic/finetune.yaml [key=value ...]

What it does, in order:

1. Load Parakeet v3 (a pretrained name or a .nemo file).
2. Swap in the extended tokenizer from extend_tokenizer.py with NeMo's
   `change_vocabulary`, which rebuilds the decoder and joint from scratch.
3. Copy every weight Parakeet had back in: the prediction network and the
   joint's hidden layers whole, and the 8,192 old token rows, the blank row
   and the 5 duration rows into their new positions. Only the rows for the
   new Indic pieces start untrained.
4. Put the TDT loss back. In NeMo 3.0.0, `change_vocabulary` on a BPE
   transducer rebuilds the loss as plain RNN-T (rnnt_bpe_models.py), which
   is wrong for Parakeet's TDT head. Neither of NeMo's TDT losses runs on a
   CPU; `loss_name: tdt_pytorch` on a machine without CUDA uses the copy in
   cpu_tdt_loss.py, for the laptop smoke test only.
5. Train: encoder frozen for `freeze_encoder_steps`, then everything, with
   the encoder at its own lower learning rate (`optim_param_groups`).
6. Save `<run_dir>/sfs-indic.nemo`.

`--check-surgery AUDIO` transcribes one clip before and after steps 2–4 and
fails if the text changes: the old languages must come through the surgery
untouched.
"""

from __future__ import annotations

import argparse
import copy
from pathlib import Path

import lightning.pytorch as pl
import torch
from omegaconf import OmegaConf, open_dict

import nemo.collections.asr as nemo_asr
from nemo.collections.asr.losses.rnnt import RNNTLoss
from nemo.utils.exp_manager import exp_manager


def load_base(name: str):
    if name.endswith(".nemo"):
        return nemo_asr.models.ASRModel.restore_from(name, map_location="cpu")
    return nemo_asr.models.ASRModel.from_pretrained(name, map_location="cpu")


def extend_vocabulary(model, tokenizer_dir: str, loss_name: str | None = None) -> dict:
    old_vocab = model.tokenizer.vocab_size
    old_decoder = copy.deepcopy(model.decoder.state_dict())
    old_joint = copy.deepcopy(model.joint.state_dict())

    model.change_vocabulary(new_tokenizer_dir=tokenizer_dir, new_tokenizer_type="bpe")
    new_vocab = model.tokenizer.vocab_size
    extra = model.joint.num_extra_outputs

    # Same layout before and after: [tokens..., blank, durations...]
    def remap_rows(old: torch.Tensor, new: torch.Tensor) -> torch.Tensor:
        out = new.clone()
        out[:old_vocab] = old[:old_vocab]
        out[new_vocab:] = old[old_vocab:]
        return out

    dec = model.decoder.state_dict()
    for k, v in old_decoder.items():
        if k == "prediction.embed.weight":
            dec[k] = remap_rows(v, dec[k])
        else:
            dec[k] = v
    model.decoder.load_state_dict(dec)

    joint = model.joint.state_dict()
    out_w, out_b = "joint_net.2.weight", "joint_net.2.bias"
    for k, v in old_joint.items():
        if k in (out_w, out_b):
            joint[k] = remap_rows(v, joint[k])
        elif k in joint:
            joint[k] = v
    # New token rows start as copies of <unk>, a token Parakeet learned not to
    # emit, pushed a little lower. A constant logit (zero weights plus a bias)
    # does not work: at some frames it beats every real token, and the old
    # languages decode as a string of new pieces.
    unk = model.tokenizer.tokenizer.unk_id()
    joint[out_w][old_vocab:new_vocab] = old_joint[out_w][unk]
    joint[out_b][old_vocab:new_vocab] = old_joint[out_b][unk] - 2.0
    model.joint.load_state_dict(joint)

    # change_vocabulary rebuilt the loss as plain RNN-T; restore what __init__ builds.
    # `loss_name` swaps the CUDA-only numba TDT loss for NeMo's pure-PyTorch one on CPU.
    ckpt_loss, loss_kwargs = model.extract_rnnt_loss_cfg(model.cfg.get("loss", None))
    loss_name = loss_name or ckpt_loss
    num_classes = model.joint.num_classes_with_blank - 1
    if loss_name in ("tdt", "tdt_pytorch"):
        num_classes -= extra
    model.loss = RNNTLoss(num_classes=num_classes, loss_name=loss_name, loss_kwargs=loss_kwargs,
                          reduction=model.cfg.get("rnnt_reduction", "mean_batch"))
    if loss_name == "tdt_pytorch" and not torch.cuda.is_available():
        from cpu_tdt_loss import make_device_agnostic

        make_device_agnostic(model.loss)
    if model.joint.fuse_loss_wer:
        model.joint.set_loss(model.loss)
    return {"old_vocab": old_vocab, "new_vocab": new_vocab, "added": new_vocab - old_vocab,
            "loss": type(model.loss._loss).__name__}


class UnfreezeEncoder(pl.Callback):
    """Keep the encoder frozen (weights and dropout/batch-norm in eval mode) for the first N steps."""

    def __init__(self, steps: int):
        self.steps = steps

    def on_train_batch_start(self, trainer, pl_module, batch, batch_idx):
        # Lightning puts the whole model in train mode at the start of fit and
        # after each validation, so the freeze is re-applied every step.
        if trainer.global_step < self.steps:
            pl_module.encoder.freeze()
        elif not next(pl_module.encoder.parameters()).requires_grad:
            pl_module.encoder.unfreeze()


def transcribe_one(model, audio: str) -> str:
    model.eval()
    return model.transcribe([audio], batch_size=1, verbose=False)[0].text


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--config", type=Path, action="append", required=True,
                   help="YAML config; repeat to layer one file over another")
    p.add_argument("--check-surgery", metavar="AUDIO", help="transcribe this clip before and after the vocabulary swap")
    p.add_argument("overrides", nargs="*", help="key=value overrides")
    args = p.parse_args()

    cfg = OmegaConf.merge(*[OmegaConf.load(c) for c in args.config], OmegaConf.from_dotlist(args.overrides))
    pl.seed_everything(cfg.seed)

    model = load_base(cfg.base_model)
    before = transcribe_one(model, args.check_surgery) if args.check_surgery else None
    info = extend_vocabulary(model, cfg.tokenizer_dir, cfg.get("loss_name"))
    print(f"vocabulary {info['old_vocab']} -> {info['new_vocab']} (+{info['added']} pieces), loss {info['loss']}")
    if args.check_surgery:
        after = transcribe_one(model, args.check_surgery)
        print(f"before surgery: {before}\nafter surgery:  {after}")
        if before != after:
            raise SystemExit("The vocabulary swap changed the transcript of an old-language clip.")

    trainer = pl.Trainer(**OmegaConf.to_container(cfg.trainer, resolve=True),
                         callbacks=[UnfreezeEncoder(cfg.freeze_encoder_steps)])
    exp_manager(trainer, cfg.get("exp_manager"))
    model.set_trainer(trainer)

    # configure_optimizers reads model.cfg.optim, and the lhotse loaders shard by
    # the trainer's rank, so both are set after the trainer exists.
    with open_dict(model.cfg):
        model.cfg.train_ds = cfg.train_ds
        model.cfg.validation_ds = cfg.validation_ds
        model.cfg.optim = cfg.optim
        model.cfg.optim_param_groups = cfg.optim_param_groups
    model.setup_training_data(cfg.train_ds)
    model.setup_validation_data(cfg.validation_ds)
    trainer.fit(model)

    out = Path(cfg.run_dir) / "sfs-indic.nemo"
    out.parent.mkdir(parents=True, exist_ok=True)
    model.save_to(str(out))
    print(f"saved {out}")


if __name__ == "__main__":
    main()

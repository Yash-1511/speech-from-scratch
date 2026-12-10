"""A CPU-capable TDT loss for the laptop smoke test only.

NeMo 3.0.0 has two TDT losses and neither runs on a CPU:
- `tdt` (TDTLossNumba) raises "TDT is not yet implemented for non CUDA computation";
- `tdt_pytorch` (TDTLossPytorch) is plain PyTorch but allocates its lattice
  with `.cuda()` (nemo/collections/asr/losses/rnnt_pytorch.py, compute_forward_prob).
  It also fills that lattice one element at a time in place, which makes the
  backward pass far too slow for even one step on real clips.

DeviceAgnosticTDTLoss keeps TDTLossPytorch's forward() (log-softmax, sigma,
reduction) and replaces only compute_forward_prob with the same recursion,
Equation 7 of the TDT paper (arXiv 2304.06795), computed one frame at a time
and vectorised over the batch and label positions:

    alpha(t, u) = logsumexp over durations d of
        alpha(t-d, u)   + blank(t-d, u)     + dur(t-d, u, d)      for d > 0
        alpha(t-d, u-1) + label(t-d, u-1)   + dur(t-d, u-1, d)    for d >= 0

`python cpu_tdt_loss.py` checks it against NeMo's reference on random inputs.
Training on a GPU uses NeMo's CUDA kernel, not this.
"""

from __future__ import annotations

import torch
from nemo.collections.asr.losses.rnnt_pytorch import TDTLossPytorch

NEG = -1000.0  # NeMo's reference uses the same stand-in for log(0)


class DeviceAgnosticTDTLoss(TDTLossPytorch):
    def compute_forward_prob(self, acts, duration_acts, labels, act_lens, label_lens):
        B, T, U1, _ = acts.shape
        neg = acts.new_full((B, 1), NEG)
        blank = acts[..., self.blank]                                           # B, T, U+1
        label = acts[:, :, :-1, :].gather(3, labels[:, None, :, None].expand(B, T, U1 - 1, 1)).squeeze(-1)  # B, T, U
        zero_dur = self.durations.index(0) if 0 in self.durations else None

        rows: list[torch.Tensor] = []
        for t in range(T):
            if t == 0:
                base = torch.cat([acts.new_zeros(B, 1), acts.new_full((B, U1 - 1), NEG)], 1)
            else:
                terms = []
                for n, d in enumerate(self.durations):
                    if d == 0 or t - d < 0:
                        continue
                    prev = rows[t - d]
                    terms.append(prev + blank[:, t - d] + duration_acts[:, t - d, :, n])
                    terms.append(torch.cat([neg, prev[:, :-1] + label[:, t - d] + duration_acts[:, t - d, :-1, n]], 1))
                base = torch.logsumexp(torch.stack(terms), 0)
            if zero_dur is None:
                rows.append(base)
                continue
            # duration-0 label emissions stay in the same frame, so scan along u
            cols = [base[:, 0]]
            for u in range(1, U1):
                cols.append(torch.logaddexp(base[:, u], cols[-1] + label[:, t, u - 1] + duration_acts[:, t, u - 1, zero_dur]))
            rows.append(torch.stack(cols, 1))
        log_alpha = torch.stack(rows, 1)                                        # B, T, U+1

        log_probs = []
        for b in range(B):
            tb, ub = int(act_lens[b]), int(label_lens[b])
            ends = [log_alpha[b, tb - d, ub] + blank[b, tb - d, ub] + duration_acts[b, tb - d, ub, n]
                    for n, d in enumerate(self.durations) if d > 0 and tb - d >= 0]
            log_probs.append(torch.logsumexp(torch.stack(ends), 0))
        return torch.stack(log_probs), log_alpha


def make_device_agnostic(rnnt_loss) -> None:
    """Point an RNNTLoss built with loss_name='tdt_pytorch' at the CPU-capable version."""
    assert isinstance(rnnt_loss._loss, TDTLossPytorch), type(rnnt_loss._loss)
    rnnt_loss._loss.__class__ = DeviceAgnosticTDTLoss


if __name__ == "__main__":
    # NeMo's reference recursion, run on CPU by allocating its lattice on the inputs' device.
    class Reference(TDTLossPytorch):
        def compute_forward_prob(self, acts, duration_acts, labels, act_lens, label_lens):
            real_cuda = torch.Tensor.cuda
            torch.Tensor.cuda = lambda self, *a, **k: self
            try:
                return super().compute_forward_prob(acts, duration_acts, labels, act_lens, label_lens)
            finally:
                torch.Tensor.cuda = real_cuda

    torch.manual_seed(0)
    B, T, U, V, durations = 2, 7, 3, 6, [0, 1, 2, 3, 4]
    acts = torch.randn(B, T, U + 1, V + 1 + len(durations), dtype=torch.float64)
    labels = torch.randint(0, V, (B, U))
    act_lens, label_lens = torch.tensor([7, 5]), torch.tensor([3, 2])
    results = []
    for cls in (Reference, DeviceAgnosticTDTLoss):
        x = acts.clone().requires_grad_()
        loss = cls(blank=V, durations=durations, reduction="sum", sigma=0.02)(
            acts=x, labels=labels, act_lens=act_lens, label_lens=label_lens)
        loss.backward()
        results.append((loss.detach(), x.grad))
    (l_ref, g_ref), (l_new, g_new) = results
    print(f"reference loss {l_ref.item():.10f}, vectorised {l_new.item():.10f}, "
          f"max gradient difference {(g_ref - g_new).abs().max().item():.2e}")
    # The reference keeps its lattice in float32 (torch.zeros' default), so agree to float32 precision.
    assert torch.allclose(l_ref, l_new, atol=1e-5) and torch.allclose(g_ref, g_new, atol=1e-5)
    print("match")

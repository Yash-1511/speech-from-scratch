#!/usr/bin/env bash
# Set up Speech From Scratch on a RunPod pod. Run it once per pod start:
#
#   bash /workspace/speech-to-text/runpod/setup.sh            # sfs only (sfs-tiny)
#   bash /workspace/speech-to-text/runpod/setup.sh --nemo     # also the NeMo env for recipes/parakeet-indic
#
# Everything that is slow to rebuild lives on the network volume at /workspace:
# the repo, the uv cache, both virtual environments, the datasets and the runs.
# The container disk is wiped on every stop, so only uv itself is reinstalled
# there, which takes a few seconds.
#
# The first run clones the repo. Set SFS_REPO_URL if you use a fork:
#   SFS_REPO_URL=https://github.com/<you>/speech-to-text bash setup.sh
set -euo pipefail

WORKSPACE="${WORKSPACE:-/workspace}"
REPO_DIR="${SFS_REPO_DIR:-$WORKSPACE/speech-to-text}"
REPO_URL="${SFS_REPO_URL:-}"
WITH_NEMO=0
for arg in "$@"; do
  case "$arg" in
    --nemo) WITH_NEMO=1 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

# Copy rather than hardlink out of the cache, so uv works the same whether
# or not the cache and the venv end up on the same filesystem.
export UV_CACHE_DIR="$WORKSPACE/.uv-cache"
export UV_LINK_MODE=copy
export HF_HOME="$WORKSPACE/.hf-cache"
# uv run would otherwise re-sync without --extra cu128 and replace the CUDA 12.8 torch.
export UV_NO_SYNC=1

if ! command -v uv >/dev/null 2>&1; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$PATH"
fi

if [ ! -d "$REPO_DIR/.git" ]; then
  if [ -z "$REPO_URL" ]; then
    echo "No repo at $REPO_DIR. Set SFS_REPO_URL to clone it, or copy the repo there first." >&2
    exit 1
  fi
  git clone "$REPO_URL" "$REPO_DIR"
fi

cd "$REPO_DIR"
# cu128: torch from PyTorch's CUDA 12.8 index, the CUDA version of RunPod's PyTorch image.
uv sync --extra cu128 --extra data
uv run python -c "import torch, sfs; print('sfs ok; torch', torch.__version__, '| cuda', torch.cuda.is_available(), '|', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'no GPU')"

if [ "$WITH_NEMO" = 1 ]; then
  # NeMo is heavy (about 170 packages), so it has its own environment inside
  # the recipe folder and never touches the root sfs package.
  uv sync --project recipes/parakeet-indic
  uv run --project recipes/parakeet-indic python -c "import nemo, torch; print('nemo', nemo.__version__, '| cuda', torch.cuda.is_available())"
fi

# Make the cache settings stick for interactive shells on this pod.
grep -q UV_CACHE_DIR ~/.bashrc 2>/dev/null || cat >> ~/.bashrc <<EOF
export PATH="\$HOME/.local/bin:\$PATH"
export UV_CACHE_DIR="$UV_CACHE_DIR"
export UV_LINK_MODE=copy
export HF_HOME="$HF_HOME"
export UV_NO_SYNC=1
cd "$REPO_DIR"
EOF

nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv 2>/dev/null || true
echo "Ready. cd $REPO_DIR"

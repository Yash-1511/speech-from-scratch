#!/usr/bin/env bash
# Get datasets onto a RunPod network volume, and results back off it.
#
# Two ways in, one way out:
#
#   1. Download on a pod, straight from the source (recommended).
#      Run this ON a pod that has the network volume at /workspace, after
#      runpod/setup.sh. A CPU pod is enough and costs less than a GPU pod
#      (CPU pods can mount network volumes); the data centre's connection is
#      usually much faster than your home upload.
#
#        bash runpod/sync_data.sh librispeech               # sfs-tiny: 7.07 GB download
#        bash runpod/sync_data.sh fleurs hi_in ta_in         # FLEURS configs
#        bash runpod/sync_data.sh indic [prepare_data.py args]   # sfs-indic (needs --nemo setup and an HF login)
#        bash runpod/sync_data.sh indic --langs hi --max-utterances 2000
#
#   2. Upload from your computer through RunPod's S3-compatible API.
#      Only some data centres have it; create the volume in one of them.
#      Needs the AWS CLI and an S3 API key from the RunPod console
#      (Settings > S3 API Keys), exported as AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.
#
#        bash runpod/sync_data.sh upload <volume_id> <data_centre> data/processed speech-to-text/data/processed
#
#   3. Pull results back (checkpoints, metrics) the same way:
#
#        bash runpod/sync_data.sh download <volume_id> <data_centre> speech-to-text/runs/tiny-ctc runs/tiny-ctc
#
# Paths on the volume in modes 2 and 3 are relative to the volume root, which
# a pod sees as /workspace.
set -euo pipefail

mode="${1:-}"
shift || true

s3_endpoint() {
  # EU-RO-1 -> https://s3api-eu-ro-1.runpod.io/  (RunPod docs, checked 2026-12-10)
  echo "https://s3api-$(echo "$1" | tr '[:upper:]' '[:lower:]').runpod.io/"
}

need_repo() {
  REPO_DIR="${SFS_REPO_DIR:-/workspace/speech-to-text}"
  if [ ! -f "$REPO_DIR/pyproject.toml" ]; then
    echo "No repo at $REPO_DIR. Run runpod/setup.sh first." >&2
    exit 1
  fi
  cd "$REPO_DIR"
  export UV_CACHE_DIR="${UV_CACHE_DIR:-/workspace/.uv-cache}" UV_LINK_MODE=copy HF_HOME="${HF_HOME:-/workspace/.hf-cache}"
}

case "$mode" in
  librispeech)
    need_repo
    uv run python data/scripts/librispeech.py --subsets train-clean-100 dev-clean test-clean "$@"
    ;;
  fleurs)
    need_repo
    [ $# -gt 0 ] || { echo "usage: sync_data.sh fleurs <config> [<config> ...]   e.g. hi_in" >&2; exit 2; }
    for cfg in "$@"; do
      uv run python data/scripts/fleurs.py --config "$cfg"
    done
    ;;
  indic)
    need_repo
    if ! uv run --project recipes/parakeet-indic python -c "from huggingface_hub import whoami; whoami()" >/dev/null 2>&1; then
      echo "Not logged in to Hugging Face. IndicVoices, Shrutilipi and Kathbath are gated:" >&2
      echo "accept their terms on huggingface.co, then run: uv run --project recipes/parakeet-indic hf auth login" >&2
      exit 1
    fi
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py "$@"
    ;;
  upload|download)
    [ $# -eq 4 ] || { echo "usage: sync_data.sh $mode <volume_id> <data_centre> <from> <to>" >&2; exit 2; }
    volume="$1" dc="$2" from="$3" to="$4"
    command -v aws >/dev/null || { echo "Install the AWS CLI first (https://aws.amazon.com/cli/)." >&2; exit 1; }
    if [ "$mode" = upload ]; then
      src="$from" dst="s3://$volume/$to"
    else
      src="s3://$volume/$from" dst="$to"
    fi
    aws s3 sync --region "$dc" --endpoint-url "$(s3_endpoint "$dc")" "$src" "$dst"
    ;;
  *)
    sed -n '2,32p' "$0"
    exit 2
    ;;
esac

# Optional: a prebuilt image with sfs (and, with --build-arg WITH_NEMO=1, NeMo)
# already installed, so a pod skips setup.sh's install step.
#
# You do not need this to follow the course. The default path is RunPod's own
# PyTorch template plus runpod/setup.sh, which keeps the environment on the
# network volume. Build this only if you start many short-lived pods.
#
#   docker build -f runpod/Dockerfile -t <you>/sfs:latest .
#   docker build -f runpod/Dockerfile --build-arg WITH_NEMO=1 -t <you>/sfs:nemo .
#   docker push <you>/sfs:latest
#   python runpod/launch.py --image <you>/sfs:latest ...
#
# Build context is the repo root.
FROM runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404

ARG WITH_NEMO=0
ENV UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/sfs-venv \
    UV_NO_SYNC=1 \
    PATH="/root/.local/bin:${PATH}"

RUN curl -LsSf https://astral.sh/uv/install.sh | sh

WORKDIR /opt/speech-to-text
COPY pyproject.toml uv.lock ./
COPY sfs ./sfs
COPY data/scripts ./data/scripts
COPY recipes ./recipes
RUN uv sync --frozen --extra cu128 --extra data --no-dev

# The NeMo env goes to its own path so it never mixes with sfs.
RUN if [ "$WITH_NEMO" = "1" ]; then \
      UV_PROJECT_ENVIRONMENT=/opt/nemo-venv uv sync --project recipes/parakeet-indic --frozen; \
    fi

# RunPod's base image starts SSH and Jupyter from its own entrypoint; keep it.

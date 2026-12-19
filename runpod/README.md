# RunPod from zero

How to rent a GPU, train a course model on it, get the weights back and stop paying. Lesson m09-l02 follows this page. You need a credit card and about 30 minutes for the first setup.

> **Prices on this page were read from https://www.runpod.io/pricing on 2026-12-10** (the page said "Updated December 3, 2026"), via `docs/research/compute.md`. They change. Check the pricing page before you start.

| File | What it does |
|---|---|
| `setup.sh` | Run once per pod start: installs uv, clones the repo onto the volume, `uv sync --extra cu128 --extra data`; `--nemo` adds the NeMo environment for `recipes/parakeet-indic` |
| `launch.py` | Creates, lists, stops and terminates pods through the RunPod API. `--dry-run` prints the request and sends nothing |
| `sync_data.sh` | Downloads datasets onto the network volume, or moves files to and from it from your computer |
| `Dockerfile` | Optional prebuilt image with everything installed. Not needed for the course |

## 1. The words you need

- **Pod**: a rented computer with a GPU, running a Docker container you choose. You pay per second while it runs.
- **Container disk**: the pod's own disk. **It is wiped every time the pod stops.** Never keep anything there.
- **Network volume**: a disk that lives in one RunPod data centre and outlives any pod. You attach it to a pod, and it appears at `/workspace`. Keep the repo, the data and your checkpoints here.
- **Secure Cloud / Community Cloud**: Secure runs in RunPod's own data centres. Community runs on machines that other people supply and costs less. Community pods aren't guaranteed a public IP, so direct SSH may not work on them (RunPod's docs).
- **Stop / terminate**: *stop* releases the GPU and stops GPU billing but keeps the pod's settings; *terminate* deletes the pod. A network volume survives both.

## 2. What it costs

GPU prices per hour (on-demand, billed per second; RunPod has no spot instances):

| GPU | VRAM | Community | Secure | Good for |
|---|---|---|---|---|
| RTX 4090 | 24 GB | $0.34 | $0.89 | `sfs-tiny` |
| L40S | 48 GB | $0.79 | $1.09 | |
| A100 PCIe 80GB | 80 GB | $1.19 | $2.09 | |
| A100 SXM 80GB | 80 GB | $1.39 | $2.19 | `sfs-indic`, `sfs-multilingual` |
| H100 PCIe | 80 GB | $1.99 | $2.89 | |
| H100 SXM | 80 GB | $2.69 | $4.39 | |

Storage per month:

| Kind | Price |
|---|---|
| Network volume, standard | $0.07/GB under 1 TB; $0.05/GB over 1 TB |
| Network volume, high-performance | $0.14/GB |
| Pod volume disk | $0.10/GB while running; $0.20/GB while stopped |

What the course's runs are estimated to cost (estimates, with the arithmetic in each recipe):

| Run | GPU | Estimated GPU cost | Where the arithmetic is |
|---|---|---|---|
| `sfs-tiny`, full train-clean-100 | 1 × RTX 4090 | $1.51–$6.04 Community, $3.96–$15.82 Secure | `recipes/tiny-ctc/README.md` |
| `sfs-indic` | A100 80GB | $50–$1,341 Community, $79–$2,113 Secure | `recipes/parakeet-indic/README.md` |
| `sfs-multilingual` | A100 80GB | $2.0k–$35k depending on scale | `recipes/multilingual/README.md` |

A 30 GB network volume, enough for `sfs-tiny`, costs 30 × $0.07 = **$2.10 a month**.

## 3. One-time setup

### Account and credit

1. Sign up at https://www.runpod.io.
2. Open **Billing** in the console (https://www.console.runpod.io/user/billing) and add credit. RunPod is prepaid: you add a balance and usage is deducted from it every few minutes.
3. **Add only what you plan to spend, and leave auto-pay off while you learn.** When your balance reaches $0, RunPod stops every running pod. Pods with a network volume keep the volume's data; pods without one are terminated and their data is gone. That makes a small balance a hard spending cap, as long as your work lives on a network volume.
4. Turn on low-balance notifications on the same page.

RunPod also applies a default spend limit of $80 an hour across all your resources.

### An SSH key

SSH gives you a terminal on the pod. If you don't have a key yet:

```bash
ssh-keygen -t ed25519 -C "runpod"        # press Enter to accept the defaults
cat ~/.ssh/id_ed25519.pub                # copy this line
```

Paste that line into the **SSH Public Keys** field of your account settings (https://console.runpod.io/user/settings), or run `runpodctl ssh add-key --key-file ~/.ssh/id_ed25519.pub`. Pods created afterwards accept that key.

You can skip SSH and use the browser instead: every RunPod PyTorch pod can run JupyterLab, which gives you a terminal and a file browser.

### An API key (only for `launch.py`)

Create one in the **API Keys** section of the same settings page. Treat it like a password. Put it in your shell, never in a file in this repo:

```bash
export RUNPOD_API_KEY=...
```

### A network volume

**Storage → New Network Volume**. Pick:

- **A data centre that has the GPU you want.** A volume can only attach to pods in its own data centre, so this choice decides which GPUs you can use with it.
- If you want to upload from your computer (`sync_data.sh upload`), one of the data centres that has RunPod's S3-compatible API (for example EU-RO-1, US-KS-2, US-CA-2; the full list is in RunPod's storage docs).
- **Size:** 30 GB for `sfs-tiny`. For `sfs-indic`, size it from the slice you download (see its README); the full Indian-language data is several TB.

Write down the volume's id and data centre.

## 4. Start a pod

### From the console

**Pods → Deploy**. Choose the GPU, attach your network volume, and pick the template **RunPod PyTorch** with the image `runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404` (CUDA 12.8, PyTorch 2.9.1). Tick **SSH** and **Jupyter**. Deploy.

### From the command line

```bash
# Look first: prints the exact request and the estimated hourly cost. Needs no key.
python runpod/launch.py create --gpu 4090 --cloud COMMUNITY \
    --volume-id <volume_id> --data-center <data_centre> --jupyter --max-hours 12 --dry-run

# Then for real
python runpod/launch.py create --gpu 4090 --cloud COMMUNITY \
    --volume-id <volume_id> --data-center <data_centre> --jupyter --max-hours 12
```

`--max-hours` sets the pod's automatic stop time, so a forgotten pod stops itself. Always use it. `launch.py gpus` lists the exact GPU ids RunPod accepts, with availability; the aliases (`4090`, `a100-sxm`, `h100-sxm`...) are in `launch.py`. The `--dry-run` output also prints the same pod as a `runpodctl pod create` command, if you prefer RunPod's CLI.

## 5. Connect and set up

**SSH.** The pod's **Connect** tab shows two commands:
- `ssh <id>@ssh.runpod.io`, through RunPod's proxy. Works everywhere, but gives a shell only: no `scp` or `rsync`.
- A direct `ssh root@<ip> -p <port>`, which supports file copies. It needs the pod's port 22 published and a public IP (not guaranteed on Community Cloud).

**Jupyter.** Click **Connect → Jupyter Lab** and open a terminal.

Then, on the pod:

```bash
SFS_REPO_URL=https://github.com/Yash-1511/speech-from-scratch bash -c "$(curl -fsSL https://raw.githubusercontent.com/Yash-1511/speech-from-scratch/main/runpod/setup.sh)"
# or, once the repo is on the volume:
bash /workspace/speech-to-text/runpod/setup.sh            # sfs-tiny
bash /workspace/speech-to-text/runpod/setup.sh --nemo     # sfs-indic
```

The first run downloads PyTorch and friends into `/workspace`, so later pod starts are quick. It ends by printing the GPU name, to show that CUDA works.

`setup.sh` installs the `cu128` extra, which takes torch from PyTorch's CUDA 12.8 index to match the image. It also sets `UV_NO_SYNC=1`, so `uv run` uses that environment as it is instead of re-syncing without the extra and swapping torch for PyPI's build. If you run `uv sync` yourself on a pod, keep `--extra cu128`: `--extra cpu` installs a build with no GPU support.

## 6. Get the data on

Download straight to the volume from the pod; it is faster than uploading from home.

```bash
cd /workspace/speech-to-text
bash runpod/sync_data.sh librispeech        # sfs-tiny: train-clean-100, dev-clean, test-clean
```

Downloading doesn't need a GPU. To avoid paying GPU prices for it, do this step on a CPU pod attached to the same volume, stop it, then start the GPU pod.

## 7. Train

Use `tmux` so training survives a dropped connection:

```bash
tmux new -s train
uv run sfs-train --config recipes/tiny-ctc/config.yaml
# detach: Ctrl-b then d.  Reattach later: tmux attach -t train
```

Watch it from another terminal with `tail -f runs/tiny-ctc/metrics.csv`, and the GPU with `nvidia-smi`. The recipe writes `runs/` on the volume and resumes from the last checkpoint if the pod stops.

## 8. Get the weights back

- **Direct SSH:** `scp -P <port> root@<ip>:/workspace/speech-to-text/runs/tiny-ctc/checkpoints/best.pt .`
- **runpodctl:** on the pod run `runpodctl send runs/tiny-ctc/checkpoints/best.pt`; it prints a `runpodctl receive <code>` command to run on your computer.
- **S3 API:** `bash runpod/sync_data.sh download <volume_id> <data_centre> speech-to-text/runs/tiny-ctc runs/tiny-ctc`
- **Jupyter:** right-click the file → Download.

## 9. Stop paying

| You want to | Do this | GPU billing | What you keep |
|---|---|---|---|
| Pause until tomorrow | **Stop** the pod (console, or `launch.py stop <id>`) | Stops | Network volume; pod settings. Container disk is wiped |
| Finish with the pod | **Terminate** it (`launch.py terminate <id>`) | Stops | Network volume only |
| Finish with the course run | Copy your weights off, then **delete the network volume** in **Storage** | — | Nothing on RunPod |

- A stopped pod with a network volume costs only the volume's storage.
- A stopped pod with a *pod volume disk* (no network volume) is billed $0.20/GB/month for that disk until you terminate it.
- Check the console's **Pods** page before you walk away. `python runpod/launch.py list` shows every pod and its `stopAt` time.

## 10. Checklist before you leave a pod running

- [ ] Your work is under `/workspace` (the network volume), not anywhere else.
- [ ] The pod has a stop time (`--max-hours`, or set one in the console).
- [ ] Training runs inside `tmux`.
- [ ] Your balance covers the run, and auto-pay is off unless you mean it.

## Sources

- RunPod pricing, read 2026-12-10: https://www.runpod.io/pricing (via `docs/research/compute.md`)
- RunPod docs, read 2026-12-10: Pods (manage, pricing, stop vs terminate), Storage (network volumes, S3-compatible API), Billing (balance, auto-pay, spend limit), runpodctl, and the API v2 reference: https://docs.runpod.io

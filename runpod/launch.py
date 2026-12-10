"""Create, list, stop and terminate RunPod pods for Speech From Scratch.

Uses the RunPod REST API v2 (https://api.runpod.io/v2, checked 2026-12-10)
with nothing but the standard library. The key comes from RUNPOD_API_KEY.
Every command takes --dry-run, which prints the HTTP request and sends nothing,
so you can read exactly what will be created before you pay for it.

    # see the request for an RTX 4090 pod on a network volume, without a key
    python runpod/launch.py create --gpu 4090 --volume-id <vol_id> --data-center <dc> --max-hours 12 --dry-run

    # create it for real (billing starts as soon as the pod is running)
    export RUNPOD_API_KEY=...
    python runpod/launch.py create --gpu 4090 --volume-id <vol_id> --data-center <dc> --max-hours 12

    python runpod/launch.py list
    python runpod/launch.py stop <pod_id>        # GPU billing stops; network volume is kept
    python runpod/launch.py terminate <pod_id>   # pod deleted; network volume is kept
    python runpod/launch.py gpus                 # exact GPU ids and live availability

--max-hours sets the pod's `stopAt`, so RunPod stops it for you even if you
forget. Use it every time.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shlex
import sys
import urllib.error
import urllib.request

API = "https://api.runpod.io"

DEFAULT_IMAGE = "runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404"

# alias -> (RunPod GPU id, Community $/h, Secure $/h).
# Prices: docs/research/compute.md, from runpod.io/pricing "Updated December 3, 2026",
# read 2026-12-10. Re-check before quoting. The ids for 4090, A100 PCIe, H100 PCIe
# and H100 SXM appear in RunPod's API docs; the others follow the same naming and
# should be checked with `launch.py gpus` before first use.
GPUS = {
    "4090": ("NVIDIA GeForce RTX 4090", 0.34, 0.89),
    "l40s": ("NVIDIA L40S", 0.79, 1.09),
    "a100-pcie": ("NVIDIA A100 80GB PCIe", 1.19, 2.09),
    "a100-sxm": ("NVIDIA A100-SXM4-80GB", 1.39, 2.19),
    "h100-pcie": ("NVIDIA H100 PCIe", 1.99, 2.89),
    "h100-sxm": ("NVIDIA H100 80GB HBM3", 2.69, 4.39),
    "h100-nvl": ("NVIDIA H100 NVL", 2.59, 3.19),
}
PRICES_CHECKED = "2026-12-10"


def gpu_id(name: str) -> str:
    return GPUS[name][0] if name in GPUS else name


def hourly_price(name: str, cloud: str) -> float | None:
    if name not in GPUS:
        return None
    return GPUS[name][1] if cloud == "COMMUNITY" else GPUS[name][2]


def request(method: str, path: str, body: dict | None, dry_run: bool) -> dict | None:
    url = API + path
    if dry_run:
        print(f"{method} {url}")
        print("Authorization: Bearer $RUNPOD_API_KEY")
        if body is not None:
            print("Content-Type: application/json\n")
            print(json.dumps(body, indent=2))
        print()
        return None
    key = os.environ.get("RUNPOD_API_KEY")
    if not key:
        sys.exit("RUNPOD_API_KEY is not set. Create a key at https://console.runpod.io/user/settings "
                 "or run with --dry-run to see the request.")
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} failed: HTTP {e.code}\n{e.read().decode(errors='replace')}")
    return json.loads(raw) if raw else {}


def create_body(args: argparse.Namespace) -> dict:
    body: dict = {
        "name": args.name,
        "image": args.image,
        "cloud": args.cloud,
        "gpu": {"id": gpu_id(args.gpu), "count": args.gpu_count},
        "disk": args.disk,
        "ports": args.ports.split(","),
        "startSsh": True,
        "startJupyter": args.jupyter,
    }
    if args.min_cuda:
        body["gpu"]["minCudaVersion"] = args.min_cuda
    if args.volume_id:
        body["mounts"] = {"network": [{"volumeId": args.volume_id, "path": args.volume_path}]}
    else:
        body["mounts"] = {"persistent": {"size": args.local_volume_gb, "path": args.volume_path}}
    if args.data_center:
        body["dataCenterIds"] = [args.data_center]
    if args.env:
        body["env"] = dict(kv.split("=", 1) for kv in args.env)
    if args.start_cmd:
        body["args"] = args.start_cmd
    return body


def runpodctl_equivalent(args: argparse.Namespace) -> str:
    cmd = ["runpodctl", "pod", "create", "--name", args.name, "--image", args.image,
           "--gpu-id", gpu_id(args.gpu), "--gpu-count", str(args.gpu_count),
           "--cloud-type", args.cloud, "--container-disk-in-gb", str(args.disk),
           "--ports", args.ports, "--volume-mount-path", args.volume_path]
    if args.volume_id:
        cmd += ["--network-volume-id", args.volume_id]
    else:
        cmd += ["--volume-in-gb", str(args.local_volume_gb)]
    if args.data_center:
        cmd += ["--data-center-ids", args.data_center]
    if args.min_cuda:
        cmd += ["--min-cuda-version", args.min_cuda]
    if args.env:
        cmd += ["--env", json.dumps(dict(kv.split("=", 1) for kv in args.env))]
    return shlex.join(cmd)


def cmd_create(args: argparse.Namespace) -> None:
    body = create_body(args)
    price = hourly_price(args.gpu, args.cloud)
    if price is not None:
        per_hour = price * args.gpu_count
        line = f"Estimated GPU cost: {args.gpu_count} x ${price:.2f}/h = ${per_hour:.2f}/h ({args.cloud}, prices checked {PRICES_CHECKED})"
        if args.max_hours:
            line += f"; at most ${per_hour * args.max_hours:.2f} before the {args.max_hours} h auto-stop"
        print(line + ". Storage is billed separately.\n", file=sys.stderr)
    if not args.max_hours:
        print("Warning: no --max-hours, so nothing stops this pod but you.\n", file=sys.stderr)

    pod = request("POST", "/v2/pods", body, args.dry_run)

    stop_at = None
    if args.max_hours:
        stop_at = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=args.max_hours)).replace(microsecond=0)
        pod_id = pod["id"] if pod else "<pod_id from the response above>"
        request("PATCH", f"/v2/pods/{pod_id}", {"stopAt": stop_at.isoformat().replace("+00:00", "Z")}, args.dry_run)

    if args.dry_run:
        print("Same pod with runpodctl:\n" + runpodctl_equivalent(args), file=sys.stderr)
        return
    print(json.dumps(pod, indent=2))
    print(f"\nPod {pod['id']} created ({pod.get('status')}). "
          + (f"It stops itself at {stop_at.isoformat()}. " if stop_at else "")
          + f"Stop it sooner with: python runpod/launch.py stop {pod['id']}", file=sys.stderr)


def cmd_list(args: argparse.Namespace) -> None:
    pods = request("GET", "/v2/pods", None, args.dry_run)
    if pods is None:
        return
    for p in pods["pods"]:
        gpu = p.get("gpu") or {}
        print(f"{p['id']:<14} {p.get('status', ''):<12} {gpu.get('count', '')} x {gpu.get('id', 'cpu'):<26} "
              f"stopAt={p.get('stopAt')} {p.get('name', '')}")


def cmd_action(args: argparse.Namespace) -> None:
    out = request("POST", f"/v2/pods/{args.pod_id}/action", {"action": args.command}, args.dry_run)
    if out is not None:
        print(f"{args.command}: {args.pod_id} -> {out.get('status', 'done')}")


def cmd_gpus(args: argparse.Namespace) -> None:
    out = request("GET", "/v2/catalog/gpus?include=AVAILABILITY&product=POD", None, args.dry_run)
    if out is not None:
        print(json.dumps(out, indent=2))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="command", required=True)

    c = sub.add_parser("create", help="create a GPU pod")
    c.add_argument("--gpu", default="4090", help=f"alias ({', '.join(GPUS)}) or an exact RunPod GPU id")
    c.add_argument("--gpu-count", type=int, default=1)
    c.add_argument("--cloud", choices=["COMMUNITY", "SECURE"], default="COMMUNITY")
    c.add_argument("--image", default=DEFAULT_IMAGE)
    c.add_argument("--name", default="sfs-train")
    c.add_argument("--volume-id", help="network volume id; the pod must be in the volume's data center")
    c.add_argument("--volume-path", default="/workspace")
    c.add_argument("--local-volume-gb", type=int, default=50,
                   help="size of a pod-local volume when no --volume-id is given (lost when the pod is terminated)")
    c.add_argument("--data-center", help="data center id, e.g. the one your network volume is in")
    c.add_argument("--disk", type=int, default=50, help="container disk in GB (wiped on every stop)")
    c.add_argument("--ports", default="8888/http,22/tcp")
    c.add_argument("--jupyter", action="store_true", help="start JupyterLab on port 8888")
    c.add_argument("--min-cuda", help="lowest host CUDA version, e.g. 12.8")
    c.add_argument("--env", nargs="*", metavar="KEY=VALUE")
    c.add_argument("--start-cmd", help="container start command; leave unset to keep the image's SSH/Jupyter entrypoint")
    c.add_argument("--max-hours", type=float, help="auto-stop the pod after this many hours")
    c.set_defaults(func=cmd_create)

    lst = sub.add_parser("list", help="list your pods")
    lst.set_defaults(func=cmd_list)
    for action, text in [("stop", "stop a pod: GPU released, network volume kept, container disk wiped"),
                         ("start", "start a stopped pod"),
                         ("terminate", "delete a pod for good (a network volume survives)")]:
        a = sub.add_parser(action, help=text)
        a.add_argument("pod_id")
        a.set_defaults(func=cmd_action)
    g = sub.add_parser("gpus", help="GPU catalog with exact ids and availability")
    g.set_defaults(func=cmd_gpus)

    for sp in sub.choices.values():
        sp.add_argument("--dry-run", action="store_true", help="print the request; send nothing")
    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Build-time script that renders skeleton-pose visualization videos for the
two real-data demos (CalMS21 and DLC openfield).

Reads the canonical WelfareTrace pose CSVs already present in
examples/demo/ and writes MP4 clips to examples/demo/sources/:

  calms21_mouse071_first30s.mp4   — 30 s, 1024×570, 30 fps, H.264
  dlc_openfield_m4s1.mp4          — 116 frames (~3.9 s), 480×480, 30 fps

Requirements: Python 3.9+, matplotlib, numpy, ffmpeg on PATH.
  pip install matplotlib numpy          (already in most data-science envs)

Usage:
  python3 scripts/generate-demo-videos.py
  python3 scripts/generate-demo-videos.py --only calms21
  python3 scripts/generate-demo-videos.py --only dlc

These outputs are gitignored (examples/demo/sources/) and are attached
by the user via the "Attach local video" button on the Annotate page.
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from typing import Optional

import matplotlib
matplotlib.use("Agg")  # headless, no display required
import matplotlib.patches as mpatches
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DEMO_DIR = ROOT / "examples" / "demo"
SOURCES_DIR = DEMO_DIR / "sources"

# ---------------------------------------------------------------------------
# Skeleton definitions
# ---------------------------------------------------------------------------

CALMS21_SKELETON = [
    ("nose", "left_ear"),
    ("nose", "right_ear"),
    ("nose", "neck"),
    ("neck", "left_hip"),
    ("neck", "right_hip"),
    ("left_hip", "right_hip"),
    ("right_hip", "tail_base"),
]

DLC_SKELETON = [
    ("snout", "leftear"),
    ("snout", "rightear"),
    ("leftear", "tailbase"),
    ("rightear", "tailbase"),
]

# Pastel colours that show clearly on dark backgrounds
ANIMAL_COLOURS = {
    "resident":   {"kp": "#5bc8ff", "sk": "#2a9fd6"},
    "intruder":   {"kp": "#ff7f7f", "sk": "#e05050"},
    "mouse_m4s1": {"kp": "#a8e6a3", "sk": "#4caf50"},
}
DEFAULT_COLOUR = {"kp": "#dddddd", "sk": "#aaaaaa"}

# Behaviour label → text colour for CalMS21 overlay
BEHAVIOUR_COLOURS = {
    "attack":        "#ff4c4c",
    "mount":         "#ff9f40",
    "investigation": "#5bc8ff",
    "other":         "#cccccc",
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def load_pose_csv(path: Path) -> dict[int, dict[str, dict[str, tuple[float, float]]]]:
    """Return {frame: {animal: {bodypart: (x, y)}}}."""
    data: dict[int, dict[str, dict[str, tuple[float, float]]]] = defaultdict(
        lambda: defaultdict(dict)
    )
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            frame = int(row["frame"])
            animal = row["animal_id"]
            bp = row["bodypart"]
            try:
                x, y = float(row["x"]), float(row["y"])
            except ValueError:
                continue
            data[frame][animal][bp] = (x, y)
    return data


def load_annotations_csv(path: Path) -> list[dict]:
    """Return annotation dicts (start_frame, end_frame, behavior_label, animal_id)."""
    rows = []
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            rows.append(
                {
                    "start_frame": int(row["start_frame"]),
                    "end_frame": int(row["end_frame"]),
                    "behavior_label": row["behavior_label"],
                    "animal_id": row["animal_id"],
                }
            )
    return rows


def annotation_at(annotations: list[dict], frame: int) -> Optional[str]:
    """Return the first matching behavior label at this frame, or None."""
    for ann in annotations:
        if ann["start_frame"] <= frame <= ann["end_frame"]:
            return ann["behavior_label"]
    return None


def render_frame_to_png(
    fig: plt.Figure,
    ax: plt.Axes,
    frame_data: dict[str, dict[str, tuple[float, float]]],
    skeleton: list[tuple[str, str]],
    behaviour_label: Optional[str],
    arena_w: float,
    arena_h: float,
    frame_no: int,
    fps: float,
) -> bytes:
    """Render one pose frame to PNG bytes."""
    ax.cla()
    ax.set_facecolor("#0d1117")
    ax.set_xlim(0, arena_w)
    ax.set_ylim(arena_h, 0)  # image coords: y increases downward
    ax.set_aspect("equal")
    ax.axis("off")

    for animal, kps in frame_data.items():
        col = ANIMAL_COLOURS.get(animal, DEFAULT_COLOUR)

        # Skeleton edges
        for bp_a, bp_b in skeleton:
            if bp_a in kps and bp_b in kps:
                ax.plot(
                    [kps[bp_a][0], kps[bp_b][0]],
                    [kps[bp_a][1], kps[bp_b][1]],
                    color=col["sk"],
                    linewidth=2,
                    solid_capstyle="round",
                    alpha=0.85,
                )

        # Keypoints
        for bp, (x, y) in kps.items():
            ax.plot(x, y, "o", color=col["kp"], markersize=5, markeredgewidth=0)

        # Animal label near the nose / snout / first keypoint
        label_bp = next(
            (b for b in ("nose", "snout", "head") if b in kps),
            next(iter(kps)) if kps else None,
        )
        if label_bp:
            ax.text(
                kps[label_bp][0] + 6,
                kps[label_bp][1] - 6,
                animal.capitalize(),
                fontsize=7,
                color=col["kp"],
                alpha=0.9,
                va="top",
            )

    # Timestamp + frame
    ts = frame_no / fps
    ax.text(
        6, 6,
        f"t = {ts:.2f} s  |  frame {frame_no}",
        fontsize=7.5,
        color="#888888",
        va="top",
        fontfamily="monospace",
    )

    # Behaviour overlay
    if behaviour_label:
        b_col = BEHAVIOUR_COLOURS.get(behaviour_label, "#cccccc")
        ax.text(
            arena_w / 2,
            arena_h - 10,
            behaviour_label.upper(),
            fontsize=11,
            color=b_col,
            ha="center",
            va="bottom",
            fontweight="bold",
            alpha=0.9,
        )

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=fig.get_dpi(), bbox_inches="tight", pad_inches=0)
    buf.seek(0)
    return buf.read()


def open_ffmpeg(out_path: Path, width: int, height: int, fps: float) -> subprocess.Popen:
    """Return an ffmpeg process ready to receive PNG frames on stdin."""
    cmd = [
        "ffmpeg",
        "-y",                          # overwrite
        "-f", "image2pipe",
        "-vcodec", "png",
        "-r", str(fps),
        "-i", "pipe:0",
        "-vf", f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
               f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=#0d1117",
        "-vcodec", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",          # broad browser/player compatibility
        "-movflags", "+faststart",      # streaming-friendly
        str(out_path),
    ]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)


# ---------------------------------------------------------------------------
# Per-demo renderers
# ---------------------------------------------------------------------------

def render_calms21(force: bool = False) -> None:
    pose_path = DEMO_DIR / "calms21_pose.csv"
    ann_path  = DEMO_DIR / "calms21_annotations.csv"
    out_path  = SOURCES_DIR / "calms21_mouse071_first30s.mp4"

    if not pose_path.exists():
        print(f"  skip  CalMS21 — {pose_path} not found (run npm run fetch-demo-data first)")
        return
    if out_path.exists() and not force:
        size_kb = out_path.stat().st_size // 1024
        print(f"  cache CalMS21 video {out_path}  ({size_kb} kB)")
        return

    print(f"  render CalMS21 → {out_path}")
    SOURCES_DIR.mkdir(parents=True, exist_ok=True)

    pose   = load_pose_csv(pose_path)
    annots = load_annotations_csv(ann_path) if ann_path.exists() else []
    frames = sorted(pose.keys())

    ARENA_W, ARENA_H = 1024.0, 570.0
    FPS = 30.0
    # Figure sized exactly to ARENA (72 dpi → 14.22 × 7.92 in at 72 dpi)
    DPI = 72
    fig, ax = plt.subplots(figsize=(ARENA_W / DPI, ARENA_H / DPI), dpi=DPI)
    fig.patch.set_facecolor("#0d1117")
    fig.subplots_adjust(left=0, right=1, top=1, bottom=0)

    proc = open_ffmpeg(out_path, int(ARENA_W), int(ARENA_H), FPS)
    assert proc.stdin is not None

    for i, frame_no in enumerate(frames):
        if i % 90 == 0:
            pct = 100 * i // len(frames)
            print(f"    frame {frame_no}/{frames[-1]}  {pct}%", end="\r", flush=True)
        label = annotation_at(annots, frame_no)
        png   = render_frame_to_png(
            fig, ax, pose[frame_no], CALMS21_SKELETON, label, ARENA_W, ARENA_H, frame_no, FPS
        )
        proc.stdin.write(png)

    proc.stdin.close()
    proc.wait()
    plt.close(fig)
    size_kb = out_path.stat().st_size // 1024
    print(f"\n  done  {out_path}  ({size_kb} kB)")


def render_dlc_openfield(force: bool = False) -> None:
    pose_path = DEMO_DIR / "dlc_openfield_pose.csv"
    out_path  = SOURCES_DIR / "dlc_openfield_m4s1.mp4"

    if not pose_path.exists():
        print(f"  skip  DLC — {pose_path} not found (run npm run fetch-demo-data first)")
        return
    if out_path.exists() and not force:
        size_kb = out_path.stat().st_size // 1024
        print(f"  cache DLC video {out_path}  ({size_kb} kB)")
        return

    print(f"  render DLC openfield → {out_path}")
    SOURCES_DIR.mkdir(parents=True, exist_ok=True)

    pose   = load_pose_csv(pose_path)
    frames = sorted(pose.keys())

    # Infer arena bounds from the pose data (add 10 % padding)
    all_x = [x for f in pose.values() for kps in f.values() for x, _ in kps.values()]
    all_y = [y for f in pose.values() for kps in f.values() for _, y in kps.values()]
    pad_x = (max(all_x) - min(all_x)) * 0.12
    pad_y = (max(all_y) - min(all_y)) * 0.12
    ARENA_W = max(all_x) + pad_x
    ARENA_H = max(all_y) + pad_y

    # Round up to even numbers (H.264 requirement)
    W_px = int(np.ceil(ARENA_W / 2)) * 2
    H_px = int(np.ceil(ARENA_H / 2)) * 2
    FPS = 30.0

    DPI = 72
    fig, ax = plt.subplots(figsize=(W_px / DPI, H_px / DPI), dpi=DPI)
    fig.patch.set_facecolor("#0d1117")
    fig.subplots_adjust(left=0, right=1, top=1, bottom=0)

    proc = open_ffmpeg(out_path, W_px, H_px, FPS)
    assert proc.stdin is not None

    for i, frame_no in enumerate(frames):
        png = render_frame_to_png(
            fig, ax, pose[frame_no], DLC_SKELETON, None, ARENA_W, ARENA_H, frame_no, FPS
        )
        proc.stdin.write(png)

    proc.stdin.close()
    proc.wait()
    plt.close(fig)
    size_kb = out_path.stat().st_size // 1024
    print(f"  done  {out_path}  ({size_kb} kB)")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Generate demo skeleton-pose videos.")
    parser.add_argument(
        "--only",
        choices=["calms21", "dlc"],
        default=None,
        help="Render only one demo (default: both).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-render even if output files already exist.",
    )
    args = parser.parse_args()

    only = args.only
    force = args.force

    print("\n[WelfareTrace] Generating demo skeleton-pose videos\n")

    if only in (None, "calms21"):
        print("[1/2] CalMS21 resident–intruder (30 s @ 30 fps)")
        render_calms21(force=force)
        print()

    if only in (None, "dlc"):
        print("[2/2] DLC openfield-Pranav (116 frames @ 30 fps)")
        render_dlc_openfield(force=force)
        print()

    print("Done.")
    print(f"Videos saved to: {SOURCES_DIR}")
    print("Open the Annotate page for a demo session and use 'Attach local video'")
    print("to load the matching file.")


if __name__ == "__main__":
    main()

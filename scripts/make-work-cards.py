#!/usr/bin/env python3
"""Builds the portrait cards for the homepage work stack.

Each project's square cover video (white background, room left for a title)
is cut out of its background and placed, bigger, on a tinted portrait card
with nothing on it but the work. It writes, per project, to
public/images/work/:

  <slug>-card.mp4 / .webm   the cover animation in the card format
  <slug>-card-poster.jpg    its first frame, shown until the video plays
  <slug>-card.jpg           a finished still, used in the stack itself

Needs ffmpeg, numpy, scipy and Pillow. Run from the repository root:

  python3 scripts/make-work-cards.py            # everything
  python3 scripts/make-work-cards.py --preview DIR  # stills only, into DIR
"""

import argparse
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "public/images/work"
SRC = 1080  # the cover videos are 1080 square
W, H = 1080, 1350  # 4:5 card

# How each project sits on its card. scale is applied to the 1080 source,
# x/y place its top-left corner on the card (negative crops it). The source
# must reach the card's bottom edge (y + 1080 * scale >= 1350), because the
# devices are cut off at the bottom of the source.
# matte: "phone" traces the dark device outline in every frame; "png" reuses
# the transparency of the existing still, which lines up with the video, and
# the still is also the card's finished state. still_at picks the frame used
# as the still for phones.
PROJECTS = {
    "macro": dict(
        top="#EAF7EC", bottom="#D3EDD9", matte="phone",
        scale=1.25, x=-128, y=0, still_at=0.5,
    ),
    "scene": dict(
        top="#ECE8F8", bottom="#D9D2F1", matte="phone",
        scale=1.2, x=-95, y=54, still_at=0.5,
    ),
    "ravelin": dict(
        top="#E8F0FB", bottom="#D2E2F7", matte="png",
        scale=1.4, x=-40, y=-120,
    ),
    "getground": dict(
        top="#F7EFE4", bottom="#EEDFCB", matte="png",
        scale=1.4, x=-30, y=-140,
    ),
}


def hex_rgb(value):
    value = value.lstrip("#")
    return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def background(cfg):
    """A soft vertical wash between two tints, lighter at the top."""
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    top, bottom = hex_rgb(cfg["top"]), hex_rgb(cfg["bottom"])
    bg = top * (1 - t) + bottom * t
    return np.broadcast_to(bg, (H, W, 3)).copy()


def duration(slug):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
         str(WORK / f"{slug}-cover.mp4")],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(out)


def read_frames(slug, at=None):
    """Yields RGB frames of a cover video, or the single frame at `at` seconds."""
    cmd = ["ffmpeg", "-v", "error"]
    if at is not None:
        cmd += ["-ss", str(at)]
    cmd += ["-i", str(WORK / f"{slug}-cover.mp4")]
    if at is not None:
        cmd += ["-frames:v", "1"]
    cmd += ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size = SRC * SRC * 3
    while True:
        buf = proc.stdout.read(size)
        if len(buf) < size:
            break
        yield np.frombuffer(buf, np.uint8).reshape(SRC, SRC, 3)
    proc.wait()


def phone_matte(rgb):
    """Everything inside the dark outline of the device(s) is solid. The
    devices run off the bottom of the frame, so a dark row is added there to
    close their outlines before the holes are filled."""
    lum = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    dark = lum < 90
    padded = np.vstack([dark, np.ones((2, SRC), bool)])
    solid = ndimage.binary_fill_holes(padded)[:SRC]
    # Shrink by a pixel so the outline's anti-aliased edge is multiplied, not pasted
    return ndimage.binary_erosion(solid, iterations=1)


class Cutter:
    """Splits a frame into the solid work and everything around it. Around it
    (the white background, soft shadows, coloured glows) is multiplied onto
    the card's tint, so white disappears and shadows and glows darken the
    tint smoothly."""

    def __init__(self, slug, cfg):
        self.cfg = cfg
        if cfg["matte"] == "png":
            png = Image.open(WORK / f"{slug}-cover.png").convert("RGBA")
            png = np.asarray(png.resize((SRC, SRC), Image.LANCZOS)).astype(np.float32)
            alpha = png[..., 3:] / 255
            self.png_on_white = png[..., :3] * alpha + 255 * (1 - alpha)
            self.png_solid = (alpha[..., 0] > 0.995).astype(np.float32)

    def __call__(self, rgb):
        """Returns the frame as if on white, and how solid each pixel is."""
        if self.cfg["matte"] == "png":
            # The graphs animate inside the solid panels, so those come from
            # the video; soft edges and shadows come from the still.
            solid = self.png_solid
            on_white = np.where(solid[..., None] > 0, rgb.astype(np.float32), self.png_on_white)
            return on_white, solid
        return rgb.astype(np.float32), phone_matte(rgb).astype(np.float32)

    def finished(self):
        """The still: the png when there is one, as it shows the end state."""
        return self.png_on_white, self.png_solid


def place(on_white, solid, cfg):
    """Scales the frame and its matte and puts them on the card at (x, y).
    Outside the source the card stays white (which multiplies to nothing)."""
    s = cfg["scale"]
    size = round(SRC * s)
    img = Image.fromarray(on_white.clip(0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    mat = Image.fromarray((solid * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    layer = np.full((H, W, 3), 255, np.float32)
    mask = np.zeros((H, W), np.float32)
    x, y = cfg["x"], cfg["y"]
    sx0, sy0 = max(0, -x), max(0, -y)
    dx0, dy0 = max(0, x), max(0, y)
    w = min(size - sx0, W - dx0)
    h = min(size - sy0, H - dy0)
    layer[dy0 : dy0 + h, dx0 : dx0 + w] = np.asarray(img, np.float32)[sy0 : sy0 + h, sx0 : sx0 + w]
    mask[dy0 : dy0 + h, dx0 : dx0 + w] = np.asarray(mat, np.float32)[sy0 : sy0 + h, sx0 : sx0 + w] / 255
    return layer, mask


def compose_from(on_white, solid, bg, cfg):
    layer, m = place(on_white, solid, cfg)
    m = m[..., None]
    out = layer * m + bg * (layer / 255) * (1 - m)
    return out.clip(0, 255).astype(np.uint8)


def compose(rgb, cut, bg, cfg):
    return compose_from(*cut(rgb), bg, cfg)


def still(slug, cfg, cut, bg):
    if cfg["matte"] == "png":
        return compose_from(*cut.finished(), bg, cfg)
    frame = next(read_frames(slug, cfg["still_at"]))
    return compose(frame, cut, bg, cfg)


def encoder(path, args):
    return subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{W}x{H}", "-r", "30", "-i", "-", *args, str(path)],
        stdin=subprocess.PIPE,
    )


def build(slug, cfg, preview_dir=None):
    cut = Cutter(slug, cfg)
    bg = background(cfg)
    frame = still(slug, cfg, cut, bg)
    if preview_dir:
        Image.fromarray(frame).save(preview_dir / f"{slug}-card.png")
        return

    Image.fromarray(frame).save(WORK / f"{slug}-card.jpg", quality=90, optimize=True, progressive=True)

    mp4 = encoder(WORK / f"{slug}-card.mp4", [
        "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-movflags", "+faststart", "-an",
    ])
    webm = encoder(WORK / f"{slug}-card.webm", [
        "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1",
        "-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p", "-an",
    ])
    first = None
    for rgb in read_frames(slug):
        out = compose(rgb, cut, bg, cfg)
        if first is None:
            first = out
            Image.fromarray(out).save(WORK / f"{slug}-card-poster.jpg", quality=85, optimize=True, progressive=True)
        data = out.tobytes()
        mp4.stdin.write(data)
        webm.stdin.write(data)
    for proc in (mp4, webm):
        proc.stdin.close()
        if proc.wait() != 0:
            sys.exit(f"ffmpeg failed for {slug}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", metavar="DIR", help="write stills only, into DIR")
    parser.add_argument("slugs", nargs="*", default=list(PROJECTS))
    args = parser.parse_args()
    preview_dir = None
    if args.preview:
        preview_dir = Path(args.preview)
        preview_dir.mkdir(parents=True, exist_ok=True)
    for slug in args.slugs:
        print(f"{slug}…", flush=True)
        build(slug, PROJECTS[slug], preview_dir)


if __name__ == "__main__":
    main()

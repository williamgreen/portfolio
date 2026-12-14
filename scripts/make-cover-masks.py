"""Stills and masks for the homepage's work previews.

For each cover video: its first frame as a still (so playing starts from the
same picture), and a mask of the plain white around the devices, where the
preview's dotted grid shows through. The devices don't move in the videos, so
one mask serves every frame.

Ravelin's and GetGround's cover PNGs are cut out already: their transparency
is the mask. Macro's and Scene's are on white, so the white is found by
flooding in from the top and sides, stopped by the phones' dark edges.

    python3 scripts/make-cover-masks.py
"""
import subprocess
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

WORK = "public/images/work"
SIZE = 720


def first_frame(slug):
    out = f"{WORK}/{slug}-cover-still.jpg"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", f"{WORK}/{slug}-cover.mp4", "-frames:v", "1",
         "-vf", f"scale={SIZE}:{SIZE}", "-q:v", "3", out],
        check=True,
    )
    return Image.open(out).convert("RGB")


def flood_mask(img):
    a = np.asarray(img).astype(int)
    light = a.min(axis=2) > 200  # the white and the soft glow round it
    labels, _ = ndimage.label(light)
    seeds = set(labels[0, :]) | set(labels[:, 0]) | set(labels[:, -1])
    seeds.discard(0)
    return np.isin(labels, list(seeds))


def alpha_mask(slug):
    png = Image.open(f"{WORK}/{slug}-cover.png").convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS)
    return np.asarray(png)[:, :, 3] < 8


for slug, how in [("macro", "flood"), ("scene", "flood"), ("ravelin", "alpha"), ("getground", "alpha")]:
    still = first_frame(slug)
    m = flood_mask(still) if how == "flood" else alpha_mask(slug)
    # Pulled in from the devices' edges a little, then softened
    m = ndimage.binary_erosion(m, iterations=4)
    mask = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    rgba = Image.new("RGBA", mask.size, (0, 0, 0, 0))
    rgba.putalpha(mask)
    rgba.save(f"{WORK}/{slug}-cover-mask.png", optimize=True)
    print(slug, f"{m.mean():.0%} grid")

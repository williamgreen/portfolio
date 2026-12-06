#!/usr/bin/env python3
"""Builds the artwork for the homepage work cards.

Every card shares one plain background, like the panels on the reference, and the
work sits on it as bare screens and UI panels, never as device renders:

  macro-screen.*    Macro's screen, cut out of its cover video. The site lays
                    it out as a phone screen (see components/work/card-face).
  scene-*.png       Scene's screens, cut out of the app's own screenshots.
  ravelin-card.*    Ravelin and GetGround: panels lifted out of the cover
  getground-card.*  videos and stacked as white cards on the background, so
                    their graphs still draw in.

For each video it writes .mp4 (H.264) and .webm (VP9), a -poster.jpg of the
first frame (shown until it plays) and a .jpg still of the finished state.

Needs ffmpeg, numpy and Pillow. Run from the repository root:

  python3 scripts/make-work-art.py                 # everything
  python3 scripts/make-work-art.py ravelin         # one piece
  python3 scripts/make-work-art.py --preview DIR   # stills only, into DIR

Scene's screens come from the full-size screenshots on ourscene.uk
(screenshots/home.png, profile.png and add-gig.png, 1660x3372 device
renders). Download them into a folder and pass it with --scene-src DIR.
"""

import argparse
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "public/images/work"
SRC = 1080  # the cover videos are 1080 square

# The card background. Keep in step with CARD_BG in components/work/card-face.tsx
BG = (245, 245, 245)
W, H = 1080, 1350  # 4:5 card

# Macro's screen inside its cover video: inside the bezel, down to the bottom
# of the frame (the phone runs off it). Even sizes, for H.264.
MACRO_SCREEN = (254, 164, 826, 1080)
MACRO_STILL_AT = 0.3  # the calories screen
MACRO_RADIUS = 0.139  # the screen's corner radius, as a share of its width

# Scene's screen inside its 1660x3372 device renders
SCENE_SCREEN = (104, 61, 1556, 3211)
SCENE_SHOTS = {"home": "home.png", "profile": "profile.png", "add-gig": "add-gig.png"}
SCENE_WIDTH = 1000

# UI panels lifted out of the desktop cover videos, top to bottom on the card.
# box is (x0, y0, x1, y1) in the 1080 source frame, measured on the frame at
# REF_AT and always inside white UI, clear of the source's own borders.
# track: the panel floats up and down in the source; a patch of it that never
# changes is followed from frame to frame and the box moves with it, so the
# panel sits still on the card and only what's inside it (the graphs) moves.
# whiteout: a rectangle of the source painted white before it's cut out.
# unshadow: a strip of plain background inside the box that carries the
# shadow of the floating panel above it; that shadow is divided out.
REF_AT = 5.0
PANELS = {
    "ravelin": [
        # The prevent rate
        dict(box=(56, 300, 482, 535), track=(66, 320, 270, 392)),
        # The chart, and the top of the table under it
        dict(box=(374, 572, 994, 958), unshadow=(375, 386)),
    ],
    "getground": [
        # Welcome back, and two of the overview's figures. The overview's left
        # border lines up with the heading, so it's painted out.
        dict(box=(398, 255, 896, 458), whiteout=(398, 305, 406, 460)),
        # The first property
        dict(box=(56, 478, 482, 832), track=(90, 545, 330, 575)),
    ],
}
PANEL_WIDTH = 0.88 * W  # the panels' outer width on the card
PANEL_PAD = 22  # white inside each panel, around the lifted UI
PANEL_GAP = 36
PANEL_RADIUS = 26


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(out)


def read_frames(path, size, at=None):
    """Yields RGB frames of a video, or the single frame at `at` seconds."""
    cmd = ["ffmpeg", "-v", "error"]
    if at is not None:
        cmd += ["-ss", str(at)]
    cmd += ["-i", str(path)]
    if at is not None:
        cmd += ["-frames:v", "1"]
    cmd += ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    w, h = size
    n = w * h * 3
    while True:
        buf = proc.stdout.read(n)
        if len(buf) < n:
            break
        yield np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    proc.wait()


def encoder(path, size, fps=30):
    w, h = size
    args = {
        ".mp4": ["-c:v", "libx264", "-preset", "slow", "-crf", "22", "-pix_fmt", "yuv420p",
                 "-profile:v", "high", "-movflags", "+faststart", "-an"],
        ".webm": ["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-row-mt", "1",
                  "-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p", "-an"],
    }[path.suffix]
    return subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", *args, str(path)],
        stdin=subprocess.PIPE,
    )


def write_video(stem, frames, size):
    """Encodes frames to <stem>.mp4 and .webm, and saves the first as the poster."""
    encoders = [encoder(WORK / f"{stem}.mp4", size), encoder(WORK / f"{stem}.webm", size)]
    first = True
    for frame in frames:
        if first:
            save_jpg(frame, WORK / f"{stem}-poster.jpg")
            first = False
        data = frame.tobytes()
        for e in encoders:
            e.stdin.write(data)
    for e in encoders:
        e.stdin.close()
        if e.wait() != 0:
            sys.exit(f"ffmpeg failed for {stem}")


def save_jpg(frame, path):
    Image.fromarray(frame).save(path, quality=90, optimize=True, progressive=True)


# --------------------------------------------------------------------------
# Macro: the bare screen


def macro(preview=None):
    src = WORK / "macro-cover.mp4"
    x0, y0, x1, y1 = MACRO_SCREEN
    # The bezel shows in the screen's top corners. The site rounds the screen
    # off with the same radius, so they're painted white to leave no dark edge.
    w, h = x1 - x0, y1 - y0
    r = MACRO_RADIUS * w
    yy, xx = np.mgrid[0:h, 0:w]
    cx = np.where(xx < r, r, np.where(xx > w - 1 - r, w - 1 - r, xx))
    outside = (yy < r) & ((xx - cx) ** 2 + (yy - r) ** 2 > (r - 3) ** 2)

    def crop(f):
        f = f[y0:y1, x0:x1].copy()
        f[outside] = 255
        return f

    still = crop(next(read_frames(src, (SRC, SRC), MACRO_STILL_AT)))
    if preview:
        Image.fromarray(still).save(preview / "macro-screen.png")
        return
    save_jpg(still, WORK / "macro-screen.jpg")
    write_video("macro-screen", (crop(f) for f in read_frames(src, (SRC, SRC))), (x1 - x0, y1 - y0))


# --------------------------------------------------------------------------
# Scene: bare screens from the app's screenshots


def scene(scene_src, preview=None):
    if not scene_src:
        print("  skipped: pass --scene-src with the ourscene.uk screenshots")
        return
    out = preview or WORK
    for name, file in SCENE_SHOTS.items():
        shot = Image.open(Path(scene_src) / file).convert("RGB").crop(SCENE_SCREEN)
        height = round(shot.height * SCENE_WIDTH / shot.width)
        shot.resize((SCENE_WIDTH, height), Image.LANCZOS).save(out / f"scene-{name}.png", optimize=True)


# --------------------------------------------------------------------------
# Ravelin and GetGround: UI panels stacked on the card


def gray(frame):
    return frame.astype(np.float32).mean(axis=2)


def rounded_alpha(w, h, r, ss=4):
    """An anti-aliased rounded-rectangle mask."""
    big = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(big).rounded_rectangle([0, 0, w * ss - 1, h * ss - 1], r * ss, fill=255)
    return big.resize((w, h), Image.LANCZOS)


class PanelCard:
    """Lays the panels out once; then each video frame only fills them in."""

    def __init__(self, slug):
        self.panels = []
        inner_w = PANEL_WIDTH - 2 * PANEL_PAD
        heights = []
        for spec in PANELS[slug]:
            x0, y0, x1, y1 = spec["box"]
            scale = inner_w / (x1 - x0)
            size = (round(inner_w), round((y1 - y0) * scale))
            heights.append(size[1] + 2 * PANEL_PAD)
            self.panels.append(dict(spec, size=size))
        total = sum(heights) + PANEL_GAP * (len(heights) - 1)
        x = round((W - PANEL_WIDTH) / 2)
        y = round((H - total) / 2)
        for panel, h in zip(self.panels, heights):
            panel["outer"] = (x, y, round(PANEL_WIDTH), h)
            panel["inner"] = (x + PANEL_PAD, y + PANEL_PAD)
            y += h + PANEL_GAP
        self.base = self._base()
        ref = next(read_frames(WORK / f"{slug}-cover.mp4", (SRC, SRC), REF_AT))
        for p in self.panels:
            if "track" in p:
                x0, y0, x1, y1 = p["track"]
                p["patch"] = gray(ref)[y0:y1, x0:x1]

    def _drift(self, frame, panel, reach=12):
        """How far, in source rows, the floating panel sits below where it
        was on the reference frame."""
        x0, y0, x1, y1 = panel["track"]
        g = gray(frame)
        errs = [np.abs(g[y0 + d : y1 + d, x0:x1] - panel["patch"]).mean() for d in range(-reach, reach + 1)]
        return int(np.argmin(errs)) - reach

    def _base(self):
        """The background, the panels' shadows, fills and hairline borders."""
        card = Image.new("RGB", (W, H), BG)
        shadow = Image.new("L", (W, H), 0)
        for p in self.panels:
            x, y, w, h = p["outer"]
            shadow.paste(rounded_alpha(w, h, PANEL_RADIUS), (x, y + 10))
        shadow = shadow.filter(ImageFilter.GaussianBlur(22))
        dark = Image.new("RGB", (W, H), (0, 0, 0))
        card = Image.composite(dark, card, shadow.point(lambda v: v * 0.10))
        for p in self.panels:
            x, y, w, h = p["outer"]
            # A hairline border, then the white panel inside it
            card.paste((226, 226, 226), (x, y), rounded_alpha(w, h, PANEL_RADIUS))
            card.paste((255, 255, 255), (x + 1, y + 1), rounded_alpha(w - 2, h - 2, PANEL_RADIUS - 1))
        return np.asarray(card).copy()

    def _unshadow_profile(self, frame, panel):
        """How much each row of the box is darkened by a shadow, measured on a
        strip of plain background and smoothed."""
        x0, y0, x1, y1 = panel["box"]
        sx0, sx1 = panel["unshadow"]
        rows = frame[y0:y1, sx0:sx1].astype(np.float32).mean(axis=(1, 2)) / 255
        rows = np.convolve(np.pad(rows, 6, mode="edge"), np.ones(13) / 13, mode="same")[6:-6]
        return rows.clip(0.5, 1)

    def frame(self, src):
        card = self.base.copy()
        for p in self.panels:
            x0, y0, x1, y1 = p["box"]
            if "track" in p:
                d = self._drift(src, p)
                y0, y1 = y0 + d, y1 + d
            ui = src[y0:y1, x0:x1].astype(np.float32)
            if "whiteout" in p:
                wx0, wy0, wx1, wy1 = p["whiteout"]
                ui[max(0, wy0 - y0) : wy1 - y0, max(0, wx0 - x0) : wx1 - x0] = 255
            if "unshadow" in p:
                ui = ui / self._unshadow_profile(src, p)[:, None, None]
            ui = Image.fromarray(ui.clip(0, 255).astype(np.uint8)).resize(p["size"], Image.LANCZOS)
            ix, iy = p["inner"]
            w, h = p["size"]
            card[iy : iy + h, ix : ix + w] = np.asarray(ui)
        return card


def panels(slug, preview=None):
    src = WORK / f"{slug}-cover.mp4"
    card = PanelCard(slug)
    end = next(read_frames(src, (SRC, SRC), duration(src) * 0.6))  # graphs drawn
    still = card.frame(end)
    if preview:
        Image.fromarray(still).save(preview / f"{slug}-card.png")
        return
    save_jpg(still, WORK / f"{slug}-card.jpg")
    write_video(f"{slug}-card", (card.frame(f) for f in read_frames(src, (SRC, SRC))), (W, H))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", metavar="DIR", help="write stills only, into DIR")
    parser.add_argument("--scene-src", metavar="DIR", help="folder with Scene's screenshots")
    parser.add_argument("pieces", nargs="*", default=["macro", "scene", "ravelin", "getground"])
    args = parser.parse_args()
    preview = None
    if args.preview:
        preview = Path(args.preview)
        preview.mkdir(parents=True, exist_ok=True)
    for piece in args.pieces:
        print(f"{piece}…", flush=True)
        if piece == "macro":
            macro(preview)
        elif piece == "scene":
            scene(args.scene_src, preview)
        else:
            panels(piece, preview)


if __name__ == "__main__":
    main()

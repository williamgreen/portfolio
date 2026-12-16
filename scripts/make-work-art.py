#!/usr/bin/env python3
"""Builds the artwork for the homepage work cards.

Every card shares one plain background, like the panels on the reference, and the
work sits on it as bare screens and UI panels, never as device renders:

  macro-screen.*    Macro's screen, cut out of its cover video. The site lays
                    it out as a phone screen (see components/work/card-face
                    and components/work/board/board-card-face).
  macro-board.*     The same screen, cut as a loop as long as one of the
                    board's turns, which ends on the still it starts from.
  scene-*.png       Scene's screens, cut out of the app's own screenshots.
  ravelin-card.*    Ravelin and GetGround: panels lifted out of the cover
  getground-card.*  videos and stacked as white cards on the background, so
                    their graphs still draw in. Made in two shapes: -card for
  ravelin-board.*   the lab's portrait (4:5) cards, and -board for the
  getground-board.* homepage board's landscape (4:3) cards. The board's come
                    in light and dark (-board-dark.*), as the site does.

For each video it writes .mp4 (H.264) and .webm (VP9), a -poster.jpg of the
first frame (shown until it plays) and a .jpg still of the finished state.

Needs ffmpeg, numpy and Pillow. Run from the repository root:

  python3 scripts/make-work-art.py                  # everything
  python3 scripts/make-work-art.py ravelin          # one piece
  python3 scripts/make-work-art.py macro-board      # Macro's board loop
  python3 scripts/make-work-art.py --format board   # the board's 4:3 art only
  python3 scripts/make-work-art.py --format board --theme dark   # its dark art
  python3 scripts/make-work-art.py --preview DIR    # stills only, into DIR

Scene's screens come from the full-size screenshots on ourscene.uk
(screenshots/home.png, profile.png and add-gig.png, 1660x3372 device
renders). Download them into a folder and pass it with --scene-src DIR.
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "public/images/work"
SRC = 1080  # the cover videos are 1080 square

# The card background. Keep in step with CARD_BG in components/work/card-face.tsx
# and the card faces in components/work/board/board-card-face.tsx
BG = (245, 245, 245)
# The board's cards in the dark: a step up from the board under them (#111)
BG_DARK = (26, 26, 26)

# Macro's screen inside its cover video: inside the bezel, down to the bottom
# of the frame (the phone runs off it). Even sizes, for H.264.
MACRO_SCREEN = (254, 164, 826, 1080)
MACRO_STILL_AT = 0.3  # the calories screen
MACRO_RADIUS = 0.139  # the screen's corner radius, as a share of its width
# Macro's loop for the homepage board. The board gives each card a turn
# (`turn`, in seconds: TURN_MS in components/work/board/board.tsx), starting
# its video from the still's moment and going back there at the end. The
# full clip is somewhere else entirely a turn after the still (on its protein
# screen), so the board has a loop of its own exactly one turn long, which
# comes back round to the still: the calories count up from 0 to 520
# (`count`, in the cover video's seconds) and rest there on the still's
# picture (`hold`, in seconds); then the 520 fades back to 0 (`fade`), the
# way the app moves between its own steps, and round it goes. The still's
# moment in the loop is `still_at`, in the middle of the rest, so a turn that
# starts playing a little late still ends on the still's picture. The count
# starts once the app's sheet has settled, so nothing but the number moves as
# it goes back.
MACRO_BOARD = dict(turn=4.5, count=(12.6, 15.5), hold=0.9, fade=0.4, still_at=3.6)
# The rows of Macro's screen its big number sits in, between its label and
# its unit
MACRO_DIGITS = (520, 715)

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

# The shapes the panel art is made in. Sizes are in pixels of the art.
#   size     the card
#   width    the panels' outer width, as a share of the card's
#   pad      white inside each panel, around the lifted UI
#   gap      between the panels
#   radius   the panels' corners
#   border   their hairline edge
#   shadow   (drop, blur, strength) of the soft shadow under them
#   top      where the first panel starts, as a share of the card's height;
#            None centres the stack. With a top, a stack taller than the card
#            runs off its bottom, as Macro's screen does.
FORMATS = {
    # The lab's portrait cards: the stack centred on a 4:5 card
    "card": dict(size=(1080, 1350), width=0.88, pad=22, gap=36, radius=26, border=1, shadow=(10, 22, 0.10), top=None),
    # The homepage board's landscape cards: 4:3, made at twice the size the
    # board opens a card to (about 720px across), so they're sharp there on
    # a retina screen. The stack hangs from near the top, with plenty of grey
    # either side, and runs off the bottom.
    "board": dict(size=(1440, 1080), width=0.7, pad=30, gap=44, radius=30, border=2, shadow=(14, 30, 0.09), top=0.1),
}

# The board's cards come in the site's light and dark. The panels are the
# apps' own light UI in both; what changes is the card they sit on, and how
# their hairline edge and shadow show against it. (The lab's cards are light
# only.)
#   suffix   added to the file names
#   bg       the card
#   edge     the panels' hairline
#   shadow   how dark their shadow is, if not the format's (its shape is)
THEMES = {
    "light": dict(suffix="", bg=BG, edge=(226, 226, 226), shadow=None),
    "dark": dict(suffix="-dark", bg=BG_DARK, edge=(214, 214, 214), shadow=0.5),
}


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


def encoder(path, size, fps=30, keyframe_at=None):
    w, h = size
    # A keyframe where the site starts the video from, so starting there (and
    # going back there) needs only that one frame decoded. It goes on the
    # frame showing at that moment, picked by its number: given the moment
    # itself, ffmpeg puts it on the first frame from then on, the next one,
    # unless the moment falls just as a frame starts.
    keys = ["-force_key_frames", f"expr:eq(n,{int(keyframe_at * fps + 1e-6)})"] if keyframe_at else []
    args = {
        ".mp4": ["-c:v", "libx264", "-preset", "slow", "-crf", "22", "-pix_fmt", "yuv420p",
                 "-profile:v", "high", "-movflags", "+faststart", "-an"],
        ".webm": ["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-row-mt", "1",
                  "-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p", "-an"],
    }[path.suffix]
    return subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", *keys, *args, str(path)],
        stdin=subprocess.PIPE,
    )


def write_video(stem, frames, size, keyframe_at=None):
    """Encodes frames to <stem>.mp4 and .webm, and saves the first as the poster."""
    encoders = [encoder(WORK / f"{stem}.{ext}", size, keyframe_at=keyframe_at) for ext in ("mp4", "webm")]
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


def macro_crop():
    """Cuts Macro's screen out of a frame of its cover video. Returns the
    cutter and the screen's size."""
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

    return crop, (w, h)


def macro(preview=None):
    src = WORK / "macro-cover.mp4"
    crop, size = macro_crop()
    still = crop(next(read_frames(src, (SRC, SRC), MACRO_STILL_AT)))
    if preview:
        Image.fromarray(still).save(preview / "macro-screen.png")
        return
    save_jpg(still, WORK / "macro-screen.jpg")
    write_video("macro-screen", (crop(f) for f in read_frames(src, (SRC, SRC))), size)


def macro_board(preview=None, fps=30):
    """Macro's loop for the board (see MACRO_BOARD). Its still is
    macro-screen.jpg, the picture it rests on."""
    src = WORK / "macro-cover.mp4"
    crop, size = macro_crop()
    start, end = (round(t * fps) for t in MACRO_BOARD["count"])
    still = round(MACRO_STILL_AT * fps)
    # The cover video comes back round to the still's picture at its end, so
    # the count runs on into its first frames, up to the still's
    keep = {}
    for k, f in enumerate(read_frames(src, (SRC, SRC))):
        if k <= still or start <= k < end:
            keep[k] = crop(f)
    rest, zero = keep[still], keep[start]
    loop = [keep[k] for k in range(start, end)] + [keep[k] for k in range(still)]
    loop += [rest] * round(MACRO_BOARD["hold"] * fps)
    # Back to 0: the 520 and its green fade away, then the 0 fades in. It goes
    # through the 0's picture with its number painted out, so the two numbers
    # never show through each other. The last frame all but finishes it: the
    # loop's first frame does.
    blank = zero.copy()
    y0, y1 = MACRO_DIGITS
    ink = zero[y0:y1].min(axis=2) < 200
    ys, xs = np.nonzero(ink)
    top, bottom = y0 + ys.min() - 10, y0 + ys.max() + 11
    left, right = xs.min() - 10, xs.max() + 11
    blank[top:bottom, left:right] = zero[top, left]

    def mix(p, q, t):
        t = t * t * (3 - 2 * t)  # eased in and out
        p, q = p.astype(np.float32), q.astype(np.float32)
        return np.clip(p + (q - p) * t + 0.5, 0, 255).astype(np.uint8)

    n = round(MACRO_BOARD["fade"] * fps)
    out = n // 2
    loop += [mix(rest, blank, (j + 1) / out) for j in range(out)]
    loop += [mix(blank, zero, (j + 1) / (n - out + 1)) for j in range(n - out)]
    turn = MACRO_BOARD["turn"]
    if len(loop) != round(turn * fps):
        sys.exit(f"macro-board is {len(loop) / fps}s long, not one turn ({turn}s)")
    at = round(MACRO_BOARD["still_at"] * fps)
    if not np.array_equal(loop[at], rest):
        sys.exit("macro-board: still_at isn't in the rest on the still's picture")
    if preview:
        Image.fromarray(loop[at]).save(preview / "macro-board.png")
        return
    write_video("macro-board", iter(loop), size, keyframe_at=MACRO_BOARD["still_at"])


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
    """Lays the panels out once, in one of the FORMATS; then each video frame
    only fills them in."""

    def __init__(self, slug, fmt, theme=THEMES["light"]):
        self.fmt = fmt
        self.theme = theme
        self.size = W, H = fmt["size"]
        width = fmt["width"] * W
        pad = fmt["pad"]
        self.panels = []
        inner_w = width - 2 * pad
        heights = []
        for spec in PANELS[slug]:
            x0, y0, x1, y1 = spec["box"]
            scale = inner_w / (x1 - x0)
            size = (round(inner_w), round((y1 - y0) * scale))
            heights.append(size[1] + 2 * pad)
            self.panels.append(dict(spec, size=size))
        total = sum(heights) + fmt["gap"] * (len(heights) - 1)
        x = round((W - width) / 2)
        y = round((H - total) / 2) if fmt["top"] is None else round(fmt["top"] * H)
        for panel, h in zip(self.panels, heights):
            panel["outer"] = (x, y, round(width), h)
            panel["inner"] = (x + pad, y + pad)
            y += h + fmt["gap"]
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
        """The background, the panels' shadows, fills and hairline borders.
        Anything past the card's edges (a panel running off the bottom) is
        simply cut off."""
        size = self.size
        radius, border = self.fmt["radius"], self.fmt["border"]
        drop, blur, strength = self.fmt["shadow"]
        strength = self.theme["shadow"] or strength
        card = Image.new("RGB", size, self.theme["bg"])
        shadow = Image.new("L", size, 0)
        for p in self.panels:
            x, y, w, h = p["outer"]
            shadow.paste(rounded_alpha(w, h, radius), (x, y + drop))
        shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
        dark = Image.new("RGB", size, (0, 0, 0))
        card = Image.composite(dark, card, shadow.point(lambda v: v * strength))
        for p in self.panels:
            x, y, w, h = p["outer"]
            # A hairline border, then the white panel inside it
            card.paste(self.theme["edge"], (x, y), rounded_alpha(w, h, radius))
            card.paste(
                (255, 255, 255),
                (x + border, y + border),
                rounded_alpha(w - 2 * border, h - 2 * border, radius - border),
            )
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
            # Only the rows that are on the card
            rows = min(h, self.size[1] - iy)
            if rows > 0:
                card[iy : iy + rows, ix : ix + w] = np.asarray(ui)[:rows]
        return card


# Where in the source the stills are taken: far enough in that the graphs
# have drawn. They then stay as they are until just before the video loops,
# so a card's video can start from any moment in that stretch and show the
# picture its still does. The site's front matter (cardStillAt, boardStillAt)
# says which.
STILL_AT = 0.6


def board_still_at(slug):
    """Where the homepage board plays a card's video from, and goes back to
    when it stops: boardStillAt in the piece's front matter."""
    text = (ROOT / "content/work" / f"{slug}.md").read_text()
    m = re.search(r"^boardStillAt:\s*([\d.]+)", text, re.M)
    return float(m.group(1)) if m else None


def panels(slug, fmt_name, preview=None, theme_name="light"):
    src = WORK / f"{slug}-cover.mp4"
    theme = THEMES[theme_name]
    card = PanelCard(slug, FORMATS[fmt_name], theme)
    stem = f"{slug}-{fmt_name}{theme['suffix']}"
    at = duration(src) * STILL_AT
    still = card.frame(next(read_frames(src, (SRC, SRC), at)))
    if preview:
        Image.fromarray(still).save(preview / f"{stem}.png")
        return
    save_jpg(still, WORK / f"{stem}.jpg")
    keyframe_at = board_still_at(slug) if fmt_name == "board" else None
    write_video(stem, (card.frame(f) for f in read_frames(src, (SRC, SRC))), card.size, keyframe_at)
    print(f"  {stem}: still at {at:.1f}s" + (f", a keyframe at {keyframe_at}s" if keyframe_at else ""))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", metavar="DIR", help="write stills only, into DIR")
    parser.add_argument("--scene-src", metavar="DIR", help="folder with Scene's screenshots")
    parser.add_argument(
        "--format",
        choices=[*FORMATS, "all"],
        default="all",
        help="which shape of panel art to make (Macro's and Scene's screens are the same for both)",
    )
    parser.add_argument(
        "--theme",
        choices=[*THEMES, "all"],
        default="all",
        help="which of the board art's themes to make (the lab's cards are light only)",
    )
    parser.add_argument("pieces", nargs="*", default=["macro", "macro-board", "scene", "ravelin", "getground"])
    args = parser.parse_args()
    preview = None
    if args.preview:
        preview = Path(args.preview)
        preview.mkdir(parents=True, exist_ok=True)
    formats = list(FORMATS) if args.format == "all" else [args.format]
    for piece in args.pieces:
        print(f"{piece}…", flush=True)
        if piece == "macro":
            macro(preview)
        elif piece == "macro-board":
            macro_board(preview)
        elif piece == "scene":
            scene(args.scene_src, preview)
        else:
            for fmt_name in formats:
                themes = list(THEMES) if args.theme == "all" else [args.theme]
                for theme_name in themes if fmt_name == "board" else ["light"]:
                    panels(piece, fmt_name, preview, theme_name)


if __name__ == "__main__":
    main()

"""The homepage reel's slides: one 16:9 picture per project, all on the same
soft grey.

Web products are their bare page (no browser, no laptop) set in from the top
left and running off the right and bottom, so you see into the product. Phone
apps are a row of bare screens, centred. Ravelin's and GetGround's pages come
from their old cover videos, the floating panel laid back into the page; those
two also get a video, which plays while the reel is held on them.

Writes public/images/work/<slug>-reel.jpg, and <slug>-reel.mp4/.webm for the
ones that move.

    python3 scripts/make-reel.py
"""
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WORK = "public/images/work"
W, H = 1280, 720
BG = (247, 247, 247)  # .cover-ground in globals.css

# Web: where the page's top left sits, and its corner
PAGE_X, PAGE_Y, PAGE_R = 72, 64, 14
# Phones: the screens' height, gap and corner
PH_H, PH_GAP, PH_R = 600, 28, 30


def shadow(box, r, alpha=34, blur=16, dy=6):
    m = Image.new("L", (W, H), 0)
    x0, y0, x1, y1 = box
    ImageDraw.Draw(m).rounded_rectangle((x0, y0 + dy, x1, y1 + dy), r, fill=alpha)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.putalpha(m.filter(ImageFilter.GaussianBlur(blur)))
    return out


def rounded(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255)
    return m


def hairline(img, box, r):
    edge = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle(box, r, outline=(0, 0, 0, 20), width=2)
    img.alpha_composite(edge)


def ground():
    return Image.new("RGBA", (W, H), BG + (255,))


def web(page):
    """page: the product's page, any size; scaled to run off the right."""
    w = W - PAGE_X + 40
    p = page.convert("RGB")
    p = p.resize((w, round(p.height * w / p.width)), Image.LANCZOS)
    h = H - PAGE_Y + 40
    if p.height < h:
        a = np.asarray(p)
        p = Image.fromarray(np.vstack([a, np.repeat(a[-1:], h - p.height, axis=0)]))
    p = p.crop((0, 0, w, h)).convert("RGBA")
    p.putalpha(rounded(p.size, PAGE_R))
    img = ground()
    box = (PAGE_X, PAGE_Y, PAGE_X + w, PAGE_Y + h)
    img.alpha_composite(shadow(box, PAGE_R))
    img.alpha_composite(p, (PAGE_X, PAGE_Y))
    hairline(img, box, PAGE_R)
    return img


def phones(screens):
    """screens: the app's screens, left to right, each scaled to PH_H tall."""
    # As tall as PH_H, unless that would take them nearer the sides than
    # the web pages come to the top
    wide = sum(s.width / s.height for s in screens)
    h = min(PH_H, round((W - 2 * 150 - PH_GAP * (len(screens) - 1)) / wide))
    scaled = [s.convert("RGB").resize((round(s.width * h / s.height), h), Image.LANCZOS) for s in screens]
    total = sum(s.width for s in scaled) + PH_GAP * (len(scaled) - 1)
    x, y = (W - total) // 2, (H - h) // 2
    img = ground()
    for s in scaled:
        box = (x, y, x + s.width, y + h)
        img.alpha_composite(shadow(box, PH_R, alpha=30, blur=14, dy=5))
        s = s.convert("RGBA")
        s.putalpha(rounded(s.size, PH_R))
        img.alpha_composite(s, (x, y))
        hairline(img, box, PH_R)
        x += s.width + PH_GAP
    return img


# -- the products' pages ---------------------------------------------------

# The old cover videos (1080 square): where the laptop's screen starts, and
# the floating panel over it (left, top, bottom), and when its charts are
# drawn: the still, and where the reel's video starts
SCREEN = (314, 228)
PANELS = {"ravelin": (48, 284, 550), "getground": (48, 472, 841)}
PANEL_R = 20
STILL_AT = {"ravelin": 7.34, "getground": 7.2}


def dashboard(slug, frame):
    """A frame of the old laptop cover, as the bare page with its panel."""
    px, py0, py1 = PANELS[slug]
    f = frame.convert("RGB")
    sx, sy = SCREEN
    screen = f.crop((sx, sy, 1080, 1080))
    k = 2.0  # work at twice the screen's size, so the panel's edge is clean
    # Under the panel, the screen's left columns showed the panel itself:
    # carry the sidebar down from just above it instead
    a = np.asarray(screen).copy()
    top, bot = py0 - sy - 4, min(py1 - sy + 8, a.shape[0])
    a[top:bot, :20] = a[top - 1 : top, :20]
    page = Image.fromarray(a).resize((round(screen.width * k), round(screen.height * k)), Image.LANCZOS).convert("RGBA")
    panel = f.crop((px, py0, 1080, py1))
    panel = panel.resize((round(panel.width * k), round(panel.height * k)), Image.LANCZOS).convert("RGBA")
    m = Image.new("L", panel.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, panel.width + 100, panel.height - 1), round(PANEL_R * k), fill=255)
    panel.putalpha(m)
    at = (28, round((py0 - sy) * k))
    sh = Image.new("L", page.size, 0)
    ImageDraw.Draw(sh).rounded_rectangle((at[0], at[1] + 6, page.width + 50, at[1] + panel.height + 6), 40, fill=26)
    s = Image.new("RGBA", page.size, (0, 0, 0, 0))
    s.putalpha(sh.filter(ImageFilter.GaussianBlur(20)))
    page.alpha_composite(s)
    page.alpha_composite(panel, at)
    return page


def practice_page():
    cover = Image.open(f"{WORK}/practice-cover.png").convert("RGBA")
    # Its window, below the browser's bar
    return cover.crop((130, 170 + 52, cover.width, cover.height))


def macro_screen(t, clean=None):
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(t), "-i", f"{WORK}/macro-screen.mp4", "-frames:v", "1", "-f", "image2pipe",
         "-vcodec", "png", "-"],
        capture_output=True, check=True,
    ).stdout
    from io import BytesIO
    img = Image.open(BytesIO(out)).convert("RGB")
    if clean:
        # The recording's touch marker, on plain white: paint it out
        ImageDraw.Draw(img).ellipse(clean, fill=(255, 255, 255))
    return img


# -- output ----------------------------------------------------------------


def save(slug, img):
    img.convert("RGB").save(f"{WORK}/{slug}-reel.jpg", quality=85, optimize=True)


def frames(path, start=0.0, size=(1080, 1080)):
    """The video's frames, from start to the end and then round from the top,
    so the loop's first frame is the still's"""
    w, h = size
    loop = (
        f"[0]trim=start={start},setpts=PTS-STARTPTS[a];[0]trim=end={start},setpts=PTS-STARTPTS[b];"
        "[a][b]concat=n=2:v=1[v]"
    )
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", path, "-filter_complex", loop, "-map", "[v]", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    while True:
        buf = p.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        yield Image.frombytes("RGB", (w, h), buf)


def video(slug, src, make, start, rate=30):
    out = f"{WORK}/{slug}-reel"
    enc = [
        subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(rate),
             "-i", "-", *args, path],
            stdin=subprocess.PIPE,
        )
        for path, args in [
            (out + ".mp4", ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "25", "-preset", "slow", "-movflags", "+faststart"]),
            (out + ".webm", ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "38", "-b:v", "0", "-row-mt", "1"]),
        ]
    ]
    first = True
    for f in frames(src, start):
        img = make(f)
        if first:
            save(slug, img)
            first = False
        data = img.convert("RGB").tobytes()
        for e in enc:
            e.stdin.write(data)
    for e in enc:
        e.stdin.close()
        e.wait()


if __name__ == "__main__":
    import sys
    only = sys.argv[1:]
    want = lambda s: not only or s in only
    if want("practice"):
        save("practice", web(practice_page()))
    if want("scene"):
        save("scene", phones([Image.open(f"{WORK}/scene-{n}.png") for n in ("home", "add-gig", "profile")]))
    if want("macro"):
        save("macro", phones([macro_screen(0), macro_screen(4.4, (428, 478, 560, 608)), macro_screen(10.2)]))
    for slug in PANELS:
        if want(slug):
            video(slug, f"{WORK}/{slug}-cover.mp4", lambda f, s=slug: web(dashboard(s, f)), STILL_AT[slug])
    print("done")

"""The homepage reel's slides: one 16:9 picture per project, all on the same
soft grey, in one of two mockups shared by every project.

Web products sit in one light browser window, set in from the top left and
running off the right and bottom, its address bar naming the product. Phone
apps are two screens in one light phone, side by side and staggered, rising
from the bottom edge. Ravelin's and GetGround's pages come from their old
cover videos, the floating panel laid back into the page; those two also get
a video, which plays while the reel is held on them. Practice's page is its
own site's app window (practice-app.png); Macro's screens are its site's
(macro-home.png, macro-trends.png).

Writes public/images/work/<slug>-reel.jpg, and <slug>-reel.mp4/.webm for the
ones that move.

    python3 scripts/make-reel.py [slug ...]
"""
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WORK = "public/images/work"
W, H = 1280, 720
BG = (247, 247, 247)  # .cover-ground in globals.css
FONT = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"

# The browser: its top left, corner, and bar
WIN_X, WIN_Y, WIN_R = 72, 60, 16
BAR_H = 46
BAR = (246, 246, 246)
# The phone: its width, corner and bezel, the gap between two, and how much
# lower the second stands
PH_W, PH_R, PH_BEZEL, PH_GAP, PH_STAGGER = 330, 52, 9, 48, 56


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


def hairline(img, box, r, alpha=20):
    edge = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle(box, r, outline=(0, 0, 0, alpha), width=2)
    img.alpha_composite(edge)


def ground():
    return Image.new("RGBA", (W, H), BG + (255,))


def browser(page, url):
    """page: the product's page, any size, scaled to the window's width."""
    w, h = W - WIN_X + 40, H - WIN_Y + 40  # runs off right and bottom
    win = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    d = ImageDraw.Draw(win)
    d.rectangle((0, 0, w, BAR_H), fill=BAR + (255,))
    d.line((0, BAR_H, w, BAR_H), fill=(232, 232, 232, 255), width=1)
    # Three quiet dots, and the address in the middle of what shows
    for i in range(3):
        cx = 24 + i * 20
        d.ellipse((cx - 6, BAR_H / 2 - 6, cx + 6, BAR_H / 2 + 6), fill=(222, 222, 222, 255))
    font = ImageFont.truetype(FONT, 15)
    tw = d.textlength(url, font=font)
    pw, ph = max(260, tw + 48), 28
    mid = (W - WIN_X) / 2
    d.rounded_rectangle((mid - pw / 2, BAR_H / 2 - ph / 2, mid + pw / 2, BAR_H / 2 + ph / 2), 8, fill=(236, 236, 236, 255))
    d.text((mid, BAR_H / 2), url, font=font, fill=(120, 120, 120, 255), anchor="mm")
    p = page.convert("RGB")
    p = p.resize((w, round(p.height * w / p.width)), Image.LANCZOS)
    room = h - BAR_H - 1
    if p.height < room:  # carry the foot of the page on down
        a = np.asarray(p)
        p = Image.fromarray(np.vstack([a, np.repeat(a[-1:], room - p.height, axis=0)]))
    win.alpha_composite(p.crop((0, 0, w, room)).convert("RGBA"), (0, BAR_H + 1))
    win.putalpha(rounded(win.size, WIN_R))
    img = ground()
    box = (WIN_X, WIN_Y, WIN_X + w, WIN_Y + h)
    img.alpha_composite(shadow(box, WIN_R))
    img.alpha_composite(win, (WIN_X, WIN_Y))
    hairline(img, box, WIN_R)
    return img


def phones(screens):
    """screens: two of the app's screens, whole (status bar and all)."""
    sw = PH_W - 2 * PH_BEZEL
    total = len(screens) * PH_W + PH_GAP * (len(screens) - 1)
    x = (W - total) // 2
    img = ground()
    for i, s in enumerate(screens):
        s = s.convert("RGB")
        s = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS).convert("RGBA")
        s.putalpha(rounded(s.size, PH_R - PH_BEZEL))
        bh = s.height + 2 * PH_BEZEL
        y = 64 + i * PH_STAGGER
        body = Image.new("RGBA", (PH_W, bh), (255, 255, 255, 255))
        body.putalpha(rounded(body.size, PH_R))
        body.alpha_composite(s, (PH_BEZEL, PH_BEZEL))
        box = (x, y, x + PH_W, y + bh)
        img.alpha_composite(shadow(box, PH_R, alpha=40, blur=18, dy=8))
        img.alpha_composite(body, (x, y))
        hairline(img, box, PH_R, alpha=22)
        x += PH_W + PH_GAP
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


URLS = {"practice": "ourpractice.co", "ravelin": "dashboard.ravelin.com", "getground": "app.getground.co.uk"}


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
        save("practice", browser(Image.open(f"{WORK}/practice-app.png"), URLS["practice"]))
    if want("scene"):
        save("scene", phones([Image.open(f"{WORK}/scene-{n}.png") for n in ("home", "profile")]))
    if want("macro"):
        save("macro", phones([Image.open(f"{WORK}/macro-{n}.png") for n in ("home", "trends")]))
    for slug in PANELS:
        if want(slug):
            video(slug, f"{WORK}/{slug}-cover.mp4", lambda f, s=slug: browser(dashboard(s, f), URLS[s]), STILL_AT[slug])
    print("done")

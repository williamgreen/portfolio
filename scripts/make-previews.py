"""The homepage's project previews, all in one style on the same soft grey.

Web products sit in a light browser window, its chrome taken from Practice's
own (the window's top left at the same place in each); phone apps sit in one
light, borderless phone, centred, running off the bottom. Ravelin's and
GetGround's come from their cover videos: the laptop's screen goes into the
window, and the floating panel over it is lifted out and laid back inside the
window. Macro's phone plays its screen recording; Scene's is a still.

Writes public/images/work/<slug>-preview.jpg (720px), and for the ones that
move, <slug>-preview.mp4 and .webm (1080px).

    python3 scripts/make-previews.py
"""
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WORK = "public/images/work"
S = 1096  # the canvas, as Practice's cover was drawn
OUT = 1080
BG = (247, 247, 247)  # .cover-ground in globals.css

# Practice's window, as drawn on its cover
WIN_X, WIN_Y = 130, 170
CHROME_H = 52  # the bar and its hairline
WIN_R = 22

# The source cover videos (1080 square): where the laptop's screen starts,
# and the floating panel over it
SCREEN = (314, 228)
PANELS = {"ravelin": (48, 284, 553), "getground": (48, 472, 844)}
PANEL_R = 20


def shadow(size, box, r, alpha=40, blur=14, dy=6):
    m = Image.new("L", size, 0)
    x0, y0, x1, y1 = box
    ImageDraw.Draw(m).rounded_rectangle((x0, y0 + dy, x1, y1 + dy), r, fill=alpha)
    m = m.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.putalpha(m)
    return out


def rounded(size, r, corners=(True, True, True, True)):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255, corners=corners)
    return m


def ground():
    return Image.new("RGBA", (S, S), BG + (255,))


# -- the browser window --------------------------------------------------

practice = Image.open(f"{WORK}/practice-cover.png").convert("RGBA")
CHROME = practice.crop((WIN_X, WIN_Y, S, WIN_Y + CHROME_H))


def window(content):
    """content: the page, (S - WIN_X) wide, at least to the canvas's foot."""
    w, h = S - WIN_X + 40, S - WIN_Y + 40  # runs off right and bottom
    page = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    page.alpha_composite(CHROME, (0, 0))
    page.alpha_composite(content.crop((0, 0, w, h - CHROME_H)), (0, CHROME_H))
    page.putalpha(rounded((w, h), WIN_R))
    img = ground()
    img.alpha_composite(shadow((S, S), (WIN_X, WIN_Y, WIN_X + w, WIN_Y + h), WIN_R))
    img.alpha_composite(page, (WIN_X, WIN_Y))
    return img


def dashboard(slug, frame):
    """A frame of the old laptop cover, as the window's page."""
    px, py0, py1 = PANELS[slug]
    f = frame.convert("RGB")
    sx, sy = SCREEN
    screen = f.crop((sx, sy, 1080, 1080))
    k = (S - WIN_X + 40) / screen.width
    # Under the panel, the screen's left columns showed the panel itself:
    # carry the sidebar down from just above it instead
    a = np.asarray(screen).copy()
    top, bot = py0 - sy - 4, min(py1 - sy + 8, a.shape[0])
    edge = int(40 / k)
    a[top:bot, :edge] = a[top - 1 : top, :edge]
    screen = Image.fromarray(a)
    page = screen.resize((S - WIN_X + 40, round(screen.height * k)), Image.LANCZOS).convert("RGBA")
    pad = Image.new("RGBA", (page.width, S), (255, 255, 255, 255))
    pad.alpha_composite(page, (0, 0))
    # The panel, back inside the window
    panel = f.crop((px, py0, 1080, py1))
    panel = panel.resize((round(panel.width * k), round(panel.height * k)), Image.LANCZOS).convert("RGBA")
    pr = round(PANEL_R * k)
    panel.putalpha(rounded(panel.size, pr, (True, False, False, True)))
    at = (28, round((py0 - sy) * k))
    pad.alpha_composite(
        shadow(pad.size, (at[0], at[1], at[0] + panel.width, at[1] + panel.height), pr, alpha=28, blur=12, dy=4)
    )
    pad.alpha_composite(panel, at)
    return window(pad)


# -- the phone -----------------------------------------------------------

PH_W, PH_Y, PH_BEZEL = 520, 170, 12
PH_R = 80


def phone(screen):
    """screen: the app, any size; scaled to the phone's width."""
    sw = PH_W - 2 * PH_BEZEL
    s = screen.convert("RGB")
    s = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS)
    sh = S - PH_Y + 40
    if s.height < sh:  # carry the foot of the screen on down
        a = np.asarray(s)
        s = Image.fromarray(np.vstack([a, np.repeat(a[-1:], sh - s.height, axis=0)]))
    s = s.crop((0, 0, sw, sh)).convert("RGBA")
    s.putalpha(rounded(s.size, PH_R - PH_BEZEL))
    x = (S - PH_W) // 2
    body = Image.new("RGBA", (PH_W, sh + PH_BEZEL), (255, 255, 255, 255))
    body.putalpha(rounded(body.size, PH_R))
    # A hairline round the body, so it holds its edge on the grey
    edge = Image.new("RGBA", body.size, (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle((0, 0, PH_W - 1, body.height + PH_R), PH_R, outline=(0, 0, 0, 18), width=2)
    body.alpha_composite(edge)
    body.alpha_composite(s, (PH_BEZEL, PH_BEZEL))
    img = ground()
    img.alpha_composite(shadow((S, S), (x, PH_Y, x + PH_W, PH_Y + body.height), PH_R))
    img.alpha_composite(body, (x, PH_Y))
    return img


# -- output --------------------------------------------------------------


def frames(path, size):
    w, h = size
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    while True:
        buf = p.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        yield Image.frombytes("RGB", (w, h), buf)


def fps(path):
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    n, d = r.split("/")
    return float(n) / float(d)


def still(slug, img):
    img.convert("RGB").resize((720, 720), Image.LANCZOS).save(f"{WORK}/{slug}-preview.jpg", quality=86, optimize=True)


def video(slug, src, make, size):
    rate = fps(src)
    out = f"{WORK}/{slug}-preview"
    enc = [
        subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OUT}x{OUT}", "-r", str(rate),
             "-i", "-", *args, path],
            stdin=subprocess.PIPE,
        )
        for path, args in [
            (out + ".mp4", ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-movflags", "+faststart"]),
            (out + ".webm", ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "36", "-b:v", "0", "-row-mt", "1"]),
        ]
    ]
    first = True
    for f in frames(src, size):
        img = make(f)
        if first:
            still(slug, img)
            first = False
        data = img.convert("RGB").resize((OUT, OUT), Image.LANCZOS).tobytes()
        for e in enc:
            e.stdin.write(data)
    for e in enc:
        e.stdin.close()
        e.wait()


if __name__ == "__main__":
    still("practice", Image.alpha_composite(ground(), practice))
    still("scene", phone(Image.open(f"{WORK}/scene-home.png")))
    video("macro", f"{WORK}/macro-screen.mp4", phone, (572, 916))
    for slug in PANELS:
        video(slug, f"{WORK}/{slug}-cover.mp4", lambda f, s=slug: dashboard(s, f), (1080, 1080))
    print("done")

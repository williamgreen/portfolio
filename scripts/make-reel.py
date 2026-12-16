"""The homepage reel's slides: one 16:9 picture per project, all on the same
soft grey, in one of two mockups shared by every project.

Web products sit in one light browser window, set in from the top left and
running off the right and bottom, its address bar naming the product. Phone
apps are two screens in the same iPhone, side by side and staggered, rising
from the bottom edge.

Sources:
- Practice: its own site's app window (public/images/work/practice-app.png)
- Ravelin, GetGround: their dashboards rebuilt from their old cover videos,
  as pages in scripts/reel-pages/, rendered here with Playwright
- Scene: its site's screenshots, already in the iPhone
  (scripts/reel-pages/scene-*.png, from ourscene.uk/screenshots)
- Macro: its site's screens (macro-home.png, macro-trends.png), put in that
  same iPhone

Writes public/images/work/<slug>-reel.jpg.

    python3 scripts/make-reel.py [slug ...]
"""
import os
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
# The phones: how wide each stands, the gap between two, where the first's
# top is, and how much lower the second stands
PH_W, PH_GAP, PH_TOP, PH_STAGGER = 300, 64, 56, 64
# The iPhone (Scene's screenshots, 1660 x 3372): its screen, and the screen's
# corner
PAGES = "scripts/reel-pages"
DEVICE_SCREEN, DEVICE_R = (76, 54, 1584, 3323), 200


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


def device(screen):
    """A bare screen (status bar and all) in the iPhone Scene's site uses."""
    frame = Image.open(f"{PAGES}/scene-home.png").convert("RGBA")
    x0, y0, x1, y1 = DEVICE_SCREEN
    s = screen.convert("RGB").resize((x1 - x0, y1 - y0), Image.LANCZOS).convert("RGBA")
    s.putalpha(rounded(s.size, DEVICE_R))
    frame.alpha_composite(s, (x0, y0))
    return frame


def phones(devices):
    """devices: two of the app's screens, each already in the iPhone."""
    total = len(devices) * PH_W + PH_GAP * (len(devices) - 1)
    x = (W - total) // 2
    img = ground()
    for i, d in enumerate(devices):
        d = d.convert("RGBA")
        d = d.resize((PH_W, round(d.height * PH_W / d.width)), Image.LANCZOS)
        y = PH_TOP + i * PH_STAGGER
        # A soft shadow from the phone's own outline
        m = Image.new("L", (W, H), 0)
        m.paste(d.getchannel("A").point(lambda a: a * 40 // 255), (x, y + 10))
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sh.putalpha(m.filter(ImageFilter.GaussianBlur(18)))
        img.alpha_composite(sh)
        img.alpha_composite(d, (x, y))
        x += PH_W + PH_GAP
    return img


def page(slug):
    """A page in scripts/reel-pages, rendered at twice its size."""
    out = f"/tmp/reel-{slug}.png"
    js = (
        "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();"
        "const p=await b.newPage({viewport:{width:1180,height:820},deviceScaleFactor:2});"
        f"await p.goto('file://{os.path.abspath(PAGES)}/{slug}.html');await p.waitForTimeout(300);"
        f"await p.screenshot({{path:'{out}'}});await b.close()}})()"
    )
    subprocess.run(["node", "-e", js], check=True)
    return Image.open(out)


URLS = {"practice": "ourpractice.co", "ravelin": "dashboard.ravelin.com", "getground": "app.getground.co.uk"}


def save(slug, img):
    img.convert("RGB").save(f"{WORK}/{slug}-reel.jpg", quality=88, optimize=True)


if __name__ == "__main__":
    import sys
    only = sys.argv[1:]
    want = lambda s: not only or s in only
    if want("practice"):
        save("practice", browser(Image.open(f"{WORK}/practice-app.png"), URLS["practice"]))
    for slug in ("ravelin", "getground"):
        if want(slug):
            save(slug, browser(page(slug), URLS[slug]))
    if want("scene"):
        save("scene", phones([Image.open(f"{PAGES}/scene-{n}.png") for n in ("home", "profile")]))
    if want("macro"):
        save("macro", phones([device(Image.open(f"{WORK}/macro-{n}.png")) for n in ("home", "trends")]))
    print("done")

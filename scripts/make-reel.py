"""The homepage reel's slides: one 16:9 picture per project, in one of two
mockups shared by every project, on nothing: the reel lays its grey under
them, so only the mockup moves from one project to the next. The shadows
are kept, as transparent black.

Web products sit in one light browser window, in the middle, clear of both
sides and running off the bottom, its address bar naming the product. Phone
apps are two screens in the same iPhone, side by side and staggered, rising
from the bottom edge.

Sources:
- Practice: its own site's app window (public/images/work/practice-app.png)
- Ravelin, GetGround: their dashboards rebuilt from their old cover videos,
  as pages in scripts/reel-pages/, rendered here with Playwright
- Scene: its site's screenshots, already in the iPhone
  (scripts/reel-pages/scene-*.png, from ourscene.uk/screenshots)
- Macro: its screen from its old cover video (macro-screen.mp4), in that
  same iPhone, moving: it also gets a video, played while the reel is held
  on it

Each also moves, in a short loop played while the reel is held on it:
- Practice: its own site's demo, the cursor going through Ella's tabs,
  recorded frame by frame (scripts/capture.cjs) from ourpractice.co
- Ravelin, GetGround: their sparklines (and Ravelin's chart) clear and draw
  back in, the pages' own #play animation, recorded the same way
- Scene: a gig being added, the Add a Gig sheet coming up over My Gigs
  (scene-add-gig.png), a ticket scanned, and the gig coming into the list
- Macro: as above

Writes public/images/work/<slug>-reel.webp, the loop's first frame, and
<slug>-reel.mp4/.webm (those on the grey: video has no transparency).

Needs Pillow, numpy, ffmpeg on PATH, and for recording, Playwright (on
NODE_PATH) and Chrome. REEL_FONT: where Inter Medium is.

    python3 scripts/make-reel.py [slug ...]
"""
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WORK = "public/images/work"
W, H = 1280, 720
BG = (247, 247, 247)  # .cover-ground in globals.css
BG_DARK = (34, 34, 34)  # and in dark
# Inter Medium; REEL_FONT for where it is on this machine
FONT = os.environ.get("REEL_FONT", "/usr/share/fonts/opentype/inter/Inter-Medium.otf")

# The browser: how far in from either side, its top, corner, and bar
WIN_X, WIN_Y, WIN_R = 120, 60, 16
BAR_H = 46
BAR = (246, 246, 246)
# The phones: how wide each stands, the gap between two, where the first's
# top is, and how much lower the second stands. Both stand wholly in the
# frame, a little below centre to clear the reel's bars over its top (and
# the site sets each slide 6px lower, 24px here)
PH_W, PH_GAP, PH_TOP, PH_STAGGER = 256, 56, 64, 40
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
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def on_grey(img, bg=BG):
    out = Image.new("RGBA", (W, H), bg + (255,))
    out.alpha_composite(img)
    return out


def browser(page, url):
    """page: the product's page, any size, scaled to the window's width."""
    w, h = W - 2 * WIN_X, H - WIN_Y + 40  # in the middle, running off the bottom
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
    mid = w / 2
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


_FRAMES = {}


def device(screen, width=PH_W, top=False):
    """A bare screen (status bar and all) in the iPhone Scene's site uses,
    the phone `width` wide. A screen of another shape is fitted to the
    screen's width; with `top`, it's set at the top and its last row carried
    on down (for Macro's, cut from a video that shows only the top of it)."""
    if width not in _FRAMES:
        f = Image.open(f"{PAGES}/scene-home.png").convert("RGBA")
        _FRAMES[width] = f.resize((width, round(f.height * width / f.width)), Image.LANCZOS)
    frame = _FRAMES[width].copy()
    k = width / 1660
    x0, y0, x1, y1 = (round(v * k) for v in DEVICE_SCREEN)
    w, h = x1 - x0, y1 - y0
    s = screen.convert("RGB")
    if top:
        s = s.resize((w, round(s.height * w / s.width)), Image.LANCZOS)
        a = np.asarray(s)
        if a.shape[0] < h:
            a = np.vstack([a, np.repeat(a[-1:], h - a.shape[0], axis=0)])
        s = Image.fromarray(a[:h])
    else:
        s = s.resize((w, h), Image.LANCZOS)
    s = s.convert("RGBA")
    s.putalpha(rounded(s.size, round(DEVICE_R * k)))
    frame.alpha_composite(s, (x0, y0))
    return frame


def phones(devices):
    """devices: two of the app's screens, each already in the iPhone."""
    total = len(devices) * PH_W + PH_GAP * (len(devices) - 1)
    x = (W - total) // 2
    img = ground()
    for i, d in enumerate(devices):
        d = d.convert("RGBA")
        if d.width != PH_W:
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


URLS = {"practice": "ourpractice.co", "ravelin": "dashboard.ravelin.com", "getground": "app.getground.co.uk"}


def frames(path, size):
    w, h = size
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    while True:
        buf = p.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        yield Image.frombytes("RGB", (w, h), buf)


# How long each loop runs: as long as the reel shows a project that moves
# (VIDEO_TURN_MS in components/home/reel.tsx). One that's over sooner holds
# its last frame to the end
LOOP_S = 4.0


def video(slug, imgs, rate=30):
    """Writes <slug>-reel.mp4/.webm from 16:9 pictures, and the first as the
    still; and -reel-dark.mp4/.webm, the same on the dark grey."""
    imgs = list(imgs)
    imgs += [imgs[-1]] * max(round(LOOP_S * rate) - len(imgs), 0)
    enc = [(bg, enc) for bg, out in ((BG, f"{WORK}/{slug}-reel"), (BG_DARK, f"{WORK}/{slug}-reel-dark")) for enc in [
        subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(rate),
             "-i", "-", *args, path],
            stdin=subprocess.PIPE,
        )
        for path, args in [
            (out + ".mp4", ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-movflags", "+faststart"]),
            (out + ".webm", ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "36", "-b:v", "0", "-row-mt", "1"]),
        ]
    ]]
    for i, img in enumerate(imgs):
        if i == 0:
            save(slug, img)
        grounds = {bg: on_grey(img, bg).convert("RGB").tobytes() for bg in (BG, BG_DARK)}
        for bg, e in enc:
            e.stdin.write(grounds[bg])
    for _, e in enc:
        e.stdin.close()
        e.wait()


# Macro: its screen cut from its cover video (macro-screen.mp4, by
# make-work-art.py), three steps of logging a meal, cut from across the
# recording: the calories dragged up from nothing to 520 (twice as fast as
# recorded), a tap on to the next step, as recorded, and the protein
# dragged up (twice as fast again); beside its day as it ends up (a frame
# from later in the same video). The cut has only the top three quarters of
# the screen, so the rest is drawn in: the colour along its foot carried on
# down, and while a value's being dragged, the fill under the line, which
# rises with the finger as far as the cut shows it (fitted to it there, and
# carried on below)
MACRO_SIZE = (572, 916)
MACRO_TODAY_AT = 11.0
# Each step: from and to (seconds into the recording), and how many of its
# frames to keep (every one, or every other)
MACRO_STEPS = [(12.75, 15.5, 2), (0.45, 1.6, 1), (1.6, 4.1, 2)]
MACRO_FULL_H = 1240  # the whole screen's height, at the cut's width
WHITE = 250


def macro_full(shots):
    """The cut's frames, each drawn on down to the whole screen's height."""
    a = [np.asarray(f.convert("RGB")).astype(int) for f in shots]
    h, w = a[0].shape[:2]

    def finger(f):
        # The grey touch dot, on the right
        sub = f[100:, 380:]
        r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
        ys, _ = np.nonzero((abs(r - g) < 6) & (abs(g - b) < 6) & (r > 170) & (r < 212))
        return ys.mean() + 100 if len(ys) > 300 else None

    def line(f):
        # The top of the fill, along the left edge, if it reaches the cut
        col = f[:, 20]
        if col[-1].min() >= WHITE:
            return None
        y = h - 1
        while y > 0 and col[y].min() < WHITE:
            y -= 1
        return y + 1

    seen = [(finger(f), line(f), f) for f in a]
    # How the line follows the finger, from where both show
    pts = [(fy, ly) for fy, ly, _ in seen if fy is not None and ly is not None and ly < h - 4]
    drag = len(pts) > 2  # a step with no drag just has its foot carried on
    if drag:
        k, c = np.polyfit([p[0] for p in pts], [p[1] for p in pts], 1)
        fill = next(f[-1, 20] for fy, ly, f in seen if ly is not None)
    out = []
    for fy, ly, f in seen:
        ext = np.repeat(f[-1:, 20:21], MACRO_FULL_H - h, axis=0).repeat(w, axis=1)
        if drag and ly is None and fy is not None:
            top = round(c + k * fy)  # under the cut, where the line is
            if top < MACRO_FULL_H:
                ext[max(top - h, 0):] = fill
                if top >= h:
                    ext[top - h] = fill - 14  # the line itself, a shade darker
        out.append(Image.fromarray(np.vstack([f, ext]).astype(np.uint8)))
    return out


def macro_reel():
    src = f"{WORK}/macro-screen.mp4"
    shots = list(frames(src, MACRO_SIZE))
    right = device(shots[round(MACRO_TODAY_AT * 30)], top=True)
    clip = [f for a, b, every in MACRO_STEPS for f in macro_full(shots[round(a * 30):round(b * 30):every])]
    video("macro", (phones([device(f), right]) for f in clip))


def record(cfg):
    """Frames of a page, recorded by scripts/capture.cjs (see there)."""
    import json, tempfile, glob
    out = tempfile.mkdtemp(prefix="reel-")
    path = f"{out}/config.json"
    with open(path, "w") as f:
        json.dump({**cfg, "out": out}, f)
    subprocess.run(["node", "scripts/capture.cjs", path], check=True)
    return [Image.open(f) for f in sorted(glob.glob(f"{out}/*.png"))]


# Practice: its site's app window with Ella's profile open, and Jess's cursor
# (the site's own, which it moves through a demo of its own, here a little
# quicker) going to her Program tab, then Nutrition. The window's stage is
# let out to its full height; the quotes under it are hidden
PRACTICE = {
    "url": "https://www.ourpractice.co/",
    "viewport": {"width": 1440, "height": 1300},
    "clip": ".win__body",
    "duration": 4000,
    "setup": """
      const st = document.querySelector('.hero__stage'); st.style.height = 'auto'; st.style.overflow = 'visible';
      document.querySelectorAll('[class*=marquee]').forEach(e => e.style.visibility = 'hidden');
      await new Promise(r => setTimeout(r, 2500));
      const win = document.querySelector('.win');
      win.dispatchEvent(new FocusEvent('focusin'));
      document.querySelectorAll('.win .tr')[0].click();
      await new Promise(r => setTimeout(r, 1500));
      const c = document.querySelector('[data-cursor]');
      window.__c = c;
      window.__moveTo = (el, dx, dy) => { const w = win.getBoundingClientRect(), r = el.getBoundingClientRect();
        c.style.transform = 'translate(' + (r.left - w.left + dx) + 'px,' + (r.top - w.top + dy) + 'px)' };
      window.__who = () => document.querySelectorAll('.win .tr .who')[0];
      window.__tab = (t) => document.querySelector('[data-drawer] [data-tab="' + t + '"]');
      c.style.transition = 'none'; __moveTo(__who(), 40, 12); c.classList.add('is-on'); void c.offsetWidth;
      c.style.transition = 'transform .55s cubic-bezier(.45, 0, .2, 1), opacity .3s';
      document.getAnimations().forEach(a => { try { a.finish() } catch (e) {} });
      await new Promise(r => setTimeout(r, 400));
    """,
    "events": [
        e
        for t, tab, dx in ((150, "program", 18), (1450, "nutrition", 20))
        for e in (
            [t, f"__moveTo(__tab('{tab}'), {dx}, 10)"],
            [t + 600, "__c.classList.add('is-click')"],
            [t + 680, f"__tab('{tab}').click()"],
            [t + 760, "__c.classList.remove('is-click')"],
        )
    ],
}


def practice_app(img):
    # Cut above the foot of the app's panel, so it carries on down off the
    # bottom rather than ending short of it
    return img.crop((0, 0, img.width, 1250))


def dashboard(slug):
    """A page in scripts/reel-pages, its #play loop recorded."""
    return record({
        "url": f"file://{os.path.abspath(PAGES)}/{slug}.html#play",
        "viewport": {"width": 1180, "height": 820},
        "clip": "body",
        "duration": round(LOOP_S * 1000),
    })


# Scene: on My Gigs, the Add a Gig sheet comes up over the list, dimming
# it, and Scan ticket is pressed; the sheet goes, and the gig that ticket
# was for comes into the list. Its card is out of the list while the sheet's
# up, gone under the dimming. All on the bare screens, 1000 x 2169
SCENE_LOOP = LOOP_S
SHEET_TOP, SHEET_R = 1062, 64
GIG = (24, 985, 976, 1266)  # Drug Church's card, and the dashes up to it
SCAN = (56, 1287, 950, 1457)  # the Scan ticket row


def ease(t, a=0.0, b=1.0, p=3):
    """0 to 1 between times a and b, quick to start and slow to settle."""
    t = min(max((t - a) / (b - a), 0), 1)
    return 1 - (1 - t) ** p


def scene_frames(rate=30):
    home = Image.open(f"{WORK}/scene-home.png").convert("RGBA")
    add = Image.open(f"{WORK}/scene-add-gig.png").convert("RGBA")
    w, h = home.size
    # The list without the gig, its card painted out
    bare = home.copy()
    ImageDraw.Draw(bare).rectangle(GIG, fill=(0, 0, 0, 255))
    card = home.crop(GIG)
    # The sheet, cut out of its screenshot along its rounded top
    sheet = add.crop((0, SHEET_TOP, w, h))
    m = Image.new("L", sheet.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((6, 0, w + SHEET_R, sheet.height + SHEET_R), SHEET_R, fill=255)
    sheet.putalpha(m)
    sx0, sy0, sx1, sy1 = SCAN
    press = Image.new("RGBA", (sx1 - sx0, sy1 - sy0), (255, 255, 255, 0))
    pm = Image.new("L", press.size, 0)
    ImageDraw.Draw(pm).rounded_rectangle((0, 0, press.width - 1, press.height - 1), 40, fill=255)

    for f in range(round(SCENE_LOOP * rate)):
        t = f / rate
        up = ease(t, 0.2, 0.6) - ease(t, 1.45, 1.75, 2)  # the sheet: 0 down, 1 up
        img = home.copy() if t < 0.5 else bare.copy()
        # The gig comes in once the sheet's gone: up out of a little scale
        k = ease(t, 1.8, 2.25)
        if t >= 0.5 and k > 0:
            s = 0.94 + 0.06 * k
            c = card.resize((round(card.width * s), round(card.height * s)), Image.LANCZOS)
            a = c.getchannel("A").point(lambda v: round(v * k))
            c.putalpha(a)
            cx = GIG[0] + (card.width - c.width) // 2
            cy = GIG[1] + (card.height - c.height) // 2 + round(16 * (1 - k))
            img.alpha_composite(c, (cx, cy))
        if up > 0:
            img.alpha_composite(Image.new("RGBA", (w, h), (0, 0, 0, round(120 * up))))
            sh = sheet.copy()
            p = ease(t, 0.85, 0.95) - ease(t, 1.2, 1.4)  # Scan ticket, pressed
            if p > 0:
                pr = press.copy()
                pr.putalpha(pm.point(lambda v: round(v * 0.09 * p)))
                sh.alpha_composite(pr, (sx0, sy0 - SHEET_TOP))
            img.alpha_composite(sh, (0, SHEET_TOP + round((h - SHEET_TOP) * (1 - up))))
        yield img


# Beside it, the profile: once the gig's in, its ratings' bars rise up out
# of their empty tracks, the three-star then the five-star, each number
# going from 0 to its count as it goes
BAR_FOOT, TRACK_H, BAR_R, LABEL_GAP = 1219, 16, 8, 14
BARS = [  # x across, full height, its number's box, and when it rises
    ((421, 580), 26, (470, 1150, 530, 1179), 2.35),
    ((771, 929), 128, (820, 1048, 880, 1077), 2.45),
]
ZERO = (645, 1159, 705, 1188)  # an empty one's 0
TRACK = (590, 1200, 761, 1222)  # an empty one's track


def profile_frames(rate=30):
    profile = Image.open(f"{WORK}/scene-profile.png").convert("RGBA")
    base = profile.copy()
    d = ImageDraw.Draw(base)
    track, zero = profile.crop(TRACK), profile.crop(ZERO)
    for (x0, x1), _, _, _ in BARS:
        d.rectangle((x0 - 6, 1040, x1 + 6, 1222), fill=(25, 25, 25, 255))
        base.alpha_composite(track, (x0 - 6 + (x1 - x0 - 159) // 2, TRACK[1]))
    labels = [profile.crop(box) for _, _, box, _ in BARS]
    for f in range(round(LOOP_S * rate)):
        t = f / rate
        img = base.copy()
        d = ImageDraw.Draw(img)
        for ((x0, x1), full, box, at), label in zip(BARS, labels):
            k = ease(t, at, at + 0.5)
            h = round(full * k)
            if h > 1:
                d.rounded_rectangle((x0, BAR_FOOT - h, x1, BAR_FOOT), min(BAR_R, h // 2), fill=(255, 255, 255, 255))
            top = BAR_FOOT - max(h, TRACK_H) - LABEL_GAP - label.height
            cx = (x0 + x1) // 2
            img.alpha_composite(Image.blend(zero, label, k), (cx - label.width // 2, top))
        yield img


def scene_reel():
    video("scene", (phones([device(a), device(b)]) for a, b in zip(scene_frames(), profile_frames())))


def save(slug, img):
    img.save(f"{WORK}/{slug}-reel.webp", quality=90, alpha_quality=100, method=6)


if __name__ == "__main__":
    import sys
    only = sys.argv[1:]
    want = lambda s: not only or s in only
    if want("practice"):
        video("practice", (browser(practice_app(f), URLS["practice"]) for f in record(PRACTICE)))
    for slug in ("ravelin", "getground"):
        if want(slug):
            video(slug, (browser(f, URLS[slug]) for f in dashboard(slug)))
    if want("scene"):
        scene_reel()
    if want("macro"):
        macro_reel()
    print("done")

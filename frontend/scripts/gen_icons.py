"""Generate PWA PNG icons with no third-party deps (pure stdlib).
Draws the same motif as icon.svg: teal rounded square + white bars + yellow trend.
Run: python3 scripts/gen_icons.py
"""
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public"

TEAL = (11, 114, 133)
TEAL2 = (12, 133, 153)
WHITE = (255, 255, 255)
YELLOW = (255, 212, 59)


def blend(dst, src, a):
    return tuple(round(d * (1 - a) + s * a) for d, s in zip(dst, src))


def make_canvas(size, bg=None):
    # RGBA, transparent by default
    return [[(0, 0, 0, 0) for _ in range(size)] for _ in range(size)]


def put(canvas, x, y, color, a=1.0):
    if 0 <= x < len(canvas) and 0 <= y < len(canvas):
        dr, dg, db, da = canvas[y][x]
        out_a = a + da * (1 - a)
        if out_a == 0:
            return
        rgb = blend((dr, dg, db), color, a / out_a if out_a else a)
        canvas[y][x] = (rgb[0], rgb[1], rgb[2], round(out_a * 255) / 255)


def fill_rounded_rect(canvas, x0, y0, x1, y1, radius, color_fn, aa=True):
    for y in range(int(y0), int(y1)):
        for x in range(int(x0), int(x1)):
            # rounded corner alpha
            cx = min(max(x, x0 + radius), x1 - radius)
            cy = min(max(y, y0 + radius), y1 - radius)
            dx, dy = x - cx, y - cy
            dist = (dx * dx + dy * dy) ** 0.5
            if radius <= 0:
                a = 1.0
            elif dist <= radius - 1:
                a = 1.0
            elif dist >= radius:
                a = max(0.0, radius - dist + 1) if aa else 0.0
            else:
                a = 1.0 - (dist - (radius - 1))
            if a <= 0:
                continue
            color = color_fn(x, y) if callable(color_fn) else color_fn
            put(canvas, x, y, color, a)


def draw_line(canvas, p0, p1, width, color):
    x0, y0 = p0
    x1, y1 = p1
    steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    r = width / 2
    for i in range(steps + 1):
        t = i / steps
        cx = x0 + (x1 - x0) * t
        cy = y0 + (y1 - y0) * t
        for yy in range(int(cy - r - 1), int(cy + r + 2)):
            for xx in range(int(cx - r - 1), int(cx + r + 2)):
                d = ((xx - cx) ** 2 + (yy - cy) ** 2) ** 0.5
                a = max(0.0, min(1.0, r - d + 0.5))
                if a > 0:
                    put(canvas, xx, yy, color, a)


def render(size, maskable=False):
    c = make_canvas(size)
    s = size

    def grad(x, y):
        t = (x + y) / (2 * s)
        return tuple(round(a + (b - a) * t) for a, b in zip(TEAL2, TEAL))

    if maskable:
        fill_rounded_rect(c, 0, 0, s, s, 0, grad)
        pad = 0.16 * s  # extra safe zone for maskable
    else:
        fill_rounded_rect(c, 0, 0, s, s, 0.22 * s, grad)
        pad = 0.0

    def sx(v):
        # map 512-space coords into [pad, s-pad]
        return pad + v / 512 * (s - 2 * pad)

    bars = [(150, 296, 44, 86), (234, 244, 44, 138), (318, 180, 44, 202)]
    for bx, by, bw, bh in bars:
        fill_rounded_rect(
            c, sx(bx), sx(by), sx(bx + bw), sx(by + bh), 0.027 * s, WHITE
        )

    pts = [(150, 232), (246, 168), (318, 206), (398, 138)]
    for i in range(len(pts) - 1):
        draw_line(
            c,
            (sx(pts[i][0]), sx(pts[i][1])),
            (sx(pts[i + 1][0]), sx(pts[i + 1][1])),
            0.043 * s,
            YELLOW,
        )
    # end dot
    ex, ey = sx(398), sx(138)
    rr = 0.04 * s
    for yy in range(int(ey - rr - 1), int(ey + rr + 2)):
        for xx in range(int(ex - rr - 1), int(ex + rr + 2)):
            d = ((xx - ex) ** 2 + (yy - ey) ** 2) ** 0.5
            a = max(0.0, min(1.0, rr - d + 0.5))
            if a > 0:
                put(c, xx, yy, YELLOW, a)
    return c


def write_png(canvas, path):
    size = len(canvas)
    raw = bytearray()
    for row in canvas:
        raw.append(0)  # filter type 0
        for (r, g, b, a) in row:
            raw += bytes((r, g, b, round(a * 255)))
    compressed = zlib.compress(bytes(raw), 9)

    def chunk(typ, data):
        c = struct.pack(">I", len(data)) + typ + data
        return c + struct.pack(">I", zlib.crc32(typ + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    Path(path).write_bytes(png)
    print("wrote", path)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    write_png(render(192), OUT / "icon-192.png")
    write_png(render(512), OUT / "icon-512.png")
    write_png(render(512, maskable=True), OUT / "icon-512-maskable.png")
    write_png(render(180), OUT / "apple-touch-icon.png")

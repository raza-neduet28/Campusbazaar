"""Generate CampusBazaar PWA icons (Pillow + NumPy).

Usage: python scripts/generate_icons.py
Outputs: public/pwa-192x192.png, public/pwa-512x512.png,
         public/maskable-icon-512x512.png, public/apple-touch-icon.png
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"


def cubic(p0, p1, p2, p3, steps=28):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def gradient_background(width: int) -> Image.Image:
    y, x = np.mgrid[0:width, 0:width].astype(np.float32) / (width - 1)
    t = np.clip(0.52 * x + 0.48 * y, 0, 1)

    top = np.array([38, 132, 94], dtype=np.float32)   # #26845e
    bottom = np.array([8, 55, 39], dtype=np.float32)  # #083727
    rgb = top[None, None, :] * (1 - t[..., None]) + bottom[None, None, :] * t[..., None]

    # Soft glow in the top-left and a deeper vignette bottom-right.
    glow = np.exp(-(((x - 0.18) ** 2) + ((y - 0.16) ** 2)) / 0.08)
    rgb += glow[..., None] * np.array([22, 35, 22], dtype=np.float32)
    vignette = np.clip(((x - 1.0) ** 2 + (y - 1.0) ** 2) * 0.5, 0, 1)
    rgb -= vignette[..., None] * np.array([7, 18, 13], dtype=np.float32)

    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    return Image.fromarray(rgb, mode="RGB").convert("RGBA")


def draw_mark(draw: ImageDraw.ImageDraw, w: int, content_scale: float) -> None:
    cx = w / 2
    cy = w / 2
    s = (w / 1024) * content_scale

    def p(x, y):
        return (cx + (x - 512) * s, cy + (y - 512) * s)

    def poly(points, fill):
        draw.polygon([p(x, y) for x, y in points], fill=fill)

    def curve_line(points, fill, width):
        drawn = [p(x, y) for x, y in points]
        draw.line(drawn, fill=fill, width=max(1, int(width * s)), joint="curve")

    # Shadow / cover behind the open pages.
    shadow_offset = 26
    left_shadow = (
        cubic((150, 322), (264, 286), (398, 306), (500, 370))
        + [(500, 762)]
        + cubic((500, 762), (390, 720), (260, 692), (150 + 8, 676 + shadow_offset))
    )
    poly([(x - 6, y + shadow_offset) for x, y in left_shadow], (4, 34, 23, 105))
    right_shadow = (
        cubic((524, 370), (626, 306), (760, 286), (874, 322))
        + [(866, 676 + shadow_offset)]
        + cubic((866, 676 + shadow_offset), (758, 692), (626, 720), (524, 762))
    )
    poly([(x + 6, y + shadow_offset) for x, y in right_shadow], (4, 34, 23, 105))

    # Left page.
    left_page = (
        cubic((146, 316), (262, 282), (396, 302), (500, 370), steps=32)
        + [(500, 750)]
        + cubic((500, 750), (394, 684), (264, 660), (146, 676), steps=32)
    )
    poly(left_page, (226, 244, 234, 255))

    # Right page.
    right_page = (
        cubic((524, 370), (628, 302), (762, 282), (878, 316), steps=32)
        + [(878, 676)]
        + cubic((878, 676), (760, 660), (630, 684), (524, 750), steps=32)
    )
    poly(right_page, (255, 255, 255, 255))

    # Thin page edge highlight along the top.
    curve_line(cubic((146, 316), (262, 282), (396, 302), (500, 370), steps=32), (255, 255, 255, 135), 5)
    curve_line(cubic((524, 370), (628, 302), (762, 282), (878, 316), steps=32), (255, 255, 255, 255), 5)

    # Spine shading.
    draw.line([p(504, 380), p(504, 748)], fill=(20, 82, 58, 45), width=max(1, int(14 * s)))
    draw.line([p(520, 380), p(520, 748)], fill=(20, 82, 58, 38), width=max(1, int(14 * s)))

    # Page text lines.
    line_color = (25, 100, 72, 66)
    for i, y in enumerate((470, 520, 570, 620)):
        end_x = 430 if i != 3 else 365
        curve_line(
            [(210, y + i * 6), (end_x, y + 28 + i * 2)],
            line_color,
            17,
        )
    for i, y in enumerate((470, 520, 570, 620)):
        start_x = 590 if i != 3 else 650
        curve_line(
            [(start_x, y + 28 + i * 2), (814, y + i * 6)],
            line_color,
            17,
        )

    # Saffron bookmark ribbon on the right page.
    ribbon = [(696, 350), (742, 338), (742, 602), (719, 574), (696, 602)]
    poly(ribbon, (251, 180, 36, 255))
    poly([(696, 350), (706, 347), (706, 592), (696, 602)], (217, 142, 10, 90))

    # Small sparkle accents.
    star = cubic((806, 182), (810, 208), (822, 220), (848, 224), steps=12) + cubic(
        (848, 224), (822, 228), (810, 240), (806, 266), steps=12
    ) + cubic((806, 266), (802, 240), (790, 228), (764, 224), steps=12) + cubic(
        (764, 224), (790, 220), (802, 208), (806, 182), steps=12
    )
    poly(star, (255, 255, 255, 185))


def build_icon(size: int, *, rounded: bool, content_scale: float) -> Image.Image:
    work = size * 2
    base = gradient_background(work)

    # Decorative translucent rings.
    deco = Image.new("RGBA", (work, work), (0, 0, 0, 0))
    dd = ImageDraw.Draw(deco)
    dd.ellipse(
        (work * 0.62, -work * 0.28, work * 1.34, work * 0.44),
        fill=(255, 255, 255, 14),
    )
    dd.ellipse(
        (-work * 0.36, work * 0.64, work * 0.28, work * 1.28),
        fill=(255, 255, 255, 10),
    )
    base = Image.alpha_composite(base, deco)

    mark = Image.new("RGBA", (work, work), (0, 0, 0, 0))
    draw_mark(ImageDraw.Draw(mark), work, content_scale)
    base = Image.alpha_composite(base, mark)

    if rounded:
        mask = Image.new("L", (work, work), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, work - 1, work - 1), radius=int(work * 0.22), fill=255
        )
        base.putalpha(mask)

    return base.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    build_icon(192, rounded=True, content_scale=0.9).save(PUBLIC / "pwa-192x192.png")
    build_icon(512, rounded=True, content_scale=0.9).save(PUBLIC / "pwa-512x512.png")
    build_icon(512, rounded=False, content_scale=0.82).save(PUBLIC / "maskable-icon-512x512.png")
    build_icon(180, rounded=False, content_scale=0.88).save(PUBLIC / "apple-touch-icon.png")
    print("Generated PWA icons in", PUBLIC)


if __name__ == "__main__":
    main()

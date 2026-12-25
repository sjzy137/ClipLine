#!/usr/bin/env python3
"""Render the tray-menu icons to bitmaps.

  python3 tools/make_menu_icons.py      (needs cairosvg and Pillow)

The shapes come from src/icons.js (the same line-icon family the right-click
menus use), so add or change an icon there first. Native Windows menus take
bitmaps, not SVG, so each size and theme gets one strip:
src-tauri/icons/menu/menu-{light,dark}.png, 16 px icons side by side in the
order of NAMES below. Only 16 px: the menu library (muda) draws every menu
icon into a 16×16 bitmap whatever the display scale, so a bigger source would
just be shrunk and blurred. main.rs (`menu_icon`) slices the strip with the
same order — keep TRAY_ICON_NAMES there in step with NAMES here.
"""
import io, os, re
import cairosvg
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMES = ["clipboard", "note", "shot", "monitor", "collage", "notePlus", "pause", "play",
         "edge", "edgeOff", "gear", "download", "restart", "power", "hang"]
SIZE = 16
# Ink for a light menu (Windows 11 menus are near white) and for a dark one.
INK = {"light": "#3d3d3d", "dark": "#dcdcdc"}

src = open(os.path.join(ROOT, "src", "icons.js"), encoding="utf-8").read()
paths = dict(re.findall(r"^\s*(\w+):\s*'([^']*)'", src, re.M))

def render(name, size, ink):
    # A touch heavier than in the web menus: bitmaps lose some weight when
    # they are snapped to the pixel grid.
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="{size}" height="{size}" '
           f'fill="none" stroke="{ink}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">'
           f'{paths[name].replace("currentColor", ink)}</svg>')
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size)
    return Image.open(io.BytesIO(png)).convert("RGBA")

out = os.path.join(ROOT, "src-tauri", "icons", "menu")
os.makedirs(out, exist_ok=True)
for theme, ink in INK.items():
    strip = Image.new("RGBA", (SIZE * len(NAMES), SIZE), (0, 0, 0, 0))
    for i, n in enumerate(NAMES):
        strip.paste(render(n, SIZE, ink), (i * SIZE, 0))
    p = os.path.join(out, f"menu-{theme}.png")
    strip.save(p, optimize=True)
    print("wrote", os.path.relpath(p, ROOT))

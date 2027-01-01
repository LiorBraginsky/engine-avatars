"""Packs the cut layers into one picture and its map: python3 pack.py, from any folder. Needs Pillow and NumPy."""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parent.parent / "avatars" / "chibi" / "model"
SCALE = 0.3   # drawn at 0.14 of the layers in a 224 px canvas at 2x, so this leaves room
GAP = 8       # empty pixels around every piece, or smaller mipmaps would mix neighbours
WIDTH = 2048

layers = json.loads((HERE / "layers.json").read_text())
moves = json.loads((HERE / "moves.json").read_text())
sheet = Image.new("RGBA", (WIDTH, 4096))
pieces = {}
x = y = row = 0
for name, (left, top, w, h) in sorted(layers.items(), key=lambda item: -item[1][3]):
    image = Image.open(HERE / "layers" / f"{name}.webp").convert("RGBA")
    pw, ph = math.ceil(w * SCALE), math.ceil(h * SCALE)
    if x + pw + 2 * GAP > WIDTH:
        x, y, row = 0, y + row, 0
    small = image.convert("RGBa").resize((pw, ph), Image.LANCZOS).convert("RGBA")
    sheet.paste(small, (x + GAP, y + GAP))
    # which cells of the mesh have something in them, a margin of a quarter cell included
    step = 20 if name.startswith("tail") or name.endswith("T") else 400 if name.startswith("fin") else 26
    nx, ny = math.ceil(w / step), math.ceil(h / step)
    alpha = np.pad(np.asarray(image.getchannel("A").resize((nx * 4, ny * 4), Image.BOX)), 1, mode="edge")
    cells = "".join("1" if alpha[j * 4:j * 4 + 6, i * 4:i * 4 + 6].max() > 2 else "0" for j in range(ny) for i in range(nx))
    pieces[name] = {"box": [left, top, w, h], "at": [x + GAP, y + GAP, pw, ph], "step": step, "cells": f"{int(cells[::-1], 2):x}", **moves.get(name, {})}
    x += pw + 2 * GAP
    row = max(row, ph + 2 * GAP)
height = y + row
sheet.crop((0, 0, WIDTH, height)).save(OUT / "chibi.webp", quality=92, method=6)
(OUT / "chibi.json").write_text(json.dumps({"size": [WIDTH, height], "pieces": pieces}, separators=(",", ":")) + "\n")
print(WIDTH, height, (OUT / "chibi.webp").stat().st_size, (OUT / "chibi.json").stat().st_size)

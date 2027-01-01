"""How every point of one drawing of the mute moves to the next one: python3 between.py, from any folder, before pack.py.
Needs NumPy and OpenCV. Marks give the large movement, optical flow the fine one. Writes moves.json."""
import base64
import json
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).parent
FRAMES = ["mut0", "mut1", "mut2", "mut3"]
STEP = 26  # the mesh of pack.py
UNIT = 2   # offsets are stored in steps of two pixels, one signed byte each
HALF = 1024
# the same spot in all four drawings, in a grid of 500 over the figure
MARKS = """40,73 40,110 30,207 30,193|78,195 90,195 72,210 82,215|372,62 388,90 403,187 402,185|350,185 362,185 372,205 385,200
232,107 240,108 252,118 270,118|103,242 112,240 150,247 150,233|200,323 216,327 258,320 262,325|250,100 260,100 270,108 283,105
135,50 142,50 140,57 160,55|200,8 210,8 205,10 225,12|213,288 235,292 262,292 280,293|322,272 332,280 343,277 353,275
283,325 296,325 327,327 340,322|255,357 265,358 300,362 315,362|14,210 22,213 17,215 25,225|78,467 108,380 130,325 145,285
95,443 130,352 138,290 140,250|78,495 92,410 122,375 140,320|62,490 60,440 45,425 60,372|100,515 90,477 75,458 95,425
377,467 368,378 380,335 365,295|362,443 350,352 390,303 362,265|380,495 385,410 380,370 375,330|397,480 406,435 440,425 428,375
365,515 360,483 380,465 360,435|157,490 155,470 148,464 140,478|293,490 295,472 302,470 318,478|207,487 208,487 213,490 225,487
259,487 260,487 267,490 273,483|183,503 180,503 180,503 172,503|278,500 282,500 278,503 268,503|120,600 120,600 115,595 117,600
305,600 307,600 308,595 308,605|80,820 80,820 78,820 78,820|350,820 350,820 350,820 350,820|170,700 170,700 170,700 170,700
270,700 270,700 270,700 270,700|450,540 450,540 450,540 450,540"""
marks = np.array([[[float(v) for v in p.split(",")] for p in row.split()] for row in MARKS.replace("\n", "|").split("|")])
marks = (marks * 1.18 + [230, 0]) * HALF / 1000
ys, xs = np.mgrid[:HALF, :HALF].astype(np.float32)
layers = json.loads((HERE / "layers.json").read_text())


def read(name):
    x, y, w, h = layers[name]
    whole = np.zeros((HALF * 2, HALF * 2, 4), np.float32)
    whole[y:y + h, x:x + w] = cv2.imread(str(HERE / "layers" / f"{name}.webp"), cv2.IMREAD_UNCHANGED)
    whole[..., :3] *= whole[..., 3:] / 255
    return cv2.resize(whole, (HALF, HALF), interpolation=cv2.INTER_AREA)


def spread(a, b):
    """A smooth displacement that takes the points a to the points b."""
    line = np.linalg.lstsq(np.c_[a, np.ones(len(a))], b - a, rcond=None)[0]
    total, moved = 0, 0
    for p, rest in zip(a, b - a - np.c_[a, np.ones(len(a))] @ line):
        k = ((xs - p[0]) ** 2 + (ys - p[1]) ** 2 + 225) ** -1.5
        total, moved = total + k, moved + k[..., None] * rest
    return (np.dstack([xs, ys, np.ones_like(xs)]) @ line + moved / total[..., None]).astype(np.float32)


def warp(image, by):
    return cv2.remap(image, xs + by[..., 0], ys + by[..., 1], cv2.INTER_LINEAR)


def gray(image):
    return cv2.cvtColor((image[..., :3] + (255 - image[..., 3:]) * 0.45).clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)


def movement(a, b, field):
    for sigma in (14, 11, 9):
        flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        flow.setFinestScale(1)
        flow.setPatchSize(12)
        flow.setPatchStride(4)
        found = cv2.medianBlur(flow.calc(gray(a), gray(warp(b, field)), None), 5)
        both = ((a[..., 3] > 200) & (warp(b, field)[..., 3] > 200)).astype(np.float32) + 1e-3
        found = cv2.GaussianBlur(found * both[..., None], (0, 0), sigma) / cv2.GaussianBlur(both, (0, 0), sigma)[..., None]
        found *= np.minimum(1, 14 / (np.hypot(found[..., 0], found[..., 1])[..., None] + 1e-6))
        field = warp(field, found) + found
    return field


def packed(name, field):
    x, y, w, h = layers[name]
    nx, ny = -(-w // STEP), -(-h // STEP)
    gx, gy = np.meshgrid(x + w * np.arange(nx + 1) / nx, y + h * np.arange(ny + 1) / ny)
    at = cv2.remap(field, (gx / 2).astype(np.float32), (gy / 2).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return base64.b64encode(np.round(at * 2 / UNIT).clip(-127, 127).astype(np.int8).tobytes()).decode()


if __name__ == "__main__":
    pictures = [read(name) for name in FRAMES]
    moves = {name: {} for name in FRAMES}
    for i in range(len(FRAMES) - 1):
        for a, b, way in ((i, i + 1, "next"), (i + 1, i, "back")):
            moves[FRAMES[a]][way] = packed(FRAMES[a], movement(pictures[a], pictures[b], spread(marks[:, a], marks[:, b])))
    (HERE / "moves.json").write_text(json.dumps(moves) + "\n")
    print((HERE / "moves.json").stat().st_size)

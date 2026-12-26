#!/usr/bin/env python3
"""Genera retratos PNG limpios y escenas completas sin bordes de recorte duros."""

from __future__ import annotations

from collections import deque
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps
from rembg import remove
from scipy.ndimage import binary_fill_holes, label as nd_label

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "public" / "imagenes"

# Recortes cerrados a un solo personaje en la portada (800×1280), sin solapar al vecino.
PORTADA_BOXES: dict[str, tuple[int, int, int, int]] = {
    "tone": (48, 688, 248, 1022),
    "capy": (234, 572, 462, 1112),
    "dany": (482, 748, 592, 1134),
    "mara": (538, 718, 802, 1038),
}

# Punto semilla relativo (0–1) dentro del recorte, en el cuerpo del personaje.
PORTRAIT_SEEDS: dict[str, tuple[float, float]] = {
    "tone": (0.52, 0.55),
    "capy": (0.50, 0.52),
    "dany": (0.62, 0.48),
    "mara": (0.46, 0.52),
}

# Segunda semilla cuando el cuerpo queda partido (p. ej. Capy y el pato en el recorte).
PORTRAIT_EXTRA_SEEDS: dict[str, list[tuple[float, float]]] = {
    "capy": [(0.62, 0.50)],
}

# Limpia el borde del recorte donde podría colarse el personaje vecino.
SKY_RGB = (217, 237, 243)

# Franjas del recorte (x0–x1 en 0–1) pintadas de cielo para no arrastrar al vecino.
NEIGHBOR_EXCLUDE: dict[str, list[tuple[float, float]]] = {
    "capy": [(0.0, 0.10)],
    "dany": [(0.0, 0.18), (0.88, 1.0)],
    "mara": [(0.0, 0.15)],
}


def load_rgb(path: Path) -> Image.Image:
    return Image.open(path).convert("RGB")


def rembg_png(img: Image.Image) -> Image.Image:
    buf = BytesIO()
    img.save(buf, format="PNG")
    data = remove(buf.getvalue())
    return Image.open(BytesIO(data)).convert("RGBA")


def blocks_character_growth(y: int, x: int, rgb: np.ndarray) -> bool:
    """Césped o cielo: no atravesar hacia otro personaje."""
    r, g, b = map(int, rgb[y, x])
    if g > r + 16 and g > b + 9 and g > 108:
        return True
    if b > r + 10 and b >= g - 6 and (r + g + b) / 3 > 192:
        return True
    return False


def blocks_capy_fur(y: int, x: int, rgb: np.ndarray) -> bool:
    r, g, b = map(int, rgb[y, x])
    # Pato: amarillo y naranja del pico/patas.
    if r > 185 and g > 95 and b < 95:
        return False
    if g > 168 or (r > 150 and g > r - 10):
        return False
    if (
        r > 88
        and 55 < g < 152
        and b < 125
        and (r - g) > 12
        and (r - b) > 20
    ):
        return True
    return False


def alpha_from_seed(
    rgb: np.ndarray,
    seed_x: int,
    seed_y: int,
    *,
    extra_block=None,
) -> np.ndarray:
    h, w, _ = rgb.shape
    visited = np.zeros((h, w), dtype=bool)
    fg = np.zeros((h, w), dtype=bool)
    sx = int(np.clip(seed_x, 0, w - 1))
    sy = int(np.clip(seed_y, 0, h - 1))
    q: deque[tuple[int, int]] = deque([(sy, sx)])

    while q:
        y, x = q.popleft()
        if y < 0 or y >= h or x < 0 or x >= w or visited[y, x]:
            continue
        if blocks_character_growth(y, x, rgb):
            continue
        if extra_block is not None and extra_block(y, x, rgb):
            continue
        visited[y, x] = True
        fg[y, x] = True
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                q.append((ny, nx))

    alpha = np.where(fg, 255, 0).astype(np.uint8)
    return alpha


def flood_key_alpha(rgb: np.ndarray) -> np.ndarray:
    h, w, _ = rgb.shape
    bg = np.zeros((h, w), dtype=bool)

    def is_background(y: int, x: int) -> bool:
        r, g, b = map(int, rgb[y, x])
        if r > 248 and g > 248 and b > 242:
            return True
        if g > r + 14 and g > b + 8 and g > 105:
            return True
        if b > r + 8 and b >= g - 8 and (r + g + b) / 3 > 188:
            return True
        return False

    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if is_background(0, x):
            bg[0, x] = True
            q.append((0, x))
    for y in range(1, h):
        for x in (0, w - 1):
            if is_background(y, x) and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for x in range(1, w - 1):
        y = h - 1
        if is_background(y, x) and not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_background(ny, nx):
                bg[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(bg, 0, 255).astype(np.uint8)
    return alpha


def remove_small_specks(alpha: np.ndarray, min_pixels: int = 120) -> np.ndarray:
    h, w = alpha.shape
    visited = np.zeros((h, w), dtype=bool)
    out = alpha.copy()

    for y0 in range(h):
        for x0 in range(w):
            if visited[y0, x0] or out[y0, x0] < 24:
                continue
            q: deque[tuple[int, int]] = deque([(y0, x0)])
            visited[y0, x0] = True
            comp: list[tuple[int, int]] = []
            while q:
                y, x = q.popleft()
                comp.append((y, x))
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and out[ny, nx] >= 24:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) < min_pixels:
                for y, x in comp:
                    out[y, x] = 0
    return out


def component_at_seed(alpha: np.ndarray, seed_x: int, seed_y: int) -> np.ndarray:
    h, w = alpha.shape
    if alpha[seed_y, seed_x] < 24:
        return largest_alpha_island(alpha)
    visited = np.zeros((h, w), dtype=bool)
    comp: list[tuple[int, int]] = []
    q: deque[tuple[int, int]] = deque([(seed_y, seed_x)])
    visited[seed_y, seed_x] = True
    while q:
        y, x = q.popleft()
        comp.append((y, x))
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and alpha[ny, nx] >= 24:
                visited[ny, nx] = True
                q.append((ny, nx))
    out = np.zeros((h, w), dtype=np.uint8)
    for y, x in comp:
        out[y, x] = alpha[y, x]
    return out


def largest_alpha_island(alpha: np.ndarray) -> np.ndarray:
    h, w = alpha.shape
    visited = np.zeros((h, w), dtype=bool)
    best: list[tuple[int, int]] = []

    for y0 in range(h):
        for x0 in range(w):
            if visited[y0, x0] or alpha[y0, x0] < 24:
                continue
            q: deque[tuple[int, int]] = deque([(y0, x0)])
            visited[y0, x0] = True
            comp: list[tuple[int, int]] = []
            while q:
                y, x = q.popleft()
                comp.append((y, x))
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and alpha[ny, nx] >= 24:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) > len(best):
                best = comp

    out = np.zeros((h, w), dtype=np.uint8)
    for y, x in best:
        out[y, x] = alpha[y, x]
    return out


def despill_white(rgba: Image.Image, strength: float = 0.5) -> Image.Image:
    arr = np.array(rgba, dtype=np.float32)
    rgb, alpha = arr[:, :, :3], arr[:, :, 3]
    edge = (alpha > 24) & (alpha < 250) & (rgb.mean(axis=2) > 215)
    if not edge.any():
        return rgba
    spill = np.clip((rgb.mean(axis=2) - 205) / 50, 0, 1)
    factor = (1 - spill * strength)[edge][:, None]
    rgb[edge] = rgb[edge] * factor
    out = np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def soften_alpha(rgba: Image.Image, radius: float = 1.0) -> Image.Image:
    r, g, b, a = rgba.split()
    a = a.filter(ImageFilter.GaussianBlur(radius))
    return Image.merge("RGBA", (r, g, b, a))


def trim_transparent(rgba: Image.Image, pad_ratio: float = 0.05) -> Image.Image:
    alpha = rgba.split()[-1]
    bbox = alpha.getbbox()
    if not bbox:
        return rgba
    x0, y0, x1, y1 = bbox
    w, h = x1 - x0, y1 - y0
    pad = int(max(w, h) * pad_ratio)
    canvas = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    cropped = rgba.crop(bbox)
    canvas.paste(cropped, (pad, pad), cropped)
    return canvas


def strip_background_tints(rgba: Image.Image) -> Image.Image:
    arr = np.array(rgba)
    rgb = arr[:, :, :3].astype(np.float32)
    alpha = arr[:, :, 3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    grass = (g > r + 12) & (g > b + 6) & (g > 95)
    sky = (b > r + 4) & (b >= g - 6) & ((r + g + b) / 3 > 175)
    paper = (r > 245) & (g > 245) & (b > 245)

    remove = (alpha > 0) & (grass | sky | paper)
    alpha[remove] = 0
    arr[:, :, 3] = alpha.astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def mask_crop_borders(alpha: np.ndarray, ratio: float, sides: str) -> np.ndarray:
    h, w = alpha.shape
    m = int(w * ratio)
    out = alpha.copy()
    if sides in ("left", "both"):
        out[:, :m] = 0
    if sides in ("right", "both"):
        out[:, w - m :] = 0
    return out


def prune_left_foreign_islands(rgba: Image.Image, *, band: float = 0.22) -> Image.Image:
    """Elimina islas sueltas a la izquierda (restos del vecino) sin tocar al pato."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    alpha = arr[:, :, 3]
    opaque = alpha > 48
    left = np.arange(w)[None, :] < int(w * band)
    mask = opaque & left
    labeled, n = nd_label(mask)
    if n == 0:
        return rgba
    for comp_id in range(1, n + 1):
        ys, xs = np.where(labeled == comp_id)
        if len(xs) == 0:
            continue
        if xs.max() < int(w * 0.27) and len(xs) < 12_000:
            alpha[labeled == comp_id] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def strip_capy_sliver_beside_head(rgba: Image.Image) -> Image.Image:
    """Quita el trocito de pelaje de Capy junto a la cabeza del patito."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    head = (np.arange(h)[:, None] >= int(h * 0.11)) & (
        np.arange(h)[:, None] <= int(h * 0.43)
    )
    left = np.arange(w)[None, :] < int(w * 0.21)
    capy_sliver = (
        (r.astype(int) >= 84)
        & (r.astype(int) <= 178)
        & (g.astype(int) >= 72)
        & (g.astype(int) <= 142)
        & (b.astype(int) >= 18)
        & (b.astype(int) <= 88)
        & ((r.astype(int) - b.astype(int)) > 34)
        & ~((r.astype(int) > 188) & (g.astype(int) > 155))
    )
    alpha[capy_sliver & head & left & (alpha > 0)] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def scrub_capy_arm_left(rgba: Image.Image, band: float = 0.34) -> Image.Image:
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    duck_yellow = (r.astype(int) > 198) & (g.astype(int) > 165) & (b.astype(int) < 125)
    capy = (
        (r.astype(int) > 98)
        & (r.astype(int) < 205)
        & (g.astype(int) > 65)
        & (g.astype(int) < 145)
        & (b.astype(int) > 24)
        & (b.astype(int) < 118)
        & (
            ((r.astype(int) - g.astype(int)) > 2)
            | ((r.astype(int) - b.astype(int)) > 42)
        )
        & ~duck_yellow
    )
    left = np.arange(w)[None, :] < int(w * band)
    alpha[capy & left & (alpha > 0)] = 0
    narrow = np.arange(w)[None, :] < int(w * 0.11)
    dark_cap = (
        (r.astype(int) < 168)
        & (g.astype(int) < 128)
        & (b.astype(int) < 95)
        & (r.astype(int) > 75)
    )
    alpha[narrow & dark_cap & (alpha > 0)] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def scrub_brown_neighbor_left(rgba: Image.Image, band: float = 0.28) -> Image.Image:
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    duckish = (r.astype(int) > 165) & (g.astype(int) > 125) & (b.astype(int) < 140)
    brown = (
        (r.astype(int) > 85)
        & (g.astype(int) < 150)
        & (b.astype(int) < 115)
        & ~duckish
    )
    left = np.arange(w)[None, :] < int(w * band)
    alpha[brown & left & (alpha > 0)] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def paint_neighbor_gaps(rgb: np.ndarray, bands: list[tuple[float, float]] | None) -> np.ndarray:
    if not bands:
        return rgb
    out = rgb.copy()
    h, w, _ = out.shape
    for x0f, x1f in bands:
        x0, x1 = int(w * x0f), int(w * x1f)
        out[:, x0:x1] = SKY_RGB
    return out


def complete_feet_mirror(rgba: Image.Image, ratio: float = 0.14) -> Image.Image:
    arr = np.array(rgba)
    h, w, _ = arr.shape
    extra = max(12, int(h * ratio))
    out = np.zeros((h + extra, w, 4), dtype=np.uint8)
    out[:h] = arr
    for i in range(extra):
        src = h - 1 - (i % max(8, h // 5))
        blend = 0.82 * (1.0 - (i / extra) * 0.55)
        row = (arr[src].astype(np.float32) * blend).astype(np.uint8)
        row[:, 3] = (row[:, 3].astype(np.float32) * blend).astype(np.uint8)
        out[h + i] = row
    return Image.fromarray(out, "RGBA")


def remove_non_duck_components(rgba: Image.Image) -> Image.Image:
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]

    def duckish(rr: int, gg: int, bb: int) -> bool:
        return (rr > 130 and gg > 95 and bb < 155) or (rr > 170 and gg > 75 and bb < 95)

    visited = np.zeros((h, w), dtype=bool)
    kill = np.zeros((h, w), dtype=bool)
    left_band = int(w * 0.22)

    for y0 in range(h):
        for x0 in range(w):
            if x0 > left_band or visited[y0, x0] or alpha[y0, x0] < 24:
                continue
            q: deque[tuple[int, int]] = deque([(y0, x0)])
            comp: list[tuple[int, int]] = []
            visited[y0, x0] = True
            duck_votes = 0
            while q:
                y, x = q.popleft()
                comp.append((y, x))
                rr, gg, bb = map(int, (r[y, x], g[y, x], b[y, x]))
                if duckish(rr, gg, bb):
                    duck_votes += 1
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and alpha[ny, nx] >= 24:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if comp and duck_votes < len(comp) * 0.35:
                for y, x in comp:
                    kill[y, x] = True

    alpha[kill] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def remove_yellow_bleed(
    rgba: Image.Image, x_band: tuple[float, float] | None = None
) -> Image.Image:
    """Quita restos del patito (amarillo vivo), sin recortar el pelaje cálido de Capy."""
    arr = np.array(rgba)
    h, w = arr.shape[:2]
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    bright_duck = (
        (r.astype(int) > 182)
        & (g.astype(int) > 152)
        & (b.astype(int) < 115)
    )
    zone = np.ones((h, w), dtype=bool)
    if x_band is not None:
        zone[:, :] = False
        zone[:, int(w * x_band[0]) : int(w * x_band[1])] = True
    alpha[bright_duck & zone & (alpha > 0)] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def sharpen_rgba(rgba: Image.Image, *, radius: float = 1.15, percent: int = 145) -> Image.Image:
    r, g, b, a = rgba.split()
    rgb = Image.merge("RGB", (r, g, b))
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=2))
    return Image.merge("RGBA", (*rgb.split(), a))


def sharpen_rgb(rgb: Image.Image, *, radius: float = 1.1, percent: int = 130) -> Image.Image:
    return rgb.filter(ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=3))


def remove_detached_fragments(
    rgba: Image.Image, *, keep_largest: bool = True, max_speck: int = 14000
) -> Image.Image:
    """Elimina manchas sueltas (blanco, mariposa, trozos de vecinos)."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    alpha = arr[:, :, 3].copy()
    visited = np.zeros((h, w), dtype=bool)
    components: list[list[tuple[int, int]]] = []

    for y0 in range(h):
        for x0 in range(w):
            if visited[y0, x0] or alpha[y0, x0] < 24:
                continue
            q: deque[tuple[int, int]] = deque([(y0, x0)])
            comp: list[tuple[int, int]] = []
            visited[y0, x0] = True
            while q:
                y, x = q.popleft()
                comp.append((y, x))
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if (
                        0 <= ny < h
                        and 0 <= nx < w
                        and not visited[ny, nx]
                        and alpha[ny, nx] >= 24
                    ):
                        visited[ny, nx] = True
                        q.append((ny, nx))
            components.append(comp)

    if not components:
        return rgba
    components.sort(key=len, reverse=True)
    main = components[0]
    ys = [p[0] for p in main]
    xs = [p[1] for p in main]
    y0, y1, x0, x1 = min(ys), max(ys), min(xs), max(xs)
    cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    kill = np.zeros((h, w), dtype=bool)
    for comp in components[1:]:
        if len(comp) > max_speck:
            continue
        mys = [p[0] for p in comp]
        mxs = [p[1] for p in comp]
        mx, my = sum(mxs) / len(mxs), sum(mys) / len(mys)
        inside = (y0 - h * 0.05 <= my <= y1 + h * 0.05) and (
            x0 - w * 0.05 <= mx <= x1 + w * 0.05
        )
        dist = ((my - cy) ** 2 + (mx - cx) ** 2) ** 0.5
        if not inside or dist > max(h, w) * 0.38:
            for y, x in comp:
                kill[y, x] = True
    alpha[kill] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def remove_white_crown_specks(rgba: Image.Image) -> Image.Image:
    """Quita papel blanco suelto arriba/derecha (mariposa o cielo), no la margarita."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    sky_corner = (np.arange(h)[:, None] < int(h * 0.16)) & (
        np.arange(w)[None, :] > int(w * 0.42)
    )
    paper = (
        (r.astype(int) > 232)
        & (g.astype(int) > 232)
        & (b.astype(int) > 224)
        & (alpha > 40)
    )
    alpha[paper & sky_corner] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def strip_foreign_beside_duck_head(rgba: Image.Image) -> Image.Image:
    """Quita pelaje de Capy u otros restos a la izquierda de la cabeza del pato."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    head = (np.arange(h)[:, None] >= int(h * 0.10)) & (
        np.arange(h)[:, None] <= int(h * 0.46)
    )
    left = np.arange(w)[None, :] < int(w * 0.30)
    duck_yellow = (r.astype(int) > 168) & (g.astype(int) > 138) & (b.astype(int) < 160)
    capy_fur = (
        (r.astype(int) >= 82)
        & (r.astype(int) <= 188)
        & (g.astype(int) >= 65)
        & (g.astype(int) <= 132)
        & (b.astype(int) >= 16)
        & (b.astype(int) <= 98)
        & ((r.astype(int) - b.astype(int)) > 28)
        & ~duck_yellow
    )
    outline = (r.astype(int) < 42) & (g.astype(int) < 42) & (b.astype(int) < 42)
    tan_arm = (
        (r.astype(int) >= 95)
        & (r.astype(int) <= 175)
        & (g.astype(int) >= 88)
        & (g.astype(int) <= 128)
        & (b.astype(int) >= 20)
        & (b.astype(int) <= 85)
    )
    edge_strip = np.arange(w)[None, :] < int(w * 0.12)
    alpha[(capy_fur | tan_arm) & head & left & (alpha > 0)] = 0
    alpha[(capy_fur | tan_arm) & edge_strip & (alpha > 0)] = 0
    # Halo de contorno oscuro del trozo de Capy pegado al pato.
    alpha[outline & head & left & (alpha > 0) & ~duck_yellow] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def remove_small_yellow_blobs(
    rgba: Image.Image, *, x_min: float = 0.58, max_area: int = 7000
) -> Image.Image:
    """Elimina solo manchas pequeñas del patito en el lateral de Capy."""
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    bright = (
        (r.astype(int) > 208)
        & (g.astype(int) > 188)
        & (b.astype(int) < 92)
        & (g.astype(int) > r.astype(int) - 12)
        & (alpha > 0)
    )
    bright[:, : int(w * x_min)] = False
    visited = np.zeros((h, w), dtype=bool)
    kill = np.zeros((h, w), dtype=bool)
    for y0 in range(h):
        for x0 in range(w):
            if not bright[y0, x0] or visited[y0, x0]:
                continue
            q: deque[tuple[int, int]] = deque([(y0, x0)])
            comp: list[tuple[int, int]] = []
            visited[y0, x0] = True
            while q:
                y, x = q.popleft()
                comp.append((y, x))
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if (
                        0 <= ny < h
                        and 0 <= nx < w
                        and bright[ny, nx]
                        and not visited[ny, nx]
                    ):
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) <= max_area:
                for y, x in comp:
                    kill[y, x] = True
    alpha[kill] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def polish_portrait_complete(
    crop: Image.Image,
    seed_rel: tuple[float, float],
    *,
    exclude: list[tuple[float, float]] | None = None,
    extra_seeds: list[tuple[float, float]] | None = None,
    duck_cleanup: bool = False,
    scrub_duck_bleed: bool = False,
    mirror_sides: float = 0.0,
) -> Image.Image:
    scale = 3
    crop = crop.resize(
        (crop.width * scale, crop.height * scale), Image.Resampling.LANCZOS
    )
    pad_l, pad_t, pad_r, pad_b = 48, 36, 48, 80
    padded = Image.new(
        "RGB",
        (crop.width + pad_l + pad_r, crop.height + pad_t + pad_b),
        SKY_RGB,
    )
    padded.paste(crop, (pad_l, pad_t))
    rgb = paint_neighbor_gaps(np.array(padded), exclude)
    h, w, _ = rgb.shape
    inner_w, inner_h = crop.width, crop.height
    seed_list = [seed_rel] + (extra_seeds or [])

    def seed_xy(rel: tuple[float, float]) -> tuple[int, int]:
        return (
            pad_l + int(rel[0] * (inner_w - 1)),
            pad_t + int(rel[1] * (inner_h - 1)),
        )

    alpha = np.zeros((h, w), dtype=np.uint8)
    for rel in seed_list:
        sx, sy = seed_xy(rel)
        alpha = np.maximum(alpha, alpha_from_seed(rgb, sx, sy))
    alpha = remove_small_specks(alpha, min_pixels=200)
    merged = np.zeros((h, w), dtype=np.uint8)
    for rel in seed_list:
        sx, sy = seed_xy(rel)
        merged = np.maximum(merged, component_at_seed(alpha, sx, sy))
    alpha = merged
    out = Image.fromarray(np.dstack([rgb, alpha]), "RGBA")
    out = strip_background_tints(out)
    if duck_cleanup:
        out = remove_non_duck_components(out)
        out = scrub_brown_neighbor_left(out, band=0.30)
        out = scrub_capy_arm_left(out, band=0.34)
        out = strip_capy_sliver_beside_head(out)
        out = strip_foreign_beside_duck_head(out)
    if scrub_duck_bleed:
        out = remove_small_yellow_blobs(out)
    out = despill_white(out)
    a = np.array(out.split()[-1])
    h, w = a.shape
    if mirror_sides > 0:
        out = mirror_extend_sides(out, left=mirror_sides, right=mirror_sides)
    else:
        bb = Image.fromarray(a).getbbox()
        if bb:
            touch_l = bb[0] <= 4
            touch_r = bb[2] >= w - 5
            if touch_l:
                out = mirror_extend_sides(out, left=0.09)
            elif touch_r:
                out = mirror_extend_sides(out, right=0.09)
    foot_ratio = 0.17 if duck_cleanup else 0.14
    out = complete_feet_mirror(out, ratio=foot_ratio)
    out = soften_alpha(out, 0.55)
    out = sharpen_rgba(out)
    return trim_transparent(out, pad_ratio=0.06)


def mirror_extend_sides(rgba: Image.Image, *, left: float = 0.0, right: float = 0.0) -> Image.Image:
    if left <= 0 and right <= 0:
        return rgba
    arr = np.array(rgba)
    h, w, _ = arr.shape
    extra_l = int(w * left) if left > 0 else 0
    extra_r = int(w * right) if right > 0 else 0
    out = np.zeros((h, w + extra_l + extra_r, 4), dtype=np.uint8)
    out[:, extra_l : extra_l + w] = arr
    for i in range(extra_l):
        out[:, extra_l - 1 - i] = arr[:, min(i + 1, w - 1)]
    for i in range(extra_r):
        out[:, extra_l + w + i] = arr[:, max(w - 2 - (i % max(1, w // 4)), 0)]
    return Image.fromarray(out, "RGBA")


def needs_side_completion(alpha: np.ndarray, side: str, threshold: float = 0.08) -> bool:
    h, w = alpha.shape
    band = max(2, int(w * 0.04))
    if side == "right":
        edge = alpha[:, -band:]
        inner = alpha[:, -(band * 3) : -(band + 1)]
    else:
        edge = alpha[:, :band]
        inner = alpha[:, band : band * 3]
    return edge.mean() > 18 and inner.mean() > threshold * 255


def polish_capy_portrait(crop: Image.Image, seed_rel: tuple[float, float]) -> Image.Image:
    scale = 3
    crop = crop.resize(
        (crop.width * scale, crop.height * scale), Image.Resampling.LANCZOS
    )
    pad_l, pad_t, pad_r, pad_b = 56, 40, 56, 72
    padded = Image.new(
        "RGB",
        (crop.width + pad_l + pad_r, crop.height + pad_t + pad_b),
        SKY_RGB,
    )
    padded.paste(crop, (pad_l, pad_t))
    plate = Image.new("RGBA", padded.size, SKY_RGB + (255,))
    plate.paste(padded, (0, 0))
    rgba = rembg_png(plate)
    raw_alpha = np.array(rgba.split()[-1])
    inner_w, inner_h = crop.width, crop.height
    sx = pad_l + int(seed_rel[0] * (inner_w - 1))
    sy = pad_t + int(seed_rel[1] * (inner_h - 1))
    solid = (raw_alpha > 36).astype(np.uint8) * 255
    cleaned = np.zeros_like(solid)
    seeds = [seed_rel] + PORTRAIT_EXTRA_SEEDS.get("capy", [])
    for rel in seeds:
        csx = pad_l + int(rel[0] * (inner_w - 1))
        csy = pad_t + int(rel[1] * (inner_h - 1))
        cleaned = np.maximum(cleaned, component_at_seed(solid, csx, csy))
    cleaned = binary_fill_holes(cleaned > 0).astype(np.uint8) * 255
    cleaned = remove_small_specks(cleaned, min_pixels=220)
    rgba.putalpha(Image.fromarray(cleaned))
    rgba = strip_background_tints(rgba)
    rgba = despill_white(rgba)
    rgba = complete_feet_mirror(rgba, ratio=0.14)
    rgba = soften_alpha(rgba, 0.5)
    rgba = sharpen_rgba(rgba, radius=1.08, percent=142)
    rgba = trim_transparent(rgba, pad_ratio=0.06)
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    floor = np.arange(h)[:, None] > int(h * 0.72)
    flora = (
        floor
        & (alpha > 0)
        & (
            ((r.astype(int) > 198) & (g.astype(int) > 170) & (b.astype(int) > 198))
            | ((r.astype(int) > 175) & (g.astype(int) > 140) & (b.astype(int) > 175))
        )
    )
    alpha[flora] = 0
    arr[:, :, 3] = alpha
    rgba = Image.fromarray(arr, "RGBA")
    rgba = remove_white_crown_specks(rgba)
    rgba = remove_detached_fragments(rgba, max_speck=9_000)
    rgba = remove_small_yellow_blobs(rgba, x_min=0.58, max_area=2_800)
    a = np.array(rgba.split()[-1])
    h, w = a.shape
    bb = Image.fromarray(a).getbbox()
    if bb and bb[2] >= w - 6:
        rgba = mirror_extend_sides(rgba, right=0.08)
        rgba = trim_transparent(rgba, pad_ratio=0.05)
    return sharpen_rgba(rgba, radius=1.02, percent=132)


def polish_portrait_rembg(
    crop: Image.Image,
    seed_rel: tuple[float, float],
    *,
    extra_seeds: list[tuple[float, float]] | None = None,
    scrub_left_brown: bool = False,
) -> Image.Image:
    scale = 3
    crop = crop.resize(
        (crop.width * scale, crop.height * scale), Image.Resampling.LANCZOS
    )
    pad_l, pad_t, pad_r, pad_b = 56, 40, 56, 72
    padded = Image.new(
        "RGB",
        (crop.width + pad_l + pad_r, crop.height + pad_t + pad_b),
        SKY_RGB,
    )
    padded.paste(crop, (pad_l, pad_t))
    plate = Image.new("RGBA", padded.size, SKY_RGB + (255,))
    plate.paste(padded, (0, 0))
    rgba = rembg_png(plate)
    arr = np.array(rgba)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    if scrub_left_brown:
        duckish = (r.astype(int) > 165) & (g.astype(int) > 125) & (b.astype(int) < 140)
        brown = (
            (r.astype(int) > 85)
            & (g.astype(int) < 150)
            & (b.astype(int) < 115)
            & ~duckish
        )
        left_band = np.arange(w)[None, :] < int(w * 0.26)
        alpha[brown & left_band] = 0
    arr[:, :, 3] = alpha
    rgba = Image.fromarray(arr, "RGBA")
    inner_w = crop.width
    inner_h = crop.height
    seed_list = [seed_rel] + (extra_seeds or [])
    raw_alpha = np.array(rgba.split()[-1])
    island = largest_alpha_island(raw_alpha)
    rgba.putalpha(Image.fromarray(island))
    rgba = strip_background_tints(rgba)
    fg_alpha = np.array(rgba.split()[-1])
    cleaned = np.zeros_like(fg_alpha)
    for rel in seed_list:
        sx = pad_l + int(rel[0] * (inner_w - 1))
        sy = pad_t + int(rel[1] * (inner_h - 1))
        cleaned = np.maximum(cleaned, component_at_seed(fg_alpha, sx, sy))
    if (cleaned > 0).sum() < (fg_alpha > 0).sum() * 0.45:
        cleaned = fg_alpha
    cleaned = remove_small_specks(cleaned, min_pixels=220)
    rgba.putalpha(Image.fromarray(cleaned))
    rgba = despill_white(rgba)
    a = np.array(rgba.split()[-1])
    ext_left = 0.11 if needs_side_completion(a, "left") else 0.0
    ext_right = 0.11 if needs_side_completion(a, "right") else 0.0
    if ext_left or ext_right:
        rgba = mirror_extend_sides(rgba, left=ext_left, right=ext_right)
        rgba = soften_alpha(rgba, 0.7)
    rgba = soften_alpha(rgba, 0.55)
    rgba = sharpen_rgba(rgba)
    return trim_transparent(rgba, pad_ratio=0.07)


def polish_portrait(
    crop: Image.Image,
    seed_rel: tuple[float, float],
    border_masks: list[tuple[float, str]] | None = None,
    scale: int | None = None,
) -> Image.Image:
    if scale is None:
        scale = 2 if max(crop.size) < 420 else 1
    if scale > 1:
        crop = crop.resize((crop.width * scale, crop.height * scale), Image.Resampling.LANCZOS)

    rgb = np.array(crop.convert("RGB"))
    h, w, _ = rgb.shape
    sx = int(seed_rel[0] * (w - 1))
    sy = int(seed_rel[1] * (h - 1))
    alpha = alpha_from_seed(rgb, sx, sy)
    if border_masks:
        for ratio, sides in border_masks:
            alpha = mask_crop_borders(alpha, ratio, sides)
    alpha = remove_small_specks(alpha, min_pixels=180)
    alpha = component_at_seed(alpha, sx, sy)
    out = Image.fromarray(np.dstack([rgb, alpha]), "RGBA")
    out = strip_background_tints(out)
    out = despill_white(out)
    out = soften_alpha(out, 0.85)
    return trim_transparent(out, pad_ratio=0.06)


def save_scene_card(rgb: Image.Image, out_path: Path, target_width: int = 760) -> None:
    ratio = target_width / rgb.width
    resized = sharpen_rgb(
        rgb.resize((target_width, int(rgb.height * ratio)), Image.Resampling.LANCZOS),
        percent=120,
    )
    canvas = Image.new("RGBA", (resized.width + 48, resized.height + 48), (255, 253, 251, 0))
    card = ImageOps.expand(resized, border=18, fill=(255, 253, 251))
    canvas.paste(card, (6, 6))
    canvas.save(out_path, optimize=True)


def polish_meadow(portada: Image.Image) -> None:
    crop = portada.crop((0, 545, 800, 1195))
    crop = crop.resize((1280, 1040), Image.Resampling.LANCZOS)
    sky = Image.new("RGB", (crop.width, crop.height), (217, 237, 243))
    sky.paste(crop, (0, 0))
    sharp = sharpen_rgb(sky, percent=125)
    sharp.save(IMG / "amigos-prado.jpg", quality=93, optimize=True, progressive=True)
    sharp.save(IMG / "amigos-prado.png", optimize=True)


def polish_flowers(path: Path, out_path: Path) -> None:
    im = load_rgb(path)
    w, h = im.size
    tight = im.crop((8, 8, w - 8, h - 8))
    rgba = rembg_png(tight)
    alpha = np.array(rgba.split()[-1])
    rgba.putalpha(Image.fromarray(largest_alpha_island(alpha)))
    rgba = soften_alpha(rgba, 0.8)
    rgba = trim_transparent(rgba, 0.1)
    rgba = sharpen_rgba(rgba, radius=1.0, percent=130)
    rgba.save(out_path, optimize=True)


def polish_line(path: Path) -> None:
    rgba = Image.open(path).convert("RGBA")
    px = np.array(rgba)
    rgb = px[:, :, :3]
    near_white = (rgb.min(axis=2) > 245) | (rgb.mean(axis=2) > 252)
    near_sky = (rgb[:, :, 2] > rgb[:, :, 0] + 6) & (rgb[:, :, 2] > rgb[:, :, 1] - 4) & (rgb.mean(axis=2) > 210)
    alpha = px[:, :, 3].copy()
    alpha[near_white | near_sky] = 0
    rgba = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    rgba = soften_alpha(rgba, 0.45)
    rgba = sharpen_rgba(rgba, radius=0.95, percent=128)
    rgba.save(path, optimize=True)


def main() -> None:
    import sys

    only_portraits = "--portraits" in sys.argv
    portada = load_rgb(IMG / "portada-capy.jpg")

    for name, box in PORTADA_BOXES.items():
        seed = PORTRAIT_SEEDS[name]
        crop = portada.crop(box)
        if name == "capy":
            portrait = polish_portrait_complete(
                crop,
                seed,
                exclude=NEIGHBOR_EXCLUDE.get(name),
                extra_seeds=PORTRAIT_EXTRA_SEEDS.get(name),
            )
            portrait = remove_white_crown_specks(portrait)
            portrait = remove_detached_fragments(portrait, max_speck=9_000)
            portrait = remove_small_yellow_blobs(portrait, x_min=0.58, max_area=2_800)
            portrait = sharpen_rgba(portrait, radius=1.02, percent=132)
        else:
            portrait = polish_portrait_complete(
                crop,
                seed,
                exclude=NEIGHBOR_EXCLUDE.get(name),
                extra_seeds=PORTRAIT_EXTRA_SEEDS.get(name),
                duck_cleanup=name == "dany",
                mirror_sides=0.05 if name == "dany" else 0.0,
            )
        if name == "dany":
            portrait = prune_left_foreign_islands(portrait)
            portrait = strip_foreign_beside_duck_head(portrait)
            portrait = strip_capy_sliver_beside_head(portrait)
            portrait = prune_left_foreign_islands(portrait)
        portrait.save(IMG / f"{name}-retrato.png", optimize=True)
        print("retrato", name, portrait.size)

    if only_portraits:
        return

    muestra = load_rgb(IMG / "muestra-ilustrada-una-pequena-ayuda.png")
    scene_rgb = muestra.crop((95, 255, 905, 915))
    save_scene_card(scene_rgb, IMG / "escena-ayuda.png")

    colorear = load_rgb(IMG / "muestra-colorear-una-pequena-ayuda.png")
    ohno_rgb = colorear.crop((95, 255, 905, 915))
    save_scene_card(ohno_rgb, IMG / "escena-ohno.png")

    polish_meadow(portada)
    polish_flowers(IMG / "flores-prado.jpg", IMG / "flores-prado.png")
    polish_flowers(IMG / "flores-rosadas.jpg", IMG / "flores-rosadas.png")

    for fname in [
        "lapiz-color.png",
        "linea-capy.png",
        "linea-tone.png",
        "linea-dany.png",
        "linea-mara.png",
        "linea-sol.png",
        "mariposa-rosa.png",
        "mariposa-amarilla.png",
        "mariposa-lila.png",
    ]:
        polish_line(IMG / fname)


if __name__ == "__main__":
    main()
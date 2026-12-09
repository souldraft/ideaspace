"""Draws the Save Me icon (orange square + white bookmark) as desktop/icon.ico and docs/icon.png."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent


def draw(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 64
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(15 * s), fill=(241, 90, 36, 255))
    d.polygon([(20 * s, 14 * s), (44 * s, 14 * s), (44 * s, 50 * s), (32 * s, 41 * s), (20 * s, 50 * s)], fill="white")
    return img


big = draw(256)
big.save(ROOT / "desktop" / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
(ROOT / "docs").mkdir(exist_ok=True)
big.save(ROOT / "docs" / "icon.png")
print("icon written")

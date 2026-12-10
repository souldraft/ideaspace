# Builds brand/ideaspace.ico and desktop/icon.ico (16–256 px) from the PNGs that make-icons.js rendered. Needs Pillow.
import os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = Image.open(os.path.join(root, 'brand', 'icon-512.png')).convert('RGBA')
small = Image.open(os.path.join(root, 'brand', 'favicon-48.png')).convert('RGBA')
sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
for out in ('brand/ideaspace.ico', 'desktop/icon.ico'):
    src.save(os.path.join(root, out), format='ICO', sizes=sizes)
print('wrote ico files')

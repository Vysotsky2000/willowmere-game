"""Verify original unassociated RGBA, including RGB beneath alpha zero (Pillow QA)."""
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# Original 1536-art depth candidate cb60b106, before splitting its textures.
DEPTH = {
    'east-village': 'a3e7c992716269b1df642a8c12c2d3b7190733503843b0f661d77ebc3972080d',
    'village-2d': '585a31b1bbf1592c2d31219188f956885faffc3a713923f64d6f9a9f132da455',
}

# Original receiver textures in cd5824dc.
RECEIVERS = {'east-village': 'fb8476dd08c6706b084eae38f938aef2aca36eb58c7ab68b4b7eca9bfb3ced5f', 'village-2d': '454b55f4b9dda02f8649d8d3b158e59609562e4dea6e86c6458dbc0dca23548e'}

def decode(path):
    xml = path.read_bytes()
    assert len(xml) < 400 * 1024, path
    encoded = re.search(rb'href="data:image/png;base64,([^"]+)"', xml).group(1)
    return Image.open(BytesIO(base64.b64decode(encoded, validate=True))).convert('RGBA')

def verify(image, expected, label):
    actual = sha256(image.tobytes()).hexdigest()
    assert actual == expected, (label, actual, expected)
    print(f'{label} · {image.width}×{image.height} · {actual}')

def depth(directory, expected):
    data = (directory / 'outdoor-pieces.js').read_text()
    atlas = json.loads(data.split('window.WillowmereBankAtlas=', 1)[1].strip().removesuffix(';'))
    w, h = atlas['width'], atlas['height']
    image = Image.new('RGBA', (w, h))
    end = 0
    for name, top, height in atlas['tiles']:
        tile = decode(directory / name)
        assert tile.size == (w + 4, height + 4) and top == end
        image.paste(tile.crop((2, 2, w + 2, height + 2)), (0, top))
        end = top + height
    assert end == h
    verify(image, expected, directory.name + ' depth')

if __name__ == '__main__':
    for bank, digest in DEPTH.items():
        depth(ROOT / bank, digest)
    for bank, digest in RECEIVERS.items():
        verify(decode(ROOT / bank / 'lamp-receivers.svg'), digest, bank + ' receivers')

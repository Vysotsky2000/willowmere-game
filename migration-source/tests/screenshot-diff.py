"""Check the browser parity screenshots captured by browser-parity.py."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).parent
first=np.array(Image.open(root/'original-portrait.png').convert('RGB'), dtype=np.int16)
second=np.array(Image.open(root/'modular-portrait.png').convert('RGB'), dtype=np.int16)
assert first.shape==second.shape, (first.shape,second.shape)
mean=float(np.abs(first-second).mean())
changed=float(np.any(np.abs(first-second)>40,axis=-1).mean())
print(f'Mean RGB channel difference: {mean:.4f}/255; strongly changed pixels: {100*changed:.3f}%')
assert mean < 1.5, 'Visual comparison deviates; inspect screenshots'
assert changed < .01, 'Too many strongly changed pixels'

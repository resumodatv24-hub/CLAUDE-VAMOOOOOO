# folha de conferência: python scripts/sheet.py saida.jpg cols foto1 foto2 ...
import sys
from PIL import Image, ImageDraw
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert("RGB") for f in files]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w, rows * h), "white")
d = ImageDraw.Draw(sheet)
for i, (im, f) in enumerate(zip(ims, files)):
    x, y = (i % cols) * w, (i // cols) * h
    sheet.paste(im, (x, y)); d.rectangle([x, y, x + 60, y + 16], fill="black"); d.text((x + 3, y + 2), f.split("_")[-1].split(".")[0], fill="white")
sheet.save(out, quality=85)

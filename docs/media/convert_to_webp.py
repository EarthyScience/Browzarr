from pathlib import Path
from PIL import Image

for png_path in Path(__file__).parent.rglob("*.png"):
	Image.open(png_path).save(png_path.with_suffix(".webp"), "WEBP", quality=90, method=6)
	print(f"{png_path.name} -> {png_path.with_suffix('.webp').name}")

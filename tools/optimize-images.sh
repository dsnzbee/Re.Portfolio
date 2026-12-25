#!/bin/sh
# Rebuilds the compressed copies the website loads (assets/web) from the
# original screenshots (assets). Run again after replacing any image:
#   sh tools/optimize-images.sh
# Needs cwebp (brew install webp). Uses sips, which ships with macOS.
set -e
cd "$(dirname "$0")/.."
mkdir -p assets/web

for src in assets/banner.png assets/aboutBanner.png assets/project*.png; do
  name=$(basename "$src" .png)
  width=$(sips -g pixelWidth "$src" | awk '/pixelWidth/ {print $2}')
  for size in 800 1600; do
    target=$size
    # never upscale
    [ "$width" -lt "$size" ] && target=$width
    cwebp -quiet -q 82 -resize "$target" 0 "$src" -o "assets/web/$name-$size.webp"
  done
  echo "$name (original ${width}px wide)"
done

# Landing page copy of project2 with the Roblox menu icon trimmed off the top
width=$(sips -g pixelWidth assets/project2.png | awk '/pixelWidth/ {print $2}')
height=$(sips -g pixelHeight assets/project2.png | awk '/pixelHeight/ {print $2}')
trim=$((height / 10))
for size in 800 1600; do
  target=$size
  [ "$width" -lt "$size" ] && target=$width
  cwebp -quiet -q 82 -crop 0 "$trim" "$width" $((height - trim)) -resize "$target" 0 \
    assets/project2.png -o "assets/web/project2-hero-$size.webp"
done
echo "project2-hero"

# Newest projects (image.png, image1.png, ...) with the thin screenshot border
# trimmed off
edge=12
for src in assets/image*.png; do
  name=$(basename "$src" .png)
  width=$(sips -g pixelWidth "$src" | awk '/pixelWidth/ {print $2}')
  height=$(sips -g pixelHeight "$src" | awk '/pixelHeight/ {print $2}')
  cropw=$((width - 2 * edge))
  croph=$((height - 2 * edge))
  for size in 800 1600; do
    target=$size
    [ "$cropw" -lt "$size" ] && target=$cropw
    cwebp -quiet -q 82 -crop $edge $edge "$cropw" "$croph" -resize "$target" 0 \
      "$src" -o "assets/web/$name-$size.webp"
  done
  echo "$name"
done

# About page background: aboutBanner with the menu icons trimmed off the top
width=$(sips -g pixelWidth assets/aboutBanner.png | awk '/pixelWidth/ {print $2}')
height=$(sips -g pixelHeight assets/aboutBanner.png | awk '/pixelHeight/ {print $2}')
trim=$((height / 10))
for size in 800 1600; do
  target=$size
  [ "$width" -lt "$size" ] && target=$width
  cwebp -quiet -q 82 -crop 0 "$trim" "$width" $((height - trim)) -resize "$target" 0 \
    assets/aboutBanner.png -o "assets/web/aboutBanner-bg-$size.webp"
done
echo "aboutBanner-bg"

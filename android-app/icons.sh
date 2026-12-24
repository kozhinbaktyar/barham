#!/usr/bin/env bash
# Replaces the default Capacitor icon and splash screen (needs ImageMagick).
set -euo pipefail
cd "$(dirname "$0")"
res=android/app/src/main/res
for d in mdpi:48:108 hdpi:72:162 xhdpi:96:216 xxhdpi:144:324 xxxhdpi:192:432; do
  IFS=: read -r name size fg <<< "$d"
  convert ../icon-512.png -resize ${size}x${size} "$res/mipmap-$name/ic_launcher.png"
  convert ../icon-512.png -resize ${size}x${size} "$res/mipmap-$name/ic_launcher_round.png"
  inner=$((fg * 3 / 4))
  convert ../icon-maskable-512.png -resize ${inner}x${inner} -background black -gravity center -extent ${fg}x${fg} "$res/mipmap-$name/ic_launcher_foreground.png"
done
sed -i 's/#FFFFFF/#000000/I' "$res/values/ic_launcher_background.xml"
find "$res" -name splash.png | while read -r f; do
  dim=$(identify -format '%wx%h' "$f")
  convert ../icon-512.png -resize 200x200 -background black -gravity center -extent "$dim" "$f"
done

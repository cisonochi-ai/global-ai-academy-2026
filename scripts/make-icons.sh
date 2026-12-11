#!/usr/bin/env bash
# Build the GLOBAL AI ACADEMY icon + splash set.
#
#   ./scripts/make-icons.sh                 # generate the built-in circular mark
#   ./scripts/make-icons.sh path/to/logo.png # use the official circular logo instead
#
# Everything is derived from one square 1024px master, so replacing the logo is a
# single command and never touches application code.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ICONS="$ROOT/public/icons"
SPLASH="$ROOT/public/splash"
mkdir -p "$ICONS" "$SPLASH"

SERIF=/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf
SANS=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
NAVY='#0A1B33'
NAVY_DEEP='#061020'
GOLD='#D9B25F'
GOLD_LIGHT='#F0D69B'

MASTER=/tmp/gaa-logo-master.png
SOURCE="${1:-}"

if [ -n "$SOURCE" ] && [ -f "$SOURCE" ]; then
  echo "→ Using supplied logo: $SOURCE"
  convert "$SOURCE" -background none -resize 1024x1024^ -gravity center -extent 1024x1024 /tmp/gaa-src.png
  convert -size 1024x1024 xc:black -fill white -draw "circle 512,512 512,10" /tmp/gaa-mask.png
  convert /tmp/gaa-src.png /tmp/gaa-mask.png -alpha off -compose CopyOpacity -composite "$MASTER"
else
  echo "→ Generating the built-in circular academy mark"
  # Deep-navy disc with a soft light source.
  convert -size 1024x1024 radial-gradient:'#1D3F72'-"$NAVY_DEEP" /tmp/gaa-bg.png
  convert -size 1024x1024 xc:black -fill white -draw "circle 512,512 512,10" /tmp/gaa-mask.png
  convert /tmp/gaa-bg.png /tmp/gaa-mask.png -alpha off -compose CopyOpacity -composite /tmp/gaa-disc.png

  # Gold rings, compass studs, monogram and a small neural motif.
  convert /tmp/gaa-disc.png \
    -fill none -stroke "$GOLD" -strokewidth 18 -draw "circle 512,512 512,22" \
    -stroke "$GOLD_LIGHT" -strokewidth 3 -draw "circle 512,512 512,86" \
    -stroke "$GOLD" -strokewidth 3 -draw "line 512,60 512,96" \
    -draw "line 512,928 512,964" -draw "line 60,512 96,512" -draw "line 928,512 964,512" \
    -font "$SERIF" -pointsize 340 -kerning 14 -stroke none -fill "$GOLD_LIGHT" \
    -gravity center -annotate +0-46 "GA" \
    -fill "$GOLD" -draw "circle 430,700 430,706" -draw "circle 512,736 512,742" -draw "circle 594,700 594,706" \
    -stroke "$GOLD" -strokewidth 5 -draw "line 430,700 512,736" -draw "line 512,736 594,700" \
    -font "$SANS" -pointsize 34 -kerning 12 -stroke none -fill "$GOLD" \
    -gravity center -annotate +0+170 "AI ACADEMY" \
    "$MASTER"
fi

# --- Application icons -------------------------------------------------------
# "any" icons keep the circular silhouette on a transparent background.
for size in 48 72 96 128 144 152 167 180 192 256 384 512 1024; do
  convert "$MASTER" -resize "${size}x${size}" -depth 8 -strip "$ICONS/icon-$size.png"
done

# Maskable / adaptive icons need a full-bleed opaque plate with safe padding.
for size in 192 512; do
  convert -size "${size}x${size}" xc:"$NAVY" \
    \( "$MASTER" -resize "$((size * 78 / 100))x$((size * 78 / 100))" \) \
    -gravity center -composite -depth 8 -strip "$ICONS/maskable-$size.png"
done

# iOS home-screen icon (opaque, no alpha) and browser favicons.
convert -size 180x180 xc:"$NAVY" \( "$MASTER" -resize 152x152 \) -gravity center -composite -depth 8 -strip "$ICONS/apple-touch-icon.png"
for size in 16 32 48; do
  convert "$MASTER" -resize "${size}x${size}" -depth 8 -strip "/tmp/gaa-fav-$size.png"
done
convert /tmp/gaa-fav-16.png /tmp/gaa-fav-32.png /tmp/gaa-fav-48.png "$ICONS/favicon.ico"
cp /tmp/gaa-fav-32.png "$ICONS/favicon-32.png"
cp /tmp/gaa-fav-16.png "$ICONS/favicon-16.png"

# Shortcut icons (same identity, so Android shows the academy mark).
for size in 96 192; do
  convert "$MASTER" -resize "${size}x${size}" -strip "$ICONS/shortcut-$size.png"
done

# --- Splash / startup artwork ------------------------------------------------
# White field, deep-blue lower band, gold hairlines: logo centred above the name.
splash() {
  local w="$1" h="$2" out="$3"
  local band=$((h * 68 / 100))
  local logo=$((w * 30 / 100))
  local name_pt=$((w * 64 / 1000))
  local tag_pt=$((w * 30 / 1000))
  local logo_y=$((h * 20 / 100))
  local name_y=$((logo_y + logo + h * 4 / 100))
  local tag_y=$((name_y + h * 5 / 100))
  local rule_y=$((band - h * 4 / 100))

  convert -size "${w}x${h}" gradient:'#FFFFFF'-'#F1F5FB' \
    -fill "$NAVY" -draw "rectangle 0,${band} ${w},${h}" \
    -fill '#12305A' -draw "rectangle 0,${band} ${w},$((band + h * 3 / 100))" \
    -fill "$GOLD" -draw "rectangle 0,${band} ${w},$((band + 4))" \
    -fill "$GOLD" -draw "rectangle $((w * 36 / 100)),${rule_y} $((w * 64 / 100)),$((rule_y + 3))" \
    \( "$MASTER" -resize "${logo}x${logo}" \) -gravity northwest -geometry "+$(((w - logo) / 2))+${logo_y}" -composite \
    -font "$SERIF" -pointsize "$name_pt" -kerning 3 -fill "$NAVY" -gravity northwest \
    -annotate "+$(((w - w * 88 / 100) / 2))+${name_y}" "GLOBAL AI ACADEMY" \
    -font "$SANS" -pointsize "$tag_pt" -kerning 2 -fill '#B08A3C' -gravity north \
    -annotate "+0+${tag_y}" "Learn • Grow • Achieve" \
    -font "$SANS" -pointsize $((w * 22 / 1000)) -kerning 6 -fill "$GOLD_LIGHT" -gravity south \
    -annotate "+0+$((h * 6 / 100))" "GLOBAL DIGITAL SCHOOL" \
    -depth 8 -strip "$out"
}

# Common iOS launch sizes (portrait) — iPhone and iPad.
splash 1290 2796 "$SPLASH/apple-splash-1290x2796.png"
splash 1179 2556 "$SPLASH/apple-splash-1179x2556.png"
splash 1284 2778 "$SPLASH/apple-splash-1284x2778.png"
splash 1170 2532 "$SPLASH/apple-splash-1170x2532.png"
splash 1242 2688 "$SPLASH/apple-splash-1242x2688.png"
splash 1125 2436 "$SPLASH/apple-splash-1125x2436.png"
splash 828 1792 "$SPLASH/apple-splash-828x1792.png"
splash 750 1334 "$SPLASH/apple-splash-750x1334.png"
splash 2048 2732 "$SPLASH/apple-splash-2048x2732.png"
splash 1668 2388 "$SPLASH/apple-splash-1668x2388.png"
splash 1640 2360 "$SPLASH/apple-splash-1640x2360.png"
splash 1536 2048 "$SPLASH/apple-splash-1536x2048.png"

cp "$MASTER" "$ICONS/logo-master.png"
echo "✓ Icons and splash artwork written to public/icons and public/splash"

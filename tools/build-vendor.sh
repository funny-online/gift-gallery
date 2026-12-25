#!/usr/bin/env bash
# 重新生成 vendor/（仅在升级依赖时需要，网站本身没有构建步骤）
# 用法：tools/build-vendor.sh   需要 node、npm、python3
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; W="$(mktemp -d)"; cd "$W"
npm init -y >/dev/null
npm i --silent three@0.188.0 esbuild @fontsource/noto-serif-sc@5.3.2 @fontsource/cormorant-garamond lxgw-wenkai-webfont@1.7.0
cat > entry.js <<'J'
export * from 'three';
export { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
J
N="$W/node_modules"; F="$ROOT/vendor/fonts"
mkdir -p "$ROOT/vendor/three" "$F"/{noto-serif-sc,lxgw-wenkai,cormorant-garamond}
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile="$ROOT/vendor/three/three.bundle.min.js"
cp "$N/three/LICENSE" "$ROOT/vendor/three/"
cp "$N"/@fontsource/noto-serif-sc/{LICENSE,files/*-600-normal.woff2} "$F/noto-serif-sc/"
cp "$N"/lxgw-wenkai-webfont/{OFL.txt,files/lxgwwenkai-regular*.woff2} "$F/lxgw-wenkai/"
for w in 500 600; do cp "$N"/@fontsource/cormorant-garamond/files/cormorant-garamond-{latin,latin-ext,cyrillic}-$w-normal.woff2 "$F/cormorant-garamond/"; done
cp "$N/@fontsource/cormorant-garamond/LICENSE" "$F/cormorant-garamond/"
python3 "$ROOT/tools/build-fonts-css.py" "$N" "$F"

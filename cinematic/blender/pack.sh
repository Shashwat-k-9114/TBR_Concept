#!/bin/bash
set -e
cd /home/claude/blend
G=tools/node_modules/.bin/gltf-transform
rm -rf out/web out/pub; mkdir -p out/web out/pub
$G dedup out/gltf/venue.gltf out/web/a.glb >/dev/null
$G prune out/web/a.glb out/web/b.glb >/dev/null
$G resize out/web/b.glb out/web/c.glb --width 1024 --height 1024 >/dev/null
$G webp out/web/c.glb out/web/d.glb --quality 78 >/dev/null
(cd tools && node pack.mjs ../out/web/d.glb ../out/pub venue 2>&1 | grep wrote)
rm -rf /home/claude/tbr-cinematic/public/venue; mkdir -p /home/claude/tbr-cinematic/public/venue
cp -r out/pub/venue.json out/pub/venue /home/claude/tbr-cinematic/public/venue/
du -sh /home/claude/tbr-cinematic/public/venue

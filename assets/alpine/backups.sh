#!/bin/bash
# Generate the small embedded PNG backups from the illustrations.
set -eu
cd "$(dirname "$0")"
{
  echo 'const backupPNG = {'
  for pose in center skier fir baby tower; do
    file="$pose.png"
    if [ "$pose" = baby ]; then file=../sprites/babyzilla/run_00.png; fi
    printf "  %s: 'data:image/png;base64," "$pose"
    convert "$file" -resize 96x96 PNG32:- | base64 -w0
    echo "',"
  done
  echo '};'
} > backups.js

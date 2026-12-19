#!/usr/bin/env bash
# Usage : bash render.sh [nom-sans-extension ...]   (sans argument : toutes les maquettes)
# Injecte src/icons.html dans chaque page puis capture en PNG (2x) avec Edge headless.
set -e
cd "$(dirname "$0")"
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
mkdir -p src/_build
pages=("$@"); [ ${#pages[@]} -eq 0 ] && pages=($(cd src && ls [0-9]*.html | sed 's/\.html$//'))
for p in "${pages[@]}"; do
  w=$(grep -o 'html,body{width:[0-9]*px;height:[0-9]*px' "src/$p.html" | grep -o '[0-9]*' | sed -n 1p)
  h=$(grep -o 'html,body{width:[0-9]*px;height:[0-9]*px' "src/$p.html" | grep -o '[0-9]*' | sed -n 2p)
  node -e 'const f=require("fs");const [s,i,o]=process.argv.slice(1);f.writeFileSync(o,f.readFileSync(s,"utf8").replace("<!--ICONS-->",f.readFileSync(i,"utf8")).replace(/href="mock\.css"/,"href=\"../mock.css\"").replace(/src="weave\.js"/,"src=\"../weave.js\""))' "src/$p.html" src/icons.html "src/_build/$p.html"
  "$E" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --virtual-time-budget=6000 --window-size=$w,$h --screenshot="$(pwd -W)/$p.png" "file:///$(pwd -W)/src/_build/$p.html" 2>/dev/null
  echo "$p.png ($w x $h)"
done

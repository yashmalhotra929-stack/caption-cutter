#!/bin/sh
# Browsers keep old files for a while. This stamps the version on every file the page loads,
# so visitors always get matching, new files. Run it after changing "version" in package.json.
V=$(node -p "require('./package.json').version")
sed -i.bak -E "s/((captions|speech|draw|scene2|scene|save-video|speech-worker)\.js)(\?v=[0-9.]+)?(['\"])/\1?v=$V\4/g" index.html bench/index.html speech-worker.js
rm -f index.html.bak bench/index.html.bak speech-worker.js.bak

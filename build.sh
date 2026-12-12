#!/bin/bash
set -e
cd "$(dirname "$0")"
{
  cat src/head.html
  cat src/app.css
  cat src/theme-ours.css
  cat src/mid.html
  cat package/dist/vue.global.prod.js
  cat src/mid2.html
  cat src/js/1-core.js src/js/2-components.js src/js/3-desktop.js src/js/4-prompt.js src/js/5-chat.js src/js/6-chars.js src/js/7-memory.js src/js/8-workbench.js src/js/9-pages.js src/js/10-app.js
  cat src/tail.html
} > 我们之间的爱.html
echo "built: $(wc -c < 我们之间的爱.html) bytes"

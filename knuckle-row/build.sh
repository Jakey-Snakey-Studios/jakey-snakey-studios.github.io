#!/bin/sh
# Builds index.html from the template plus the studio shell (copy of studio/jss-shell.html from the home repo).
cd "$(dirname "$0")"
PY=$(command -v python3 >/dev/null 2>&1 && python3 -c 'print(1)' >/dev/null 2>&1 && echo python3 || echo python)
$PY - <<'EOF_PY'
t=open('index.template.html',encoding='utf-8').read(); s=open('js/jss-shell.html',encoding='utf-8').read()
open('index.html','w',encoding='utf-8',newline='\n').write(t.replace('<!--SHELL-->', s))
EOF_PY

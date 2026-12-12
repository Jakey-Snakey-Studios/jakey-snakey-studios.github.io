#!/bin/sh
# Builds index.html from the template plus the studio shell (copy of studio/jss-shell.html from the home repo).
python3 - <<'PY'
t=open('index.template.html').read(); s=open('js/jss-shell.html').read()
open('index.html','w').write(t.replace('<!--SHELL-->', s))
PY

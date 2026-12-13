#!/bin/sh
# Knuckle Row is mid-rebuild (0.10.0): all art and sound were pulled, and index.html is a holding page.
# index.template.html and js/game.js are the old 0.9.3 game, kept only as reference for the fight code.
# Building it now would publish a game with no art or sound, so this script refuses until the new cast is in.
echo "Knuckle Row is mid-rebuild: index.html is a holding page. Update this script when the new build is ready." >&2
exit 1

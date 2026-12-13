# Backlog

All 0.9.x art and sound were scrapped on Dec 13, 2026 (Jacob: "sucks big time"). 0.11.0 (same day) is the rebuilt
Vertical Slice: new 3D-rendered fighters, a new street and new sound, back on the Showcase.

## The Brawler We're Building
References: Streets of Rage 4, Final Fight, TMNT: Shredder's Revenge, Fight'N Rage, River City Girls. Original game, not a copy.

1. **Big, readable fighters.** About a third of the screen tall, with faces, muscle and clothing that read at phone size.
2. **Hits that feel heavy (the priority).** Hit-stop on every hit, screen shake on big ones, enemies stagger, fold and bounce off the ground, recorded smacks and crunches.
3. **Simple to play, deep to master.** One attack button for a four-hit combo, plus jump, grab and special. Juggles, wall bounces, throwing enemies into each other.
4. **A small, distinct cast.** Three or four fighters (all-rounder, fast, big grappler). Enemies you can tell apart by outline: knife guy, charger, blocker, big guy you don't grab.
5. **Short stages that feel like places.** About eight stages, 5 to 8 minutes each: street, subway, rooftop, factory, a moving train or elevator. A boss with a personality and an intro card at the end of each.
6. **Built for phones and iPads.** Big buttons, optional assist aim, no fiddly inputs; one stage per sitting.
7. **A reason to replay.** Stage scores and grades, unlockable fighters, harder difficulty levels; one-iPad co-op later.

## Now
- [x] Look: **gritty** (Jacob, Dec 13). Night city, sodium and neon light, worn clothes; Streets of Rage 4 and Final Fight weight, not cartoony
- [x] Hero (Brannigan) and Street Thug made in Meshy, rigged, 22 clips animated (about 137 credits all in, about 408 left). Files in `Game Assets/Meshy/Knuckle Row`
- [x] Sprites: rendered side-on in Blender (Cycles on the RTX 4060), 81 px per metre, packed into one WebP atlas per fighter (`img/hero`, `img/thug`). Scripts kept in the session scratchpad: sprites.py, pack.py, pano.py
- [x] Stage 1 street: one 40 m Blender panorama (3240x360) from library textures and Poly Haven props
- [x] 0.11.0 Vertical Slice live and back on the Showcase: combo, launcher, juggles, wall bounces, grab and throw, spinning kick, dash punch, six waves and Big Rocco
- [ ] Jacob's playtest of 0.11.0 on his phone and iPad
- [ ] **Fighter art direction (Dec 13, on hold for the SpriteCook credit reset).** Jacob wants smooth, great-looking 2D fighters in an arcade-fighting-game style (Street Fighter, Mortal Kombat as cues; original cast only), still walking the levels, with flashy specials (flaming punches, dragon fire) and gore (blood, brutal finishers). Tried: Pixelwright (64 px skeleton max, Brannigan came out about 48 px, same level as the scrapped cast; project "Knuckle Row Fighters" prj_c9cec4c9f31e42dd). Store packs shortlisted, mostly small pixel art, and most licences bar raw sprites in a public repo. SpriteCook test planned: Brannigan + idle, walk, punch, flaming special, about 90 credits; account was at 0 credits. Fallback: comic-style shading and ink outlines on the 3D renders at 24 fps, plus fire and blood effects
- [x] Its own font pair (0.11.1): Anton + Archivo Narrow, bundled
- [ ] Hit sparks and dust on knockdowns (library effects), blood on big hits
- [ ] Get-up is the knockdown played backwards; a real get-up clip from Meshy would read better
- [ ] Big Rocco is the thug model scaled up and darkened: give him his own Meshy model and moves (charge, grab)
- [ ] Street foreground layer (lamp posts and parked cars passing in front) and a far skyline layer for parallax
- [ ] Stage props to smash (trash cans, crates) with food inside

## Next
- [ ] Stage 1 with three enemy types (knife guy, charger, big guy you can't grab)
- [ ] Second and third playable fighters and character select
- [ ] Stages 2 to 4

## Later
- [ ] Stages 5 to 8, grades, unlocks, difficulty levels
- [ ] Two-player co-op on one iPad

# Backlog

All 0.9.x art and sound were scrapped on Dec 13, 2026 (Jacob: "sucks big time"). 0.11.0 (same day) is the rebuilt
Vertical Slice: new 3D-rendered fighters, a new street and new sound, back on the Showcase.

## Direction Change (Dec 20, 2026): Giant Monster Wrestling
Jacob: "knuckle row the textures and characters are broken and we need to rethink it. something king of the monsters style?" Our own game in that genre (no SNK monsters, cities or look). PC first.
Style frame approved Dec 20 ("Build style frame", then "Yes, build it"): `Game Assets/Meshy/Knuckle Row Monsters/work/style-frame-v2.png`, scene scripts `scene.py` and `stage.py` there.

### Now
- [x] Style frame v2: Reptile vs Anvil in a dusk city block, building collapsing (Blender, Downtown City Mega Kit)
- [x] 0.20.0 first playable: free-movement wrestling, grapples, throws into buildings, pins, breakable kit buildings, army, best of three
- [ ] Jacob's playtest of 0.20.0 on the laptop (feel, camera, moves)
- [ ] Pick the name (Jacob's call; ideas: Titan Slam, Mega Mash, City Crusher, Kaiju Rumble, Downtown Brawl)
- [ ] Reptile's own moves: roar, tail swipe, bite, body slam (it borrows Anvil's Mixamo takes today). Needs Mixamo creature and wrestling packs
- [ ] Real wrestling animation for grapple, throw and pin (today: guard pose and the hammer swing)
- [ ] Better tank model (the Mammoth Tank reads sci-fi from above); helicopter instead of the VTOL
- [ ] Lit windows and street lights on the kit buildings so the near blocks glow like the skyline
- [ ] Third and fourth monsters (rock or lava giant, ape brawler) once the two feel right; Meshy has 6 credits until the monthly top-up

## Retired: Giant Robot Fighter (Dec 13 to Dec 20, 2026)
Jacob: "We should make a giant robot fighting game instead." This folder becomes the robot fighter. Brannigan moves to his own
new zombie-blasting game (separate session). Cue: One Must Fall: 2097 (1994, the late-90s PC classic Jacob remembers).
We reuse its design freely; robots, arenas, names, art and music are all our own.

### The Robot Fighter We're Building
1. **One on one, giant and heavy.** Two piloted robots fight side-on, about two-thirds of the screen tall. Every hit shakes the arena, sparks fly and armour plates come off.
2. **Arenas that fight back.** Each arena has a hazard that hurts both robots: a scrapyard crusher, a foundry pour, a reactor fence, a rooftop with a gunship.
3. **Tournament mode.** Win prize money, then upgrade arms (power), legs (speed), armour and core (stun resistance) between fights, climbing a ladder to a champion.
4. **Finishers that wreck.** A beaten robot gets torn apart, set on fire or crushed by the arena, each finisher with its own name.
5. **A roster with silhouettes.** Four robots to start: Anvil (heavy, hammer fists), Hornet (fast, wrist blades), Furnace (flame arms, fire specials), Tesla (electric grabs). Each has a pilot with a portrait.
6. **Built for phones.** Big buttons: punch, kick, special and block, with simple special inputs and assist on by default.

### Pipeline
- Robots: original designs made in Meshy, rigged on Mixamo, fight moves from the Mixamo library (Brannigan's 18 moves fit giant robots), drawn live in 3D by `js/fighters3d.js` (0.13.0)
- Library mechs checked Dec 13: Heavy Evil Mech (guns for arms), N-Gen (190k tris), Dvergr (a ship), Quaternius (toy look). None fit as a fist fighter.
- Name to pick with Jacob at the Style Frame (working title Knuckle Row; ideas: Steel Knuckle, Scrap Titans, Iron Rumble)

### Robot Fighter: Now
- [x] Style Frame v1 (Dec 13): Anvil and Hornet (Meshy, 35 credits each with rigging) on Brannigan's Mixamo skeleton with rigid armour weights, in the Scrapyard Pit with the crusher. Files: `Game Assets/Meshy/Robot Fighter` (style-frame-v1.png, anvil_mx.blend, hornet_mx.blend, style.py). Jacob: "Yes" (build the Vertical Slice)
- [ ] Roster to eight (Jacob: "updated copies of those robot designs and new ones"; we make our own robots in the same roles, not copies of One Must Fall's): Anvil, Hornet, Furnace, Tesla, Wrecker (flail arm), Drillbit (drill arms), Wraith (teleport dash), Bastion (shield and charge). About 35 credits each; about 248 left. **On hold (Jacob, Dec 14): "isn't refined enough for more playable characters yet".** Refine Anvil and Hornet first; no new robots until Jacob says the two feel right
- [x] Vertical Slice (0.14.0, Dec 13): the Scrapyard Pit (Blender backdrop, arena scripts in `Game Assets/Meshy/Robot Fighter`), Anvil and Hornet, robot select, best of three rounds with a 99 second clock, punch chain, uppercut, kick, spin kick, flying kick, block, two specials on a power bar (Piston Slam, Stinger Rush), the crusher hazard, Knockdown, Scrapped and Crushed finishers, a fight camera, recorded metal sounds. CPU vs CPU balance tested at 8 to 8 over 16 matches
- [x] Jacob's playtest of the Vertical Slice (Dec 14): "good start", close to One Must Fall but not the same feel
- [x] P2 Hard pass on movement and animation flow (Jacob: "needs a hard pass on movement and gameplay animation flow")
- [x] P2 No fire or fireballs: mechanical attacks only (Jacob: "rework fire ball and fire to more mechanical themed attacks")
- [x] P2 More unique moves per robot (Jacob: "more unique moves?")
- [x] P2 Remove the spin kick (Jacob: "remove spin kick from the giant robot that makes no sense")
- [x] P2 Must feel and look like two giant robots fighting (Jacob: "It has to feel like, and look like, two giant robots fighting eachother")
- [x] P2 Sound rework (Jacob: "and sound like, the sounds need work") — all six in 0.15.0, waiting on Jacob's next playtest
- [ ] Pick the game's name with Jacob after he plays the demo (his call, Dec 13: "Playable demo first"; working title Knuckle Row)
- [x] P2 Damage and destruction pass (0.16.0) (Jacob, Dec 14: picked as the next hard pass): armour plates tear off as robots take damage, wounds spark, leak and smoke, named finishers rip a robot apart. Pilots and portraits after
- [x] P2 Then another movement and animation pass (0.17.0: planted feet, turnarounds, knockback skids; waiting on Jacob's feel check) (Jacob, Dec 14: "then focus on movement and animations. they need work")
- [x] P2 Floor shadows and floating (Jacob, Dec 14: "floor shadows and floating"): feet planted on the floor each frame, real cast shadows from the floodlights — 0.17.1
- [x] (0.17.2) P3 HUD: the Pause button sits on top of the round clock; move it
- [x] (0.17.2) P3 Camera: on some heavy hits the camera punches in far enough to cut the attacker's feet off the bottom of the screen
- [x] (0.17.2) P3 Close range: the two robots overlap a lot when trading punches (Anvil's body covers Hornet); look at the stand-off distance in the next feel pass
- [x] P2 Feel pass on hits and timing (Jacob, Dec 14: "go for the next pass") — 0.18.0: faster startups, live sparks in the hit freeze, uppercut on the fist, step-in, Anvil armour on big swings, rebalanced 6 to 6
- [x] P1 Laptop controls (Jacob, Dec 15: "controls aren't great, I couldn't get a hit in"; laptop keyboard, Anvil, pressing Punch did nothing) — 0.18.1: key guide that lights up, mouse punch and kick, faster get-up with mash, CPU pauses after landing a hit
- [x] P1 Fight slid half off the bottom of an iPhone in landscape: bars, clock and robots under the buttons (Jacob's screenshot, Dec 15). Fixed in 0.18.3; confirm on his iPhone after turning it
- [x] P2 Anvil's kick felt weird (Jacob, Dec 16): the hit landed before his foot got there, then froze him half-kicked. Fixed in 0.18.4
- [x] P1 Full controller support (Jacob, Dec 20: "Confirm that all games have controller support and are fully mapped") — 0.19.0: Start resumes as well as pauses, every menu works on the pad (Studio Pad Kit), pad buttons in How To Play and the key guide. Needs a check with a real Xbox or PlayStation pad
- [ ] P3 The Pause button can sit over a robot's raised fist on phones; consider a small corner icon
- [ ] A floor texture that reads under the floodlights (concrete is flat at this angle); scrap piles at the pit edges

## Retired: The Brawler (0.9 to 0.13)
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
- [x] **Fighter art direction (Dec 13): done in 0.12.0 with Mixamo motion capture.** SpriteCook (0 credits), Pixelwright (too small) and video pose tracking (poor hands and feet) were tried and dropped. Brannigan rigged on Mixamo with finger bones; Mixamo would not rig the thug (unknown error, any skeleton), so the thug wears Brannigan's Mixamo skeleton fitted in Blender to his Meshy joints, and every Mixamo move plays on both. Moves live in Game Assets/Mixamo/Knuckle Row/Brannigan. Fire and blood are rendered in Blender. Next ideas: more Mixamo moves (throws, taunts, victory), a second thug type, comic-style shading if Jacob wants it.
- [ ] **Camera feel (Dec 13).** Jacob: camera work is key, dynamic but never breaking the flow. 0.12.0 adds look-ahead, fight-tightness zoom, hit punch-ins and finisher close-ups; tune from his playtest.
- [ ] **Playtest of 0.12.0 (Dec 13): "not bad but not great".** Jacob's picks:
  - [x] P2 Fighters look muddy: the game draws at 360 lines and stretches it to the screen, and the sprites are packed at 1x
  - [x] P2 Moves look stiff or choppy: clips play at 15 frames a second and snap from one move to the next
  - [x] P2 Every thug is the same guy: add new thug types with their own builds, outfits and fighting styles
  - Plan: draw the fighters live in 3D (three.js, bundled) with the Mixamo moves, so they're sharp at any screen size, run at 60 frames a second and blend between moves. Draw the street at full screen resolution. Done in 0.13.0: live 3D fighters, full-resolution drawing, and Razor and Tank thug types made from the thug model with new outfits, builds and moves
- [ ] New Meshy models for Razor and Tank (and Big Rocco), so they have their own faces and clothes and not just recoloured outfits. Needs Meshy access in a session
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

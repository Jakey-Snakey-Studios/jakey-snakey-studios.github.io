# Changelog

## 0.20.0 (Dec 20, 2026): Kaiju Rebuild (First Playable)
Jacob: the robot fighter's "textures and characters are broken and we need to rethink it. something king of the monsters style?" Approved style frame, then "Yes, build it."
- Knuckle Row is now giant monster wrestling in a city block: two 40 m giants, free movement across a dusk intersection, seen from a high camera
- Two monsters: a new armoured Reptile (made in Meshy for this game, rigged on Anvil's Mixamo skeleton so it shares all 19 recorded moves) and Anvil, now the mech the humans built
- Fixed the "broken character" bug: 21 of Anvil's vertices were tied to a static exporter bone and stretched into a long spike whenever it moved
- Wrestling: punch chain (jab, cross, Hammer Fist), uppercut, kick, running Charge, Grab into a Grapple you win by hammering the buttons, then a throw aimed at the nearest building. Knock them down and Pin for a three count; kick out of pins by hammering the buttons (harder the more hurt you are)
- Specials on the blue bar: Reptile Tail Lash, Anvil Drop Hammer
- The city breaks: Downtown City Mega Kit buildings come apart chunk by chunk when punched, charged or thrown into, leaving fires burning in the rubble. Tanks and gunships shoot at both monsters and get stomped; cars get kicked around
- Best of three rounds, 99 second clock, CPU opponent, keyboard, controller and touch
- Sound: dinosaur roars, building collapse, cannon fire and a new battle track from the studio library
- PC first: about 400 draw calls and 1.5 million triangles, capped at 60 fps

## 0.19.0 (Dec 20, 2026): Full Controller Support
Jacob: "Confirm that all games have controller support and are fully mapped."
- Start on the controller now resumes the fight too. Before, it could pause but not unpause, so you had to reach for the screen or keyboard
- Every menu works on an Xbox or PlayStation controller: the title, robot select, How To Play, Pause and the end of the fight. Move a glowing frame with the stick or D-pad, A picks, B goes back (B also resumes from Pause), Start on the title goes to robot select
- How To Play lists the controller buttons, and the key guide during a fight switches to pad buttons (Xbox or PlayStation) while you use the controller and lights up as you press them
- Pressing A on Resume no longer makes your robot jump as the fight comes back

## 0.18.5 (Dec 16, 2026): Home Screen Fix
- Fills the whole iPhone screen when played from the Home Screen. It had no Home Screen fit at all, so iOS left a black strip along the bottom; it now gets the studio's fit like every other game.

## 0.18.4 (Dec 16, 2026): Anvil's Kick Lands On The Foot
Jacob: "Kick for Anvil felt weird."
- The hit counted too early: Anvil kicks with his back leg, which only reaches full stretch near the end of the swing, but the blow landed while the foot was still coming up. The hit freeze then held Anvil half-kicked while Hornet reeled, so it looked like she was hit by thin air. The blow now lands when the foot is fully out and on Hornet's armour
- Because the move now runs to the end of the kick, the leg comes back down before Anvil returns to his stance, instead of snapping down from mid-air
- Same damage and knockback. The kick lands about a tenth of a second later, which suits a heavy robot. Hornet's kick was already timed to her foot and is unchanged

## 0.18.3 (Dec 16, 2026): Fight Stays On Screen
Jacob's iPhone screenshot in landscape: the health bars, clock, Pause and both robots had slid halfway down the screen, under the buttons, with the robots cut off at the bottom.
- The fight is now placed from the real screen size. After turning the phone, iPhone can keep the old upright page height for a moment, and the fight was being centred in that taller page. It now sits where it should whatever the page height says
- The game measures the screen again a few times after you turn the phone, so a slow rotation can't leave it misplaced

## 0.18.2 (Dec 15, 2026): Faster Download
- Anvil and Hornet now ship compressed (Draco): the two robot models take 3.1 MB instead of 5.8 MB. They look and move the same: both were rendered before and after and compared, with every bone, animation and material unchanged.

## 0.18.1 (Dec 15, 2026): Hands On The Keys
Jacob, on a laptop keyboard as Anvil: "controls aren't great, I couldn't get a hit in." Pressing Punch seemed to do nothing.
- On a laptop or desktop, a key guide now sits at the bottom of the fight: A D Move, J Punch, K Kick, L Special, S Block, W Jump. Each key lights gold while you press it, so you can see the game heard you. Phones and tablets keep their on-screen buttons and don't show it
- Mouse works too: left click punches, right click kicks
- Back up faster after a knockdown: you stay on the floor for less time and stand up quicker. Tapping Punch or Kick while down gets you up sooner still. Before, about one press in six landed while you were on the floor and did nothing
- The CPU gives you a moment to answer after it lands a blow, instead of chaining straight into the next one. A test player tapping Punch at human speed took about a third less damage

## 0.18.0 (Dec 14, 2026): Heavy Hands
Feel pass on hits and timing.
- Blows come out sooner. Every move used to begin with a slice of idle motion capture before the real wind-up; they now start at the wind-up. Anvil: jab lands in 10 frames (was 15), cross 14 (was 22), kick 18 (was 33), Hammer Fist 22 (was 33), Wrecking Sweep 28 (was 39), Drop Hammer 48 (was 75). Hornet: jab 6, cross 10, uppercut 10
- Hits hit harder: the freeze on a heavy blow used to stop everything, sparks included, which looked like a stutter. Now only the robots freeze; the sparks burst out, the camera keeps shaking, and the robot that got hit shudders in place
- The uppercut connects on the fist. It used to count the hit on the lean-in, before the fist came up. Uppercuts are thrown from closer in
- Fist on armour: when the rival is in range, a robot steps in during its wind-up so the blow lands on the other robot's armour, not on the air in front of it
- Anvil's big swings (uppercut, kick, Hammer Fist, Wrecking Sweep) shrug off light blows: jabs and crosses dent it but no longer stop the swing
- Balance: Anvil has more armour (240, was 210) and Hornet's blows hit a little softer (damage 1.0, was 1.25). Over 12 CPU-versus-CPU matches it came out 6 wins each, most decided under a fifth of the winner's health

## 0.17.3 (Dec 14, 2026): CPU Fights Back
- Fixed: since 0.17.2 the CPU's Hornet hardly ever threw a punch up close. Its reach was shorter than the new chest-to-chest spacing, so it kept trying to walk closer instead of attacking

## 0.17.2 (Dec 14, 2026): Room To Swing
- The robots no longer stand inside each other. At close range they now stop chest to chest, and every punch and kick reaches the other's armour from there. Before, Anvil's body swallowed Hornet whenever they traded blows, because Hornet had to step inside Anvil to land a hit. In a CPU-versus-CPU fight two thirds of the blows still land
- The Pause button sits just under the round clock instead of covering it
- The camera always keeps both robots' feet on screen, however hard it punches in on a big hit

## 0.17.1 (Dec 14, 2026): Feet On The Floor
Jacob: "floor shadows and floating."
- No more floating: the robots hovered about 10 cm above the pit floor in every pose (about 12 pixels on a phone). Each frame the game now finds the lowest foot in the robot's current pose and sets it on the floor, through crouches, guards, lunges and kicks
- Real floor shadows: the flat grey ovals are gone. The pit's floodlights now cast each robot's actual shape onto the floor, so the shadow follows every stance, punch and kick, stays on the floor when a robot jumps or is launched, and falls back and to the right, away from the lights
- A soft contact shade sits right under the feet (not under a fixed point), and fades as a robot leaves the floor
- Torn-off armour plates and limbs cast shadows too

## 0.17.0 (Dec 14, 2026): Planted Feet
Jacob: "then focus on movement and animations. they need work."
- Feet stay planted: each walk now plays at exactly the speed the robot moves, measured from the robots' own foot bones. Anvil's feet used to slide backwards under it like a moonwalk; now every step lands and holds. Anvil walks a touch faster (80, was 70) so its slower, heavier stride doesn't drag
- Robots turn round instead of flipping: when they cross over, each one swings to face the camera and back out the other way. Anvil takes about a third of a second, Hornet half that
- Knockback skids: a robot driven back by a heavy blow or a blocked hit drags its feet, kicking up dust, grinding metal and, on the hardest hits, throwing sparks
- Balance: Anvil hits a little harder (damage 1.0, was 0.9). Over 60 CPU-versus-CPU matches Anvil won 28, Hornet 32 (a bigger test showed Anvil had been losing about two in three)

## 0.16.0 (Dec 14, 2026): Damage And Destruction
Jacob picked damage and destruction as the next hard pass.
- Armour tears off as a robot takes a beating: a plate comes away at about three quarters, half and a quarter health (shoulders, then chest and thighs, then forearms and back). Each one flies off as a real piece of the robot, bounces and lies in the pit as wreckage
- The holes glow like hot metal inside, and every wound keeps spitting sparks and crackling with electricity. Badly hurt robots trail smoke
- The damage lasts the whole match, so by round three both robots look like they've been through a fight
- Named finishers: the blow that wins the match decides what comes off. Uppercuts, Jet Kicks, Sky Dives, Hammer Fists and Drop Hammers take the head (Decapitated, Skewered, Flattened, Pancaked). Sweeps, kicks, Bulldozer, Blade Sweep and Stinger Rush rip an arm off (Disarmed, Bulldozed, Dismembered, Shredded). The crusher takes the head and both arms
- Knockdowns that end a round tear off a plate too

## 0.15.1 (Dec 14, 2026): A Little Slack
Jacob: "that's too balanced, give the player a little slack."
- The CPU now goes a bit easier on you: its blows do about a fifth less damage to you, it blocks less often and it attacks a beat slower. CPU-versus-CPU fights (the Showcase) are unchanged

## 0.15.0 (Dec 14, 2026): Heavy Metal
Jacob's playtest of 0.14.0: a good start, close to One Must Fall but not the same feel. Movement and animation flow needed a hard pass, fire had to go, more unique moves, no spin kick, and it had to look, feel and sound like two giant robots.
- Weight: robots build up speed and slow to a stop instead of sliding at full pace. Heavy blows wind up slowly and then swing through fast, with real follow-through
- Every footstep lands: a thud, dust off the floor and a shake of the pit (much bigger for Anvil). Jumps, landings and knockdowns throw up dust and concrete chunks
- New motion capture for the robots: Anvil gets a hunched, breathing idle and a lumbering walk; Hornet walks properly backwards; both get a guard stance, heavy hit reactions, a pre-fight taunt and a victory pose
- Combos flow: press during a move and the next one follows as soon as the blow lands. Punch chains jab, cross and a third heavy blow
- No more spin kick, fireball or fire. New moves:
  - Anvil: Hammer Fist (overhead slam that floors you), Wrecking Sweep (two-arm sweep), Drop Hammer (leaps and smashes the floor, throwing everything nearby), Bulldozer (armoured shoulder charge across the pit)
  - Hornet: Blade Sweep, Jet Kick (jet-powered flying kick), Sky Dive (jet leap that strikes from above), and Stinger Rush now fires its jets
- Dash: tap a direction twice. Hornet fires its jets; Anvil lunges a heavy step
- Knockouts are mechanical: the robot's power dies, it goes dark, smokes and crackles with electricity. The finisher wrecks it in an explosion of metal
- Sound rebuilt from the studio library: servos and hydraulics on every move, heavy metal whooshes, hollow armour impacts with a sub boom, blade cuts, plate hits, metal grinding on blocks, earthquake rumbles, jet thrusters, a powering-down whine and a wrecking explosion for the finisher
- Balance: 12 wins each over 24 CPU-versus-CPU matches

## 0.14.0 (Dec 13, 2026): Giant Robots (Vertical Slice)
Knuckle Row is now a one-on-one giant robot fighter. The street brawler is retired, and Brannigan moves to his own game.
- Two robots, made for this game: Anvil, a heavy hitter with hammer fists, and Hornet, a fast blade striker. Pick one; the CPU takes the other
- The Scrapyard Pit: a corrugated steel arena under floodlights, with a hydraulic crusher that sounds an alarm, flashes the floor red, then slams down on whoever is under it
- Best of three rounds with a 99 second clock
- Punch chains a jab, cross and hook; punch toward your rival for an uppercut that throws them; kick, spin kick and flying kick; block to take only a scrape
- Specials on a power bar that fills as you fight: Anvil's Piston Slam sends a shockwave along the floor; Hornet's Stinger Rush dashes in with a flurry of blade strikes
- Sparks, oil and scrap metal on every hit; robots bounce off the pit walls; the match-winning knockout plays in slow motion (Scrapped, or Crushed if the crusher did it)
- A fight camera that keeps both robots in frame, pulls in when they're close and punches toward heavy hits
- New recorded metal sounds from the studio library: steel impacts, crashes, hydraulic steam, robot footsteps and the crusher alarm

## 0.13.0 (Dec 13, 2026): Live 3D Fighters
Jacob's playtest of 0.12.0: fighters looked muddy, moves looked stiff or choppy, and every thug was the same guy.
- Fighters are now drawn live in 3D from their Meshy models and Mixamo moves, in place of flat sprite sheets. They're sharp at any screen size and animate at full frame rate, and each move blends smoothly into the next
- The whole game now draws at the screen's real resolution (it used to draw 360 lines and stretch them), and the street uses its full-size render
- Moodier fighter lighting: sodium key light, neon rim light and deeper shadows, to sit in the night street
- Three kinds of thug: the Street Thug (denim, hooks and jabs); Razor (lean, fast, in black, with roundhouse kicks and punch combos); and Tank (big, in oxblood, with uppercuts that knock you down; can't be grabbed, barely flinches)
- Waves now mix all three

## 0.12.0 (Dec 13, 2026): Motion Capture, Fire And Blood
- Every fighter move is now real motion capture from Mixamo, the studio's mocap library, retargeted onto Brannigan and the Street Thug: closed fists, planted feet, proper weight shifts. New fight stance, swagger walk, run, jab, jab-cross, hook, uppercut, roundhouse, flying kick, hurricane kick, fireball throw, two hit reactions, a knockdown and a real get-up.
- Thugs now mix quick jabs with hooks.
- Dragon Fire (Special): Brannigan throws a weaving stream of rendered fire down the street that burns and launches every thug it touches.
- Street Sweeper (Special while running): a burning hurricane kick that hits both sides.
- Flaming fists: the uppercut, the running roundhouse and both specials burn.
- Blood on every solid hit, splats that stay on the road, and gore sounds on heavy blows.
- Finishers: the blow that puts a thug down for good is named (Jaw Breaker, Freight Train, Street Sweeper, Dragon's Breath, Curb Service and more) and plays in slow motion with a close-up.
- Dynamic camera: it looks ahead the way you face, pushes in when the fight is tight, pulls back for a crowd or a special, punches in toward heavy hits and closes in on finishers, while the street always fills the frame.
- New recorded sounds from the studio library: roar, flame rush, fire blast, flesh hits and a finisher stinger.

## 0.11.1 (Dec 13, 2026): Its Own Type
- Knuckle Row's own font pair, bundled so it works offline: Anton for titles, buttons and the fight HUD, Archivo Narrow for menus and help text. Replaces the system Impact and Futura stand-ins, so iPhone and iPad now look the same as desktop.

## 0.11.0 (Dec 13, 2026): Rebuilt: New Fighters, New Street, New Sound
- Brand new cast made in 3D and rendered to large sprites: Brannigan, the hero (leather jacket, jeans, about 40% of the screen tall) and the Street Thug, with Big Rocco, a bigger, darker thug, as the boss.
- 14 fight animations for the hero: fight stance, walk, run, jab, straight right, hook, uppercut, spinning kick, flying punch, two hurt reactions, fly-back, knockdown with get-up, and a throw.
- New Stage 1: a 40 metre night street built in Blender from the studio library (bar, alley, liquor store, pawn shop, fenced lot and a garage for the boss), lit by sodium street lamps and neon.
- Fighting rebuilt around weight: a four-hit combo (jab, straight right, hook, uppercut launcher), hits freeze the action for a split second, big hits shake the screen, launched thugs can be hit again in the air and bounce off the screen edges.
- Grab a staggered thug by walking into him, then Punch to throw him; Special is a spinning kick that hits both sides; double-tap to run and Punch for a dash punch.
- New recorded sound set from the studio library (stone and body impacts, falls, swings, fight voices) and a new music track, "Fight" by JonasBlakewood.
- Six waves and the Big Rocco fight; health, lives, score and the last-hit enemy's health bar.
- Higher-resolution view (640 px tall-screen base, widening to fill wide phones), smooth-scaled art and a new darker, amber look for the menus.

## 0.10.0 (Dec 13, 2026): Art And Sound Pulled For A Rebuild
- Every sprite, effect, background, prop and sound from 0.9.x removed; none of it carries into the rebuild.
- Off the Showcase, the Device Lab and the offline list; the game's page is a holding card until the new Vertical Slice.
- The new direction (big fighters, heavy hits, a small distinct cast) is in BACKLOG.md.

## 0.9.3 (Dec 12, 2026): Fighter Art Pass And Phone Fit
- Fixed the plain white/grey fighter: it was the enemy wind-up flash (the whole sprite painted 70% white), not an unpainted sprite. Wind-ups now show a red and gold rim around the fighter, who keeps every colour.
- Whole cast repainted in Pixelwright on the same skeleton rigs, in one arcade-brawler style: smaller heads and broader builds, front lighting, 3-step shading per material, darker back limbs and one outline colour. Ace (spiky hair, open crimson vest, taped fists), the Thug (leather jacket, shades), the Brute (bald, bearded, tank top, cargo trousers) and the Zombie (rot-green skin, torn shirt).
- Wide phones fill the screen: the street view widens up to 480 px instead of black side bars (iPhone landscape is edge to edge).
- Upright (portrait): the street sits full width at the top and the lower half becomes a control deck for the stick and buttons, with a Turn Sideways tip, instead of a thin strip between black bars.

## 0.9.2 (Dec 12, 2026): Assist Controls
- Assist mode (on by default, toggle on the title and pause screens): hold Punch to keep the combo going; punches turn you toward the nearest enemy and slide you onto their lane; a hard push on the stick runs; Special picks the defensive blast when you're surrounded.
- New offensive Special: push forward + Special for a charging electric punch.
- Version numbers moved to the studio's 0.9.x scheme.

## 0.9.1 (Dec 12, 2026): Faster, Deeper Fighting
- About 50% faster: walking, punches and enemies all speed up; double-tap forward to run, Punch while running for a dash attack.
- Pickups are automatic: walk over food, coins and weapons.
- Punches keep hitting every enemy they touch during their active frames (Final Fight style), never the same one twice.
- Hit-stop scales with damage, so heavy hits land harder.
- Juggles: hit an enemy again while they're in the air (up to three times).
- Back attack: Punch and Jump together.
- Special is invincible and its health cost can be won back by landing hits without getting hit (Streets of Rage 4 style, grey bar).
- Enemies flash white as they wind up an attack, spread out on both sides of you, and take turns.
- Thrown enemies bowl over the ones they hit; grabbing is easier.

## 0.9.0 (Dec 12, 2026): Vertical Slice
- Stage 1, Night Street: five fights across a scrolling block (Tony's Bar, the alley, Pawn 24H), ending with Big Tony.
- Hero Ace: jab, jab, cross, hook combo; flying hook; grab, knees and throw; Special blast that costs health.
- Enemies: Street Thug, Zombie Grunt, Brute and the boss Big Tony, each with walk, attack, hurt, knockdown and death.
- Weapons: steel pipe, bat, crowbar and chain to swing; knife and bottle to throw.
- Breakable trash cans and crates drop food and coins; oil drums explode.
- Touch controls (stick, Punch, Jump, Special), keyboard and gamepad.
- Attract mode for the Showcase; all art from Pixelwright, all sound recorded.

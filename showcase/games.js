/* The one list of studio games and the groups they sit in (Jacob, Dec 29, 2026). The Showcase reads this file.
   Junior and anything else outside the site reads games.json, which is made from it: node studio/games-list.mjs
   groups: in tile order. games: the slugs in show order. A game can sit in more than one group.
   ios is a promise, not a wish: a game goes in only once it has passed on Jacob's own iPad or iPhone with no picture trouble.
   games: slug = the game's folder on the studio site. short = a shorter name for the shelf. flat = a wide title picture.
   Each game has: showcase/clips/<slug>.mp4 (1080p, 60 fps) and <slug>-m.mp4 (720p, 60 fps, phones and tablets),
   arcade/tex/scr-<slug>.webp (a frame of that clip) and arcade/tex/logo-<slug>.webp (the title from the game's own title screen).
   studio/film/film.js films the clips; studio/film/logos.js takes the titles. */
self.JSS_LIST = {
  groups: [
    {id:'ios',        title:'iOS Games',        tag:'Ready for iPad and iPhone. Play with touch.',                c:'#4fc3ff',
      games:['scrap-dome', 'void-ace', 'storm-talon', 'crumple-zone', 'wreck-rally', 'bunker-zero']},
    {id:'controller', title:'Controller Games', tag:'Pick up an Xbox or PlayStation controller.',                 c:'#ffb347', pc:1,
      games:['snakey-quest', 'mech-storm', 'scrap-dome', 'void-ace', 'storm-talon', 'crumple-zone', 'wreck-rally']},
    {id:'lightgun',   title:'Light Gun Games',  tag:'Aim at the screen and pull the trigger. A mouse works too.', c:'#ff4a35', pc:1,
      games:['steel-badge', 'dead-mans-hand', 'dead-aim', 'bunker-zero', 'erebus', 'demo-blaster', 'gun-range']},
    {id:'motion',     title:'Motion Games',     tag:'Stand up and play with your whole body, on a webcam.',       c:'#2bdc8a', pc:1,
      games:['motion-bowling', 'motion-golf']},
  ],
  games: [
    {slug:'scrap-dome',     title:'Scrap Dome',      tag:'Car combat in the arena, and a whole city to wreck.',                     c:'#ff4a35'},
    {slug:'void-ace',       title:'Void Ace',        tag:'Space combat and trading across the frontier.',                           c:'#ffc24a'},
    {slug:'storm-talon',    title:'Storm Talon',     tag:'Air strike shooter over land and sea.',                                   c:'#ffa62b', flat:1},
    {slug:'crumple-zone',   title:'Crumple Zone',    tag:'Soft-body crash sandbox in an open city.',                                c:'#ff4a35'},
    {slug:'wreck-rally',    title:'Wreck Rally',     tag:'Top-down combat racing with guns, rockets, cops and choppers.',           c:'#ff4a35'},
    {slug:'dead-mans-hand', title:"Dead Man's Hand", tag:'Light-gun western. From the saloon and the bank to the 4:10 Express and the Ridge Road.',     c:'#d9b04a', flat:1},
    {slug:'steel-badge',    title:'Steel Badge',     tag:'Light-gun cop shooter. Five episodes, from the docks to an alien invasion.',      c:'#e8b923'},
    {slug:'mech-storm',     title:'Mech Storm',      tag:'Giant mech city defence. Hold the wards against an alien swarm.',            c:'#ff8a1f', flat:1},
    {slug:'dead-aim',       title:'Nobody Leaves Hollis Street', short:'Hollis Street', tag:'Light-gun zombie shooter. Seven levels, one night, one way out.', c:'#ef4336', flat:1},
    {slug:'erebus',         title:'Erebus',          tag:'Light-gun demon shooter in a hellish moon base.',                         c:'#ff6a26'},
    {slug:'bunker-zero',    title:'Bunker Zero',     tag:'Light-gun turret defence. One laser against a machine army and its giants.', c:'#3fe8ff'},
    {slug:'gun-range',      title:'Gun Range',       tag:'Light-gun target shooting against the clock.',                            c:'#ff6a1f'},
    {slug:'snakey-quest',   title:'Snakey Quest',    tag:'Sword and magic against goblins, trolls and dragonkin.',                  c:'#e0a94a'},
    {slug:'demo-blaster',   title:'Demo Blaster',    tag:'Light-gun demolition. A giant robot, an arm cannon and a city to take apart.', c:'#ff5a1f'},
    {slug:'motion-bowling', title:'Motion Bowling',  tag:'Bowl with your own arm on a webcam, or play with the mouse.',         c:'#d3271a'},
    {slug:'motion-golf',    title:'Motion Golf',     tag:'A full driving range at home. Swing with your webcam, or play with the mouse.', c:'#e8a33c', flat:1},
  ],
};

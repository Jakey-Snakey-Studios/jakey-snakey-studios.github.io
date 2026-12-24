/* What makes each alley different: light on moving things, pins, default ball, sounds, and what floats in the air. */
export const ALLEYS = {
  retro:   { name: 'Retro', dir: './assets/lane/', music: 'retro', room: 'room', ball: 'ocean', pins: 'classic', key: [0xffe2b8, 1.1], hemi: [0xbfe6e6, 0xc98a4a, .55], lamp: [0xfff2dc, 9], bulb: [3, 1.9, .85], exp: 1.27, sky: 0x24252f, air: null, card: '#0b7f7a' },
  stone:   { name: 'Stone Age', music: 'stone', room: 'lava', ball: 'stone', pins: 'bone', key: [0xffc489, 1.7], hemi: [0xffd9b0, 0x8a4a22, .8], lamp: [0xfff0d8, 9], bulb: [2.6, 1.0, .25], exp: 1.27, air: 'dust', card: '#a5552a' },
  cosmic:  { name: 'Cosmic', music: 'cosmic', room: 'room', ball: 'galaxy', pins: 'neon', key: [0xc9a8ff, .9], hemi: [0x9fb8ff, 0x7a2bd0, .8], lamp: [0xf0eaff, 10], bulb: [.4, 2.4, 3.2], exp: 1.27, air: 'stars', card: '#5a1fb0' },
  tiki:    { name: 'Tiki', music: 'tiki', room: 'lava', ball: 'tiki', pins: 'wood', key: [0xffb27a, 1.2], hemi: [0xd9a6e0, 0x8a4320, .7], lamp: [0xfff0d8, 9], bulb: [3, 1.5, .4], exp: 1.27, air: 'fireflies', card: '#c2541c' },
  haunted: { name: 'Haunted', music: 'haunted', room: 'thunder', ball: 'pumpkin', pins: 'ghost', key: [0x9db8ff, .9], hemi: [0x8aa4ff, 0x3a2a58, .6], lamp: [0xf4f0ff, 8], bulb: [2.6, 1.1, .2], exp: 1.27, air: 'mist', card: '#3b2a63' },
  pirate:  { name: 'Pirate', music: 'pirate', room: 'ship', ball: 'eight', pins: 'pirate', key: [0xffc189, 1.6], hemi: [0xb9b6ff, 0x8a5a30, .7], lamp: [0xfff0d8, 9], bulb: [3, 1.7, .5], exp: 1.27, air: 'dust', card: '#7a4a22' },
  ice:     { name: 'Ice', music: 'ice', room: 'room', ball: 'ice', pins: 'ice', key: [0xcfe8ff, 1.2], hemi: [0xbfe4ff, 0x4a7ab0, .9], lamp: [0xffffff, 8], bulb: [.9, 2.2, 3.2], exp: 1.2, air: 'snow', card: '#2a7fc4' },
};
export const BONUS = { id: 'bonus', name: 'Bonus', music: 'bonus', room: 'room', key: [0xffd9a0, 1.3], hemi: [0xffd0c0, 0x8a2a20, .7], lamp: [0xfff2dc, 14], bulb: [3.2, 1.9, .7], exp: 1.27, wide: true, air: null };
/* custom balls. need = lifetime strikes that unlock it */
export const BALLS = {
  ocean: { name: 'Ocean', trail: 0x6fdcff }, ruby: { name: 'Ruby', trail: 0xff5a4a }, jade: { name: 'Jade', trail: 0x6ff0a0 }, candy: { name: 'Candy', trail: 0xff9ad8 }, eight: { name: 'Eight Ball', trail: 0xffffff }, beach: { name: 'Beach Ball', trail: 0xffe27a, rough: .4 }, melon: { name: 'Melon', trail: 0x9be36a },
  stone: { name: 'Boulder', trail: 0xd9a066, rough: .85, coat: 0 }, tiki: { name: 'Carved Wood', trail: 0xffa040, rough: .5, coat: .4 },
  tiger: { name: 'Tiger', trail: 0xffa030, need: 3 }, ice: { name: 'Frozen', trail: 0xbfeaff, rough: .06, irid: .6, need: 5 }, pumpkin: { name: 'Pumpkin', trail: 0xff9a20, glow: 2.2, need: 8 }, eyeball: { name: 'Eyeball', trail: 0x8fffa0, rough: .05, need: 12 }, galaxy: { name: 'Galaxy', trail: 0xc070ff, glow: 1.5, need: 16 }, disco: { name: 'Mirror Ball', trail: 0xffffff, metal: 1, rough: .08, need: 22 }, lava: { name: 'Lava', trail: 0xff5a10, glow: 3, rough: .7, coat: 0, need: 30 }, gold: { name: 'Solid Gold', trail: 0xffd24a, metal: 1, rough: .16, need: 40 },
};
/* body and stripe looks */
export const PINS = {
  classic: { name: 'Classic', a: { color: 0xf2efe8, roughness: .22, clearcoat: 1 }, b: { color: 0xc40d12, roughness: .22, clearcoat: 1 } },
  bone:    { name: 'Bone', a: { color: 0xe3cfa2, roughness: .62, clearcoat: .15 }, b: { color: 0x7a3714, roughness: .7, clearcoat: 0 } },
  neon:    { name: 'Neon', a: { color: 0xe9e4ff, roughness: .15, clearcoat: 1, emissive: 0x2a0f66, emissiveIntensity: .5 }, b: { color: 0x05020a, roughness: .3, emissive: 0xff1fa8, emissiveIntensity: 3.2 } },
  wood:    { name: 'Wood', a: { color: 0xb8743a, roughness: .4, clearcoat: .8 }, b: { color: 0x0c8f86, roughness: .4, clearcoat: .6 } },
  ghost:   { name: 'Ghost', a: { color: 0xdfe9ff, roughness: .35, clearcoat: .6, emissive: 0x2c4a8a, emissiveIntensity: .35 }, b: { color: 0x0a1a08, roughness: .4, emissive: 0x54ff5a, emissiveIntensity: 1.8 } },
  pirate:  { name: 'Pirate', a: { color: 0xf0e8d8, roughness: .3, clearcoat: .9 }, b: { color: 0x0b0b0d, roughness: .3, clearcoat: 1 } },
  ice:     { name: 'Ice', a: { color: 0xa9dcff, roughness: .06, clearcoat: 1, iridescence: .8, emissive: 0x0d4a86, emissiveIntensity: .35 }, b: { color: 0x0b3f9c, roughness: .1, clearcoat: 1 } },
  gold:    { name: 'Gold', need: 25, a: { color: 0xffc250, metalness: 1, roughness: .2 }, b: { color: 0x7a1010, roughness: .25, clearcoat: 1 } },
};

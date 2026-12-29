// Checks showcase/games.js and writes showcase/games.json from it (for Junior and anything else outside the site).
// Run after every change to the list: node studio/games-list.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = p => path.join(R, p), SITE = 'https://jakey-snakey-studios.github.io';
const self = {}; new Function('self', fs.readFileSync(at('showcase/games.js'), 'utf8'))(self);
const { groups, games } = self.JSS_LIST, bad = [], by = Object.fromEntries(games.map(g => [g.slug, g]));
if (new Set(games.map(g => g.slug)).size !== games.length) bad.push('a game is listed twice');
for (const g of groups) for (const s of g.games) if (!by[s]) bad.push(`${g.title}: no game called ${s}`);
const sw = eval(/const SLUGS = (\[[^\]]*\])/.exec(fs.readFileSync(at('sw.js'), 'utf8'))[1]);
for (const { slug: s } of games) {
  if (!groups.some(g => g.games.includes(s))) bad.push(`${s} is in no group, so nobody can find it`);
  if (!sw.includes(s)) bad.push(`${s} is missing from SLUGS in sw.js`);
  for (const f of [`showcase/clips/${s}.mp4`, `showcase/clips/${s}-m.mp4`, `arcade/tex/scr-${s}.webp`, `arcade/tex/logo-${s}.webp`]) if (!fs.existsSync(at(f))) bad.push('missing ' + f);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
const out = { site: SITE + '/showcase/', groups: groups.map(g => ({ id: g.id, title: g.title, tag: g.tag, color: g.c, madeForPC: !!g.pc, url: `${SITE}/showcase/#open-${g.id}`, games: g.games })),
  games: games.map(g => ({ slug: g.slug, title: g.title, short: g.short || g.title, tag: g.tag, color: g.c, groups: groups.filter(k => k.games.includes(g.slug)).map(k => k.id),
    play: `${SITE}/${g.slug}/`, picture: `${SITE}/arcade/tex/scr-${g.slug}.webp`, logo: `${SITE}/arcade/tex/logo-${g.slug}.webp`, clip: `${SITE}/showcase/clips/${g.slug}.mp4` })) };
fs.writeFileSync(at('showcase/games.json'), JSON.stringify(out, null, 1) + '\n');
// The page also carries the plain list, as it did before 29 Dec 2026, for anything that reads the games out of the page itself.
const page = at('showcase/index.html'), q = v => JSON.stringify(v), old = '/* PLAIN-LIST made by studio/games-list.mjs, not used by this page\nconst GAMES = [\n' + games.map(g => `  {slug:'${g.slug}', title:${q(g.title)}, ${g.short ? `short:${q(g.short)}, ` : ''}tag:${q(g.tag)}, c:'${g.c}'${g.flat ? ', flat:1' : ''}},`).join('\n') + '\n];\nPLAIN-LIST */';
let h = fs.readFileSync(page, 'utf8'); h = /\/\* PLAIN-LIST[\s\S]*?PLAIN-LIST \*\//.test(h) ? h.replace(/\/\* PLAIN-LIST[\s\S]*?PLAIN-LIST \*\//, () => old) : h.replace("'use strict';\n", () => "'use strict';\n" + old + '\n'); fs.writeFileSync(page, h);
console.log(groups.map(g => `${g.title}: ${g.games.length}`).join(', '), '·', games.length, 'games');

/*
  Lee las builds que Poach comparte en https://www.deltaforce.build/poach (nombre, precio, código y fecha)
  y las enlaza con las armas de data.js. Lo usa update-official.cjs una vez al día.

  Para revisar qué encuentra: node tools/poach.cjs
*/
const fs = require('fs');
const path = require('path');

const URL = 'https://www.deltaforce.build/poach';
const LOADOUT = new Function(`${fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8')}; return LOADOUT;`)();

/* Otras formas en que Poach escribe un arma -> id en data.js */
const ALIASES = {
  tommy: 'thompson', val: 'as-val', bow: 'compound-bow', mcx: 'mcx-lt', marlin: 'lever-action-rifle', lever: 'lever-action-rifle',
  deagle: 'desert-eagle', revolver: '357-revolver', '357': '357-revolver', qbz: 'qbz95-1', qjb: 'qjb201', qcq: 'qcq171', scar: 'scar-h', ptr: 'ptr-32',
  smg45: 'smg-45', 'double barrel': '725-double-barrel'
};
const plain = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');

const names = LOADOUT.weapon.map(weapon => [plain(typeof weapon.name === 'string' ? weapon.name : weapon.name.en), weapon.gun]);
for (const [alias, id] of Object.entries(ALIASES)) names.push([plain(alias), LOADOUT.weapon.find(weapon => weapon.id === id).gun]);
names.sort((a, b) => b[0].length - a[0].length); // primero los nombres largos: M1014 antes que M14

const gunOf = title => names.find(([name]) => plain(title).includes(name))?.[1];
function priceOf(text) {
  const [, number, unit] = text.replace(/,/g, '').match(/([\d.]+)\s*([km])?/i) || [];
  return number ? Math.round(Number(number) * ({ k: 1e3, m: 1e6 }[unit?.toLowerCase()] || 1)) : null;
}

async function readPoach() {
  const response = await fetch(URL, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Poach respondió ${response.status}`);
  const html = (await response.text()).replace(/\\"/g, '"');
  const builds = new Map(), unknown = [];
  for (const [, title, price, rawCode, updated] of html.matchAll(/\{"type":"([^"]*)","price":"([^"]*)","buildCode":"([^"]*)","changesMade":"([^"]*)"/g)) {
    const code = rawCode.trim().replace(/^-/, ''), name = title.trim(), gun = gunOf(name);
    const [month, day, year] = updated.split('/');
    if (!/^[0-9A-Z]{18,24}$/.test(code) || builds.has(code)) continue;
    if (!gun) { unknown.push(name); continue; }
    builds.set(code, { gun, name, code, price: priceOf(price), date: year ? `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : null });
  }
  return { builds: [...builds.values()], unknown };
}

module.exports = { readPoach };
if (require.main === module) readPoach().then(({ builds, unknown }) => {
  const title = Object.fromEntries(LOADOUT.weapon.map(weapon => [weapon.gun, weapon.id]));
  for (const build of builds) console.log([title[build.gun], build.name, build.price, build.date].join(' | '));
  console.log(`${builds.length} builds para ${new Set(builds.map(build => build.gun)).size} armas. Sin arma clara: ${unknown.join(', ')}`);
});

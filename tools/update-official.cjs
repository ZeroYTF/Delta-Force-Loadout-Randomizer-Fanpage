/*
  Lee la página oficial de Delta Force como un visitante, sin iniciar sesión, y guarda en official.json:
  las contraseñas diarias, lo que más conviene producir y las builds de armas.
  También agrega las builds de Poach (ver poach.cjs).
  Lo ejecuta GitHub cada hora (.github/workflows/official.yml).

  Uso: node tools/update-official.cjs salida.json [anterior.json]
*/
const fs = require('fs');
let playwright;
try { playwright = require('playwright-core'); } catch { playwright = require('playwright'); }

const { readPoach } = require('./poach.cjs');
const [output, previousFile] = process.argv.slice(2);
const HQ = lang => `https://www.playdeltaforce.com/events/hq/${lang === 'en' ? '' : `${lang}/`}`;
const MAPS = { zero_dam: 'zero-dam', longbow_valley: 'layali-grove', spaceport: 'space-city', bakshe: 'brakkesh', tide_prison: 'tide-prison', az3: 'az3' };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

let previous = {};
try { previous = JSON.parse(fs.readFileSync(previousFile, 'utf8')); } catch { /* primera vez */ }

async function read(browser, lang, withBuilds) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const answers = {}, builds = new Map();
  let total = 0;
  page.on('response', async response => {
    const name = response.url().match(/DfTools\/(\w+)/)?.[1];
    if (!name) return;
    const body = await response.json().catch(() => null);
    if (body?.code !== 0) return;
    answers[name] = body.data;
    if (name === 'ListGunCodeSchemes') {
      total = body.data.total;
      for (const item of body.data.items) builds.set(item.scheme_id, item);
    }
  });
  const until = async (ready, ms) => { for (let t = 0; t < ms && !ready(); t += 250) await wait(250); return ready(); };

  await page.goto(HQ(lang), { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (!await until(() => answers.GetPrivateRoomKey && answers.GetManufactureRecommendationList, 40000)) throw new Error(`La página oficial (${lang}) no mostró los datos del día`);
  const recipes = await page.evaluate(() => window.basic_info_craft_recipes.map(r => ({ id: r.item_id, name: r.item_name, grade: Number(r.item_grade), image: r.item_image_url })));

  if (withBuilds) {
    await page.evaluate(() => {
      document.querySelector('#onetrust-reject-all-handler')?.click();
      document.querySelector('.navtab.gunplan').click();
    });
    await until(() => builds.size, 20000);
    // La lista carga más builds al bajar
    for (let stuck = 0; builds.size < total && stuck < 6;) {
      const before = builds.size;
      await page.evaluate(() => {
        const list = [...document.querySelectorAll('.weapon-gunlist')].find(el => el.offsetParent);
        if (list) { list.scrollTop = 0; list.scrollTop = list.scrollHeight; list.dispatchEvent(new Event('scroll')); }
      });
      await until(() => builds.size > before, 3000);
      stuck = builds.size > before ? 0 : stuck + 1;
      await wait(250);
    }
    console.log(`${lang}: ${builds.size} de ${total} builds`);
  }
  await page.close();
  return { keys: answers.GetPrivateRoomKey, benches: answers.GetManufactureRecommendationList.workbench_list, recipes, builds };
}

(async () => {
  const now = new Date().toISOString(), today = now.slice(0, 10);
  const withBuilds = previous.buildsDate !== today;
  const browser = await playwright.chromium.launch(process.env.CI ? { channel: 'chrome' } : {});
  const [es, en] = await Promise.all(['es', 'en'].map(lang => read(browser, lang, withBuilds))).finally(() => browser.close());

  const passwords = {};
  for (const [key, id] of Object.entries(MAPS)) if (/^\d{4}$/.test(es.keys[key])) passwords[id] = es.keys[key];
  if (Object.keys(passwords).length < 4) throw new Error('Las contraseñas no tienen el formato esperado');
  const changed = JSON.stringify(passwords) !== JSON.stringify(previous.passwords);

  const crafts = es.benches.map(bench => {
    const [a, b] = [es, en].map(source => source.recipes.find(recipe => recipe.id === bench.item_id));
    return a && b && { name: { en: b.name, es: a.name }, image: a.image, grade: a.grade, income: Number(bench.hourly_income) };
  }).filter(Boolean).sort((a, b) => b.income - a.income);

  let { builds = [], guns = {}, tags = {}, buildsDate } = previous;
  // Si la lista llega incompleta, se quedan las builds anteriores
  if (withBuilds && es.builds.size > 20 && es.builds.size >= builds.length * 0.7) {
    guns = {}; tags = {};
    for (const [lang, source] of [['es', es], ['en', en]]) for (const item of source.builds.values()) {
      (guns[item.gun_id] ??= {})[lang] = item.gun_name;
      for (const tag of item.tags) (tags[tag.id] ??= {})[lang] = tag.name;
    }
    builds = [...es.builds.values()].map(item => ({
      id: item.scheme_id, gun: item.gun_id, name: item.name, code: item.gun_code, price: Number(item.price),
      author: item.author?.name || '', copies: Number(item.copy_count), tags: item.tags.map(tag => tag.id), image: item.image_url
    }));
    buildsDate = today;
  }
  // Si la página de Poach falla, se quedan sus builds anteriores y lo demás sigue igual
  let { poach } = previous;
  if (poach?.date !== today) {
    try {
      const { builds: found, unknown } = await readPoach();
      if (found.length < (poach?.builds.length || 10) * 0.6) throw new Error(`solo llegaron ${found.length} builds`);
      poach = { date: today, builds: found };
      console.log(`Poach: ${found.length} builds. Sin arma clara: ${unknown.join(', ')}`);
    } catch (error) { console.log(`Poach no se pudo leer: ${error.message}`); }
  }
  fs.writeFileSync(output, JSON.stringify({
    checked: now, passwordsSince: changed ? now : previous.passwordsSince, passwords, crafts, buildsDate, guns, tags, builds, poach
  }));
  console.log(changed ? 'Contraseñas nuevas:' : 'Mismas contraseñas:', JSON.stringify(passwords), `${builds.length} builds`);
})().catch(error => { console.error(error.message); process.exit(1); });

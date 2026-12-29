/*
  Lógica del randomizer.
  data.js: objetos y mapas. challenges.js: retos. texts.js: textos.
  effects.js: fondo, sonidos y efectos. official.js: contraseñas diarias y builds oficiales.
*/
const SLOTS = ['operator', 'weapon', 'ammo', 'helmet', 'vest', 'rig', 'backpack'];
const BAGS = ['rig', 'backpack'];
const GEAR = { low: [1, 2], mid: [3, 4], high: [5, 6] };
const RED = 6;
const SQUAD_SIZE = 3;
const HISTORY_SIZE = 5;
const PAGE_URL = 'zeroytf.github.io/Delta-Force-Loadout-Randomizer-Fanpage';

const $ = id => document.getElementById(id);
const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/* ---------- Estado guardado en el navegador ---------- */
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* modo privado */ }
}

const settings = {
  lang: navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en',
  theme: 'dark', sounds: true, mode: 'solo',
  motion: null, // null: según el sistema; 'full' u 'off': lo que eligió la persona
  red: false, bags: true, ammo: true, build: true, map: true, challenge: true,
  operator: [], weapon: [], source: [], price: [], bullet: [], gear: [], level: [], // filtros elegidos; vacío = todo
  players: ['', '', ''],
  ...load('df-settings', {})
};
Motion.choose(settings.motion);
const saveSettings = () => save('df-settings', settings);
const record = { streak: 0, best: 0, ...load('df-record', {}) };

const t = () => TEXTS[settings.lang];
const nameOf = item => typeof item.name === 'string' ? item.name : item.name[settings.lang];
const find = (slot, id) => LOADOUT[slot].find(item => item.id === id);
const isActive = slot => slot === 'ammo' ? settings.ammo : settings.bags || !BAGS.includes(slot);
const activeSlots = () => SLOTS.filter(isActive);
const isSquad = () => settings.mode === 'squad';

let spinning = false;
let challenge = { index: 0, owner: null }; // owner: jugador al que le toca, en escuadra
let marked = null;                         // 'won' o 'lost' si ya se marcó el reto

/* Balas que usa un arma. Los niveles se sortean parejo, aunque un color tenga más balas que otro */
const bulletsFor = weapon => LOADOUT.ammo.filter(item => item.weapons.includes(weapon.id));
const bulletText = item => `${t().color[item.tier]}, ${t().ammoLevel} ${item.tier}`;
function pickAmmo(weapon, { keepTier, current, random } = {}) {
  let options = bulletsFor(weapon);
  if (keepTier) { // color bloqueado: el mismo, o el más parecido que use el arma
    const distance = item => Math.abs(item.tier - keepTier);
    const closest = Math.min(...options.map(distance));
    options = options.filter(item => distance(item) === closest);
  } else {
    const chosen = options.filter(item => settings.bullet.includes(String(item.tier)));
    const noRed = options.filter(item => item.tier !== RED);
    if (chosen.length && !random) options = chosen;
    else if ((!settings.red || random) && noRed.length) options = noRed;
    const others = options.filter(item => item !== current);
    if (others.length) options = others;
  }
  const tier = pick([...new Set(options.map(item => item.tier))], random);
  return pick(options.filter(item => item.tier === tier), random);
}

/* Objetos que pueden salir en una casilla con los filtros actuales */
function pool(slot, weapon) {
  if (slot === 'ammo') return weapon ? bulletsFor(weapon) : LOADOUT.ammo;
  const available = LOADOUT[slot].filter(item => !item.off);
  if (slot === 'map') return available;
  const filtered = available.filter(item => {
    if (slot === 'operator' || slot === 'weapon') return !settings[slot].length || settings[slot].includes(item.type);
    return !settings.gear.length || settings.gear.some(level => GEAR[level].includes(item.tier));
  });
  const allowed = filtered.filter(item => settings.red || item.tier !== RED);
  const options = allowed.length ? allowed : filtered.length ? filtered : available;
  if (slot !== 'weapon' || !settings.build || !(settings.price.length || settings.source.length)) return options;
  const withBuild = options.filter(item => Official.builds(item, settings).length);
  return withBuild.length ? withBuild : options;
}

/* ---------- Casillas ---------- */
function createSlot(board, slot, order) {
  const el = document.createElement('article');
  el.className = 'slot';
  el.dataset.slot = slot;
  el.style.setProperty('--i', order);
  el.innerHTML = `
    <div class="reel"><div class="strip"></div></div>
    <div class="slot-info"><span class="label"></span><strong class="slot-name"></strong></div>
    <div class="slot-tools">
      <button class="tool reroll" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button>
      <button class="tool lock" type="button"><i class="fa-solid" aria-hidden="true"></i></button>
    </div>`;
  el.querySelector('.lock').addEventListener('click', () => {
    board.locked.has(slot) ? board.locked.delete(slot) : board.locked.add(slot);
    renderSlot(board, slot);
    renderSpinButton();
  });
  el.querySelector('.reroll').addEventListener('click', () => spin({ only: [{ board, slot }] }));
  if (slot !== 'weapon') addTilt(el);
  board.slots[slot] = el;
  return el;
}

/* Un tablero por jugador */
const boards = Array.from({ length: SQUAD_SIZE }, (_, index) => {
  const board = { index, el: document.createElement('section'), slots: {}, current: {}, locked: new Set(), build: null };
  board.el.className = 'board';
  board.el.innerHTML = '<input class="player" maxlength="18" autocomplete="off" spellcheck="false"><div class="grid"></div>';
  board.input = board.el.querySelector('.player');
  board.input.addEventListener('input', () => { settings.players[index] = board.input.value; saveSettings(); renderChallenge(); });
  board.buildEl = document.createElement('div');
  board.buildEl.className = 'build';
  board.buildEl.innerHTML = `
    <div class="build-text"><strong></strong><span class="label"></span></div>
    <button class="icon-btn other" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button>
    <button class="btn small copy" type="button"><i class="fa-solid fa-copy" aria-hidden="true"></i> <span></span></button>`;
  board.buildEl.querySelector('.other').addEventListener('click', () => { if (!spinning) { chooseBuild(board); addHistory(true); } });
  board.buildEl.querySelector('.copy').addEventListener('click', () => copy(Official.codeText(board.build, settings.lang), t().codeCopied));
  SLOTS.forEach((slot, order) => {
    board.el.querySelector('.grid').append(createSlot(board, slot, order + index * 2));
    if (slot === 'weapon') board.el.querySelector('.grid').append(board.buildEl);
  });
  $('boards').append(board.el);
  return board;
});

/* El mapa es una casilla más, compartida por todos */
const shared = { index: -1, slots: {}, current: {}, locked: new Set() };
$('mission').prepend(createSlot(shared, 'map', 6));
shared.codeEl = document.createElement('button');
shared.codeEl.type = 'button';
shared.codeEl.className = 'map-code';
shared.codeEl.addEventListener('click', () => copy(passwordOf(shared.current.map), t().codeCopied));
shared.slots.map.querySelector('.slot-info').append(shared.codeEl);
const passwordOf = item => item && Official.data?.passwords[item.id];

const activeBoards = () => isSquad() ? boards : boards.slice(0, 1);
const playerName = index => settings.players[index].trim() || `${t().player} ${index + 1}`;

function cell(item) {
  const node = document.createElement('div');
  node.className = 'cell';
  const img = document.createElement('img');
  img.src = item.image;
  img.alt = '';
  node.append(img);
  return node;
}

function renderSlot(board, slot, reveal = false) {
  const el = board.slots[slot], item = board.current[slot], isLocked = board.locked.has(slot);
  const isSpinning = el.classList.contains('spinning');
  const type = item?.type && !isSpinning && t().type[item.type];
  const isAmmo = slot === 'ammo' && item && !isSpinning;
  el.querySelector('.label').textContent = isAmmo ? nameOf(item) : type || t().slot[slot];
  const name = isAmmo ? bulletText(item) : item && !isSpinning ? nameOf(item) : '';
  (reveal ? scramble : setText)(el.querySelector('.slot-name'), name);
  el.classList.toggle('locked', isLocked);
  const lock = el.querySelector('.lock'), reroll = el.querySelector('.reroll');
  lock.setAttribute('aria-pressed', isLocked);
  lock.setAttribute('aria-label', `${t().lock}: ${t().slot[slot]}`);
  lock.title = isLocked ? t().unlock : t().lock;
  lock.firstElementChild.className = `fa-solid ${isLocked ? 'fa-lock' : 'fa-lock-open'}`;
  reroll.title = t().reroll;
  reroll.setAttribute('aria-label', `${t().reroll}: ${t().slot[slot]}`);
  if (slot === 'map') {
    const code = !isSpinning && passwordOf(item);
    shared.codeEl.hidden = !code;
    shared.codeEl.textContent = code || '';
    shared.codeEl.title = `${t().passwords}. ${t().copyCode}`;
  }
}

function show(board, slot, item, reveal) {
  board.current[slot] = item;
  board.slots[slot].dataset.tier = item.tier || 0;
  board.slots[slot].querySelector('.strip').replaceChildren(cell(item));
  renderSlot(board, slot, reveal);
}

/* ---------- Builds: el arma cae normal y se transforma en la build ---------- */
async function setBuild(board, build, animate) {
  board.build = build;
  board.buildEl.classList.remove('waiting');
  renderBuild(board, animate);
  const weapon = board.current.weapon, el = board.slots.weapon;
  const image = build?.image && await loadImage(build.image); // las de Poach no traen imagen
  // Mientras cargaba pudo cambiar el arma, la build o empezar otro giro
  if (board.build !== build || board.current.weapon !== weapon || el.classList.contains('spinning')) return;
  el.querySelector('.strip').replaceChildren(cell({ image: image ? build.image : weapon.image }));
  if (image && animate) replay(el, 'assemble');
}
function chooseBuild(board) {
  const weapon = board.current.weapon;
  if (!settings.build || !weapon) return setBuild(board, null);
  const matching = Official.builds(weapon, settings);
  const options = matching.length ? matching : Official.builds(weapon);
  const others = options.filter(build => build !== board.build);
  return setBuild(board, pick(others.length ? others : options) || null, true);
}
function renderBuild(board, animate) {
  const { buildEl: el, build } = board;
  el.hidden = !settings.build || !board.current.weapon || !Official.data;
  if (el.hidden) return;
  el.classList.toggle('empty', !build);
  el.querySelector('strong').textContent = build ? build.name : t().noBuild;
  const tags = build ? Official.tags(build, settings.lang).slice(0, 2).join(', ') : '';
  const label = el.querySelector('.label');
  label.textContent = '';
  label.title = tags;
  if (build) {
    const link = Official.link(build), author = document.createElement(link ? 'a' : 'span');
    if (link) Object.assign(author, { href: link, target: '_blank', rel: 'noopener' });
    author.textContent = build.author;
    const updated = build.date && `${t().updated} ${new Date(`${build.date}T12:00`).toLocaleDateString(settings.lang, { month: 'short', year: 'numeric' })}`;
    label.append(build.price ? `${t().cost} ${build.price.toLocaleString('en-US')}. ` : '', `${t().by} `, author, `. ${updated || tags}`);
  }
  el.querySelector('.copy span').textContent = t().copyCode;
  const other = el.querySelector('.other');
  other.title = t().otherBuild;
  other.setAttribute('aria-label', t().otherBuild);
  other.hidden = !build || Official.builds(board.current.weapon).length < 2;
  el.querySelector('.copy').hidden = !build;
  if (animate) replay(el, 'reveal');
}

/* ---------- Imágenes: solo giran las que ya cargaron, así no hay casillas vacías ---------- */
const images = new Map();
const loadedImages = new Set();
function loadImage(src) {
  if (!images.has(src)) {
    images.set(src, new Promise(resolve => {
      const img = new Image();
      img.onload = () => { loadedImages.add(src); resolve(img); };
      img.onerror = () => { images.delete(src); resolve(null); };
      img.src = src;
    }));
  }
  return images.get(src);
}

/* ---------- Giro ---------- */
async function spinSlot({ board, slot, item, duration }) {
  const el = board.slots[slot], strip = el.querySelector('.strip');
  const count = isSquad() ? 13 : 20, options = pool(slot, board.current.weapon);
  const candidates = Array.from({ length: count }, () => pick(options));
  await Promise.race([Promise.all([item, ...candidates].map(x => loadImage(x.image))), wait(1500)]);
  // Con internet lento, completa la tira con cualquier imagen que ya esté lista
  const ready = LOADOUT[slot].filter(x => loadedImages.has(x.image));
  const filler = ready.length ? candidates.map(x => loadedImages.has(x.image) ? x : pick(ready)) : [];
  let animation;

  if (!Motion.off && filler.length) {
    strip.append(...filler.map(cell), cell(item));
    const end = (strip.children.length - 1) * 100;
    el.classList.add('fast');
    setTimeout(() => el.classList.remove('fast'), duration * 0.55);
    animation = strip.animate([
      { transform: 'translateY(0)', easing: 'ease-out' },
      { transform: 'translateY(9%)', offset: 0.07, easing: 'cubic-bezier(.35,.05,.25,1)' }, // toma impulso
      { transform: `translateY(-${end + 8}%)`, offset: 0.88, easing: 'ease-in-out' },          // se pasa un poco
      { transform: `translateY(-${end}%)` }
    ], { duration, fill: 'forwards' });
    // El tiempo límite evita que se quede girando si la pestaña está en segundo plano
    await Promise.race([animation.finished, wait(duration + 400)]);
  }
  el.classList.remove('spinning', 'fast', 'assemble');
  show(board, slot, item, true);
  if (slot === 'weapon') chooseBuild(board);
  animation?.cancel();
  replay(el, 'landed');
  Sound.land(item.tier);
  if (item.tier === RED) {
    Backdrop.burst('255,60,60');
    if (Motion.full) replay($('app'), 'shake');
  }
}

function roll(targets, preset) {
  // En la escuadra no se repite operador
  const taken = new Set(activeBoards()
    .filter(board => board.current.operator && !targets.some(x => x.board === board && x.slot === 'operator'))
    .map(board => board.current.operator));
  const weapons = new Map(); // el arma va antes que sus balas
  return targets.map(({ board, slot }) => {
    if (slot === 'ammo') {
      const weapon = weapons.get(board) || board.current.weapon, { current } = board;
      const item = preset?.ammo || pickAmmo(weapon, { current: current.ammo, keepTier: board.locked.has('ammo') && current.ammo?.tier });
      return { board, slot, item, duration: durationOf(board, slot, targets.length) };
    }
    const options = pool(slot);
    const free = options.filter(item => !taken.has(item));
    const fresh = free.filter(item => item !== board.current[slot]);
    const item = preset?.[slot] || pick(fresh.length ? fresh : free.length ? free : options);
    if (slot === 'operator') taken.add(item);
    if (slot === 'weapon') weapons.set(board, item);
    return { board, slot, item, duration: durationOf(board, slot, targets.length) };
  });
}
function durationOf(board, slot, count) {
  const order = slot === 'map' ? SLOTS.length : SLOTS.indexOf(slot);
  if (count <= 2) return 1700 + (slot === 'ammo' && count === 2 ? 400 : 0);
  return isSquad() ? 1700 + Math.max(0, board.index) * 480 + order * 130 : 1700 + order * 270;
}

/* only: girar solo esas casillas. preset: resultado ya decidido (loadout del día) */
async function spin({ only, preset } = {}) {
  const everything = [
    ...activeBoards().flatMap(board => activeSlots().map(slot => ({ board, slot }))),
    ...(settings.map ? [{ board: shared, slot: 'map' }] : [])
  ];
  let targets = only || everything.filter(({ board, slot }) => !board.locked.has(slot));
  // Si cambia el arma cambian sus balas; con el candado puesto se conserva el color
  if (settings.ammo) targets = targets.flatMap(target =>
    target.slot === 'weapon' && !targets.some(x => x.board === target.board && x.slot === 'ammo') ? [target, { board: target.board, slot: 'ammo' }] : [target]);
  if (spinning || !targets.length) return;
  spinning = true;
  if (location.hash) window.history.replaceState(null, '', location.pathname + location.search);

  const results = roll(targets, preset);
  const longest = Math.max(...results.map(x => x.duration));
  $('btn-spin').style.setProperty('--spin', `${longest}ms`);
  document.body.classList.add('is-spinning');
  renderSpinButton();
  for (const { board, slot } of targets) {
    board.slots[slot].classList.remove('landed');
    board.slots[slot].classList.add('spinning');
    if (slot === 'weapon') board.buildEl.classList.add('waiting');
    renderSlot(board, slot);
  }
  Backdrop.spin(!only);
  Sound.reel(Motion.off ? 0 : longest);
  await Promise.all(results.map(spinSlot));

  // Lo que está oculto también tiene un valor, para el historial y los enlaces
  fillHidden();
  if (preset) setChallenge(preset.challenge, true);
  else if (!only || !fits(CHALLENGES[challenge.index])) newChallenge();
  Backdrop.spin(false);
  document.body.classList.remove('is-spinning');
  spinning = false;
  renderSpinButton();
  renderToday();
  addHistory();
  $('announce').textContent = describe();
  const red = results.some(x => x.item.tier === RED);
  if (red) replay($('avatar'), 'jump');
  if (red || !only) confettiBurst(red);
}
function fillHidden() {
  for (const board of activeBoards()) for (const slot of SLOTS) {
    if (slot === 'ammo' ? !board.current.ammo?.weapons.includes(board.current.weapon.id) : !board.current[slot]) {
      show(board, slot, slot === 'ammo' ? pickAmmo(board.current.weapon) : pick(pool(slot)));
    }
  }
  if (!shared.current.map) show(shared, 'map', pick(pool('map')));
}

/* Loadout del día: la fecha decide el resultado, así sale igual para todos */
function daily() {
  if (spinning) return;
  let seed = [...new Date().toISOString().slice(0, 10)].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const preset = {};
  for (const slot of [...SLOTS, 'map']) if (slot !== 'ammo') preset[slot] = pick(LOADOUT[slot].filter(item => !item.off && item.tier !== RED), random);
  const possible = CHALLENGES.filter(item => !item.squad && item.build === undefined && item.ammo === undefined && !item.bullet && suits(item, { current: preset }));
  preset.challenge = CHALLENGES.indexOf(pick(possible, random));
  preset.ammo = pickAmmo(preset.weapon, { random });
  if (isSquad()) set('mode', 'solo');
  boards[0].locked.clear();
  shared.locked.clear();
  SLOTS.forEach(slot => { boards[0].current[slot] ??= preset[slot]; });
  render();
  $('boards').scrollIntoView({ block: 'nearest', behavior: Motion.off ? 'auto' : 'smooth' });
  spin({ preset });
}

/* ---------- Retos ---------- */
const suits = (item, { current, build }) =>
  (!item.op || item.op.includes(current.operator.id)) &&
  (!item.weapon || item.weapon.includes(current.weapon.type)) &&
  (!item.auto || current.weapon.auto) &&
  (item.ammo === undefined || item.ammo === settings.ammo) &&
  (!item.bullet || (settings.ammo && item.bullet.includes(current.ammo?.tier))) &&
  (item.build === undefined || item.build === Boolean(build));

/* Jugador al que le sirve el reto; -1 si no le sirve a nadie */
function ownerOf(item) {
  return activeBoards().findIndex(board => suits(item, board));
}
const isPersonal = item => Boolean(item.op || item.weapon || item.auto || item.bullet || item.build !== undefined);
const fits = item => (!item.squad || isSquad()) && ownerOf(item) >= 0;

function newChallenge() {
  const possible = CHALLENGES.filter((item, index) => index !== challenge.index && fits(item));
  const byLevel = possible.filter(item => !settings.level.length || settings.level.includes(String(item.level)));
  const options = byLevel.length ? byLevel : possible;
  // Más de la mitad de las veces, un reto hecho para tu operador o tu arma
  const personal = options.filter(isPersonal), general = options.filter(item => !isPersonal(item));
  setChallenge(CHALLENGES.indexOf(pick(!general.length || (personal.length && Math.random() < 0.6) ? personal : general)), true);
}
function setChallenge(index, animate) {
  const item = CHALLENGES[index];
  challenge = { index, owner: isPersonal(item) ? Math.max(0, ownerOf(item)) : null };
  marked = null;
  renderChallenge(animate);
}
function challengeText() {
  const item = CHALLENGES[challenge.index], text = item[settings.lang];
  return isSquad() && challenge.owner !== null ? `${playerName(challenge.owner)}: ${text}` : text;
}
function mark(result) {
  marked = result;
  record.streak = result === 'won' ? record.streak + 1 : 0;
  record.best = Math.max(record.best, record.streak);
  save('df-record', record);
  if (result === 'won') { Sound.win(); Backdrop.burst('163,91,255'); replay($('avatar'), 'jump'); confettiBurst(true); }
  else Sound.lose();
  toast(result === 'won' ? t().wonMessage : t().lostMessage);
  renderChallenge();
}
function renderChallenge(animate) {
  const { level } = CHALLENGES[challenge.index];
  $('challenge').hidden = !settings.challenge;
  $('challenge').dataset.level = level;
  $('challenge-level').textContent = t().level[level];
  $('challenge-text').textContent = challengeText();
  $('btn-won').hidden = $('btn-lost').hidden = marked !== null;
  $('streak').textContent = `${t().streak} ${record.streak}. ${t().best} ${record.best}`;
  $('mission').hidden = !settings.challenge && !settings.map;
  if (animate) replay($('challenge'), 'reveal');
}

/* ---------- Guardar y mostrar un resultado completo ---------- */
const snapshot = () => ({
  boards: activeBoards().map(({ current, build }) => ({ ...Object.fromEntries(SLOTS.map(slot => [slot, current[slot].id])), build: build?.code })),
  map: shared.current.map.id, challenge: challenge.index
});
// Los enlaces y giros de antes no traían balas
const isValid = entry => [1, SQUAD_SIZE].includes(entry?.boards?.length) && entry.boards.every(ids => ids && SLOTS.every(slot => slot === 'ammo' || find(slot, ids[slot])));

function showEntry(entry) {
  settings.mode = entry.boards.length > 1 ? 'squad' : 'solo';
  entry.boards.forEach((ids, i) => {
    for (const slot of SLOTS) {
      const saved = find(slot, ids[slot]), { weapon } = boards[i].current;
      show(boards[i], slot, slot === 'ammo' && !saved?.weapons.includes(weapon.id) ? pickAmmo(weapon) : saved);
      replay(boards[i].slots[slot], 'landed');
    }
    const build = settings.build && Official.find(ids.build);
    build ? setBuild(boards[i], build) : chooseBuild(boards[i]);
  });
  show(shared, 'map', find('map', entry.map) || pick(pool('map')));
  replay(shared.slots.map, 'landed');
  const item = CHALLENGES[entry.challenge];
  item && fits(item) ? setChallenge(CHALLENGES.indexOf(item)) : newChallenge();
  render();
}

let history = [].concat(load('df-history-2', [])).filter(isValid);
function addHistory(replaceLast) {
  history = [snapshot(), ...history.slice(replaceLast ? 1 : 0)].slice(0, HISTORY_SIZE);
  save('df-history-2', history);
  renderHistory();
}
function renderHistory() {
  $('history').hidden = !history.length;
  $('history-list').replaceChildren(...history.map(entry => {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button';
    button.className = 'history-item';
    button.title = t().restore;
    const squad = entry.boards.length > 1;
    for (const ids of entry.boards) for (const slot of squad ? ['operator', 'weapon'] : activeSlots()) {
      const item = find(slot, ids[slot]), img = document.createElement('img');
      if (!item) continue;
      img.className = `thumb${slot === 'weapon' ? ' wide' : ''}`;
      img.dataset.tier = item.tier || 0;
      img.src = item.image;
      img.alt = '';
      button.append(img);
    }
    const name = document.createElement('span');
    name.textContent = squad
      ? entry.boards.map(ids => nameOf(find('operator', ids.operator))).join(', ')
      : `${nameOf(find('operator', entry.boards[0].operator))} + ${nameOf(find('weapon', entry.boards[0].weapon))}`;
    button.append(name);
    button.addEventListener('click', () => {
      if (spinning) return;
      showEntry(entry);
      saveSettings();
      $('boards').scrollIntoView({ block: 'nearest', behavior: Motion.off ? 'auto' : 'smooth' });
    });
    li.append(button);
    return li;
  }));
}

/* ---------- Compartir: el enlace abre el mismo resultado ---------- */
function describe() {
  const lines = activeBoards().flatMap(board => [
    ...(isSquad() ? [`${playerName(board.index)}:`] : []),
    ...activeSlots().flatMap(slot => [
      `${t().slot[slot]}: ${slot === 'ammo' ? `${bulletText(board.current.ammo)} (${nameOf(board.current.ammo)})` : nameOf(board.current[slot])}`,
      ...(slot === 'weapon' && board.build ? [`${t().build}: ${Official.codeText(board.build, settings.lang)}`] : [])
    ])
  ]);
  if (settings.map) lines.push(`${t().slot.map}: ${nameOf(shared.current.map)}`);
  if (settings.challenge) lines.push(`${t().challenge}: ${challengeText()}`);
  return lines.join('\n');
}
function shareHash() {
  const entry = snapshot();
  const params = SLOTS.map(slot => `${slot}=${entry.boards.map(ids => ids[slot]).join(',')}`);
  const builds = entry.boards.map(ids => ids.build || '');
  if (builds.some(Boolean)) params.push(`build=${builds.join(',')}`);
  return `#${params.join('&')}&map=${entry.map}&challenge=${entry.challenge}`;
}
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('operator')) return null;
  const values = Object.fromEntries(SLOTS.map(slot => [slot, (params.get(slot) || '').split(',')]));
  const builds = (params.get('build') || '').split(',');
  const entry = {
    boards: values.operator.map((_, i) => ({ ...Object.fromEntries(SLOTS.map(slot => [slot, values[slot][i]])), build: builds[i] })),
    map: params.get('map'), challenge: params.get('challenge')
  };
  return isValid(entry) ? entry : null;
}
async function share() {
  if (spinning) return;
  const url = location.href.split('#')[0] + shareHash(), text = describe();
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text, url }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  if (!await copy(`${text}\n${url}`, t().copied)) {
    window.history.replaceState(null, '', url);
    toast(t().shareFailed);
  }
}
async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
  } catch { // navegadores viejos o sin permiso
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    if (!done) return false;
  }
  toast(message);
  return true;
}

/* ---------- Hoy en Operaciones ---------- */
function renderToday() {
  const { data } = Official;
  $('btn-daily').title = t().dailyHint;
  $('today-data').hidden = !data;
  if (!data) return;
  const minutes = Math.round((Date.now() - new Date(data.checked)) / 60000);
  const ago = new Intl.RelativeTimeFormat(settings.lang, { numeric: 'auto' });
  const status = $('today-status'), stale = minutes > 26 * 60;
  status.classList.toggle('stale', stale);
  status.textContent = stale ? t().stale
    : `${t().checked} ${minutes < 60 ? ago.format(-Math.max(1, minutes), 'minute') : ago.format(-Math.round(minutes / 60), 'hour')}. `;
  if (!stale) {
    const link = document.createElement('a');
    link.href = `https://www.playdeltaforce.com/events/hq/${settings.lang === 'es' ? 'es/' : ''}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = t().source;
    status.append(link);
  }
  $('codes').replaceChildren(...LOADOUT.map.filter(passwordOf).map(item => {
    const tile = document.createElement('button'), image = document.createElement('img');
    tile.type = 'button';
    tile.className = 'code';
    tile.classList.toggle('current', settings.map && item === shared.current.map);
    tile.title = t().copyCode;
    image.src = item.image;
    image.alt = '';
    tile.append(image, ...[['span', nameOf(item)], ['strong', passwordOf(item)], ['small', item.door[settings.lang]]].map(([tag, text]) => {
      const el = document.createElement(tag);
      el.textContent = text;
      return el;
    }));
    tile.addEventListener('click', () => copy(passwordOf(item), t().codeCopied));
    return tile;
  }));
  $('crafts').replaceChildren(...data.crafts.map(craft => {
    const li = document.createElement('li'), image = document.createElement('img'), text = document.createElement('div');
    const name = document.createElement('strong'), income = document.createElement('span');
    li.dataset.tier = craft.grade;
    image.src = craft.image;
    image.alt = '';
    const label = craft.name[settings.lang];
    name.textContent = label[0].toUpperCase() + label.slice(1);
    income.textContent = `${craft.income.toLocaleString('en-US')} ${t().perHour}`;
    text.append(name, income);
    li.append(image, text);
    return li;
  }));
}

/* ---------- Guardar como imagen ---------- */
async function drawImage() {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  const colors = { 2: '#3ecf7a', 3: '#4d9dff', 4: '#a56cff', 5: '#ffb02e', 6: '#ff4d4d' };
  const text = (value, x, y, size, { weight = 600, color = '#fff', max = 9999, lines = 1 } = {}) => {
    ctx.fillStyle = color;
    const font = () => { ctx.font = `${weight} ${size}px Saira, sans-serif`; };
    font();
    // Si no cabe en una línea, achica la letra en vez de aplastarla
    while (lines === 1 && size > 13 && ctx.measureText(value).width > max) { size -= 1; font(); }
    const rows = [''];
    for (const word of value.split(' ')) {
      const next = `${rows.at(-1)} ${word}`.trim();
      if (ctx.measureText(next).width > max && rows.at(-1) && rows.length < lines) rows.push(word);
      else rows[rows.length - 1] = next;
    }
    rows.forEach((row, i) => ctx.fillText(row, x, y + i * size * 1.2, max));
  };
  const box = async (item, slot, x, y, w, h, big) => {
    const compact = !big && h < 200, info = compact ? 0 : big ? 82 : 74, color = colors[item.tier] || '#77778a';
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.clip();
    const back = ctx.createRadialGradient(x + w / 2, y + h * 0.4, 0, x + w / 2, y + h * 0.4, Math.max(w, h) * 0.7);
    back.addColorStop(0, '#4a4a54');
    back.addColorStop(1, '#1a1a1f');
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    const image = await loadImage(item.image);
    if (image) {
      const pad = slot === 'operator' ? 0 : 14, areaW = compact ? 100 : w - pad * 2, areaH = h - info - 14 - pad;
      const scale = Math.min(areaW / image.width, areaH / image.height);
      const bottom = slot === 'operator' ? y + h - info : y + 14 + (areaH + image.height * scale) / 2;
      ctx.drawImage(image, compact ? x + w - 60 - image.width * scale / 2 : x + (w - image.width * scale) / 2, bottom - image.height * scale, image.width * scale, image.height * scale);
    }
    ctx.fillStyle = '#121215';
    ctx.fillRect(x, y + h - info, w, info);
    ctx.fillStyle = color;
    ctx.fillRect(x, y + h - 5, w, 5);
    ctx.restore();
    if (compact) {
      text(t().slot[slot], x + 14, y + 32, 16, { weight: 400, color: '#c4c4ce' });
      text(nameOf(item), x + 14, y + 58, 18, { max: w - 126, lines: 4 });
      return;
    }
    text(item.sub || (item.type ? t().type[item.type] : t().slot[slot]), x + 16, y + h - info + 25, 17, { weight: 400, color: '#a9a9b5', max: w - 32 });
    text(nameOf(item), x + 16, y + h - info + (big ? 60 : 53), big ? 32 : 20, { weight: big ? 700 : 600, max: w - 32 });
  };

  ctx.fillStyle = '#0b0b0d';
  ctx.fillRect(0, 0, 1600, 900);
  const glow = ctx.createRadialGradient(800, 960, 0, 800, 960, 900);
  glow.addColorStop(0, 'rgba(139,61,255,.45)');
  glow.addColorStop(1, 'rgba(139,61,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1600, 900);

  const avatar = await loadImage('assets/yeik.webp');
  if (avatar) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(80, 72, 36, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, 44, 36, 72, 72);
    ctx.restore();
  }
  text('Yeik', 134, 70, 36, { weight: 700 });
  text('Delta Force Loadout Randomizer', 134, 100, 21, { weight: 400, color: '#a9a9b5' });

  const slots = activeSlots(), gear = slots.filter(slot => !['operator', 'weapon', 'ammo'].includes(slot));
  const dot = (item, x, y) => { ctx.fillStyle = colors[item.tier] || '#77778a'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); };
  if (isSquad()) {
    for (const [i, board] of boards.entries()) {
      const x = 40 + i * 513, w = 493;
      text(playerName(i), x, 160, 26, { color: '#c39bff', max: w });
      const top = settings.ammo ? 250 : 300;
      await box(board.current.operator, 'operator', x, 176, 205, top, true);
      await box(board.current.weapon, 'weapon', x + 215, 176, w - 215, top, true);
      if (settings.ammo) {
        dot(board.current.ammo, x + 12, 454);
        text(`${bulletText(board.current.ammo)}. ${nameOf(board.current.ammo)}`, x + 32, 461, 20, { max: w - 36 });
      }
      const gw = (w - 10) / 2, gh = gear.length > 2 ? 142 : 294;
      for (const [k, slot] of gear.entries()) await box(board.current[slot], slot, x + (k % 2) * (gw + 10), 486 + Math.floor(k / 2) * (gh + 10), gw, gh);
    }
  } else {
    const { current } = boards[0], gw = (1120 - (gear.length - 1) * 14) / gear.length;
    await box(current.operator, 'operator', 40, 136, 386, 644, true);
    const wide = settings.ammo ? 836 : 1120;
    await box(current.weapon, 'weapon', 440, 136, wide, 330, true);
    if (settings.ammo) await box({ ...current.ammo, name: bulletText(current.ammo), sub: nameOf(current.ammo) }, 'ammo', 440 + wide + 14, 136, 270, 330);
    if (boards[0].build) {
      ctx.textAlign = 'right';
      text(`${t().build}: ${boards[0].build.name}`, 420 + wide, 409, 17, { weight: 400, color: '#a9a9b5', max: wide - 330 });
      text(boards[0].build.code, 420 + wide, 442, 24, { color: '#c39bff', max: wide - 330 });
      ctx.textAlign = 'left';
    }
    for (const [k, slot] of gear.entries()) await box(current[slot], slot, 440 + k * (gw + 14), 480, gw, 300);
  }
  if (settings.challenge) text(`${t().challenge}: ${challengeText()}`, 40, 834, 25, { max: 1520 });
  const footer = settings.map ? `${t().slot.map}: ${nameOf(shared.current.map)}` : '';
  text(footer, 40, 872, 21, { color: '#c39bff' });
  ctx.textAlign = 'right';
  text(PAGE_URL, 1560, 872, 19, { weight: 400, color: '#a9a9b5' });
  return canvas;
}
async function saveImage() {
  if (spinning) return;
  $('btn-image').disabled = true;
  try {
    const canvas = await drawImage();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'loadout-yeik.png', { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
    } else {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      toast(t().imageSaved);
    }
  } catch (error) {
    if (error.name !== 'AbortError') toast(t().imageFailed);
  }
  $('btn-image').disabled = false;
}

let toastTimer;
function toast(message, time = 2400) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), time);
}

/* ---------- Filtros ---------- */
const FILTERS = {
  operator: { values: [...new Set(LOADOUT.operator.map(item => item.type))], label: value => t().type[value] },
  weapon: { values: [...new Set(LOADOUT.weapon.map(item => item.type))], label: value => t().type[value] },
  source: { values: Official.sources, label: value => value === 'poach' ? 'Poach' : t().officialBuilds },
  price: { values: Official.prices, label: value => t().type[value] },
  bullet: { values: ['1', '2', '3', '4', '5', '6'], label: value => t().color[value] },
  gear: { values: Object.keys(GEAR), label: value => t().type[value] },
  level: { values: ['1', '2', '3'], label: value => t().level[value] }
};
for (const [key, { values }] of Object.entries(FILTERS)) settings[key] = [].concat(settings[key]).filter(value => values.includes(value));

function renderChips(key) {
  const { values, label } = FILTERS[key], chosen = settings[key];
  const chip = (text, pressed, next) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = text;
    button.setAttribute('aria-pressed', pressed);
    button.addEventListener('click', () => {
      const index = [...button.parentElement.children].indexOf(button);
      settings[key] = next.length === values.length ? [] : next;
      saveSettings();
      renderChips(key);
      renderFilterCount();
      $(`chips-${key}`).children[index].focus();
    });
    return button;
  };
  $(`chips-${key}`).replaceChildren(
    chip(t().all, !chosen.length, []),
    ...values.map(value => chip(label(value), chosen.includes(value), chosen.includes(value) ? chosen.filter(x => x !== value) : [...chosen, value]))
  );
}
function renderFilterCount() {
  const count = Object.keys(FILTERS).reduce((sum, key) => sum + settings[key].length, 0);
  $('filter-count').textContent = count ? ` (${count})` : '';
}

/* ---------- Pintar todo ---------- */
function renderSpinButton() {
  const free = activeBoards().some(board => activeSlots().some(slot => !board.locked.has(slot))) || (settings.map && !shared.locked.has('map'));
  $('btn-spin').disabled = spinning || !free;
  $('spin-text').textContent = spinning ? t().spinning : free ? t().spin : t().allLocked;
}
function setToggle(id, label, pressed, icon) {
  const button = $(id);
  button.title = label;
  button.setAttribute('aria-label', label);
  if (pressed !== undefined) button.setAttribute('aria-pressed', pressed);
  if (icon) button.firstElementChild.className = `fa-solid ${icon}`;
}
function render() {
  document.documentElement.lang = settings.lang;
  document.documentElement.dataset.theme = settings.theme;
  Sound.enabled = settings.sounds;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t()[el.dataset.i18n]; });
  document.querySelectorAll('[data-setting]').forEach(el => el.setAttribute('aria-pressed', settings[el.dataset.setting]));
  document.querySelectorAll('[data-mode]').forEach(el => el.setAttribute('aria-pressed', settings.mode === el.dataset.mode));
  $('modes').dataset.active = settings.mode;
  setToggle('btn-lang', t().language);
  $('btn-lang').textContent = settings.lang === 'es' ? 'EN' : 'ES';
  setToggle('btn-theme', t().theme, undefined, settings.theme === 'dark' ? 'fa-sun' : 'fa-moon');
  setToggle('btn-motion', t().motion, Motion.full);
  setToggle('btn-sounds', t().sounds, settings.sounds, settings.sounds ? 'fa-volume-high' : 'fa-volume-xmark');
  setToggle('btn-music', t().music, !$('bg-music').paused);
  setToggle('btn-challenge', t().newChallenge);
  $('btn-red').setAttribute('aria-pressed', settings.red);
  $('red-text').textContent = settings.red ? t().redOn : t().redOff;
  $('boards').classList.toggle('squad', isSquad());
  $('boards').classList.toggle('no-bags', !settings.bags);
  $('boards').classList.toggle('no-ammo', !settings.ammo);
  for (const board of boards) {
    board.el.hidden = !activeBoards().includes(board);
    board.input.hidden = !isSquad();
    board.input.value = settings.players[board.index];
    board.input.placeholder = `${t().player} ${board.index + 1}`;
    board.input.setAttribute('aria-label', `${t().playerName} ${board.index + 1}`);
    for (const slot of SLOTS) board.slots[slot].hidden = !isActive(slot);
    for (const slot of SLOTS) renderSlot(board, slot);
    renderBuild(board);
  }
  shared.slots.map.hidden = !settings.map;
  renderSlot(shared, 'map');
  Object.keys(FILTERS).forEach(renderChips);
  renderFilterCount();
  renderChallenge();
  renderToday();
  renderHistory();
  renderSpinButton();
  Backdrop.redraw();
}
function set(key, value) {
  settings[key] = value;
  saveSettings();
  render();
}
function setMode(mode) {
  if (spinning || mode === settings.mode) return;
  set('mode', mode);
  // Los compañeros nuevos entran girando; el primer jugador conserva lo suyo
  const missing = activeBoards().filter(board => !board.current.operator);
  if (missing.length) spin({ only: missing.flatMap(board => activeSlots().map(slot => ({ board, slot }))) });
  else newChallenge();
}

/* ---------- Botones ---------- */
document.addEventListener('click', event => { if (event.target.closest('button')) Sound.click(); });
$('btn-spin').addEventListener('click', () => spin());
$('btn-share').addEventListener('click', share);
$('btn-image').addEventListener('click', saveImage);
$('btn-daily').addEventListener('click', daily);
$('btn-challenge').addEventListener('click', () => { if (!spinning) newChallenge(); });
$('btn-won').addEventListener('click', () => mark('won'));
$('btn-lost').addEventListener('click', () => mark('lost'));
$('btn-red').addEventListener('click', () => set('red', !settings.red));
$('btn-lang').addEventListener('click', () => set('lang', settings.lang === 'es' ? 'en' : 'es'));
$('btn-theme').addEventListener('click', () => set('theme', settings.theme === 'dark' ? 'light' : 'dark'));
$('btn-sounds').addEventListener('click', () => set('sounds', !settings.sounds));
document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', () => setMode(el.dataset.mode)));
document.querySelectorAll('[data-setting]').forEach(el =>
  el.addEventListener('click', () => {
    if (spinning) return;
    set(el.dataset.setting, !settings[el.dataset.setting]);
    if (el.dataset.setting === 'build') boards.forEach(board => { if (board.current.weapon) chooseBuild(board); });
    if (!fits(CHALLENGES[challenge.index])) newChallenge();
  }));
$('btn-motion').addEventListener('click', () => {
  settings.motion = Motion.full ? 'off' : 'full';
  Motion.choose(settings.motion);
  toast(Motion.full ? t().motionFull : t().motionOff);
  saveSettings();
  render();
});
$('btn-filters').addEventListener('click', () => {
  const open = $('drawer').inert;
  $('drawer').inert = !open;
  $('drawer').classList.toggle('open', open);
  $('btn-filters').setAttribute('aria-expanded', open);
  if (open) setTimeout(() => $('drawer').scrollIntoView({ block: 'nearest', behavior: Motion.off ? 'auto' : 'smooth' }), 320);
});
$('btn-music').addEventListener('click', () => {
  const music = $('bg-music');
  music.volume = 0.5;
  music.paused ? music.play().catch(() => {}) : music.pause();
});
['play', 'pause'].forEach(event => $('bg-music').addEventListener(event, () => setToggle('btn-music', t().music, !$('bg-music').paused)));
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || event.target.closest('button, a, input')) return;
  event.preventDefault();
  spin();
});

/* ---------- Inicio ---------- */
Official.onChange(() => {
  if (spinning) return; // al terminar el giro se pinta todo
  boards.forEach(board => { if (board.current.weapon && !board.build) chooseBuild(board); });
  renderSlot(shared, 'map');
  renderToday();
});
setInterval(renderToday, 60000);

render();
Promise.race([Official.ready, wait(1500)]).then(() => {
  const entry = readHash();
  entry ? showEntry(entry) : spin();
  // Aviso único para quien tiene apagadas las animaciones en su sistema
  if (Motion.level === 'soft' && !load('df-motion-note', false)) {
    save('df-motion-note', true);
    toast(t().motionSoft, 7000);
  }
});

// Con la página ya lista, baja el resto de imágenes para que los giros sean fluidos
addEventListener('load', () => setTimeout(async () => {
  if (navigator.connection?.saveData) return;
  for (const slot of [...SLOTS, 'map']) for (const item of LOADOUT[slot]) if (!item.off) await loadImage(item.image);
}, 3000));

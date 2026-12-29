/*
  Lógica del randomizer.
  data.js: objetos y mapas. challenges.js: retos. texts.js: textos. effects.js: fondo, sonidos y efectos.
*/
const SLOTS = ['operator', 'weapon', 'helmet', 'vest', 'rig', 'backpack'];
const BAGS = ['rig', 'backpack'];
const GEAR = { low: [1, 2], mid: [3, 4], high: [5, 6] };
const RED = 6;
const SQUAD_SIZE = 3;
const HISTORY_SIZE = 5;
const PAGE_URL = 'zeroytf.github.io/Delta-Force-Loadout-Randomizer-Fanpage';

const $ = id => document.getElementById(id);
const pick = list => list[Math.floor(Math.random() * list.length)];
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
  red: false, bags: true, map: true, challenge: true,
  operator: [], weapon: [], gear: [], level: [], // filtros elegidos; vacío = todo
  players: ['', '', ''],
  ...load('df-settings', {})
};
const saveSettings = () => save('df-settings', settings);
const record = { streak: 0, best: 0, ...load('df-record', {}) };

const t = () => TEXTS[settings.lang];
const nameOf = item => typeof item.name === 'string' ? item.name : item.name[settings.lang];
const find = (slot, id) => LOADOUT[slot].find(item => item.id === id);
const activeSlots = () => settings.bags ? SLOTS : SLOTS.filter(slot => !BAGS.includes(slot));
const isSquad = () => settings.mode === 'squad';

let spinning = false;
let map = pick(LOADOUT.map);
let challenge = { index: 0, owner: null }; // owner: jugador al que le toca, en escuadra
let marked = null;                         // 'won' o 'lost' si ya se marcó el reto

/* Objetos que pueden salir en una casilla con los filtros actuales */
function pool(slot) {
  const available = LOADOUT[slot].filter(item => !item.off);
  const filtered = available.filter(item => {
    if (slot === 'operator' || slot === 'weapon') return !settings[slot].length || settings[slot].includes(item.type);
    return !settings.gear.length || settings.gear.some(level => GEAR[level].includes(item.tier));
  });
  const allowed = filtered.filter(item => settings.red || item.tier !== RED);
  return allowed.length ? allowed : filtered.length ? filtered : available;
}

/* ---------- Tableros: uno por jugador ---------- */
const boards = Array.from({ length: SQUAD_SIZE }, (_, index) => {
  const board = { index, el: document.createElement('section'), slots: {}, current: {}, locked: new Set() };
  board.el.className = 'board';
  board.el.innerHTML = '<input class="player" maxlength="18" autocomplete="off" spellcheck="false"><div class="grid"></div>';
  board.input = board.el.querySelector('.player');
  board.input.addEventListener('input', () => { settings.players[index] = board.input.value; saveSettings(); renderChallenge(); });
  SLOTS.forEach((slot, order) => {
    const el = document.createElement('article');
    el.className = 'slot';
    el.dataset.slot = slot;
    el.style.setProperty('--i', order + index * 2);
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
    el.querySelector('.reroll').addEventListener('click', () => spin([{ board, slot }]));
    addTilt(el);
    board.slots[slot] = el;
    board.el.querySelector('.grid').append(el);
  });
  $('boards').append(board.el);
  return board;
});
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
  el.querySelector('.label').textContent = type || t().slot[slot];
  const name = item && !isSpinning ? nameOf(item) : '';
  (reveal ? scramble : setText)(el.querySelector('.slot-name'), name);
  el.classList.toggle('locked', isLocked);
  const lock = el.querySelector('.lock'), reroll = el.querySelector('.reroll');
  lock.setAttribute('aria-pressed', isLocked);
  lock.setAttribute('aria-label', `${t().lock}: ${t().slot[slot]}`);
  lock.title = isLocked ? t().unlock : t().lock;
  lock.firstElementChild.className = `fa-solid ${isLocked ? 'fa-lock' : 'fa-lock-open'}`;
  reroll.title = t().reroll;
  reroll.setAttribute('aria-label', `${t().reroll}: ${t().slot[slot]}`);
}

function show(board, slot, item, reveal) {
  board.current[slot] = item;
  board.slots[slot].dataset.tier = item.tier || 0;
  board.slots[slot].querySelector('.strip').replaceChildren(cell(item));
  renderSlot(board, slot, reveal);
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
  const candidates = Array.from({ length: isSquad() ? 11 : 15 }, () => pick(pool(slot)));
  await Promise.race([Promise.all([item, ...candidates].map(x => loadImage(x.image))), wait(1500)]);
  const filler = candidates.filter(x => loadedImages.has(x.image));
  let animation;

  if (!reducedMotion.matches && filler.length) {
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
  el.classList.remove('spinning', 'fast');
  show(board, slot, item, true);
  animation?.cancel();
  replay(el, 'landed');
  Sound.land(item.tier);
  if (item.tier === RED) {
    Backdrop.burst('255,60,60');
    replay($('app'), 'shake');
  }
}

function roll(targets) {
  // En la escuadra no se repite operador
  const taken = new Set(activeBoards()
    .filter(board => board.current.operator && !targets.some(x => x.board === board && x.slot === 'operator'))
    .map(board => board.current.operator));
  return targets.map(({ board, slot }) => {
    let options = pool(slot);
    const fresh = options.filter(item => item !== board.current[slot] && !taken.has(item));
    const free = options.filter(item => !taken.has(item));
    const item = pick(fresh.length ? fresh : free.length ? free : options);
    if (slot === 'operator') taken.add(item);
    const order = activeSlots().indexOf(slot);
    const duration = targets.length === 1 ? 1300 : isSquad() ? 1200 + board.index * 420 + order * 130 : 1300 + order * 260;
    return { board, slot, item, duration };
  });
}

async function spin(only) {
  const targets = only || activeBoards().flatMap(board =>
    activeSlots().filter(slot => !board.locked.has(slot)).map(slot => ({ board, slot })));
  if (spinning || !targets.length) return;
  spinning = true;
  if (location.hash) window.history.replaceState(null, '', location.pathname + location.search);

  const results = roll(targets);
  const longest = Math.max(...results.map(x => x.duration));
  $('btn-spin').style.setProperty('--spin', `${longest}ms`);
  document.body.classList.add('is-spinning');
  renderSpinButton();
  for (const { board, slot } of targets) {
    board.slots[slot].classList.remove('landed');
    board.slots[slot].classList.add('spinning');
    renderSlot(board, slot);
  }
  Backdrop.spin(!only);
  Sound.reel(longest);
  await Promise.all(results.map(spinSlot));

  // Rig y mochila tienen un valor aunque estén ocultos, para el historial y los enlaces
  for (const board of activeBoards()) for (const slot of SLOTS) if (!board.current[slot]) show(board, slot, pick(pool(slot)));
  if (!only) newMap();
  if (!only || !fits(CHALLENGES[challenge.index])) newChallenge();
  Backdrop.spin(false);
  document.body.classList.remove('is-spinning');
  spinning = false;
  renderSpinButton();
  addHistory();
  $('announce').textContent = describe();
  const red = results.some(x => x.item.tier === RED);
  if (red) replay($('avatar'), 'jump');
  if (red || !only) confettiBurst(red);
}

/* ---------- Mapa y retos ---------- */
function newMap() {
  map = pick(LOADOUT.map.filter(other => other !== map));
  renderMap(true);
}

/* Jugador al que le sirve el reto; -1 si no le sirve a nadie */
function ownerOf(item) {
  return activeBoards().findIndex(({ current }) =>
    (!item.op || item.op.includes(current.operator.id)) &&
    (!item.weapon || item.weapon.includes(current.weapon.type)) &&
    (!item.auto || current.weapon.auto));
}
const isPersonal = item => Boolean(item.op || item.weapon || item.auto);
const fits = item => (!item.squad || isSquad()) && ownerOf(item) >= 0;

function newChallenge() {
  const possible = CHALLENGES.filter((item, index) => index !== challenge.index && fits(item));
  const byLevel = possible.filter(item => !settings.level.length || settings.level.includes(String(item.level)));
  const options = byLevel.length ? byLevel : possible;
  // Más de la mitad de las veces, un reto hecho para tu operador o tu arma
  const personal = options.filter(isPersonal), general = options.filter(item => !isPersonal(item));
  const item = pick(!general.length || (personal.length && Math.random() < 0.6) ? personal : general);
  challenge = { index: CHALLENGES.indexOf(item), owner: isPersonal(item) ? ownerOf(item) : null };
  marked = null;
  renderChallenge(true);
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
function renderMap(animate) {
  $('map').hidden = !settings.map;
  $('map-image').src = map.image;
  (animate ? scramble : setText)($('map-name'), nameOf(map));
  if (animate) replay($('map'), 'reveal');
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
  boards: activeBoards().map(({ current }) => Object.fromEntries(SLOTS.map(slot => [slot, current[slot].id]))),
  map: map.id, challenge: challenge.index
});
const isValid = entry => [1, SQUAD_SIZE].includes(entry?.boards?.length) && entry.boards.every(ids => ids && SLOTS.every(slot => find(slot, ids[slot])));

function showEntry(entry) {
  settings.mode = entry.boards.length > 1 ? 'squad' : 'solo';
  entry.boards.forEach((ids, i) => {
    for (const slot of SLOTS) {
      show(boards[i], slot, find(slot, ids[slot]));
      replay(boards[i].slots[slot], 'landed');
    }
  });
  map = find('map', entry.map) || map;
  const item = CHALLENGES[entry.challenge];
  marked = null;
  if (item && fits(item)) challenge = { index: CHALLENGES.indexOf(item), owner: isPersonal(item) ? ownerOf(item) : null };
  else newChallenge();
  render();
}

let history = [].concat(load('df-history-2', [])).filter(isValid);
function addHistory() {
  history = [snapshot(), ...history].slice(0, HISTORY_SIZE);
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
      $('boards').scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
    li.append(button);
    return li;
  }));
}

/* ---------- Compartir: el enlace abre el mismo resultado ---------- */
function describe() {
  const lines = activeBoards().flatMap(board => [
    ...(isSquad() ? [`${playerName(board.index)}:`] : []),
    ...activeSlots().map(slot => `${t().slot[slot]}: ${nameOf(board.current[slot])}`)
  ]);
  if (settings.map) lines.push(`${t().map}: ${nameOf(map)}`);
  if (settings.challenge) lines.push(`${t().challenge}: ${challengeText()}`);
  return lines.join('\n');
}
function shareHash() {
  const entry = snapshot();
  const params = SLOTS.map(slot => `${slot}=${entry.boards.map(ids => ids[slot]).join(',')}`);
  return `#${params.join('&')}&map=${entry.map}&challenge=${entry.challenge}`;
}
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('operator')) return null;
  const values = Object.fromEntries(SLOTS.map(slot => [slot, (params.get(slot) || '').split(',')]));
  const entry = {
    boards: values.operator.map((_, i) => Object.fromEntries(SLOTS.map(slot => [slot, values[slot][i]]))),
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
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast(t().copied);
  } catch {
    window.history.replaceState(null, '', url);
    toast(t().shareFailed);
  }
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
    text(item.type ? t().type[item.type] : t().slot[slot], x + 16, y + h - info + 25, 17, { weight: 400, color: '#a9a9b5', max: w - 32 });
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

  const slots = activeSlots(), gear = slots.slice(2);
  if (isSquad()) {
    for (const [i, board] of boards.entries()) {
      const x = 40 + i * 513, w = 493;
      text(playerName(i), x, 160, 26, { color: '#c39bff', max: w });
      await box(board.current.operator, 'operator', x, 176, 205, 300, true);
      await box(board.current.weapon, 'weapon', x + 215, 176, w - 215, 300, true);
      const gw = (w - 10) / 2, gh = gear.length > 2 ? 142 : 294;
      for (const [k, slot] of gear.entries()) await box(board.current[slot], slot, x + (k % 2) * (gw + 10), 486 + Math.floor(k / 2) * (gh + 10), gw, gh);
    }
  } else {
    const { current } = boards[0], gw = (1120 - (gear.length - 1) * 14) / gear.length;
    await box(current.operator, 'operator', 40, 136, 386, 644, true);
    await box(current.weapon, 'weapon', 440, 136, 1120, 330, true);
    for (const [k, slot] of gear.entries()) await box(current[slot], slot, 440 + k * (gw + 14), 480, gw, 300);
  }
  if (settings.challenge) text(`${t().challenge}: ${challengeText()}`, 40, 834, 25, { max: 1520 });
  const footer = settings.map ? `${t().map}: ${nameOf(map)}` : '';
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
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

/* ---------- Filtros ---------- */
const FILTERS = {
  operator: { values: [...new Set(LOADOUT.operator.map(item => item.type))], label: value => t().type[value] },
  weapon: { values: [...new Set(LOADOUT.weapon.map(item => item.type))], label: value => t().type[value] },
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
  const free = activeBoards().some(board => activeSlots().some(slot => !board.locked.has(slot)));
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
  setToggle('btn-sounds', t().sounds, settings.sounds, settings.sounds ? 'fa-volume-high' : 'fa-volume-xmark');
  setToggle('btn-music', t().music, !$('bg-music').paused);
  setToggle('btn-map', t().newMap);
  setToggle('btn-challenge', t().newChallenge);
  $('btn-red').setAttribute('aria-pressed', settings.red);
  $('red-text').textContent = settings.red ? t().redOn : t().redOff;
  $('boards').classList.toggle('squad', isSquad());
  $('boards').classList.toggle('no-bags', !settings.bags);
  for (const board of boards) {
    board.el.hidden = !activeBoards().includes(board);
    board.input.hidden = !isSquad();
    board.input.value = settings.players[board.index];
    board.input.placeholder = `${t().player} ${board.index + 1}`;
    board.input.setAttribute('aria-label', `${t().playerName} ${board.index + 1}`);
    for (const slot of BAGS) board.slots[slot].hidden = !settings.bags;
    for (const slot of SLOTS) renderSlot(board, slot);
  }
  Object.keys(FILTERS).forEach(renderChips);
  renderFilterCount();
  renderMap();
  renderChallenge();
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
  if (missing.length) spin(missing.flatMap(board => activeSlots().map(slot => ({ board, slot }))));
  else newChallenge();
}

/* ---------- Botones ---------- */
document.addEventListener('click', event => { if (event.target.closest('button')) Sound.click(); });
$('btn-spin').addEventListener('click', () => spin());
$('btn-share').addEventListener('click', share);
$('btn-image').addEventListener('click', saveImage);
$('btn-map').addEventListener('click', () => { if (!spinning) newMap(); });
$('btn-challenge').addEventListener('click', () => { if (!spinning) newChallenge(); });
$('btn-won').addEventListener('click', () => mark('won'));
$('btn-lost').addEventListener('click', () => mark('lost'));
$('btn-red').addEventListener('click', () => set('red', !settings.red));
$('btn-lang').addEventListener('click', () => set('lang', settings.lang === 'es' ? 'en' : 'es'));
$('btn-theme').addEventListener('click', () => set('theme', settings.theme === 'dark' ? 'light' : 'dark'));
$('btn-sounds').addEventListener('click', () => set('sounds', !settings.sounds));
document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', () => setMode(el.dataset.mode)));
document.querySelectorAll('[data-setting]').forEach(el =>
  el.addEventListener('click', () => { if (!spinning) set(el.dataset.setting, !settings[el.dataset.setting]); }));
$('btn-filters').addEventListener('click', () => {
  const open = $('drawer').inert;
  $('drawer').inert = !open;
  $('drawer').classList.toggle('open', open);
  $('btn-filters').setAttribute('aria-expanded', open);
  if (open) setTimeout(() => $('drawer').scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' }), 320);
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
const shared = readHash();
if (shared) showEntry(shared);
else { render(); spin(); }

// Con la página ya lista, baja el resto de imágenes para que los giros sean fluidos
addEventListener('load', () => setTimeout(async () => {
  if (navigator.connection?.saveData) return;
  for (const slot of [...SLOTS, 'map']) for (const item of LOADOUT[slot]) if (!item.off) await loadImage(item.image);
}, 3000));

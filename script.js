/* Lógica del randomizer. Los objetos están en data.js y los textos en texts.js. */
const SLOTS = ['operator', 'weapon', 'helmet', 'vest', 'rig', 'backpack'];
const BAGS = ['rig', 'backpack'];
const RED = 6;
const HISTORY_SIZE = 5;

const $ = id => document.getElementById(id);
const pick = list => list[Math.floor(Math.random() * list.length)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Estado guardado en el navegador ---------- */
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* modo privado */ }
}

const settings = {
  lang: navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en',
  theme: 'dark', red: false, bags: true, challenge: true,
  operator: [], weapon: [], // tipos elegidos; vacío = todos
  ...load('df-settings', {})
};
const saveSettings = () => save('df-settings', settings);

const current = {};       // casilla -> objeto que se ve
const locked = new Set();
let challenge = pick(CHALLENGES);
let spinning = false;

const t = () => TEXTS[settings.lang];
const nameOf = item => typeof item.name === 'string' ? item.name : item.name[settings.lang];
const find = (slot, id) => LOADOUT[slot].find(item => item.id === id);
const activeSlots = () => settings.bags ? SLOTS : SLOTS.filter(slot => !BAGS.includes(slot));

let history = [].concat(load('df-history', [])).filter(entry => entry && SLOTS.every(slot => find(slot, entry[slot])));

/* Objetos que pueden salir en una casilla con los filtros actuales */
function pool(slot) {
  const types = settings[slot] || [];
  const byType = LOADOUT[slot].filter(item => !types.length || types.includes(item.type));
  const allowed = byType.filter(item => settings.red || item.tier !== RED);
  return allowed.length ? allowed : byType;
}

/* ---------- Casillas ---------- */
const slotEls = {};
for (const slot of SLOTS) {
  const el = document.createElement('article');
  el.className = 'slot';
  el.dataset.slot = slot;
  el.innerHTML = `
    <div class="reel"><div class="strip"></div></div>
    <div class="slot-info">
      <span class="slot-kind"></span><strong class="slot-name"></strong>
    </div>
    <button class="icon-btn lock" type="button"><i class="fa-solid" aria-hidden="true"></i></button>`;
  el.querySelector('.lock').addEventListener('click', () => {
    locked.has(slot) ? locked.delete(slot) : locked.add(slot);
    renderSlot(slot);
    renderSpinButton();
  });
  slotEls[slot] = el;
  $('grid').append(el);
}

function cell(item) {
  const node = document.createElement('div');
  node.className = 'cell';
  const img = document.createElement('img');
  img.src = item.image;
  img.alt = '';
  node.append(img);
  return node;
}

function renderSlot(slot) {
  const el = slotEls[slot], item = current[slot], isLocked = locked.has(slot);
  const type = item?.type && !el.classList.contains('spinning') && t().type[item.type];
  el.querySelector('.slot-kind').textContent = type ? `${t().slot[slot]}: ${type}` : t().slot[slot];
  el.querySelector('.slot-name').textContent = item ? nameOf(item) : '';
  el.classList.toggle('locked', isLocked);
  const lock = el.querySelector('.lock');
  lock.setAttribute('aria-pressed', isLocked);
  lock.setAttribute('aria-label', `${t().lock}: ${t().slot[slot]}`);
  lock.title = isLocked ? t().unlock : t().lock;
  lock.firstElementChild.className = `fa-solid ${isLocked ? 'fa-lock' : 'fa-lock-open'}`;
}

function show(slot, item) {
  current[slot] = item;
  slotEls[slot].dataset.tier = item.tier || 0;
  slotEls[slot].querySelector('.strip').replaceChildren(cell(item));
  renderSlot(slot);
}

/* ---------- Imágenes: solo giran las que ya cargaron, así no hay casillas vacías ---------- */
const images = new Map();
const loadedImages = new Set();
function loadImage(src) {
  if (!images.has(src)) {
    images.set(src, new Promise(resolve => {
      const img = new Image();
      img.onload = () => { loadedImages.add(src); resolve(); };
      img.onerror = () => { images.delete(src); resolve(); };
      img.src = src;
    }));
  }
  return images.get(src);
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function spinSlot(slot, target, duration) {
  const el = slotEls[slot], strip = el.querySelector('.strip');
  const land = () => { el.classList.remove('spinning'); show(slot, target); el.classList.add('landed'); };
  const candidates = Array.from({ length: 14 }, () => pick(pool(slot)));
  await Promise.race([Promise.all([target, ...candidates].map(item => loadImage(item.image))), wait(1500)]);
  const filler = candidates.filter(item => loadedImages.has(item.image));

  if (!reducedMotion.matches && filler.length) {
    strip.append(...filler.map(cell), cell(target));
    const animation = strip.animate(
      [{ transform: 'none' }, { transform: `translateY(-${(strip.children.length - 1) * 100}%)` }],
      { duration, easing: 'cubic-bezier(.15,.75,.2,1)', fill: 'forwards' }
    );
    // El tiempo límite evita que se quede girando si la pestaña está en segundo plano
    await Promise.race([animation.finished, wait(duration + 400)]);
    land();
    animation.cancel();
  } else {
    land();
  }
}

async function spin() {
  const slots = activeSlots().filter(slot => !locked.has(slot));
  if (spinning || !slots.length) return;
  spinning = true;
  renderSpinButton();
  if (location.hash) window.history.replaceState(null, '', location.pathname + location.search);

  for (const slot of slots) {
    slotEls[slot].classList.remove('landed');
    slotEls[slot].classList.add('spinning');
    renderSlot(slot);
  }
  const results = slots.map(slot => {
    const options = pool(slot);
    const fresh = options.filter(item => item !== current[slot]);
    return pick(fresh.length ? fresh : options);
  });
  await Promise.all(slots.map((slot, i) => spinSlot(slot, results[i], 1100 + i * 220)));
  // Rig y mochila tienen un valor aunque estén ocultos, para el historial y los enlaces
  for (const slot of SLOTS) if (!current[slot]) show(slot, pick(pool(slot)));

  if (settings.challenge) newChallenge();
  spinning = false;
  renderSpinButton();
  addHistory();
  $('announce').textContent = describe();
  celebrate(results.some(item => item.tier === RED));
}

function celebrate(red) {
  if (!window.confetti || reducedMotion.matches) return;
  const rect = $('grid').getBoundingClientRect();
  confetti({
    particleCount: red ? 110 : 28,
    startVelocity: red ? 60 : 50,
    spread: red ? 110 : 70,
    ticks: 90,
    scalar: 0.9,
    colors: red ? ['#ff4545', '#ffb02e', '#ffffff'] : ['#16ff86', '#eefaf4', '#4d9dff'],
    origin: {
      x: (rect.left + rect.width / 2) / innerWidth,
      y: Math.min(0.9, Math.max(0.1, (rect.top + rect.height / 2) / innerHeight))
    }
  });
}

/* ---------- Reto ---------- */
function newChallenge() {
  challenge = pick(CHALLENGES.filter(other => other !== challenge));
  renderChallenge();
}
function renderChallenge() {
  $('challenge').hidden = !settings.challenge;
  $('challenge-text').textContent = challenge[settings.lang];
}

/* ---------- Historial ---------- */
function showEntry(entry) {
  for (const slot of SLOTS) show(slot, find(slot, entry[slot]));
  challenge = CHALLENGES[entry.challenge] || challenge;
  renderChallenge();
}
function addHistory() {
  const entry = { challenge: CHALLENGES.indexOf(challenge) };
  for (const slot of SLOTS) entry[slot] = current[slot].id;
  history = [entry, ...history].slice(0, HISTORY_SIZE);
  save('df-history', history);
  renderHistory();
}
function renderHistory() {
  $('history').hidden = !history.length;
  $('history-list').replaceChildren(...history.map(entry => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'history-item';
    button.title = t().restore;
    for (const slot of activeSlots()) {
      const item = find(slot, entry[slot]);
      const img = document.createElement('img');
      img.className = `history-thumb${slot === 'weapon' ? ' wide' : ''}`;
      img.dataset.tier = item.tier || 0;
      img.src = item.image;
      img.alt = '';
      button.append(img);
    }
    const name = document.createElement('span');
    name.className = 'history-name';
    name.textContent = `${nameOf(find('operator', entry.operator))} + ${nameOf(find('weapon', entry.weapon))}`;
    button.append(name);
    button.addEventListener('click', () => {
      if (spinning) return;
      showEntry(entry);
      $('grid').scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
    li.append(button);
    return li;
  }));
}

/* ---------- Compartir: el enlace abre el mismo loadout ---------- */
function describe() {
  const lines = activeSlots().map(slot => `${t().slot[slot]}: ${nameOf(current[slot])}`);
  if (settings.challenge) lines.push(`${t().challenge} ${challenge[settings.lang]}`);
  return lines.join('\n');
}
function shareHash() {
  const params = new URLSearchParams(SLOTS.map(slot => [slot, current[slot].id]));
  params.set('challenge', CHALLENGES.indexOf(challenge));
  return `#${params}`;
}
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const entry = { challenge: params.get('challenge') };
  for (const slot of SLOTS) {
    entry[slot] = params.get(slot);
    if (!find(slot, entry[slot])) return null;
  }
  return entry;
}
async function share() {
  if (spinning) return;
  const url = location.href.split('#')[0] + shareHash();
  const text = describe();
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
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

/* ---------- Filtros ---------- */
function renderChips(slot) {
  const types = [...new Set(LOADOUT[slot].map(item => item.type))];
  settings[slot] = settings[slot].filter(type => types.includes(type));
  const chip = (label, pressed, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = label;
    button.setAttribute('aria-pressed', pressed);
    button.addEventListener('click', () => {
      const index = [...button.parentElement.children].indexOf(button);
      onClick();
      saveSettings();
      renderChips(slot);
      renderFilterCount();
      $(`chips-${slot}`).children[index].focus();
    });
    return button;
  };
  $(`chips-${slot}`).replaceChildren(
    chip(t().all, !settings[slot].length, () => { settings[slot] = []; }),
    ...types.map(type => chip(t().type[type], settings[slot].includes(type), () => {
      const next = settings[slot].includes(type) ? settings[slot].filter(x => x !== type) : [...settings[slot], type];
      settings[slot] = next.length === types.length ? [] : next;
    }))
  );
}
function renderFilterCount() {
  const count = settings.operator.length + settings.weapon.length;
  $('filter-count').textContent = count ? `(${count})` : '';
}

/* ---------- Pintar todo ---------- */
function renderSpinButton() {
  const free = activeSlots().some(slot => !locked.has(slot));
  $('btn-spin').disabled = spinning || !free;
  $('btn-spin').textContent = spinning ? t().spinning : free ? t().spin : t().allLocked;
}
function setIcon(id, icon, label) {
  $(id).firstElementChild.className = `fa-solid ${icon}`;
  $(id).title = label;
  $(id).setAttribute('aria-label', label);
}
function renderMusic() {
  const music = $('bg-music');
  setIcon('btn-music', music.paused ? 'fa-play' : 'fa-pause', music.paused ? t().play : t().pause);
  setIcon('btn-mute', music.muted ? 'fa-volume-xmark' : 'fa-volume-high', music.muted ? t().unmute : t().mute);
}
function render() {
  document.documentElement.lang = settings.lang;
  document.documentElement.dataset.theme = settings.theme;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t()[el.dataset.i18n]; });
  document.querySelectorAll('[data-setting]').forEach(el => el.setAttribute('aria-pressed', settings[el.dataset.setting]));
  $('btn-lang').textContent = settings.lang === 'es' ? 'EN' : 'ES';
  $('btn-lang').title = t().language;
  $('btn-lang').setAttribute('aria-label', t().language);
  setIcon('btn-theme', settings.theme === 'dark' ? 'fa-sun' : 'fa-moon', t().theme);
  $('btn-challenge').title = t().newChallenge;
  $('btn-challenge').setAttribute('aria-label', t().newChallenge);
  $('btn-red').setAttribute('aria-pressed', settings.red);
  $('red-text').textContent = settings.red ? t().redOn : t().redOff;
  $('grid').classList.toggle('no-bags', !settings.bags);
  for (const slot of BAGS) slotEls[slot].hidden = !settings.bags;
  SLOTS.forEach(renderSlot);
  renderChips('operator');
  renderChips('weapon');
  renderFilterCount();
  renderChallenge();
  renderHistory();
  renderMusic();
  renderSpinButton();
}
function set(key, value) {
  settings[key] = value;
  saveSettings();
  render();
}

/* ---------- Botones ---------- */
$('btn-spin').addEventListener('click', spin);
$('btn-share').addEventListener('click', share);
$('btn-challenge').addEventListener('click', newChallenge);
$('btn-red').addEventListener('click', () => set('red', !settings.red));
$('btn-lang').addEventListener('click', () => set('lang', settings.lang === 'es' ? 'en' : 'es'));
$('btn-theme').addEventListener('click', () => set('theme', settings.theme === 'dark' ? 'light' : 'dark'));
document.querySelectorAll('[data-setting]').forEach(el =>
  el.addEventListener('click', () => { if (!spinning) set(el.dataset.setting, !settings[el.dataset.setting]); }));
$('btn-filters').addEventListener('click', () => {
  const open = $('filters').hidden;
  $('filters').hidden = !open;
  $('btn-filters').setAttribute('aria-expanded', open);
  if (open) $('filters').scrollIntoView({ block: 'nearest' });
});
$('btn-music').addEventListener('click', () => {
  const music = $('bg-music');
  music.paused ? music.play().catch(renderMusic) : music.pause();
});
$('btn-mute').addEventListener('click', () => { $('bg-music').muted = !$('bg-music').muted; });
['play', 'pause', 'volumechange'].forEach(event => $('bg-music').addEventListener(event, renderMusic));

/* ---------- Inicio ---------- */
const shared = readHash();
if (shared) showEntry(shared);
render();
if (!shared) spin();

// Con la página ya lista, baja el resto de imágenes para que los giros sean fluidos
addEventListener('load', () => setTimeout(async () => {
  if (navigator.connection?.saveData) return;
  for (const slot of SLOTS) for (const item of LOADOUT[slot]) await loadImage(item.image);
}, 2500));

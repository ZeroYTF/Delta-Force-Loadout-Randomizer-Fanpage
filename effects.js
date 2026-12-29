/* Fondo animado, sonidos y efectos. La lógica del sorteo está en script.js. */

/* ---------- Cuánto movimiento mostrar ----------
   full: todo. soft: gira la ruleta, pero sin sacudidas, destellos ni confeti. off: nada.
   Si el sistema pide menos movimiento se empieza en soft; el botón de la varita lo cambia. */
const Motion = (() => {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  let choice = null;
  const listeners = [];
  const level = () => choice || (system.matches ? 'soft' : 'full');
  const apply = () => { document.documentElement.dataset.motion = level(); listeners.forEach(run => run()); };
  system.addEventListener('change', apply);
  document.documentElement.dataset.motion = level();
  return {
    get full() { return level() === 'full'; },
    get off() { return level() === 'off'; },
    get level() { return level(); },
    choose(value) { choice = value; apply(); },
    onChange(run) { listeners.push(run); }
  };
})();

/* ---------- Fondo: polvo que flota y se acelera cuando gira la ruleta ---------- */
const Backdrop = (() => {
  const canvas = document.getElementById('backdrop');
  const ctx = canvas.getContext('2d');
  let width, height, dust = [], energy = 0, target = 0, flash = 0, flashColor = '163,91,255', frame = 0, last = 0;

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dust = Array.from({ length: Math.min(110, Math.round(width * height / 11000)) }, () => ({
      x: Math.random() * width, y: Math.random() * height, depth: 0.25 + Math.random() * 0.75,
      violet: Math.random() < 0.35, phase: Math.random() * 6.28
    }));
    if (!frame) draw(0);
  }

  function draw(time) {
    const step = Math.min(50, time - last) / 16.7;
    last = time;
    energy += (target - energy) * 0.05 * step;
    flash *= Math.pow(0.95, step);
    const light = document.documentElement.dataset.theme === 'light';
    ctx.clearRect(0, 0, width, height);

    const glowX = width * (0.5 + 0.28 * Math.sin(time / 7000));
    const glow = ctx.createRadialGradient(glowX, height * 1.05, 0, glowX, height * 1.05, Math.max(width, height) * 0.75);
    glow.addColorStop(0, `rgba(139,61,255,${(light ? 0.16 : 0.24) + energy * 0.16})`);
    glow.addColorStop(1, 'rgba(139,61,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    if (flash > 0.01) {
      ctx.fillStyle = `rgba(${flashColor},${flash * 0.35})`;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.lineCap = 'round';
    for (const p of dust) {
      p.y -= (0.25 + energy * 16) * p.depth * step;
      p.x += Math.sin(time / 1800 + p.phase) * 0.18 * step;
      if (p.y < -60) { p.y = height + 10; p.x = Math.random() * width; }
      const alpha = (0.25 + 0.55 * p.depth) * (0.7 + 0.3 * Math.sin(time / 900 + p.phase));
      const color = p.violet ? (light ? '122,43,232' : '181,122,255') : (light ? '90,90,105' : '235,235,245');
      ctx.strokeStyle = `rgba(${color},${alpha})`;
      ctx.lineWidth = 0.8 + p.depth * 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + 0.1 + energy * 70 * p.depth);
      ctx.stroke();
    }
  }
  function loop(time) { draw(time); frame = requestAnimationFrame(loop); }
  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!document.hidden && !Motion.off) frame = requestAnimationFrame(loop);
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  Motion.onChange(update);
  resize();
  update();

  return {
    spin(on) { target = !on ? 0 : Motion.full ? 1 : 0.25; },
    burst(color) { if (Motion.full) { flashColor = color; flash = 1; } },
    redraw() { if (!frame) draw(last); }
  };
})();

/* ---------- Sonidos hechos con el navegador, sin archivos ---------- */
const Sound = (() => {
  let context, enabled = true;
  // Los navegadores solo dejan sonar después de un clic o una tecla
  const unlock = () => {
    context ??= window.AudioContext ? new AudioContext() : null;
    if (context?.state === 'suspended') context.resume();
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  function tone(frequency, end, duration, volume, type = 'triangle', delay = 0) {
    if (!enabled || context?.state !== 'running') return;
    const start = context.currentTime + delay, oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
  return {
    set enabled(value) { enabled = value; },
    click() { tone(520, 380, 0.05, 0.05); },
    reel(duration) { // tics que se van frenando
      for (let at = 0, gap = 0.045; at < duration / 1000 - 0.15; at += gap, gap *= 1.075) tone(1500, 900, 0.02, 0.025, 'square', at);
    },
    land(tier) {
      tone(170, 55, 0.16, 0.22);
      const notes = tier === 6 ? [523, 659, 784, 1047] : tier === 5 ? [587, 880] : [];
      notes.forEach((note, i) => tone(note, note, 0.3, 0.07, 'triangle', 0.05 + i * 0.08));
    },
    win() { [523, 659, 784, 1047, 1319].forEach((note, i) => tone(note, note, 0.28, 0.08, 'triangle', i * 0.09)); },
    lose() { [330, 262, 196].forEach((note, i) => tone(note, note * 0.94, 0.3, 0.08, 'triangle', i * 0.14)); }
  };
})();

/* ---------- Texto que se descifra letra por letra ---------- */
const scrambles = new WeakMap();
function scramble(el, text) {
  clearInterval(scrambles.get(el));
  if (Motion.off) { el.textContent = text; return; }
  const symbols = 'ABCDEFGHKLMNPRSTUVXZ0123456789/#';
  let shown = 0;
  const tick = () => {
    shown += Math.max(1, text.length / 14);
    el.textContent = [...text].map((char, i) => i < shown || char === ' ' ? char : symbols[Math.floor(Math.random() * symbols.length)]).join('');
    if (shown >= text.length) clearInterval(scrambles.get(el));
  };
  scrambles.set(el, setInterval(tick, 32));
  tick();
}
function setText(el, text) {
  clearInterval(scrambles.get(el));
  el.textContent = text;
}

/* Vuelve a lanzar una animación de CSS */
function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- Las casillas se inclinan hacia el cursor ---------- */
function addTilt(el) {
  if (!matchMedia('(hover: hover)').matches) return;
  el.addEventListener('pointermove', event => {
    if (!Motion.full) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
    const strength = Math.min(9, 1800 / rect.width);
    el.style.setProperty('--ry', `${(x - 0.5) * strength}deg`);
    el.style.setProperty('--rx', `${(0.5 - y) * strength}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  });
  el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
}

function confettiBurst(big) {
  if (!window.confetti || !Motion.full) return;
  const rect = document.getElementById('boards').getBoundingClientRect();
  confetti({
    particleCount: big ? 120 : 30, startVelocity: big ? 60 : 45, spread: big ? 110 : 75, ticks: 90, scalar: 0.9,
    colors: big ? ['#ff4d4d', '#ffb02e', '#ffffff'] : ['#a35bff', '#ffffff', '#8c8c99'],
    origin: { x: (rect.left + rect.width / 2) / innerWidth, y: Math.min(0.8, Math.max(0.2, (rect.top + rect.height / 2) / innerHeight)) }
  });
}

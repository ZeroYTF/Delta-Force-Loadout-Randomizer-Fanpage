/*
  Datos de la página oficial: contraseñas diarias, producción y builds de armas.
  GitHub los actualiza cada hora en la rama "datos" (ver .github/workflows/official.yml).
  official.json es la copia de respaldo que viene con la página.
*/
const Official = (() => {
  const PRICES = { p1: [0, 150000], p2: [150000, 300000], p3: [300000, 600000], p4: [600000, Infinity] };
  let data = null, byGun = new Map();
  const listeners = [];

  function liveUrl() {
    const [user, host] = location.hostname.split(/\.(.*)/);
    const repo = location.pathname.split('/')[1];
    return host === 'github.io' && repo ? `https://raw.githubusercontent.com/${user}/${repo}/datos/official.json` : null;
  }
  async function load(url) {
    if (!url) return;
    try {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) return;
      const next = await response.json();
      if (!next.passwords || (data && next.checked <= data.checked)) return;
      data = next;
      byGun = new Map();
      for (const build of data.builds) byGun.set(build.gun, [...(byGun.get(build.gun) || []), build]);
      listeners.forEach(run => run());
    } catch { /* sin conexión: se queda con lo último */ }
  }
  const refresh = () => load(liveUrl());
  setInterval(refresh, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  return {
    ready: Promise.all([load('official.json'), refresh()]),
    onChange(run) { listeners.push(run); },
    get data() { return data; },
    prices: Object.keys(PRICES),
    /* Builds de un arma dentro de los precios elegidos */
    builds(weapon, prices = []) {
      const all = byGun.get(weapon.gun) || [];
      return prices.length ? all.filter(({ price }) => prices.some(key => price > PRICES[key][0] && price <= PRICES[key][1])) : all;
    },
    find: code => data?.builds.find(build => build.code === code) || null,
    /* El mismo texto que copia la página oficial; se pega en el juego */
    codeText(build, lang) {
      return `${data.guns[build.gun][lang]}-${lang === 'es' ? 'Operación: Extracción' : 'Operations'}-${build.code}`;
    },
    tags: (build, lang) => build.tags.map(id => data.tags[id]?.[lang]).filter(Boolean)
  };
})();

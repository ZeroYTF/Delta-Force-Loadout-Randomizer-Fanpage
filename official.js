/*
  Datos de la página oficial: contraseñas diarias, producción y builds de armas.
  Las builds de Poach vienen de https://www.deltaforce.build/poach
  GitHub los actualiza cada hora en la rama "datos" (ver .github/workflows/official.yml).
  official.json es la copia de respaldo que viene con la página.
*/
const Official = (() => {
  const PRICES = { p1: [0, 150000], p2: [150000, 300000], p3: [300000, 600000], p4: [600000, Infinity] };
  const SOURCES = { official: null, poach: 'https://www.deltaforce.build/poach' };
  let data = null, all = [], byGun = new Map();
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
      all = [
        ...data.builds.map(build => ({ ...build, source: 'official' })),
        ...(data.poach?.builds || []).map(build => ({ ...build, source: 'poach', author: 'Poach', tags: [] }))
      ];
      for (const build of all) byGun.set(build.gun, [...(byGun.get(build.gun) || []), build]);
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
    sources: Object.keys(SOURCES),
    link: build => SOURCES[build.source],
    /* Builds de un arma según los filtros; una lista vacía acepta todo */
    builds(weapon, { price: prices = [], source: sources = [] } = {}) {
      return (byGun.get(weapon.gun) || []).filter(({ price, source }) =>
        (!sources.length || sources.includes(source)) &&
        (!prices.length || prices.some(key => price > PRICES[key][0] && price <= PRICES[key][1])));
    },
    find: code => all.find(build => build.code === code) || null,
    /* El mismo texto que copia cada página; se pega en el juego */
    codeText(build, lang) {
      if (build.source === 'poach') return build.code;
      return `${data.guns[build.gun][lang]}-${lang === 'es' ? 'Operación: Extracción' : 'Operations'}-${build.code}`;
    },
    tags: (build, lang) => build.tags.map(id => data.tags[id]?.[lang]).filter(Boolean)
  };
})();

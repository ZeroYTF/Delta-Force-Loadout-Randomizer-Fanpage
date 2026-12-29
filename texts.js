/* TEXTOS de la página en inglés y español, y la lista de retos. */
const TEXTS = {
  en: {
    byline: 'By Zero. Season 12, Aurora',
    spin: 'Spin loadout', spinning: 'Spinning…', allLocked: 'Unlock a slot to spin',
    redOn: 'Red gear: on', redOff: 'Red gear: off',
    filters: 'Filters', share: 'Share', challenge: 'Challenge:', challenges: 'Challenges',
    operatorClass: 'Operator class', weaponType: 'Weapon type', include: 'Include',
    rigAndBackpack: 'Chest rig and backpack', all: 'All', history: 'Last spins',
    disclaimer: 'Unofficial fan page, just for fun. Images belong to Team Jade.',
    copied: 'Loadout copied', shareFailed: 'Could not copy. The link is in the address bar.',
    lock: 'Lock', unlock: 'Unlock', newChallenge: 'New challenge', restore: 'Show this loadout again',
    language: 'Cambiar a español', theme: 'Switch theme', play: 'Play music', pause: 'Pause music', mute: 'Mute', unmute: 'Unmute',
    slot: { operator: 'Operator', weapon: 'Weapon', helmet: 'Helmet', vest: 'Vest', rig: 'Chest rig', backpack: 'Backpack' },
    type: {
      assault: 'Assault', engineer: 'Engineer', support: 'Support', recon: 'Recon',
      rifle: 'Rifle', smg: 'SMG', marksman: 'Marksman rifle', sniper: 'Sniper rifle', lmg: 'Machine gun', shotgun: 'Shotgun', pistol: 'Pistol', special: 'Special'
    }
  },
  es: {
    byline: 'Por Zero. Temporada 12, Aurora',
    spin: 'Girar loadout', spinning: 'Girando…', allLocked: 'Desbloquea una casilla para girar',
    redOn: 'Equipo rojo: sí', redOff: 'Equipo rojo: no',
    filters: 'Filtros', share: 'Compartir', challenge: 'Reto:', challenges: 'Retos',
    operatorClass: 'Clase de operador', weaponType: 'Tipo de arma', include: 'Incluir',
    rigAndBackpack: 'Rig y mochila', all: 'Todas', history: 'Últimos giros',
    disclaimer: 'Fanpage no oficial, solo por diversión. Las imágenes son de Team Jade.',
    copied: 'Loadout copiado', shareFailed: 'No se pudo copiar. El enlace está en la barra de direcciones.',
    lock: 'Bloquear', unlock: 'Desbloquear', newChallenge: 'Otro reto', restore: 'Ver otra vez este loadout',
    language: 'Switch to English', theme: 'Cambiar tema', play: 'Poner música', pause: 'Pausar música', mute: 'Silenciar', unmute: 'Activar sonido',
    slot: { operator: 'Operador', weapon: 'Arma', helmet: 'Casco', vest: 'Chaleco', rig: 'Rig', backpack: 'Mochila' },
    type: {
      assault: 'Asalto', engineer: 'Ingeniero', support: 'Apoyo', recon: 'Reconocimiento',
      rifle: 'Fusil', smg: 'Subfusil', marksman: 'Fusil de tirador', sniper: 'Francotirador', lmg: 'Ametralladora', shotgun: 'Escopeta', pistol: 'Pistola', special: 'Especial'
    }
  }
};

/* Para agregar un reto, copia una línea. Que sirva con cualquier arma. */
const CHALLENGES = [
  { en: 'No healing until you extract', es: 'Sin curarte hasta extraer' },
  { en: 'Use the weapon with no attachments', es: 'Usa el arma sin accesorios' },
  { en: 'Hip fire only, no aiming down sights', es: 'Solo disparo de cadera, sin apuntar con la mira' },
  { en: 'No operator abilities', es: 'Sin habilidades del operador' },
  { en: 'No grenades', es: 'Sin granadas' },
  { en: 'Go straight to the most dangerous area', es: 'Ve directo a la zona más peligrosa' },
  { en: 'Bring only two magazines of ammo', es: 'Lleva munición para solo dos cargadores' },
  { en: 'Keep only what you loot from other players', es: 'Quédate solo con lo que saques de otros jugadores' },
  { en: 'Do not repair your armor', es: 'Sin reparar la armadura' },
  { en: 'Never fire first', es: 'Nunca dispares primero' },
  { en: 'Swap your weapon with the first enemy you take down', es: 'Cambia tu arma por la del primer enemigo que derribes' },
  { en: 'Always crouch inside buildings', es: 'Siempre agachado dentro de los edificios' },
  { en: 'Your squad picks where you go', es: 'Tu escuadra decide a dónde vas' },
  { en: 'Extract with your backpack full', es: 'Extrae con la mochila llena' },
  { en: 'Open only one container per building', es: 'Abre un solo contenedor por edificio' },
  { en: 'No voice chat, pings only', es: 'Sin chat de voz, solo marcadores' }
];

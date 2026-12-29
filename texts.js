/* TEXTOS de la página en inglés y español. Los retos están en challenges.js. */
const TEXTS = {
  en: {
    solo: 'Solo', squad: 'Squad', channel: 'YouTube channel',
    spin: 'Spin', spinning: 'Spinning', allLocked: 'Unlock a slot',
    redOn: 'Red gear on', redOff: 'Red gear off',
    filters: 'Filters', share: 'Share', saveImage: 'Save image',
    map: 'Map', challenge: 'Challenge', newChallenge: 'New challenge', newMap: 'New map',
    level: { 1: 'Easy', 2: 'Medium', 3: 'Hard' },
    won: 'Done', lost: 'Failed', wonMessage: 'Challenge complete', lostMessage: 'Streak lost',
    streak: 'Streak', best: 'Best',
    operatorClass: 'Operator class', weaponType: 'Weapon type', gearLevel: 'Gear level', challengeLevel: 'Challenge level', include: 'Include',
    bags: 'Rig and backpack', mapToggle: 'Map', challengeToggle: 'Challenges', all: 'All',
    history: 'Last spins', restore: 'Show this loadout again', spaceHint: 'You can also spin with the space bar.',
    disclaimer: 'Unofficial fan page. Game images belong to Team Jade.',
    copied: 'Link copied', shareFailed: 'Could not copy. The link is in the address bar.',
    imageSaved: 'Image saved', imageFailed: 'Could not create the image. Try again.',
    lock: 'Lock', unlock: 'Unlock', reroll: 'Spin only this', player: 'Player', playerName: 'Player name',
    language: 'Cambiar a español', theme: 'Switch theme', music: 'Music', sounds: 'Sound effects',
    slot: { operator: 'Operator', weapon: 'Weapon', helmet: 'Helmet', vest: 'Vest', rig: 'Chest rig', backpack: 'Backpack' },
    type: {
      assault: 'Assault', engineer: 'Engineer', support: 'Support', recon: 'Recon',
      rifle: 'Rifle', smg: 'SMG', marksman: 'Marksman rifle', sniper: 'Sniper rifle', lmg: 'Machine gun', shotgun: 'Shotgun', pistol: 'Pistol', special: 'Special',
      low: 'Level 1 and 2', mid: 'Level 3 and 4', high: 'Level 5 and 6'
    }
  },
  es: {
    solo: 'Solo', squad: 'Escuadra', channel: 'Canal de YouTube',
    spin: 'Girar', spinning: 'Girando', allLocked: 'Desbloquea algo',
    redOn: 'Con equipo rojo', redOff: 'Sin equipo rojo',
    filters: 'Filtros', share: 'Compartir', saveImage: 'Guardar imagen',
    map: 'Mapa', challenge: 'Reto', newChallenge: 'Otro reto', newMap: 'Otro mapa',
    level: { 1: 'Fácil', 2: 'Medio', 3: 'Difícil' },
    won: 'Cumplido', lost: 'Fallado', wonMessage: 'Reto cumplido', lostMessage: 'Racha perdida',
    streak: 'Racha', best: 'Récord',
    operatorClass: 'Clase de operador', weaponType: 'Tipo de arma', gearLevel: 'Nivel de equipo', challengeLevel: 'Nivel del reto', include: 'Incluir',
    bags: 'Rig y mochila', mapToggle: 'Mapa', challengeToggle: 'Retos', all: 'Todo',
    history: 'Últimos giros', restore: 'Ver otra vez este loadout', spaceHint: 'También puedes girar con la barra espaciadora.',
    disclaimer: 'Fanpage no oficial. Las imágenes del juego son de Team Jade.',
    copied: 'Enlace copiado', shareFailed: 'No se pudo copiar. El enlace está en la barra de direcciones.',
    imageSaved: 'Imagen guardada', imageFailed: 'No se pudo crear la imagen. Inténtalo otra vez.',
    lock: 'Bloquear', unlock: 'Desbloquear', reroll: 'Girar solo esto', player: 'Jugador', playerName: 'Nombre del jugador',
    language: 'Switch to English', theme: 'Cambiar tema', music: 'Música', sounds: 'Efectos de sonido',
    slot: { operator: 'Operador', weapon: 'Arma', helmet: 'Casco', vest: 'Chaleco', rig: 'Rig', backpack: 'Mochila' },
    type: {
      assault: 'Asalto', engineer: 'Ingeniero', support: 'Apoyo', recon: 'Reconocimiento',
      rifle: 'Fusil', smg: 'Subfusil', marksman: 'Fusil de tirador', sniper: 'Francotirador', lmg: 'Ametralladora', shotgun: 'Escopeta', pistol: 'Pistola', special: 'Especial',
      low: 'Nivel 1 y 2', mid: 'Nivel 3 y 4', high: 'Nivel 5 y 6'
    }
  }
};

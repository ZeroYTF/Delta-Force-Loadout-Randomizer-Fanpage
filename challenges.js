/*
  RETOS para el modo Operaciones.

  Para agregar uno, copia una línea y ponla AL FINAL de la lista
  (los enlaces compartidos guardan el número de línea).

  level   1 fácil, 2 medio, 3 difícil
  op      solo sale con estos operadores (los id están en data.js)
  weapon  solo sale con estos tipos de arma: rifle, smg, marksman, sniper, lmg, shotgun, pistol, special
  auto    true: solo sale si el arma puede cambiar entre automático y semiautomático
  squad   true: solo sale en modo escuadra
  ammo    true: solo sale si las balas están en el sorteo; false: solo si no están
  bullet  solo sale con balas de estos niveles, por ejemplo [1, 2]
  build   true: solo sale si te tocó una build; false: solo si no te tocó
  Sin condiciones, sirve para cualquier loadout.

  Las habilidades salen de la ficha oficial de cada operador. Las granadas de
  fragmentación son un gadget de Luna y Shepherd, y Martelo lleva su granada
  altamente explosiva: por eso esos retos solo les tocan a ellos.
*/
const CHALLENGES = [
  /* --- Para cualquier loadout --- */
  { level: 1, en: 'Do not extract until you find a gold or red item', es: 'No extraigas hasta encontrar un objeto dorado o rojo' },
  { level: 1, en: 'Extract with your backpack completely full', es: 'Extrae con la mochila completamente llena' },
  { level: 1, en: 'Go back and loot the first operator you take down', es: 'Regresa a lootear al primer operador que derribes' },
  { level: 1, en: 'Reload only while in cover', es: 'Recarga solo cuando estés a cubierto' },
  { level: 2, en: 'Never shoot first', es: 'Nunca dispares primero' },
  { level: 2, ammo: false, en: 'Use only level 3 ammo or lower', es: 'Usa solo munición de nivel 3 o menor' },
  { level: 2, en: 'Swap your weapon with the first operator you take down', es: 'Cambia tu arma por la del primer operador que derribes' },
  { level: 2, en: 'Put nothing in your safe box', es: 'No guardes nada en la caja segura' },
  { level: 2, en: 'Do not repair your armor during the raid', es: 'No repares tu armadura durante la partida' },
  { level: 2, en: 'Extract through a conditional, lever or paid exit', es: 'Extrae por un punto condicional, de palanca o de pago' },
  { level: 2, en: 'Do not use your tactical gear or gadgets', es: 'No uses tu equipo táctico ni tus gadgets' },
  { level: 3, en: 'Do not heal until you extract', es: 'No te cures hasta extraer' },
  { level: 3, en: 'Keep only what you loot from other operators', es: 'Quédate solo con lo que saques de otros operadores' },
  { level: 3, en: 'Go in with only two magazines. Any more ammo has to be looted', es: 'Entra con solo dos cargadores. El resto de la munición, a lootearla' },
  { level: 3, en: 'Beat a boss, if the map has one, and extract', es: 'Derrota a un jefe, si el mapa tiene, y extrae' },

  /* --- Según el arma --- */
  { level: 1, auto: true, en: 'Semi-auto only', es: 'Solo en semiautomático' },
  { level: 2, weapon: ['rifle', 'smg', 'marksman', 'lmg'], build: false, en: 'Use your weapon with no attachments', es: 'Usa tu arma sin ningún accesorio' },
  { level: 3, weapon: ['rifle', 'smg', 'shotgun', 'pistol'], en: 'Hip fire only, never aim down sights', es: 'Dispara solo desde la cadera, sin apuntar con la mira' },
  { level: 2, weapon: ['sniper'], en: 'Change position after every shot', es: 'Cambia de posición después de cada disparo' },
  { level: 3, weapon: ['sniper'], en: 'Only headshot takedowns count. Get two', es: 'Solo cuentan los derribos a la cabeza. Consigue dos' },
  { level: 2, weapon: ['marksman'], en: 'Take someone down without missing a shot', es: 'Derriba a alguien sin fallar ningún disparo' },
  { level: 2, weapon: ['shotgun'], en: 'Fight only inside buildings', es: 'Pelea solo dentro de edificios' },
  { level: 2, weapon: ['smg'], en: 'Never stop moving while you shoot', es: 'No dejes de moverte mientras disparas' },
  { level: 1, weapon: ['lmg'], en: 'Empty the whole magazine before you reload', es: 'Vacía todo el cargador antes de recargar' },
  { level: 3, weapon: ['pistol'], en: 'No primary weapon until you take one from an enemy', es: 'Nada de arma principal hasta quitársela a un enemigo' },
  { level: 3, weapon: ['special'], en: 'Take someone down with a single arrow', es: 'Derriba a alguien con una sola flecha' },

  /* --- Según el operador: Asalto --- */
  { level: 2, op: ['d-wolf'], en: 'Take someone down while your Motorized Exoskeleton is active', es: 'Derriba a alguien con el Exoesqueleto motorizado activo' },
  { level: 2, op: ['d-wolf'], en: 'Start every fight with a Tactical Slide', es: 'Empieza cada pelea con un Deslizamiento táctico' },
  { level: 2, op: ['vyron'], en: 'Knock an enemy over with the QLL32 Crouching Tiger, then finish the fight', es: 'Tumba a un enemigo con el Tigre furtivo QLL32 y remata la pelea' },
  { level: 3, op: ['vyron'], en: 'Take someone down with the Mag Bomb', es: 'Derriba a alguien con la bomba magnética' },
  { level: 2, op: ['nox'], en: 'Attack only from behind, with Silent Assault active', es: 'Ataca solo por la espalda y con Emboscada silenciosa activa' },
  { level: 2, op: ['nox'], en: 'Hit an enemy with a locked-on Whirl Disc', es: 'Dale a un enemigo con el Disco torbellino fijado' },
  { level: 2, op: ['tempest'], en: 'Set your evasion anchor before every fight', es: 'Coloca el anclaje de evasión antes de cada pelea' },
  { level: 1, op: ['tempest'], en: 'Dodge with a Combat Roll in every fight', es: 'Esquiva con un Giro táctico en cada pelea' },
  { level: 2, op: ['martelo'], en: 'Break into a fight with an Ariete charge', es: 'Entra a una pelea embistiendo con el Ariete' },
  { level: 1, op: ['martelo'], en: 'Do not use your High-Explosive Grenade', es: 'No uses tu Granada altamente explosiva' },

  /* --- Ingeniero --- */
  { level: 2, op: ['shepherd'], en: 'Win a fight inside your Sonic Paralysis area', es: 'Gana una pelea dentro de tu Parálisis sónica' },
  { level: 1, op: ['luna', 'shepherd'], en: 'Do not use your frag grenade', es: 'No uses tu granada de fragmentación' },
  { level: 3, op: ['luna', 'shepherd'], en: 'Take someone down with your frag grenade', es: 'Derriba a alguien con tu granada de fragmentación' },
  { level: 3, op: ['uluru'], en: 'Take someone down with the Loitering Munition', es: 'Derriba a alguien con la Munición merodeadora' },
  { level: 1, op: ['uluru'], en: 'Heal only behind a Quickset Cover', es: 'Cúrate solo detrás de una Cobertura rápida' },
  { level: 2, op: ['sineva'], en: 'Pull an enemy in with the Grapple Gun', es: 'Atrae a un enemigo con la Pistola garra' },
  { level: 3, op: ['sineva'], en: 'Knock down an enemy with your Blast Shield', es: 'Tumba a un enemigo con el escudo antiexplosivo' },
  { level: 1, op: ['gizmo'], en: 'Set up a Crawler Nest before you loot a building', es: 'Coloca un Nido de rastreadores antes de lootear un edificio' },
  { level: 2, op: ['gizmo'], en: 'Take down an enemy caught in the T.I.M net', es: 'Derriba a un enemigo atrapado en la red del M.I.I.' },
  { level: 3, op: ['n-two'], en: 'Freeze an enemy completely with Frostbite', es: 'Congela por completo a un enemigo con Muerte bajo cero' },
  { level: 2, op: ['n-two'], en: 'Block a door with the Cryo-Flask to escape or to trap someone', es: 'Congela una puerta con el Cryo-Flask para huir o encerrar a alguien' },

  /* --- Apoyo --- */
  { level: 1, op: ['stinger'], en: 'Heal only with the Hive-Tech Pistol', es: 'Cura solo con la Pistola con tecnología de colmena' },
  { level: 2, op: ['stinger'], en: 'Cover your extraction with the Hive Smokescreen', es: 'Cubre tu extracción con la Cortina de humo de colmena' },
  { level: 2, op: ['toxik'], en: 'Throw Blinding Gas before entering a building with enemies', es: 'Lanza Niebla tóxica cegadora antes de entrar a un edificio con enemigos' },
  { level: 1, op: ['toxik'], en: 'Use Adreno-Boost at the start of every fight', es: 'Usa Activación de adrenalina al empezar cada pelea' },
  { level: 1, op: ['vlinder'], en: 'Cross every open area behind your Windmill Smoke', es: 'Cruza las zonas abiertas detrás de tu humo remolino' },
  { level: 2, op: ['vlinder'], squad: true, en: 'Rescue a squadmate with the Flutter Rescue UAVs', es: 'Rescata a un compañero con los Drones Celer' },
  { level: 2, op: ['rover'], en: 'Shoot only at enemies your dog has marked', es: 'Dispara solo a enemigos que haya marcado tu perro' },
  { level: 1, op: ['rover'], en: 'Throw the Irritant before you push someone', es: 'Lanza el Irritante antes de ir por alguien' },

  /* --- Reconocimiento --- */
  { level: 1, op: ['luna'], en: 'Fire a Detection Arrow before entering each area', es: 'Lanza una Flecha de detección antes de entrar a cada zona' },
  { level: 3, op: ['luna'], en: 'Take someone down with the Volt Arrow', es: 'Derriba a alguien con la Flecha voltaica' },
  { level: 2, op: ['hackclaw'], en: 'Hunt the closest signal on your decoder', es: 'Caza la señal más cercana de tu decodificador' },
  { level: 3, op: ['hackclaw'], en: 'Hit an enemy directly with the Data Knife', es: 'Dale directo a un enemigo con el Cuchillo de datos' },
  { level: 2, op: ['raptor'], en: 'Follow a set of footprints until you find their owner', es: 'Sigue unas huellas hasta encontrar a su dueño' },
  { level: 1, op: ['raptor'], en: 'Scout every area with SilverWing before going in', es: 'Explora cada zona con Ala plateada antes de entrar' },
  { level: 2, op: ['morse'], en: 'Attack only enemies marked by your Advanced Sonar', es: 'Ataca solo a enemigos marcados por tu Sonar avanzado' },
  { level: 2, op: ['morse'], en: 'Win a fight against someone hit by your Jammer', es: 'Gana una pelea contra alguien afectado por tu Disruptor' },

  /* --- Solo en escuadra --- */
  { level: 1, squad: true, en: 'Trade weapons with each other before you move out', es: 'Intercambien las armas antes de avanzar' },
  { level: 2, squad: true, en: 'No voice chat, pings only', es: 'Sin chat de voz, solo marcadores' },
  { level: 2, squad: true, en: 'Only one of you can loot. The others keep watch', es: 'Solo uno puede lootear. Los demás vigilan' },
  { level: 3, squad: true, en: 'All three extract, or it does not count', es: 'Extraen los tres o no cuenta' },
  { level: 1, squad: true, en: 'The player with the lowest level backpack leads', es: 'Manda quien tenga la mochila de menor nivel' },

  /* --- Con la build que te tocó --- */
  { level: 1, build: true, en: 'Use the exact build. No swapping attachments', es: 'Usa la build exacta, sin cambiar ni un accesorio' },
  { level: 2, build: true, en: 'Extract with more value than your build cost', es: 'Extrae con más valor de lo que costó tu build' },
  { level: 3, build: true, en: 'Take down two operators with this build and extract', es: 'Derriba a dos operadores con esta build y extrae' },
  { level: 3, build: true, en: 'Do not lose this build for three raids in a row', es: 'No pierdas esta build en tres partidas seguidas' },

  /* --- Con las balas que te tocaron --- */
  { level: 1, ammo: true, en: 'Use only the ammo color you rolled, even if you find better', es: 'Usa solo el color de bala que te tocó, aunque encuentres mejores' },
  { level: 3, bullet: [1, 2], en: 'Take someone down with your gray or green ammo', es: 'Derriba a alguien con tus balas grises o verdes' },
  { level: 2, bullet: [5, 6], en: 'Use up all your gold or red ammo before you extract', es: 'Gasta todas tus balas doradas o rojas antes de extraer' }
];

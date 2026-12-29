// Données du jeu — personnages, arènes, équilibrage, palettes GLSL et signatures musicales.
// Histoire et légende se mélangent : c'est un jeu, pas un livre d'histoire.

export const CHARACTERS = [
  {
    id: 'soundiata', name: 'SOUNDIATA', full: 'Soundiata Keïta', empire: 'EMPIRE DU MALI',
    color: 0xf5c542, colorHex: '#f5c542',
    special: 'FLÈCHE DU LION DE KIRINA', hp: 100, speed: 3.45, power: 1.0,
    specialCfg: { kind: 'projectile', idealDist: 4.5, dmg: 21, push: 4.2, pierce: 0.28 },
    desc: "Fondateur de l'Empire du Mali, le roi-chasseur qui a vaincu Soumaoro à Kirina. Équilibré, sa flèche solaire traverse l'arène et perce la garde."
  },
  {
    id: 'fakoli', name: 'FAKOLI', full: 'Fakoli', empire: 'CHASSEUR DU KOMO',
    color: 0xff9d2e, colorHex: '#ff9d2e',
    special: "SERRES DE L'AIGLE DU KOMO", hp: 92, speed: 4.15, power: 0.94,
    specialCfg: { kind: 'dive', idealDist: 3.6, dmg: 22, push: 4.0, pierce: 0.15 },
    desc: "Chasseur du Komo aux plumes d'aigle, général de Soundiata. Le plus rapide, il bondit et plonge en serres enflammées sur l'adversaire."
  },
  {
    id: 'nana-triban', name: 'NANA TRIBAN', full: 'Nana Triban', empire: 'PRINCESSE DU MANDÉ',
    color: 0x6f7bff, colorHex: '#6f7bff',
    special: "DANSE DES LAMES D'INDIGO", hp: 90, speed: 4.35, power: 0.92,
    specialCfg: { kind: 'whirl', idealDist: 2.5, dmg: 7.5, hits: 3, push: 3.2, pierce: 0.12 },
    desc: "Princesse du Mandé, elle aurait soutiré à Soumaoro le secret de sa puissance. Tourbillon de 3 lames d'indigo ultra rapide."
  },
  {
    id: 'soumaoro', name: 'SOUMAORO', full: 'Soumaoro Kanté', empire: 'ROI DE SOSSO',
    color: 0xb45cff, colorHex: '#b45cff',
    special: 'BALAFON MAUDIT', hp: 105, speed: 3.05, power: 1.12,
    specialCfg: { kind: 'shockwave', idealDist: 2.9, dmg: 12, hits: 2, push: 6.2, pierce: 0.2 },
    desc: "Roi-sorcier de Sosso, maître du balafon magique. Lent mais dévastateur, sa double onde sonore repousse tout sur son passage."
  },
  {
    id: 'sonni-ali', name: 'SONNI ALI', full: 'Sonni Ali Ber', empire: 'EMPIRE SONGHAÏ',
    color: 0x2ec4b6, colorHex: '#2ec4b6',
    special: 'COLÈRE DU NIGER', hp: 102, speed: 3.35, power: 1.05,
    specialCfg: { kind: 'wave', idealDist: 4.0, dmg: 20, push: 3.5, launch: 7.8, pierce: 0.18 },
    desc: "Maître du fleuve Niger, conquérant de Tombouctou et Djenné. Sa vague du fleuve balaie le sol et projette l'adversaire dans les airs."
  },
  {
    id: 'askia-mohammed', name: 'ASKIA MOHAMMED', full: 'Askia Mohammed', empire: 'EMPIRE SONGHAÏ',
    color: 0xffdf8a, colorHex: '#ffdf8a',
    special: 'SABRE DE GAO', hp: 100, speed: 3.55, power: 1.02,
    specialCfg: { kind: 'slash', idealDist: 3.0, dmg: 24, push: 4.8, pierce: 0.22 },
    desc: "Empereur du Songhaï de 1493 à 1528, fondateur de la dynastie des Askia. Fente éclair et grand croissant de lumière dorée."
  },
  {
    id: 'samory', name: 'SAMORY', full: 'Samory Touré', empire: 'WASSOULOU',
    color: 0xff6b35, colorHex: '#ff6b35',
    special: 'FEU DU WASSOULOU', hp: 98, speed: 3.7, power: 1.08,
    specialCfg: { kind: 'charge', idealDist: 3.8, dmg: 23, push: 6.4, pierce: 0.2 },
    desc: "Résistant du Wassoulou, il a tenu tête pendant près de vingt ans. Charge furieuse en buffle de flammes à fort impact."
  },
  {
    id: 'momo-traore', name: 'MOMO TRAORÉ', full: 'Momo Traoré', empire: 'SIKASSO',
    color: 0xff5a4e, colorHex: '#ff5a4e',
    special: 'LANCE DE SIKASSO', hp: 94, speed: 3.95, power: 0.98,
    specialCfg: { kind: 'beam', idealDist: 4.8, dmg: 21, push: 4.5, pierce: 0.25 },
    desc: "Guerrière de Sikasso, défenseuse du tata. Sa lance cramoisie fuse comme un éclair à travers toute l'arène."
  },
];

export const ARENAS = [
  {
    id: 'kirina', name: 'KIRINA', sub: 'Le Mandé de Soundiata',
    theme: {
      sunColor: 0xffcf70, fogColor: 0x24160a, dustColor: 0xffd996,
      groundTop: '#9c6635', groundMid: '#b57b42', groundBot: '#563418',
      sunDir: 0.75, heat: 0.75, bpm: 116,
      scale: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25], drumDensity: 0.72
    }
  },
  {
    id: 'gao', name: 'GAO', sub: 'Capitale des Askias',
    theme: {
      sunColor: 0xffb35c, fogColor: 0x1a1524, dustColor: 0xffd59e,
      groundTop: '#8f6038', groundMid: '#a87446', groundBot: '#462c1c',
      sunDir: -0.65, heat: 0.65, bpm: 112,
      scale: [246.94, 293.66, 329.63, 369.99, 440.00, 493.88], drumDensity: 0.68
    }
  },
  {
    id: 'sikasso', name: 'TATA DE SIKASSO', sub: 'Les remparts en banco',
    theme: {
      sunColor: 0xff9254, fogColor: 0x29130c, dustColor: 0xffb88c,
      groundTop: '#a65332', groundMid: '#ba643f', groundBot: '#5c2614',
      sunDir: 0.55, heat: 0.88, bpm: 124,
      scale: [293.66, 329.63, 392.00, 440.00, 523.25, 587.33], drumDensity: 0.85
    }
  },
  {
    id: 'koumbi-saleh', name: 'KOUMBI SALEH', sub: 'Wagadou légendaire',
    theme: {
      sunColor: 0xffe49e, fogColor: 0x261d10, dustColor: 0xffe6b3,
      groundTop: '#a6824d', groundMid: '#bd975c', groundBot: '#614824',
      sunDir: 0.35, heat: 0.92, bpm: 108,
      scale: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00], drumDensity: 0.64
    }
  },
  {
    id: 'tombouctou', name: 'TOMBOUCTOU', sub: 'La cité des 333 saints',
    theme: {
      sunColor: 0x8cc4ff, fogColor: 0x0b1224, dustColor: 0xffe4a0,
      groundTop: '#5b5669', groundMid: '#786d78', groundBot: '#292636',
      sunDir: -0.45, heat: 0.38, bpm: 102,
      scale: [220.00, 246.94, 293.66, 329.63, 392.00, 440.00], drumDensity: 0.58
    }
  },
  {
    id: 'segou', name: 'SÉGOU', sub: 'Royaume bambara',
    theme: {
      sunColor: 0xffd578, fogColor: 0x182114, dustColor: 0xffe0a3,
      groundTop: '#856c3b', groundMid: '#9c8249', groundBot: '#47391c',
      sunDir: 0.62, heat: 0.58, bpm: 118,
      scale: [261.63, 311.13, 349.23, 392.00, 466.16, 523.25], drumDensity: 0.78
    }
  },
  {
    id: 'niani', name: 'NIANI', sub: 'Capitale de Soundiata',
    theme: {
      sunColor: 0xffe084, fogColor: 0x241a0d, dustColor: 0xffdf9e,
      groundTop: '#966c3a', groundMid: '#ad8049', groundBot: '#54381a',
      sunDir: -0.5, heat: 0.70, bpm: 114,
      scale: [261.63, 293.66, 349.23, 392.00, 440.00, 523.25], drumDensity: 0.74
    }
  },
  {
    id: 'djenne', name: 'DJENNÉ', sub: 'La grande mosquée en banco',
    theme: {
      sunColor: 0xffc66b, fogColor: 0x21170e, dustColor: 0xffd699,
      groundTop: '#9e7042', groundMid: '#b58451', groundBot: '#57391e',
      sunDir: 0.42, heat: 0.62, bpm: 110,
      scale: [246.94, 277.18, 329.63, 369.99, 440.00, 493.88], drumDensity: 0.70
    }
  },
];

export const POSES = ['idle', 'walk', 'punch', 'kick', 'jump', 'block', 'hurt', 'ko'];

const cache = new Map();
export async function loadCharacter(id) {
  if (!cache.has(id)) cache.set(id, (await import(`../assets-data/char-${id}.js`)).default);
  return cache.get(id);
}
export async function loadArena(id) {
  const key = 'arena-' + id;
  if (!cache.has(key)) cache.set(key, (await import(`../assets-data/arena-${id}.js`)).default);
  return cache.get(key);
}
export async function loadPortraits() {
  if (!cache.has('portraits')) cache.set('portraits', (await import('../assets-data/portraits.js')).default);
  return cache.get('portraits');
}
export async function loadArenaThumbs() {
  if (!cache.has('arena-thumbs')) cache.set('arena-thumbs', (await import('../assets-data/arena-thumbs.js')).default);
  return cache.get('arena-thumbs');
}
export async function loadLogo() {
  if (!cache.has('logo')) cache.set('logo', (await import('../assets-data/logo.js')).default);
  return cache.get('logo');
}

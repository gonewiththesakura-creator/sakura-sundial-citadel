// Hero classes, enemy archetypes, abilities, and Squad Armory upgrades.

export const HERO_TEMPLATES = [
  {
    id: 'lancer',
    name: 'Kallisto',
    title: 'Gale Lancer',
    archetype: 'lancer',
    maxHp: 11,
    move: 4,
    speed: 96,
    accent: '#2ec4d6',
    trim: '#f4b942',
    abilities: [
      {
        id: 'thrust',
        name: 'Piercing Thrust',
        short: 'Thrust',
        kind: 'melee_push',
        rangeMin: 1,
        rangeMax: 1,
        damage: 4,
        push: 1,
        cooldown: 0,
        key: '1',
        desc: 'Strike 4 DMG and push target 1 tile (Cliff = WATER KO, Wall = +3).',
      },
      {
        id: 'vault',
        name: 'Gale Vault',
        short: 'Vault',
        kind: 'leap_push',
        rangeMin: 2,
        rangeMax: 3,
        damage: 2,
        push: 1,
        cooldown: 2,
        key: '2',
        desc: 'Leap over gaps up to 3 tiles; shockwave deals 2 DMG & pushes adjacent foes.',
      },
    ],
  },
  {
    id: 'warden',
    name: 'Theron',
    title: 'Terrace Warden',
    archetype: 'warden',
    maxHp: 15,
    move: 3,
    speed: 74,
    accent: '#e07a3f',
    trim: '#f7dfa0',
    abilities: [
      {
        id: 'bash',
        name: 'Bulwark Bash',
        short: 'Bash',
        kind: 'melee_push',
        rangeMin: 1,
        rangeMax: 1,
        damage: 4,
        push: 1,
        selfShield: 2,
        cooldown: 0,
        key: '1',
        desc: 'Bash for 4 DMG + 1 Push and raise +2 Limestone Shield.',
      },
      {
        id: 'taunt',
        name: 'Aegis Taunt',
        short: 'Taunt',
        kind: 'aura_taunt',
        rangeMin: 0,
        rangeMax: 0,
        radius: 2,
        damage: 2,
        selfShield: 4,
        cooldown: 2,
        key: '2',
        desc: 'Gain +4 Shield, deal 2 solar pulse within 2 tiles, and draw enemy focus.',
      },
    ],
  },
  {
    id: 'arcanist',
    name: 'Lyra',
    title: 'Helio Arcanist',
    archetype: 'arcanist',
    maxHp: 9,
    move: 3,
    speed: 86,
    accent: '#f5b82e',
    trim: '#4ae3e8',
    abilities: [
      {
        id: 'beam',
        name: 'Solar Lens Beam',
        short: 'Solar Beam',
        kind: 'line_push',
        rangeMin: 1,
        rangeMax: 4,
        damage: 3,
        solarBonus: 2,
        push: 1,
        cooldown: 0,
        key: '1',
        desc: 'Fire a focused ray (1-4 tiles) for 3 DMG (+2 in Sunlit) + 1 Push.',
      },
      {
        id: 'swap',
        name: 'Gravity Swap',
        short: 'Swap',
        kind: 'swap_unit',
        rangeMin: 1,
        rangeMax: 4,
        damage: 2,
        cooldown: 2,
        key: '2',
        desc: 'Swap places with any hero or foe within 4 tiles (2 DMG to foes).',
      },
    ],
  },
];

export const ENEMY_TEMPLATES = {
  ram: {
    archetype: 'ram',
    name: 'Obsidian Ram',
    maxHp: 9,
    move: 3,
    speed: 78,
    accent: '#8f3448',
    trim: '#ff6b4a',
    intentName: 'Horn Charge',
    intentKind: 'line_charge',
    range: 2,
    damage: 4,
    push: 1,
  },
  mortar: {
    archetype: 'mortar',
    name: 'Mortar Automaton',
    maxHp: 10,
    move: 2,
    speed: 60,
    accent: '#5c4b6e',
    trim: '#ff8243',
    intentName: 'Helio Shell',
    intentKind: 'mortar_blast',
    range: 4,
    damage: 4,
    push: 0,
  },
  harrier: {
    archetype: 'harrier',
    name: 'Gale Harrier',
    maxHp: 7,
    move: 4,
    speed: 92,
    flying: true,
    accent: '#3e6b7e',
    trim: '#ff5263',
    intentName: 'Squall Lash',
    intentKind: 'melee_push',
    range: 1,
    damage: 3,
    push: 1,
  },
};

export const ARMORY_UPGRADES = [
  {
    id: 'bronze_spearhead',
    name: 'Tempered Bronze Tip',
    hero: 'Gale Lancer',
    cost: 2,
    icon: 'spear',
    desc: '+1 Base DMG on Piercing Thrust & +1 Push Crash damage.',
    apply: { lancerDmg: 1, crashBonus: 1 },
  },
  {
    id: 'prism_focus',
    name: 'Aegean Prism Lens',
    hero: 'Helio Arcanist',
    cost: 2,
    icon: 'prism',
    desc: '+1 Solar Beam Range and +1 DMG during Sunlit Zenith.',
    apply: { beamRange: 1, sunlitBonus: 1 },
  },
  {
    id: 'limestone_aegis',
    name: 'Limestone Bastion',
    hero: 'Terrace Warden',
    cost: 2,
    icon: 'shield',
    desc: '+3 Max HP for Warden and +2 starting Shield for all heroes.',
    apply: { wardenHp: 3, startShield: 2 },
  },
  {
    id: 'winged_greaves',
    name: 'Zephyr Greaves',
    hero: 'All Squad',
    cost: 3,
    icon: 'wing',
    desc: '+1 Move range for all three heroes across every terrace.',
    apply: { moveBonus: 1 },
  },
  {
    id: 'chronos_dial',
    name: 'Chronos Escapement',
    hero: 'All Squad',
    cost: 3,
    icon: 'dial',
    desc: 'Reduces cooldown of Vault, Taunt, and Gravity Swap by 1 turn.',
    apply: { cdReduce: 1 },
  },
  {
    id: 'tidal_force',
    name: 'Tidal Force Crest',
    hero: 'All Squad',
    cost: 3,
    icon: 'wave',
    desc: 'Wall & unit collisions deal +2 extra Crash DMG.',
    apply: { crashBonus: 2 },
  },
];

export function createUnitFromTemplate(tpl, team, id, x, y, upgrades = {}) {
  const isLancer = tpl.id === 'lancer';
  const isWarden = tpl.id === 'warden';
  const maxHp = tpl.maxHp + (team === 'hero' && isWarden ? upgrades.wardenHp || 0 : 0);
  const move = tpl.move + (team === 'hero' ? upgrades.moveBonus || 0 : 0);
  const startShield = team === 'hero' ? upgrades.startShield || 0 : 0;

  const abilities = (tpl.abilities || []).map((ab) => {
    const copy = { ...ab, currentCd: 0 };
    if (isLancer && ab.id === 'thrust' && upgrades.lancerDmg) {
      copy.damage += upgrades.lancerDmg;
    }
    if (ab.id === 'beam' && upgrades.beamRange) {
      copy.rangeMax += upgrades.beamRange;
    }
    if (copy.cooldown > 0 && upgrades.cdReduce) {
      copy.cooldown = Math.max(1, copy.cooldown - upgrades.cdReduce);
    }
    return copy;
  });

  return {
    id,
    team,
    archetype: tpl.archetype,
    name: tpl.name,
    title: tpl.title || tpl.name,
    x,
    y,
    facing: team === 'hero' ? { dx: 1, dy: 0 } : { dx: -1, dy: 0 },
    hp: maxHp,
    maxHp,
    shield: startShield,
    move,
    speed: tpl.speed,
    flying: Boolean(tpl.flying),
    accent: tpl.accent,
    trim: tpl.trim,
    abilities,
    moved: false,
    acted: false,
    tauntedBy: null,
    intent: null,
    alive: true,
    flashTimer: 0,
    hitOffset: { x: 0, y: 0 },
  };
}

// 5 handcrafted 3-elevation Aegean terracotta & limestone islands (8x8 grids).
// Tile encoding in grid rows:
//   '~' = Deep turquoise Aegean sea (Water KO on knockback)
//   '0', '1', '2' = Stepped limestone/terracotta terrace at elevation 0, 1, 2
//   'W' = Sculpted stone column / wall (blocks movement, +3 Wall Crash on push)
//   'O' = Ancient Olive Tree (elevation 1 cover: +15% dodge & shadow mitigation)
//   'B' = Golden Sundial Beacon (elevation 1/2 sacred tile: +1 Solar Charge)
//   'Z' = Olive-Oil Brazier (hit or push into to detonate 3x3 +4 FIRE blast)
//   'P' = Solar Crystal Prism (refracts Solar Lens Beam orthogonally)

export const ISLAND_CAMPAIGN = [
  {
    id: 0,
    name: 'Terraces of Delos',
    subtitle: 'Sunlit Harbor Steps',
    lore: 'An elevated marble headland overlooking turquoise coves. Detonate braziers and push raiders off the cliff.',
    rewardShards: 3,
    mapPos: { x: 0.16, y: 0.62 },
    rows: [
      '~~0111~~',
      '~0122Z0~',
      '01W1221~',
      '012P111~',
      '011B1O0~',
      '~01W210~',
      '~00110~~',
      '~~~~~~~~',
    ],
    heroes: [
      { tplId: 'lancer', x: 2, y: 3 },
      { tplId: 'warden', x: 1, y: 4 },
      { tplId: 'arcanist', x: 1, y: 2 },
    ],
    enemies: [
      { key: 'ram', x: 5, y: 1 },
      { key: 'mortar', x: 4, y: 5 },
      { key: 'harrier', x: 6, y: 3 },
    ],
  },
  {
    id: 1,
    name: 'Olive Promontory',
    subtitle: 'Twin Coastal Ridges',
    lore: 'Twin limestone ridges bridged across an Aegean inlet. Olive groves grant shadow cover.',
    rewardShards: 3,
    mapPos: { x: 0.34, y: 0.36 },
    rows: [
      '~011~11~',
      '012O~Z20',
      '01W1P1W0',
      '0111B110',
      '~0111O1~',
      '~02Z~120',
      '~~00~01~',
      '~~~~~~~~',
    ],
    heroes: [
      { tplId: 'lancer', x: 2, y: 2 },
      { tplId: 'warden', x: 1, y: 3 },
      { tplId: 'arcanist', x: 1, y: 4 },
    ],
    enemies: [
      { key: 'ram', x: 5, y: 3 },
      { key: 'harrier', x: 6, y: 1 },
      { key: 'mortar', x: 6, y: 5 },
      { key: 'harrier', x: 5, y: 4 },
    ],
  },
  {
    id: 2,
    name: 'Sunken Amphitheater',
    subtitle: 'Tidal Colonnade',
    lore: 'Tiered terracotta steps curve around a flooded bay and fluted columns.',
    rewardShards: 4,
    mapPos: { x: 0.53, y: 0.66 },
    rows: [
      '~122221~',
      '12W1PW21',
      '110~~011',
      '01B~~Z10',
      '01100O10',
      '~01W110~',
      '~~0110~~',
      '~~~~~~~~',
    ],
    heroes: [
      { tplId: 'lancer', x: 1, y: 2 },
      { tplId: 'warden', x: 2, y: 4 },
      { tplId: 'arcanist', x: 1, y: 3 },
    ],
    enemies: [
      { key: 'ram', x: 5, y: 4 },
      { key: 'ram', x: 6, y: 2 },
      { key: 'mortar', x: 5, y: 1 },
      { key: 'harrier', x: 6, y: 3 },
    ],
  },
  {
    id: 3,
    name: 'Sundial Causeway',
    subtitle: 'Narrow Straits',
    lore: 'Two razor-thin sea bridges where Gravity Swap and knockback decide every duel.',
    rewardShards: 4,
    mapPos: { x: 0.71, y: 0.34 },
    rows: [
      '~~1111~~',
      '~12W1B1~',
      '011~~Z20',
      '01O1P110',
      '011~~1W0',
      '~121121~',
      '~~0110~~',
      '~~~~~~~~',
    ],
    heroes: [
      { tplId: 'lancer', x: 2, y: 3 },
      { tplId: 'warden', x: 1, y: 2 },
      { tplId: 'arcanist', x: 1, y: 4 },
    ],
    enemies: [
      { key: 'ram', x: 5, y: 3 },
      { key: 'mortar', x: 5, y: 1 },
      { key: 'mortar', x: 6, y: 5 },
      { key: 'harrier', x: 6, y: 2 },
    ],
  },
  {
    id: 4,
    name: 'Zenith Acropolis',
    subtitle: 'Citadel of the High Sun',
    lore: 'The crowning limestone sanctum. Defeat the clockwork vanguard under shifting sundial light.',
    rewardShards: 5,
    mapPos: { x: 0.86, y: 0.56 },
    rows: [
      '~012210~',
      '012WB210',
      '01O1Z1O0',
      '121P1121',
      '11W22W11',
      '011B1110',
      '~011110~',
      '~~0~~0~~',
    ],
    heroes: [
      { tplId: 'lancer', x: 2, y: 5 },
      { tplId: 'warden', x: 3, y: 5 },
      { tplId: 'arcanist', x: 4, y: 5 },
    ],
    enemies: [
      { key: 'ram', x: 2, y: 1 },
      { key: 'ram', x: 5, y: 1 },
      { key: 'mortar', x: 3, y: 0 },
      { key: 'harrier', x: 1, y: 3 },
      { key: 'harrier', x: 6, y: 3 },
    ],
  },
];

export function buildGridFromIsland(island) {
  const height = island.rows.length;
  const width = island.rows[0].length;
  const tiles = [];

  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const ch = island.rows[y][x];
      if (ch === '~') {
        row.push({ x, y, type: 'water', elev: -1, feature: null, walkable: false });
      } else if (ch === 'W') {
        row.push({ x, y, type: 'stone', elev: 1, feature: 'wall', walkable: false });
      } else if (ch === 'O') {
        row.push({ x, y, type: 'terrace', elev: 1, feature: 'olive', walkable: true });
      } else if (ch === 'B') {
        row.push({ x, y, type: 'terrace', elev: 1, feature: 'beacon', walkable: true });
      } else if (ch === 'Z') {
        row.push({ x, y, type: 'terrace', elev: 1, feature: 'brazier', walkable: false });
      } else if (ch === 'P') {
        row.push({ x, y, type: 'citadel', elev: 2, feature: 'prism', walkable: false });
      } else {
        const elev = Number(ch) || 0;
        row.push({
          x,
          y,
          type: elev === 2 ? 'citadel' : elev === 1 ? 'terrace' : 'sand',
          elev,
          feature: null,
          walkable: true,
        });
      }
    }
    tiles.push(row);
  }
  return { width, height, tiles };
}

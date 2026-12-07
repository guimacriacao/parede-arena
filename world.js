// ================== Parede Arena · mundo: fases, cenários, clima, câmera e partidas ==================
// Campanha: 5 fases contra a máquina (dá para jogar junto, quantos jogadores quiserem).
// Versus: todos contra todos num cenário pronto (com ou sem a máquina). Arena: a parede montada no editor.

const cam = { x: W / 2, y: H / 2, z: 1 };
let weather = { rain: 0, dust: 0, embers: 0, wind: 0, windTarget: 0, gustT: 0, flash: 0, bgFlash: 0, bolts: [], warns: [], holes: [], drops: [], streaks: [], nextBolt: 6 };
let match = { lives: 0, lockR: Infinity, boss: null, bossName: '', groups: {}, goT: 0, clearT: 0, startT: 0, dropT: 0 };

// ---------- peças do cenário ----------
let _sid = 0;
const sh = (kind, x, y, w, h, o = {}) => ({ id: 'z' + (++_sid), kind, x, y, w, h, ...o });
const ramp = (x, y, w, h, dir, o = {}) => sh('ramp', x, y, w, h, { dir, ...o }); // dir 1 = sobe para a direita

// inimigos: tipos de soldado e chefes
function enemySpec(type, x, y, o = {}) { return { type, x, y, ...o }; }
const BOSSES = {
  sombra: { name: 'SOMBRA', accent: '#59A8FF', eyes: '#BFE4FF', hp: 120, size: 1.18, weapon: null, scarf: true, powers: ['teleport', 'summon'] },
  corvo: { name: 'CAPITÃO CORVO', accent: '#FF5A3D', eyes: '#FFD0C4', hp: 150, size: 1.2, weapon: 'gun', powers: ['summon', 'dash', 'grenade'] },
  relampago: { name: 'RELÂMPAGO', accent: '#FFE45C', eyes: '#FFFBD0', hp: 170, size: 1.2, weapon: 'sword', saber: '#FFE45C', powers: ['lightning', 'teleport', 'dash'], hero: '#FF6A4D' },
  general: { name: 'GENERAL AÇO', accent: '#9DFF5C', eyes: '#E8FFD0', hp: 170, size: 1.25, weapon: 'rocket', powers: ['summon', 'grenade'] },
  mestre: { name: 'MESTRE NÊMESIS', accent: '#C06BFF', eyes: '#F0D8FF', hp: 200, size: 1.25, weapon: 'sword', saber: '#C06BFF', scarf: true, powers: ['lightning', 'teleport', 'summon'] },
};

// ================== As 5 fases ==================
// Cada fase é montada do zero ao começar (os buracos de raio somem quando a fase recomeça).
const STAGES = [
  { // ---------- 1. Cidade em ruínas: pôr do sol, brasas, rajadas de vento
    name: 'Cidade em Ruínas', sub: 'O Sombra tomou a cidade. Atravesse as ruínas.', theme: 'ruins', lvl: 1, music: 1,
    w: 4600, h: 1150, start: 220, vs: [3300, 4600],
    weather: { wind: { base: 0, gust: 760, period: [3, 6], flip: true }, embers: 1 },
    build() {
      const s = [
        sh('block', 0, 980, 4600, 170, { look: 'dirt' }),
        sh('platform', 820, 830, 300, 26, { look: 'slab' }),
        sh('block', 1480, 872, 80, 108, { look: 'wall' }),
        sh('platform', 1900, 790, 360, 26, { look: 'slab' }),
        sh('block', 2700, 580, 300, 400, { look: 'ruinbld' }),
        sh('climb', 2640, 580, 60, 400, { look: 'ruin' }),
        sh('platform', 3150, 760, 250, 26, { look: 'slab' }),
        sh('block', 4100, 925, 90, 55, { look: 'wall' }),
      ];
      const decor = [{ type: 'fire', x: 620, y: 980 }, { type: 'fire', x: 1720, y: 980 }, { type: 'fire', x: 2420, y: 980 }, { type: 'fire', x: 3620, y: 980 }, { type: 'fire', x: 4420, y: 980 }, { type: 'car', x: 1180, y: 980 }, { type: 'car', x: 3900, y: 980, flip: true }];
      const groups = { g1: { trigger: 300, lock: 2100 }, g2: { trigger: 1500, lock: 2900 }, g3: { trigger: 2350, lock: 3650 }, boss: { trigger: 3350, lock: 4600, boss: true } };
      const enemies = [
        enemySpec('soldier', 1300, 980, { group: 'g1' }), enemySpec('soldier', 1560, 872, { group: 'g1' }),
        enemySpec('soldier', 2300, 980, { group: 'g2', weapon: 'staff' }), enemySpec('soldier', 2500, 980, { group: 'g2' }), enemySpec('soldier', 2150, 790, { group: 'g2' }),
        enemySpec('soldier', 2850, 580, { group: 'g3', weapon: 'gun' }), enemySpec('soldier', 3250, 760, { group: 'g3' }), enemySpec('soldier', 3450, 980, { group: 'g3', weapon: 'sword' }),
        enemySpec('boss', 4200, 980, { group: 'boss', boss: 'sombra' }), enemySpec('soldier', 4400, 980, { group: 'boss' }), enemySpec('soldier', 4500, 980, { group: 'boss', weapon: 'staff' }),
      ];
      return { shapes: s, decor, groups, enemies, vehicles: [] };
    },
  },
  { // ---------- 2. O Prédio: chuva na cidade à noite; entra no prédio, sobe as escadas até o terraço e pula para os outros prédios
    name: 'O Prédio', sub: 'Entre no hotel, suba até o terraço e pegue o helicóptero.', theme: 'night', lvl: 2, music: 2,
    w: 5400, h: 2300, start: 200, vs: [2900, 5400],
    weather: { rain: 0.8, wind: { base: 160, gust: 420, period: [3, 6] }, lightning: { every: [7, 13], strike: true } },
    build() {
      const A = 1500, s = [
        sh('block', 0, 2100, 5400, 200, { look: 'street' }),
        // hotel: paredes, porta no térreo, andares e escadas em zigue-zague
        sh('block', A, 600, 20, 1340, { look: 'bwall' }), sh('block', A + 1180, 600, 20, 1500, { look: 'bwall' }),
        ramp(A + 730, 1800, 420, 300, -1, { look: 'stairs' }),
        sh('platform', A + 20, 1800, 710, 16, { look: 'floor' }),
        ramp(A + 50, 1500, 420, 300, 1, { look: 'stairs' }),
        sh('platform', A + 470, 1500, 710, 16, { look: 'floor' }),
        ramp(A + 730, 1200, 420, 300, -1, { look: 'stairs' }),
        sh('platform', A + 20, 1200, 710, 16, { look: 'floor' }),
        ramp(A + 50, 900, 420, 300, 1, { look: 'stairs' }),
        sh('platform', A + 470, 900, 710, 16, { look: 'floor' }),
        ramp(A + 730, 600, 420, 300, -1, { look: 'stairs' }),
        sh('platform', A, 600, 730, 22, { look: 'roof', brk: true }), sh('platform', A + 1150, 600, 50, 22, { look: 'roof' }),
        sh('climb', A - 50, 600, 50, 1500, { look: 'ladder' }), // escada de incêndio por fora
        // prédio vizinho e casas
        sh('block', 2950, 760, 950, 1340, { look: 'bldg', win: '#FFD27A' }),
        sh('block', 3500, 640, 120, 120, { look: 'tank' }), sh('block', 3120, 718, 90, 42, { look: 'crate' }),
        sh('climb', 2905, 760, 45, 1340, { look: 'ladder' }),
        sh('block', 4150, 860, 1250, 1240, { look: 'bldg2', win: '#9FD4FF' }),
        sh('block', 4500, 780, 70, 80, { look: 'chimney' }), sh('block', 5100, 780, 70, 80, { look: 'chimney' }),
        sh('climb', 4105, 860, 45, 1240, { look: 'ladder' }),
      ];
      const buildings = [{ x: A, y: 600, w: 1200, h: 1500, sign: 'HOTEL ESTRELA', floors: [1800, 1500, 1200, 900], door: { x: A, y: 1940, h: 160 } }];
      const decor = [{ type: 'helipad', x: A + 120, y: 600, w: 330 }, { type: 'lamp', x: 400, y: 2100 }, { type: 'lamp', x: 1100, y: 2100 }, { type: 'car', x: 760, y: 2100 }, { type: 'lamp', x: 3400, y: 2100 }, { type: 'neon', x: 3200, y: 900, text: 'BAR' }];
      const groups = { street: { trigger: 300, lock: 1460 }, inside: { trigger: Infinity }, roofB: { trigger: Infinity }, boss: { trigger: 4050, boss: true } };
      const enemies = [
        enemySpec('soldier', 1000, 2100, { group: 'street' }), enemySpec('soldier', 1200, 2100, { group: 'street', weapon: 'gun' }), enemySpec('soldier', 1380, 2100, { group: 'street' }),
        enemySpec('soldier', A + 250, 1800, { group: 'inside', sleep: true }), enemySpec('soldier', A + 500, 1800, { group: 'inside', sleep: true, weapon: 'staff' }),
        enemySpec('soldier', A + 800, 1500, { group: 'inside', sleep: true, weapon: 'gun' }), enemySpec('soldier', A + 1000, 1500, { group: 'inside', sleep: true }),
        enemySpec('soldier', A + 200, 1200, { group: 'inside', sleep: true, weapon: 'sword' }), enemySpec('soldier', A + 450, 1200, { group: 'inside', sleep: true }),
        enemySpec('soldier', A + 700, 900, { group: 'inside', sleep: true, weapon: 'gun' }), enemySpec('soldier', A + 1000, 900, { group: 'inside', sleep: true, weapon: 'rocket' }),
        enemySpec('soldier', A + 520, 600, { group: 'inside', sleep: true }), enemySpec('soldier', A + 650, 600, { group: 'inside', sleep: true, weapon: 'staff' }),
        enemySpec('soldier', 3300, 760, { group: 'roofB', sleep: true, weapon: 'gun' }), enemySpec('soldier', 3450, 760, { group: 'roofB', sleep: true, weapon: 'staff' }), enemySpec('soldier', 3750, 760, { group: 'roofB', sleep: true }),
        enemySpec('boss', 4900, 860, { group: 'boss', boss: 'corvo' }), enemySpec('soldier', 5150, 860, { group: 'boss', weapon: 'gun' }), enemySpec('soldier', 4650, 860, { group: 'boss' }),
      ];
      const vehicles = [{ type: 'heli', x: A + 285, y: 600 }];
      return { shapes: s, buildings, decor, groups, enemies, vehicles };
    },
  },
  { // ---------- 3. Telhados na tempestade: chuva forte, vento que muda de lado e raios que abrem buracos
    name: 'Telhados na Tempestade', sub: 'Cuidado com os raios: onde caem, o telhado abre.', theme: 'storm', lvl: 3, music: 3,
    w: 5600, h: 1350, start: 200, vs: [3950, 5600],
    weather: { rain: 1, wind: { base: 0, gust: 1150, period: [2.5, 5], flip: true }, lightning: { every: [3, 6], strike: true } },
    build() {
      const s = [
        sh('block', 0, 880, 950, 40, { look: 'roofslab', brk: true }),
        ramp(1100, 700, 375, 190, 1, { look: 'tiles' }), ramp(1475, 700, 375, 190, -1, { look: 'tiles' }),
        sh('block', 1450, 615, 50, 95, { look: 'chimney' }),
        sh('block', 2000, 840, 750, 40, { look: 'roofslab', brk: true }),
        sh('climb', 2350, 440, 30, 400, { look: 'antenna' }), sh('platform', 2290, 440, 150, 16, { look: 'metal' }),
        ramp(2950, 720, 350, 170, 1, { look: 'tiles' }), sh('block', 3300, 720, 200, 40, { look: 'roofslab', brk: true }), ramp(3500, 720, 300, 170, -1, { look: 'tiles' }),
        sh('block', 3950, 860, 1650, 40, { look: 'roofslab', brk: true }),
        sh('block', 4500, 700, 120, 160, { look: 'tank' }), sh('block', 5150, 700, 120, 160, { look: 'tank' }),
        sh('platform', 4800, 680, 200, 16, { look: 'metal' }),
      ];
      const decor = [
        { type: 'house', x: 0, y: 920, w: 950 }, { type: 'house', x: 1100, y: 890, w: 750, pitched: true }, { type: 'house', x: 2000, y: 880, w: 750 },
        { type: 'house', x: 2950, y: 890, w: 850, pitched: true }, { type: 'house', x: 3950, y: 900, w: 1650 }, { type: 'billboard', x: 4800, y: 680, w: 200 },
      ];
      const groups = { g1: { trigger: 250, lock: 1900 }, g2: { trigger: 1800, lock: 2900 }, g3: { trigger: 2800, lock: 3950 }, boss: { trigger: 3900, boss: true } };
      const enemies = [
        enemySpec('soldier', 700, 880, { group: 'g1', weapon: 'sword' }), enemySpec('soldier', 880, 880, { group: 'g1' }), enemySpec('soldier', 1300, 800, { group: 'g1', weapon: 'staff' }),
        enemySpec('soldier', 2200, 840, { group: 'g2', weapon: 'staff' }), enemySpec('soldier', 2550, 840, { group: 'g2', weapon: 'gun' }), enemySpec('soldier', 2360, 440, { group: 'g2', weapon: 'gun' }),
        enemySpec('soldier', 3150, 800, { group: 'g3', weapon: 'sword' }), enemySpec('soldier', 3400, 720, { group: 'g3' }), enemySpec('soldier', 3650, 800, { group: 'g3', weapon: 'rocket' }),
        enemySpec('boss', 4950, 860, { group: 'boss', boss: 'relampago' }), enemySpec('soldier', 5300, 860, { group: 'boss', weapon: 'sword' }), enemySpec('soldier', 4700, 860, { group: 'boss', weapon: 'sword' }),
      ];
      return { shapes: s, decor, groups, enemies, vehicles: [] };
    },
  },
  { // ---------- 4. Deserto de aço: tempestade de areia contra você, tanques e helicóptero inimigo
    name: 'Deserto de Aço', sub: 'Tem um tanque parado ali. Abaixe duas vezes do lado dele para entrar.', theme: 'desert', lvl: 4, music: 4,
    w: 6600, h: 1150, start: 200, vs: [3900, 6600],
    weather: { dust: 1, wind: { base: -380, gust: 700, period: [3, 6] } },
    build() {
      const s = [
        sh('block', 0, 980, 6600, 170, { look: 'sand' }),
        ramp(1200, 860, 300, 120, 1, { look: 'dune' }), ramp(1500, 860, 300, 120, -1, { look: 'dune' }),
        sh('block', 2350, 870, 60, 110, { look: 'concrete' }),
        sh('block', 2550, 900, 100, 80, { look: 'crate' }), sh('block', 2650, 900, 90, 80, { look: 'crate' }), sh('block', 2595, 820, 90, 80, { look: 'crate' }),
        sh('climb', 2860, 600, 40, 380, { look: 'scaffold' }), sh('platform', 2800, 600, 200, 16, { look: 'metal' }),
        ramp(3050, 840, 330, 140, 1, { look: 'dune' }), ramp(3380, 840, 330, 140, -1, { look: 'dune' }),
        sh('block', 4300, 860, 400, 120, { look: 'barrack' }),
        sh('block', 5300, 900, 90, 80, { look: 'crate' }),
        ramp(5600, 880, 260, 100, 1, { look: 'dune' }), ramp(5860, 880, 260, 100, -1, { look: 'dune' }),
      ];
      const decor = [{ type: 'cactus', x: 420, y: 980 }, { type: 'cactus', x: 1950, y: 980 }, { type: 'flag', x: 2380, y: 870 }, { type: 'cactus', x: 3900, y: 980 }, { type: 'barrel', x: 5000, y: 980 }, { type: 'barrel', x: 5040, y: 980 }, { type: 'cactus', x: 6300, y: 980 }];
      const groups = { g1: { trigger: 300, lock: 2300 }, g2: { trigger: 1900, lock: 3650 }, g3: { trigger: 3300, lock: 5000, heliDrop: 3900 }, boss: { trigger: 4900, boss: true } };
      const enemies = [
        enemySpec('soldier', 1350, 940, { group: 'g1', weapon: 'gun' }), enemySpec('soldier', 1650, 940, { group: 'g1' }), enemySpec('soldier', 1900, 980, { group: 'g1', weapon: 'staff' }),
        enemySpec('driver', 2150, 980, { group: 'g2', veh: 'tank' }), enemySpec('soldier', 2600, 820, { group: 'g2', weapon: 'gun' }), enemySpec('soldier', 2900, 600, { group: 'g2', weapon: 'rocket' }),
        enemySpec('soldier', 4050, 980, { group: 'g3', weapon: 'sword' }), enemySpec('soldier', 4500, 860, { group: 'g3', weapon: 'gun' }),
        enemySpec('boss', 6000, 980, { group: 'boss', boss: 'general', veh: 'tank' }), enemySpec('soldier', 5500, 980, { group: 'boss', weapon: 'gun' }), enemySpec('soldier', 6300, 980, { group: 'boss', weapon: 'rocket' }),
      ];
      const vehicles = [{ type: 'tank', x: 650, y: 980 }];
      return { shapes: s, decor, groups, enemies, vehicles };
    },
  },
  { // ---------- 5. Torre final: topo do arranha-céu na tempestade, helicóptero e o robô do Mestre Nêmesis
    name: 'Torre Final', sub: 'O Mestre Nêmesis espera no topo, dentro do robô.', theme: 'tower', lvl: 5, music: 5,
    w: 4200, h: 1700, start: 200, vs: [2300, 4200],
    weather: { rain: 0.9, wind: { base: 260, gust: 900, period: [3, 6], flip: true }, lightning: { every: [3, 5], strike: true } },
    build() {
      const s = [
        sh('block', 0, 1450, 1350, 60, { look: 'roofslab', brk: true }),
        sh('climb', 1300, 1050, 50, 400, { look: 'scaffold' }),
        sh('block', 1300, 1050, 1200, 60, { look: 'roofslab', brk: true }),
        sh('block', 2000, 880, 140, 170, { look: 'concrete' }), sh('climb', 1960, 880, 40, 170, { look: 'ladder' }),
        sh('block', 2300, 800, 1900, 60, { look: 'roofslab', brk: true }),
        sh('block', 2700, 750, 110, 50, { look: 'crate' }), sh('block', 3300, 750, 110, 50, { look: 'crate' }),
        sh('climb', 3800, 300, 40, 500, { look: 'antenna' }), sh('platform', 3740, 300, 160, 16, { look: 'metal' }),
      ];
      const decor = [{ type: 'tower', x: 0, y: 1510, w: 1350 }, { type: 'tower', x: 1300, y: 1110, w: 1200 }, { type: 'tower', x: 2300, y: 860, w: 1900 }, { type: 'helipad', x: 1430, y: 1050, w: 330 }, { type: 'beacon', x: 3820, y: 300 }];
      const groups = { g1: { trigger: 250, lock: 1290 }, g2: { trigger: 1250, lock: 2450, heliDrop: 1900 }, boss: { trigger: 2300, boss: true } };
      const enemies = [
        enemySpec('soldier', 700, 1450, { group: 'g1', weapon: 'gun' }), enemySpec('soldier', 950, 1450, { group: 'g1', weapon: 'staff' }), enemySpec('soldier', 1150, 1450, { group: 'g1', weapon: 'sword' }),
        enemySpec('soldier', 1850, 1050, { group: 'g2', weapon: 'gun' }), enemySpec('soldier', 2250, 1050, { group: 'g2', weapon: 'flame' }),
        enemySpec('boss', 3500, 800, { group: 'boss', boss: 'mestre', veh: 'robot' }), enemySpec('soldier', 3000, 800, { group: 'boss', weapon: 'sword' }),
      ];
      const vehicles = [{ type: 'heli', x: 1595, y: 1050 }];
      return { shapes: s, decor, groups, enemies, vehicles };
    },
  },
];
const STAGE_NAMES = STAGES.map(s => s.name);

function finishStage(st) {
  st.byId = {}; for (const r of st.shapes) st.byId[r.id] = r;
  return st;
}
function buildStage(idx, vs) {
  const def = STAGES[idx], b = def.build();
  const st = { idx, def, name: def.name, sub: def.sub, theme: def.theme, lvl: def.lvl, scale: 1.5, w: def.w, h: def.h, shapes: b.shapes, decor: b.decor || [], buildings: b.buildings || [],
    groups: b.groups, enemySpecs: b.enemies, vehicleSpecs: b.vehicles || [], campaign: !vs, vs: !!vs, items: true, x0: 0, x1: def.w };
  if (vs) { st.x0 = def.vs[0]; st.x1 = def.vs[1]; }
  return finishStage(st);
}
function wallStage() { // a parede de verdade: formas do editor, sem cenário desenhado, câmera parada
  const st = { idx: -1, name: 'Arena da parede', theme: 'wall', scale: arena.scale || 1, w: W, h: H, shapes: arena.shapes.map(r => ({ ...r })), decor: [], buildings: [], wall: true, fixed: true, items: arena.items !== false, x0: 0, x1: W, vs: true };
  return finishStage(st);
}
function groundAt(x, fromY = -1e9, maxY = 1e9) { // primeiro chão abaixo de fromY
  let best = null;
  for (const r of stage.shapes) {
    let top = null;
    if (r.kind === 'ramp') { if (x >= r.x && x <= r.x + r.w) top = rampY(r, x); }
    else if (r.kind !== 'climb' && x >= r.x && x <= r.x + r.w) top = r.y;
    if (top !== null && top >= fromY && top <= maxY && (best === null || top < best)) best = top;
  }
  return best;
}
const sheltered = (x, y) => stage.buildings.some(b => x > b.x && x < b.x + b.w && y > b.y + 10 && y <= b.y + b.h + 2);
function envAt(p) {
  if (!stage || stage.wall) return { wind: 0, slip: false };
  if (sheltered(p.x, p.y)) return { wind: 0, slip: false, inside: true };
  return { wind: weather.wind, slip: weather.rain > 0.3 };
}
function nearHole(x, d) { return weather.holes.some(h => Math.abs(h.x - x) < d + h.w / 2); }

// ================== Começo de rodada / fase ==================
function spawnPoints(n) {
  const x0 = stage.x0 + 140, x1 = stage.x1 - 140, pts = [];
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1);
    const y = groundAt(x, -1e9, stage.h) ?? stage.h - 100;
    pts.push({ x, y: y - 2 });
  }
  return pts;
}
function makeHuman(slot, x, y, team) {
  const c = choiceOf(slot);
  return makeFighter({ slot, human: true, team, x, y, char: c.c, color: colorOf(slot), facing: 1, inv: 1 });
}
function makeEnemy(spec) {
  const lvl = stage.lvl || 3, sc = SCL();
  if (spec.type === 'boss') {
    const B = BOSSES[spec.boss];
    const p = makeFighter({ team: 'B', name: B.name, kind: 'boss', boss: true, shadow: true, accent: B.accent, eyes: B.eyes, hpMax: B.hp, size: B.size, baseSize: B.size,
      fixedWeapon: B.weapon, saberColor: B.saber, scarf: !!B.scarf, band: !B.scarf, bandColor: B.accent, heavy: true, dmgMul: 0.9 + lvl * 0.08, armor: 1,
      x: spec.x, y: spec.y, facing: -1, color: B.accent });
    p.ai = makeAI(Math.min(5, lvl + 1), { powers: B.powers.slice(), sleep: true, group: spec.group });
    return p;
  }
  const hp = 22 + lvl * 4 + (spec.weapon ? 4 : 0);
  const p = makeFighter({ team: 'B', name: 'Soldado', kind: 'soldier', shadow: true, accent: '#FF4040', eyes: '#FFD0D0', hpMax: hp, fixedWeapon: spec.weapon || null, band: false,
    noSpecial: true, dmgMul: 0.55 + lvl * 0.09, x: spec.x, y: spec.y, facing: -1, color: '#FF4040', size: 0.96 + Math.random() * 0.08 });
  p.baseSize = p.size;
  p.ai = makeAI(Math.max(1, lvl - 1), { sleep: true, group: spec.group, driver: spec.type === 'driver' });
  return p;
}
function startRound() {
  bullets = []; particles = []; stains = []; items = []; vehicles = []; floaters = []; superT = 0; superBy = null; itemTimer = 10;
  match = { lives: 0, lockR: Infinity, boss: null, bossName: '', groups: {}, goT: 0, clearT: 0, startT: clock, dropT: 0, best: 0 };
  hitstop = 0;
  if (mode === 'edit') {
    stage = wallStage(); setWeather({});
    fighters = [0, 1].map(i => { const sp = arena.spawns[i] || { x: 400 + i * 800, y: 700 }; return makeFighter({ x: sp.x, y: sp.y, color: COLORS[i], facing: i ? -1 : 1, human: false, slot: i, band: false }); });
    round = { phase: 'fight', t: 0, winner: null };
    window.SFX && SFX.stop(); snapCamera(); return;
  }
  if (mode === 'title') { // fundo do menu: dois bonecos da máquina lutando de demonstração
    stage = buildStage(1, true); stage.items = false; setWeather(STAGES[1].weather, true);
    const pts = spawnPoints(2);
    fighters = pts.map((pt, i) => { const p = makeFighter({ x: pt.x, y: pt.y, team: 'd' + i, color: ['#4FA8FF', '#FF5FA2'][i], char: i ? 'f' : 'm', facing: i ? -1 : 1, fixedWeapon: i ? 'sword' : 'staff' }); p.ai = makeAI(3, {}); return p; });
    round = { phase: 'fight', t: 0, winner: null };
    window.SFX && SFX.music(0); snapCamera(); return;
  }
  const type = game.type, slots = window.activeSlots ? activeSlots() : [];
  if (type === 'arena') { stage = wallStage(); setWeather({}); }
  else { stage = buildStage(game.stage, type === 'versus'); setWeather(STAGES[game.stage].weather); }
  fighters = [];
  if (type === 'campaign') {
    slots.forEach((s, i) => { const x = STAGES[game.stage].start + i * 70; fighters.push(makeHuman(s, x, (groundAt(x, -1e9, stage.h) ?? stage.h) - 2, 'A')); });
    for (const v of stage.vehicleSpecs) vehicles.push(makeVehicle(v.type, v.x, v.y, {}));
    for (const spec of stage.enemySpecs) {
      const e = makeEnemy(spec); fighters.push(e);
      if (spec.veh) { const v = makeVehicle(spec.veh, spec.x, spec.y, { locked: spec.type === 'boss' }); if (spec.type === 'driver') v.hp = v.hpMax = 90; vehicles.push(v); enterVehicle(e, v, true); if (spec.type === 'boss') e.ai.sleep = true; }
      if (spec.type === 'boss') { match.boss = e; match.bossName = e.name; }
    }
    for (const k in stage.groups) match.groups[k] = { ...stage.groups[k], on: false };
    match.lives = 3 + slots.length;
    round = { phase: 'intro', t: 0, winner: null };
  } else {
    const n = slots.length + (game.bots || 0), pts = spawnPoints(Math.max(2, n));
    const order = pts.map((_, i) => i).sort(() => Math.random() - 0.5);
    let i = 0;
    for (const s of slots) { const pt = type === 'arena' && arena.spawns[i] && i < 2 ? arena.spawns[i] : pts[order[i]]; const p = makeHuman(s, pt.x, pt.y, 'h' + s); p.facing = pt.x < W / 2 ? 1 : -1; fighters.push(p); i++; }
    for (let b = 0; b < (game.bots || 0); b++) {
      const pt = pts[order[i++]] || pts[0];
      const p = makeFighter({ x: pt.x, y: pt.y, team: 'bot' + b, name: 'Máquina', shadow: true, accent: ['#FF4040', '#59A8FF', '#9DFF5C'][b % 3], eyes: '#fff', color: '#FF4040', fixedWeapon: [null, 'staff', 'sword', 'gun'][b % 4], facing: -1 });
      p.ai = makeAI(3, {}); fighters.push(p);
    }
    round = { phase: 'count', t: 0, winner: null };
  }
  roundNo++;
  if (window.SFX) SFX.music(type === 'arena' ? 10 + roundNo : stage.def.music, false);
  snapCamera();
}
function startGame(type, stageIdx, bots) {
  game.type = type; if (stageIdx !== undefined && stageIdx !== null) game.stage = Math.max(0, Math.min(STAGES.length - 1, stageIdx | 0)); if (bots !== undefined) game.bots = Math.max(0, Math.min(3, bots | 0));
  mode = 'play'; startRound();
}
// jogador que entra no meio: aparece perto dos companheiros (campanha) ou num canto livre (versus)
function addHumanLive(slot) {
  if (mode !== 'play' || fighters.some(p => p.slot === slot && p.human)) return;
  let x, y, team = game.type === 'campaign' ? 'A' : 'h' + slot;
  const mates = fighters.filter(p => p.human && alive(p));
  if (game.type === 'campaign' && mates.length) { const m = mates[0]; x = m.x - m.facing * 60; y = m.veh ? m.veh.y : m.y; }
  else if (game.type === 'campaign') { x = Math.max(cam.x - 200, 100); y = groundAt(x, cam.y - H / 2 / cam.z, stage.h) ?? stage.h - 100; }
  else { const pts = spawnPoints(6), pt = pts[Math.floor(Math.random() * pts.length)]; x = pt.x; y = pt.y; }
  const p = makeHuman(slot, x, y - 2, team); p.inv = 1.5; fighters.push(p); burst(p.x, p.y - 60, p.color, 20, 300);
}
function removeHuman(slot) { fighters = fighters.filter(p => { if (p.slot === slot && p.human) { if (p.veh) exitVehicle(p); return false; } return true; }); }

// ================== Clima ==================
function setWeather(d, quiet) {
  const wd = d.wind || {};
  weather = { rain: d.rain || 0, dust: d.dust || 0, embers: d.embers || 0, windBase: wd.base || 0, windGust: wd.gust || 0, windPeriod: wd.period || [3, 6], windFlip: !!wd.flip,
    wind: wd.base || 0, windTarget: wd.base || 0, gustT: 2, lightning: d.lightning || null, nextBolt: d.lightning ? 3 + Math.random() * 3 : 1e9,
    flash: 0, bgFlash: 0, bolts: [], warns: [], holes: [], drops: [], streaks: [], quiet: !!quiet };
  const n = Math.round(320 * weather.rain);
  for (let i = 0; i < n; i++) weather.drops.push({ x: Math.random() * W, y: Math.random() * H, l: 14 + Math.random() * 22, s: 1300 + Math.random() * 700, a: 0.25 + Math.random() * 0.4 });
  const m = Math.round(110 * weather.dust);
  for (let i = 0; i < m; i++) weather.streaks.push({ x: Math.random() * W, y: Math.random() * H, l: 20 + Math.random() * 60, s: 0.6 + Math.random() * 0.8, a: 0.15 + Math.random() * 0.3 });
}
function stepWeather(dt) {
  const wt = weather, sc = SCL();
  // vento em rajadas
  wt.gustT -= dt;
  if (wt.gustT <= 0) {
    wt.gustT = wt.windPeriod[0] + Math.random() * (wt.windPeriod[1] - wt.windPeriod[0]);
    const r = Math.random();
    wt.windTarget = wt.windBase + (wt.windFlip ? (r * 2 - 1) : (r * 0.9 + 0.1) * (Math.sign(wt.windBase) || 1)) * wt.windGust;
    if (Math.random() < 0.3) wt.windTarget = wt.windBase * 0.3; // calmaria
  }
  wt.wind += (wt.windTarget - wt.wind) * Math.min(1, dt * 0.9);
  // brasas subindo (fase 1)
  if (wt.embers && Math.random() < dt * 30) { const vw = W / cam.z, vh = H / cam.z; particles.push({ x: cam.x - vw / 2 + Math.random() * vw, y: cam.y + vh / 2 + 20, vx: (Math.random() - .5) * 40, vy: -60 - Math.random() * 90, life: 5 + Math.random() * 3, t: 0, ember: true, size: 1.4 + Math.random() * 2 }); }
  // gotas batendo no chão
  if (wt.rain > 0 && Math.random() < dt * 40 * wt.rain) {
    const vw = W / cam.z, x = cam.x - vw / 2 + Math.random() * vw, y = groundAt(x, cam.y - H / 2 / cam.z, cam.y + H / 2 / cam.z);
    if (y !== null && !sheltered(x, y)) for (let j = 0; j < 3; j++) particles.push({ x, y: y - 2, vx: (Math.random() - .5) * 120, vy: -80 - Math.random() * 120, life: .25, t: 0, color: 'rgba(200,220,255,0.8)' });
  }
  // raios
  wt.flash = Math.max(0, wt.flash - dt * 2.6); wt.bgFlash = Math.max(0, wt.bgFlash - dt * 2.2);
  for (const b of wt.bolts) b.t += dt;
  wt.bolts = wt.bolts.filter(b => b.t < 0.35);
  if (wt.lightning) {
    wt.nextBolt -= dt;
    if (wt.nextBolt <= 0) {
      const [a, b] = wt.lightning.every; wt.nextBolt = a + Math.random() * (b - a);
      const targets = fighters.filter(p => alive(p) && (p.human || mode === 'title') && !p.veh && !sheltered(p.x, p.y));
      if (wt.lightning.strike && targets.length && (isLive() || mode === 'title') && Math.random() < 0.75) {
        const p = targets[Math.floor(Math.random() * targets.length)], x = p.x + (Math.random() - .5) * 320 * sc;
        const y = groundAt(x, p.y - 300 * sc, p.y + 400 * sc);
        if (y !== null && !sheltered(x, y)) wt.warns.push({ x, y, t: 0, dur: 1.15, team: null });
        else ambientBolt();
      } else ambientBolt();
    }
  }
  for (const w of wt.warns) { w.t += dt; if (w.t >= w.dur && !w.done) { w.done = true; strike(w.x, w.y, w.team, w.by); } }
  wt.warns = wt.warns.filter(w => !w.done);
  for (const h of wt.holes) { h.t += dt; if (h.t < 6 && Math.random() < dt * 8) particles.push({ x: h.x + (Math.random() - .5) * h.w, y: h.y, vx: weather.wind * 0.05, vy: -30 - Math.random() * 40, life: 1.4, t: 0, smoke: true, size: 8 + Math.random() * 8, color: '#4a4f58' }); }
}
function ambientBolt() { weather.bgFlash = 1; weather.bgBolt = { x: Math.random() * W, t: 0, seed: Math.random() * 1000 }; snd('thunder', { far: true }); }
function callLightning(x, y, by) { // o Relâmpago e o Mestre chamam raios em cima dos jogadores
  const gy = groundAt(x, y - 300 * SCL(), y + 500 * SCL());
  if (gy === null) return;
  weather.warns.push({ x, y: gy, t: 0.25, dur: 1.05, team: by ? by.team : null, by });
}
function boltPath(x0, y0, x1, y1, rough) {
  const pts = [{ x: x0, y: y0 }], n = 14;
  for (let i = 1; i < n; i++) { const k = i / n; pts.push({ x: x0 + (x1 - x0) * k + (Math.random() - .5) * rough, y: y0 + (y1 - y0) * k }); }
  pts.push({ x: x1, y: y1 }); return pts;
}
function strike(x, y, team, by) {
  const sc = SCL(), top = cam.y - H / 2 / cam.z - 80;
  const main = boltPath(x + (Math.random() - .5) * 260, top, x, y, 90 * sc), branches = [];
  for (let i = 0; i < 3; i++) { const a = main[3 + Math.floor(Math.random() * 8)]; branches.push(boltPath(a.x, a.y, a.x + (Math.random() - .5) * 300, a.y + 120 + Math.random() * 200, 60)); }
  weather.bolts.push({ main, branches, t: 0 });
  weather.flash = 1; weather.bgFlash = 1; shake = Math.max(shake, 0.4); snd('strike'); snd('thunder', {});
  for (let j = 0; j < 36; j++) { const an = -Math.random() * Math.PI, v = 200 + Math.random() * 600; particles.push({ x, y: y - 4, vx: Math.cos(an) * v, vy: Math.sin(an) * v, life: .5 + Math.random() * .4, t: 0, color: Math.random() < .5 ? '#FFF6B0' : '#9FD4FF' }); }
  for (let j = 0; j < 16; j++) particles.push({ x: x + (Math.random() - .5) * 60, y, vx: (Math.random() - .5) * 200, vy: -100 - Math.random() * 200, life: .5, t: 0, fire: true, size: 6 + Math.random() * 6 });
  for (const o of fighters) { // quem estiver perto leva o choque
    if (!alive(o) || o.veh || (team && o.team === team)) continue;
    const { h } = dims(o);
    if (Math.abs(o.x - x) < 95 * sc && o.y > y - 260 * sc && o.y - h < y + 20) hitPlayer(by && alive(by) ? by : null, o, { dmg: 10, kx: 500, ky: 950, stun: .6, kd: true, env: true }, Math.sign(o.x - x) || 1, o.x, o.y - h / 2);
  }
  for (const v of vehicles) if (v.hp > 0 && (!team || v.team !== team) && Math.abs(v.x - x) < v.w / 2 + 60) hitVehicle(v, 18, by, x, y);
  // abre um buraco no telhado/chão frágil
  const r = stage.shapes.find(s => s.brk && (s.kind === 'block' || s.kind === 'platform') && s.h <= 220 && x > s.x && x < s.x + s.w && Math.abs(s.y - y) < 6);
  if (r && !vehicles.some(v => !v.dead && Math.abs(v.x - x) < v.w / 2 + 80 && Math.abs(v.y - r.y) < 10)) makeHole(r, x); // não abre buraco embaixo de veículo parado
}
function makeHole(r, x) {
  const half = 78 * SCL(), a = { ...r, id: r.id + 'a', w: x - half - r.x }, b = { ...r, id: r.id + 'b', x: x + half, w: r.x + r.w - (x + half) };
  const i = stage.shapes.indexOf(r); stage.shapes.splice(i, 1);
  if (a.w > 24) stage.shapes.push(a);
  if (b.w > 24) stage.shapes.push(b);
  finishStage(stage);
  weather.holes.push({ x, y: r.y, w: half * 2, h: r.h, t: 0, look: r.look });
  for (let j = 0; j < 24; j++) particles.push({ x: x + (Math.random() - .5) * half * 2, y: r.y, vx: (Math.random() - .5) * 300, vy: -Math.random() * 400, life: 1.2, t: 0, color: '#5a5048' });
}

// ================== Cair fora, nocaute e voltar ==================
function fellOut(p) {
  if (p.veh) return;
  const sc = SCL();
  if (!p.human && !p.boss && mode === 'play' && game.type === 'campaign') { p.ko = true; p.out = true; p.hp = 0; if (window.onKO) onKO(p, null); return; } // soldado que cai some; o chefe volta, como o jogador
  const dmg = stage.wall ? 10 : 15;
  p.hp = Math.max(0, p.hp - dmg);
  snd('hit', { dmg: 6 }); floatText(p.x, Math.min(p.y, cam.y + H / 2 / cam.z - 40), `-${dmg}`, '#FF5A5A');
  let sp = p.safe;
  if (!sp || groundAt(sp.x, sp.y - 30 * sc, sp.y + 30 * sc) === null || nearHole(sp.x, 40 * sc)) sp = findSafe(sp ? sp.x : p.x, sp ? sp.y : p.y);
  if (stage.wall && arena.spawns[p.slot]) sp = arena.spawns[p.slot];
  Object.assign(p, { x: sp.x, y: sp.y - 40 * sc, vx: 0, vy: 0, inv: 1.4, atk: null, tumble: false, down: 0, rise: 0, dizzy: 0, stun: 0, climb: null, tail: null, hair: null });
  if (p.human) net({ type: 'hit', slot: p.slot, strong: true });
  if (p.hp <= 0) koFighter(p, null, 1);
}
// chão firme mais perto (para trás primeiro), longe dos buracos do raio
function findSafe(x, y) {
  const sc = SCL();
  for (let d = 0; d < 3000; d += 40) for (const sg of [-1, 1]) {
    const x2 = x + sg * d; if (x2 < stage.x0 + 60 || x2 > stage.x1 - 60) continue;
    const g = groundAt(x2, y - 500 * sc, stage.h - 20);
    if (g !== null && !nearHole(x2, 50 * sc) && !(game.type === 'campaign' && x2 > match.lockR)) return { x: x2, y: g };
  }
  const pts = spawnPoints(3); return pts[Math.floor(Math.random() * pts.length)];
}
function onKO(o, att) {
  if (mode !== 'play') { if (mode === 'title') setTimeout(() => { if (mode === 'title') startRound(); }, 2500); return; }
  if (game.type === 'campaign') {
    if (o.human) {
      if (match.lives > 0) { match.lives--; o.respawnT = 3.5; } else o.respawnT = -1;
    } else {
      if (!o.boss && Math.random() < 0.18) spawnItem('medkit', o.x, o.y - 40);
      if (o.boss) { o.respawnT = -1; }
    }
  }
}
function respawnHuman(p) {
  const mates = fighters.filter(m => m.human && alive(m) && m !== p), sc = SCL();
  let x = p.x, y = p.y;
  if (mates.length) { const m = mates[0]; x = m.veh ? m.veh.x : m.x; y = m.veh ? m.veh.y : m.y; }
  else if (p.safe) { x = p.safe.x; y = p.safe.y; }
  if (groundAt(x, y - 40 * sc, y + 40 * sc) === null || nearHole(x, 40 * sc)) { const f = findSafe(x, y); x = f.x; y = f.y; }
  Object.assign(p, { ko: false, koT: 0, hp: p.hpMax, hpShow: p.hpMax, x, y: y - 300 * sc, vx: 0, vy: 0, down: 0, rise: 0, tumble: false, inv: 2.2, stun: 0, dizzy: 0, fade: 1, respawnT: 0, energy: 0, tail: null, hair: null });
  burst(p.x, p.y, p.color, 30, 420); snd('protein');
}

// ================== Regras da partida ==================
function triggerGroup(k) {
  const g = match.groups[k]; if (!g || g.on) return;
  g.on = true;
  for (const p of fighters) if (p.ai && p.ai.group === k) p.ai.sleep = false;
  if (g.lock) match.lockR = g.lock, match.lockGroup = k;
  if (g.heliDrop) spawnDropship(g.heliDrop, 3);
  if (g.boss) { round.bossT = 0; snd('bossIntro'); if (window.SFX) SFX.music(stage.def.music, true); match.bossShow = 4; }
}
function stepMatch(dt) {
  const before = round.t; round.t += dt;
  if (round.phase === 'count') {
    if (Math.floor(before) !== Math.floor(round.t) && round.t < 3.2) snd('beep', { go: Math.floor(round.t) === 3 });
    if (round.t >= 3.6) { round.phase = 'fight'; round.t = 0; }
    return;
  }
  if (round.phase === 'intro') { if (round.t > 3) { round.phase = 'fight'; round.t = 0; snd('beep', { go: true }); } return; }
  if (game.type === 'campaign') campaignStep(dt); else versusStep(dt);
}
function versusStep(dt) {
  if (round.phase === 'fight') {
    const teams = new Set(fighters.filter(alive).map(p => p.team)), all = new Set(fighters.map(p => p.team));
    if (all.size >= 2 && teams.size <= 1) {
      const w = fighters.find(alive) || null;
      round = { phase: 'ko', t: 0, winner: w };
      snd('ko'); net({ type: 'ko', winner: w && w.human ? w.slot : -1 });
    }
  }
  if (round.phase === 'ko' && round.t > 3.8) startRound();
}
function campaignStep(dt) {
  const humans = fighters.filter(p => p.human), live = humans.filter(alive), sc = SCL();
  match.goT -= dt; if (match.bossShow > 0) match.bossShow -= dt;
  if (round.phase === 'fight') {
    const lead = live.length ? Math.max(...live.map(p => p.veh ? p.veh.x : p.x)) : -1;
    for (const k in match.groups) { const g = match.groups[k]; if (!g.on && lead >= g.trigger) triggerGroup(k); }
    // trava de avanço: só passa quando o grupo da vez cai
    if (match.lockGroup) {
      const rest = fighters.filter(p => p.ai && p.ai.group === match.lockGroup && alive(p));
      if (!rest.length && !(match.drop && match.drop.group === match.lockGroup && match.drop.left > 0)) { match.lockGroup = null; match.lockR = Infinity; match.goT = 3; snd('beep', {}); }
    }
    // jogadores derrubados voltam (enquanto houver vidas)
    for (const p of humans) if (p.ko && p.respawnT > 0) { p.respawnT -= dt; if (p.respawnT <= 0) respawnHuman(p); }
    if (humans.length && !live.length && humans.every(p => p.respawnT <= 0)) { round = { phase: 'over', t: 0 }; snd('gameOver'); window.SFX && SFX.stop(); }
    const boss = match.boss;
    if (boss && boss.ko) {
      round = { phase: 'clear', t: 0 }; snd('stageClear'); window.SFX && SFX.stop();
      for (const p of fighters) if (!p.human && alive(p)) { p.ko = true; p.koT = 1; p.down = 99; p.tumble = true; p.vy = -400; burst(p.x, p.y - 50, '#555', 14, 200); }
      for (const v of vehicles) if (v.team === 'B' && v.hp > 0) destroyVehicle(v);
      net({ type: 'clear' });
    }
    // reforços do helicóptero inimigo a cada tanto no chefe da fase 5
    if (stage.idx === 4 && match.groups.boss && match.groups.boss.on) { match.dropT += dt; if (match.dropT > 22 && fighters.filter(p => p.kind === 'soldier' && alive(p)).length < 2) { match.dropT = 0; spawnDropship(cam.x + 200, 2); } }
  } else if (round.phase === 'clear') {
    if (round.t > 5) {
      if (game.stage >= STAGES.length - 1) { round = { phase: 'win', t: 0 }; snd('stageClear'); window.SFX && SFX.music(0); net({ type: 'win' }); }
      else { game.stage++; startRound(); if (window.broadcastState) broadcastState(); }
    }
  } else if (round.phase === 'over') {
    if (round.t > 4.5) startRound();
  } else if (round.phase === 'win') {
    if (round.t > 12) { mode = 'title'; game.stage = 0; startRound(); if (window.broadcastState) broadcastState(); }
  }
}

// ================== Passo do mundo ==================
function worldStep(dt) {
  clock += dt;
  if (superT > 0) { // aura do especial: o mundo congela, só quem carrega brilha
    superT -= dt;
    const p = superBy;
    if (p && alive(p)) {
      p.anim += dt; p.disp = smooth(p.disp || R.stance, R.block, Math.min(1, dt * 20));
      const S = SC(p); if (Math.random() < 0.6) { const an = Math.random() * 6.283, d = 120 * S; particles.push({ x: p.x + Math.cos(an) * d, y: p.y - 45 * S + Math.sin(an) * d, vx: -Math.cos(an) * d * 2.4, vy: -Math.sin(an) * d * 2.4, life: .4, t: 0, fire: true, size: 3 * S }); }
      if (superT <= 0) { startMove(p, 'special'); snd('special'); shake = 0.25; burst(p.x, p.y - 50 * SC(p), '#FFE45C', 30, 520); }
    } else superT = 0;
    return;
  }
  stepWeather(dt);
  if (mode === 'play') stepMatch(dt);
  for (const p of fighters) if (p.ai) aiThink(p, dt);
  for (const p of fighters) step(p, dt);
  stepVehicles(dt);
  stepItems(dt);
  // corpos de times diferentes não se atravessam
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const a = fighters[i], b = fighters[j];
    if (a.team === b.team || !alive(a) || !alive(b) || a.veh || b.veh || a.down > 0 || b.down > 0 || a.climb || b.climb) continue;
    const da = dims(a), db = dims(b), w = (da.w + db.w) / 2, dx = b.x - a.x;
    if (Math.abs(dx) < w && a.y - da.h < b.y && b.y - db.h < a.y) {
      const push = (w - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x -= push; b.x += push;
    }
  }
  // no chão, sempre de frente para o adversário mais perto (estilo jogo de luta)
  if (round.phase !== 'ko') for (const p of fighters) {
    if (p.atk || !canAct(p) || !p.onGround || p.dashT > 0 || p.veh) continue;
    const o = nearestEnemy(p, 900 * SCL()); if (o && Math.abs(o.x - p.x) > 4) p.facing = o.x > p.x ? 1 : -1;
  }
  // inimigos derrubados somem; trava de avanço e câmera
  for (const p of fighters) {
    if (p.ko && !p.human) { if (p.koT > 1.6) p.fade -= dt * 1.4; if (p.fade <= 0) p.out = true; }
    if (!p.human && p.ai && match.lockGroup && p.ai.group === match.lockGroup && p.x > match.lockR && !p.veh) p.x = match.lockR; // quem segura a trava não foge para a frente
    if (p.human && game.type === 'campaign' && mode === 'play' && p.x > match.lockR) { p.x = match.lockR; if (p.vx > 0) p.vx = 0; if (p.veh) { p.veh.x = Math.min(p.veh.x, match.lockR); p.veh.vx = Math.min(0, p.veh.vx); } }
  }
  fighters = fighters.filter(p => !p.out || p.human);
  updateCamera(dt);
}

// ================== Câmera ==================
function camTarget() {
  if (stage.fixed) return { x: W / 2, y: H / 2, z: 1 };
  let pts = fighters.filter(p => p.human && !p.out);
  if (!pts.length) pts = fighters.filter(p => alive(p));
  if (mode === 'title') pts = fighters.filter(p => !p.out);
  const sc = SCL();
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { const x = p.veh ? p.veh.x : p.x, y = p.veh ? p.veh.y : p.y; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y - 130 * sc); maxY = Math.max(maxY, y); }
  if (!pts.length) { minX = maxX = STAGES[stage.idx] ? STAGES[stage.idx].start : W / 2; minY = maxY = stage.h - 300; }
  const zMin = stage.vs ? 0.5 : 0.55, zMax = 1;
  let z = Math.max(zMin, Math.min(zMax, Math.min(W / (maxX - minX + 760 * sc / 1.5), H / (maxY - minY + 520 * sc / 1.5))));
  let x = (minX + maxX) / 2, y = (minY + maxY) / 2 - 60 * sc / 1.5; // um pouco de folga em cima para o placar
  const hw = W / 2 / z, hh = H / 2 / z, bx0 = stage.x0, bx1 = Math.min(stage.x1, mode === 'play' && game.type === 'campaign' && match.lockR < Infinity ? match.lockR + hw * 0.35 : 1e9);
  x = bx1 - bx0 < hw * 2 ? (bx0 + bx1) / 2 : Math.max(bx0 + hw, Math.min(bx1 - hw, x));
  y = stage.h < hh * 2 ? stage.h / 2 : Math.max(hh, Math.min(stage.h - hh, y));
  return { x, y, z };
}
function snapCamera() { const t = camTarget(); cam.x = t.x; cam.y = t.y; cam.z = t.z; }
function updateCamera(dt) {
  const t = camTarget(), k = Math.min(1, dt * 3.2);
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k; cam.z += (t.z - cam.z) * Math.min(1, dt * 1.6);
  // jogadores muito longe uns dos outros ficam presos na borda da tela
  if (!stage.fixed && mode === 'play') {
    const hw = W / 2 / cam.z - 30 * SCL();
    for (const p of fighters) if (p.human && !p.veh && alive(p)) { const lo = cam.x - hw, hi = cam.x + hw; if (p.x < lo - 200) p.x = lo; else if (p.x > hi + 200) p.x = hi; }
  }
}

// ================== Desenho do cenário ==================
// Camadas de fundo pré-desenhadas (prédios, montanhas, dunas), com movimento em parallax
const BG = {};
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function layerCanvas(key, w, h, draw) {
  if (BG[key]) return BG[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return (BG[key] = c);
}
function skyline(g, w, h, r, o) { // prédios: retângulos com janelas acesas; ruína = topo quebrado
  let x = -20;
  while (x < w) {
    const bw = o.minW + r() * (o.maxW - o.minW), bh = o.minH + r() * (o.maxH - o.minH), top = h - bh;
    g.fillStyle = o.color; g.beginPath();
    if (o.ruined) {
      g.moveTo(x, h); g.lineTo(x, top + r() * 30);
      const n = 3 + Math.floor(r() * 4); for (let i = 1; i <= n; i++) g.lineTo(x + bw * i / n, top + r() * bh * 0.35);
      g.lineTo(x + bw, h);
    } else {
      g.moveTo(x, h); g.lineTo(x, top); g.lineTo(x + bw, top); g.lineTo(x + bw, h);
      if (r() < 0.3) { g.fillRect(x + bw * 0.4, top - 30, 4, 30); } // antena
    }
    g.closePath(); g.fill();
    if (o.win) {
      for (let yy = top + 14; yy < h - 10; yy += o.wy) for (let xx = x + 8; xx < x + bw - 10; xx += o.wx) {
        if (r() < o.wd) { g.fillStyle = o.win[Math.floor(r() * o.win.length)]; g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(xx, yy, o.ww, o.wh); g.globalAlpha = 1; }
      }
    }
    x += bw + (o.gap || 0) * r();
  }
}
function hills(g, w, h, r, color, amp, base, freq) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
  const p1 = r() * 6, p2 = r() * 6;
  for (let x = 0; x <= w; x += 8) g.lineTo(x, h - base - amp * (0.6 * Math.sin(x / w * Math.PI * 2 * freq + p1) + 0.4 * Math.sin(x / w * Math.PI * 2 * freq * 2.3 + p2)));
  g.lineTo(w, h); g.closePath(); g.fill();
}
function drawLayer(c, f, yBase, scaleY = 1) { // repete a camada na horizontal conforme a câmera anda
  const ox = -((cam.x * f) % c.width + c.width) % c.width, y = yBase - (cam.y - (stage.h - H / 2)) * f * 0.35 * scaleY;
  for (let x = ox - c.width; x < W; x += c.width) ctx.drawImage(c, x, y);
}
function drawSky(stops) { const g = ctx.createLinearGradient(0, 0, 0, H); stops.forEach(([k, c]) => g.addColorStop(k, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function glowDisc(x, y, r, c, glow) {
  const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * glow); g.addColorStop(0, c); g.addColorStop(0.25, c + '55'); g.addColorStop(1, c + '00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * glow, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}
function drawClouds(seed, color, y0, n, speed, alpha) {
  const r = rng(seed); ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const w = 260 + r() * 420, x = ((r() * (W + 800) + clock * speed * (0.6 + r() * 0.8) - cam.x * 0.05) % (W + 800) + W + 800) % (W + 800) - 400, y = y0 + r() * 140;
    ctx.beginPath(); for (let j = 0; j < 5; j++) ctx.ellipse(x + j * w / 5, y + Math.sin(j * 1.7) * 14, w / 4, 30 + r() * 26, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawBackground() {
  const th = stage.theme;
  if (th === 'wall') return;
  if (th === 'ruins') {
    drawSky([[0, '#1E0B10'], [0.35, '#5A1E22'], [0.62, '#B4532F'], [0.8, '#E59055'], [1, '#F2B672']]);
    glowDisc(W * 0.7, H * 0.26, 62, '#FFE6B0', 4.5);
    ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#FFE6B0'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(W * 0.7, H * 0.26); const a = 1.2 + i * 0.32 + Math.sin(clock * 0.2 + i) * 0.03; ctx.lineTo(W * 0.7 + Math.cos(a) * 2000, H * 0.26 + Math.sin(a) * 2000); ctx.lineTo(W * 0.7 + Math.cos(a + 0.08) * 2000, H * 0.26 + Math.sin(a + 0.08) * 2000); ctx.fill(); } ctx.restore();
    drawLayer(layerCanvas('r1', 2200, 520, (g, w, h) => skyline(g, w, h, rng(11), { color: '#7A3330', minW: 90, maxW: 200, minH: 180, maxH: 420, ruined: true, win: ['#FFB070'], wd: 0.05, wx: 22, wy: 30, ww: 6, wh: 8 })), 0.12, H - 600);
    drawLayer(layerCanvas('r2', 2400, 560, (g, w, h) => skyline(g, w, h, rng(23), { color: '#4A1C1E', minW: 120, maxW: 260, minH: 220, maxH: 480, ruined: true, win: ['#FF9A50', '#FFC070'], wd: 0.07, wx: 26, wy: 34, ww: 7, wh: 10, gap: 40 })), 0.28, H - 560);
    drawLayer(layerCanvas('r3', 2600, 420, (g, w, h) => { skyline(g, w, h, rng(37), { color: '#2A1012', minW: 160, maxW: 320, minH: 140, maxH: 360, ruined: true, gap: 120 }); }), 0.5, H - 400);
    const hz = ctx.createLinearGradient(0, H * 0.55, 0, H); hz.addColorStop(0, 'rgba(255,140,80,0)'); hz.addColorStop(1, 'rgba(255,120,60,0.18)'); ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
  } else if (th === 'night') {
    drawSky([[0, '#03060F'], [0.5, '#0A1630'], [1, '#1B3260']]);
    starfield(77, 0.6); glowDisc(W * 0.18, H * 0.16, 34, '#E8F0FF', 3.5);
    drawClouds(5, '#0E1A33', 40, 6, 12, 0.7);
    drawLayer(layerCanvas('n1', 2400, 620, (g, w, h) => skyline(g, w, h, rng(3), { color: '#0D1A38', minW: 80, maxW: 180, minH: 260, maxH: 560, win: ['#FFD27A', '#7FB8FF', '#FFE9B0'], wd: 0.22, wx: 16, wy: 22, ww: 6, wh: 9 })), 0.1, H - 640);
    drawLayer(layerCanvas('n2', 2600, 660, (g, w, h) => skyline(g, w, h, rng(9), { color: '#081227', minW: 120, maxW: 240, minH: 300, maxH: 620, win: ['#FFC870', '#9FD4FF'], wd: 0.3, wx: 20, wy: 26, ww: 8, wh: 11, gap: 30 })), 0.25, H - 620);
  } else if (th === 'storm') {
    drawSky([[0, '#05070D'], [0.5, '#101827'], [1, '#22304A']]);
    drawClouds(41, '#1A2233', 0, 9, 40 + weather.wind * 0.05, 0.95); drawClouds(43, '#2A3448', 90, 7, 70 + weather.wind * 0.08, 0.7);
    drawLayer(layerCanvas('s1', 2400, 420, (g, w, h) => { const r = rng(51); g.fillStyle = '#0E1420'; let x = 0; while (x < w) { const bw = 120 + r() * 140, bh = 100 + r() * 160; g.beginPath(); g.moveTo(x, h); g.lineTo(x, h - bh); g.lineTo(x + bw / 2, h - bh - 60 - r() * 40); g.lineTo(x + bw, h - bh); g.lineTo(x + bw, h); g.fill(); if (r() < 0.6) { g.fillStyle = '#FFB75A'; g.globalAlpha = 0.6; g.fillRect(x + bw * 0.3, h - bh + 30, 10, 14); g.globalAlpha = 1; g.fillStyle = '#0E1420'; } x += bw + 20; } }), 0.2, H - 420);
  } else if (th === 'desert') {
    drawSky([[0, '#2A1838'], [0.4, '#7E3A4E'], [0.7, '#D9824F'], [1, '#F4C27A']]);
    glowDisc(W * 0.3, H * 0.5, 70, '#FFD9A0', 4);
    drawLayer(layerCanvas('d1', 2400, 400, (g, w, h) => { const r = rng(61); g.fillStyle = '#8C4A44'; let x = 0; while (x < w) { const bw = 200 + r() * 300, bh = 80 + r() * 140; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 30, h - bh); g.lineTo(x + bw - 30, h - bh); g.lineTo(x + bw, h); g.fill(); x += bw + 100 + r() * 300; } }), 0.1, H - 470);
    drawLayer(layerCanvas('d2', 2600, 300, (g, w, h) => hills(g, w, h, rng(63), '#B9693F', 50, 80, 3)), 0.25, H - 330);
    drawLayer(layerCanvas('d3', 2800, 260, (g, w, h) => { hills(g, w, h, rng(65), '#CF8A4F', 40, 50, 4); g.fillStyle = '#6A3A2A'; const r = rng(66); for (let i = 0; i < 5; i++) { const x = r() * w; g.fillRect(x, h - 150, 8, 100); g.fillRect(x - 30, h - 160, 68, 14); } }), 0.45, H - 260);
  } else if (th === 'tower') {
    drawSky([[0, '#06030C'], [0.45, '#1A0E2E'], [1, '#3A2252']]);
    starfield(91, 0.3); glowDisc(W * 0.78, H * 0.14, 30, '#E9D8FF', 3);
    drawClouds(81, '#1C1230', 10, 8, 30 + weather.wind * 0.05, 0.9);
    // a cidade lá embaixo
    const lowY = H - 160 - (cam.y - (stage.h - H / 2)) * 0.15;
    drawLayer(layerCanvas('t1', 2400, 500, (g, w, h) => skyline(g, w, h, rng(17), { color: '#140C22', minW: 60, maxW: 140, minH: 120, maxH: 420, win: ['#FFD27A', '#C9A0FF', '#7FB8FF'], wd: 0.3, wx: 12, wy: 16, ww: 5, wh: 6 })), 0.08, lowY);
    drawClouds(83, '#2A1C40', H - 260, 6, 50, 0.55);
  }
  // clarão do raio no céu
  if (weather.bgFlash > 0) {
    ctx.save(); ctx.globalAlpha = weather.bgFlash * 0.55; ctx.fillStyle = '#CFE0FF'; ctx.fillRect(0, 0, W, H);
    if (weather.bgBolt && weather.bgFlash > 0.5) { const r = rng(weather.bgBolt.seed | 0); ctx.globalAlpha = weather.bgFlash; ctx.strokeStyle = '#EEF4FF'; ctx.lineWidth = 3; ctx.shadowColor = '#9FD4FF'; ctx.shadowBlur = 20; ctx.beginPath(); let x = weather.bgBolt.x, y = 0; ctx.moveTo(x, y); while (y < H * 0.55) { x += (r() - .5) * 60; y += 20 + r() * 30; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
  }
}
function starfield(seed, a) { const r = rng(seed); ctx.save(); ctx.fillStyle = '#fff'; for (let i = 0; i < 120; i++) { ctx.globalAlpha = a * (0.3 + r() * 0.7) * (0.7 + 0.3 * Math.sin(clock * 2 + i)); ctx.fillRect(r() * W, r() * H * 0.55, 1.6, 1.6); } ctx.restore(); }

// ---------- chão, telhados, escadas (no mundo) ----------
const LOOK = {
  dirt: { fill: ['#3B1E18', '#1A0C0A'], edge: '#8A4A30' }, slab: { fill: ['#5A4A44', '#2E2420'], edge: '#B08A70' }, wall: { fill: ['#6A4A3A', '#3A2620'], edge: '#B07A5A' },
  ruinbld: { fill: ['#4A2A26', '#22110F'], edge: '#A0603E' }, street: { fill: ['#1C2230', '#0B0E16'], edge: '#5A6A8A' }, bwall: { fill: ['#3A3550', '#221E33'], edge: '#6A6490' },
  floor: { fill: ['#7A5034', '#4A2E1C'], edge: '#E0A060' }, roof: { fill: ['#3A4256', '#1E2230'], edge: '#8090B0' }, bldg: { fill: ['#1E2740', '#0E1426'], edge: '#5A6A90' },
  bldg2: { fill: ['#2A1E38', '#140E20'], edge: '#7A6090' }, tank: { fill: ['#4A5260', '#262A33'], edge: '#9AA4B4' }, crate: { fill: ['#8A5A30', '#5A3A1C'], edge: '#E0A060' },
  chimney: { fill: ['#6A3A30', '#3A1E18'], edge: '#B0705A' }, roofslab: { fill: ['#2A3040', '#141824'], edge: '#7A88A8' }, metal: { fill: ['#5A6270', '#2A3038'], edge: '#C0CADA' },
  sand: { fill: ['#D59A5A', '#8A5530'], edge: '#F6D29A' }, concrete: { fill: ['#8A8078', '#5A524C'], edge: '#D0C4B8' }, barrack: { fill: ['#6A6A4A', '#3A3A28'], edge: '#B0B080' },
};
function drawShapes() {
  const sc = SCL();
  for (const r of stage.shapes) {
    if (r.kind === 'climb') { drawClimb(r); continue; }
    if (r.kind === 'ramp') { drawRamp(r); continue; }
    const L = LOOK[r.look] || LOOK.slab, h = Math.max(r.h, 6);
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + Math.min(h, 220)); g.addColorStop(0, L.fill[0]); g.addColorStop(1, L.fill[1]);
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, h);
    if (r.look === 'crate') { ctx.strokeStyle = L.edge; ctx.globalAlpha = 0.5; ctx.lineWidth = 3; ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, h - 8); ctx.beginPath(); ctx.moveTo(r.x + 4, r.y + 4); ctx.lineTo(r.x + r.w - 4, r.y + h - 4); ctx.moveTo(r.x + r.w - 4, r.y + 4); ctx.lineTo(r.x + 4, r.y + h - 4); ctx.stroke(); ctx.globalAlpha = 1; }
    if (r.look === 'bldg' || r.look === 'bldg2') drawWindows(r);
    if (r.look === 'tank') { ctx.fillStyle = L.fill[1]; for (let i = 0; i < 3; i++) ctx.fillRect(r.x + 10 + i * (r.w - 26) / 2, r.y + h, 6, 40); ctx.strokeStyle = L.edge; ctx.globalAlpha = 0.4; ctx.lineWidth = 2; for (let y = r.y + 20; y < r.y + h; y += 24) { ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (r.look === 'dirt' || r.look === 'sand' || r.look === 'street') { const rr = rng(r.x | 0); ctx.fillStyle = L.edge; ctx.globalAlpha = 0.25; for (let i = 0; i < r.w / 18; i++) ctx.fillRect(r.x + rr() * r.w, r.y + 8 + rr() * 60, 3 + rr() * 5, 2); ctx.globalAlpha = 1; }
    if (r.look === 'street') { ctx.fillStyle = '#E8D27A'; ctx.globalAlpha = 0.5; for (let x = r.x + 40; x < r.x + r.w; x += 160) ctx.fillRect(x, r.y + 70, 80, 6); ctx.globalAlpha = 1; }
    // borda de cima iluminada (com brilho de chuva quando molhado)
    ctx.strokeStyle = L.edge; ctx.lineWidth = 3; ctx.shadowColor = L.edge; ctx.shadowBlur = weather.rain > 0.3 ? 10 : 4;
    ctx.beginPath(); ctx.moveTo(r.x, r.y + 1.5); ctx.lineTo(r.x + r.w, r.y + 1.5); ctx.stroke(); ctx.shadowBlur = 0;
  }
  for (const hl of weather.holes) { // bordas queimadas do buraco do raio
    ctx.save(); const k = Math.max(0, 1 - hl.t / 8);
    ctx.fillStyle = '#0A0A0A'; ctx.fillRect(hl.x - hl.w / 2 - 14, hl.y, 14, Math.min(hl.h, 40)); ctx.fillRect(hl.x + hl.w / 2, hl.y, 14, Math.min(hl.h, 40));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,40,${0.6 * k})`; ctx.shadowColor = '#FF7A2A'; ctx.shadowBlur = 16;
    ctx.fillRect(hl.x - hl.w / 2 - 6, hl.y, 6, 6); ctx.fillRect(hl.x + hl.w / 2, hl.y, 6, 6); ctx.restore();
  }
}
function drawWindows(r) {
  const rr = rng((r.x * 7 + r.y) | 0), cols = Math.floor((r.w - 40) / 70), rows = Math.floor(Math.min(r.h, 1400) / 110);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const lit = rr() < 0.45, x = r.x + 30 + i * 70, y = r.y + 40 + j * 110;
    ctx.fillStyle = lit ? (r.win || '#FFD27A') : '#0A0F1C'; ctx.globalAlpha = lit ? 0.75 : 0.9; ctx.fillRect(x, y, 34, 50);
  }
  ctx.globalAlpha = 1;
}
function drawRamp(r) {
  const L = LOOK[r.look === 'stairs' ? 'floor' : r.look === 'dune' ? 'sand' : 'roofslab'], y0 = rampY(r, r.x), y1 = rampY(r, r.x + r.w);
  ctx.save();
  if (r.look === 'stairs') { // degraus e corrimão
    const n = 12; ctx.fillStyle = '#4A2E1C'; ctx.beginPath(); ctx.moveTo(r.x, y0);
    for (let i = 0; i < n; i++) { const xa = r.x + r.w * i / n, xb = r.x + r.w * (i + 1) / n, ya = rampY(r, xa), yb = rampY(r, xb); ctx.lineTo(xa, Math.min(ya, yb)); ctx.lineTo(xb, Math.min(ya, yb)); }
    ctx.lineTo(r.x + r.w, y1 + 16); ctx.lineTo(r.x, y0 + 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#E0A060'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(224,160,96,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(r.x, y0 - 70); ctx.lineTo(r.x + r.w, y1 - 70); ctx.stroke();
    for (let i = 0; i <= 6; i++) { const x = r.x + r.w * i / 6; ctx.beginPath(); ctx.moveTo(x, rampY(r, x)); ctx.lineTo(x, rampY(r, x) - 70); ctx.lineWidth = 1.5; ctx.stroke(); }
  } else {
    const bottom = Math.max(y0, y1) + (r.look === 'dune' ? 200 : 26);
    const g = ctx.createLinearGradient(0, Math.min(y0, y1), 0, bottom); g.addColorStop(0, L.fill[0]); g.addColorStop(1, L.fill[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(r.x, y0); ctx.lineTo(r.x + r.w, y1); ctx.lineTo(r.x + r.w, bottom); ctx.lineTo(r.x, bottom); ctx.closePath(); ctx.fill();
    if (r.look === 'tiles') { ctx.strokeStyle = 'rgba(160,90,70,0.55)'; ctx.lineWidth = 2; for (let k = 6; k < 26; k += 7) { ctx.beginPath(); ctx.moveTo(r.x, y0 + k); ctx.lineTo(r.x + r.w, y1 + k); ctx.stroke(); } }
    ctx.strokeStyle = r.look === 'tiles' ? '#C0806A' : L.edge; ctx.lineWidth = 3; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = weather.rain > 0.3 ? 10 : 4;
    ctx.beginPath(); ctx.moveTo(r.x, y0); ctx.lineTo(r.x + r.w, y1); ctx.stroke();
  }
  ctx.restore();
}
function drawClimb(r) {
  ctx.save(); ctx.lineCap = 'round';
  if (stage.wall) { // na parede: some na luta, a não ser que esteja marcada para aparecer
    ctx.restore(); return;
  }
  const col = r.look === 'antenna' ? '#C0CADA' : r.look === 'ruin' ? '#B07A5A' : r.look === 'scaffold' ? '#E0B050' : '#9AA4B4';
  ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.shadowColor = col; ctx.shadowBlur = 6;
  if (r.look === 'ruin') { // parede quebrada com tijolos para segurar
    ctx.fillStyle = '#3A1E1A'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.lineWidth = 3;
    for (let y = r.y + 20; y < r.y + r.h; y += 38) { ctx.beginPath(); ctx.moveTo(r.x + 8, y); ctx.lineTo(r.x + r.w - 8, y + 6); ctx.stroke(); }
  } else if (r.look === 'antenna' || r.look === 'scaffold') { // treliça
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.moveTo(r.x + r.w, r.y); ctx.lineTo(r.x + r.w, r.y + r.h);
    for (let y = r.y; y < r.y + r.h; y += 40) { ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y + 40); ctx.moveTo(r.x + r.w, y); ctx.lineTo(r.x, y + 40); }
    ctx.lineWidth = 2.5; ctx.stroke();
  } else { // escada de mão / de incêndio
    ctx.beginPath(); ctx.moveTo(r.x + 4, r.y); ctx.lineTo(r.x + 4, r.y + r.h); ctx.moveTo(r.x + r.w - 4, r.y); ctx.lineTo(r.x + r.w - 4, r.y + r.h); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath(); for (let y = r.y + 16; y < r.y + r.h; y += 28) { ctx.moveTo(r.x + 4, y); ctx.lineTo(r.x + r.w - 4, y); } ctx.stroke();
  }
  ctx.restore();
}
function drawDecor(front) {
  const sc = SCL();
  for (const d of stage.decor) {
    if (d.type === 'house' && !front) { // corpo das casas da fase 3 (só visual: dentro é o vão)
      ctx.fillStyle = '#121826'; ctx.fillRect(d.x + 20, d.y, d.w - 40, stage.h - d.y);
      const rr = rng(d.x | 0); for (let i = 0; i < d.w / 120; i++) for (let j = 0; j < 3; j++) { if (rr() < 0.35) { ctx.fillStyle = '#FFB75A'; ctx.globalAlpha = 0.7; ctx.fillRect(d.x + 50 + i * 120, d.y + 60 + j * 120, 30, 44); ctx.globalAlpha = 1; } }
    }
    if (d.type === 'tower' && !front) { // corpo do arranha-céu (fase 5)
      const g = ctx.createLinearGradient(0, d.y, 0, stage.h); g.addColorStop(0, '#1A1228'); g.addColorStop(1, '#0A0612'); ctx.fillStyle = g; ctx.fillRect(d.x + 10, d.y, d.w - 20, stage.h - d.y + 200);
      ctx.fillStyle = '#C9A0FF'; ctx.globalAlpha = 0.25; for (let x = d.x + 40; x < d.x + d.w - 40; x += 60) ctx.fillRect(x, d.y + 30, 3, stage.h - d.y); ctx.globalAlpha = 1;
    }
    if (d.type === 'helipad' && !front) { ctx.save(); ctx.strokeStyle = '#FFE45C'; ctx.lineWidth = 4; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(d.x + d.w / 2, d.y - 3, d.w / 2, 8, 0, 0, 7); ctx.stroke(); ctx.font = `900 22px ${FONT}`; ctx.fillStyle = '#FFE45C'; ctx.textAlign = 'center'; ctx.fillText('H', d.x + d.w / 2, d.y - 10); ctx.restore(); }
    if (d.type === 'fire' && front) drawFire(d.x, d.y, 1.3);
    if (d.type === 'car' && !front) drawCar(d.x, d.y, d.flip);
    if (d.type === 'lamp' && !front) { ctx.save(); ctx.strokeStyle = '#3A4560'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 300); ctx.lineTo(d.x + 50, d.y - 300); ctx.stroke(); const g = ctx.createRadialGradient(d.x + 50, d.y - 290, 5, d.x + 50, d.y - 150, 220); g.addColorStop(0, 'rgba(255,220,150,0.5)'); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(d.x + 50, d.y - 295); ctx.lineTo(d.x - 80, d.y); ctx.lineTo(d.x + 180, d.y); ctx.fill(); ctx.restore(); }
    if (d.type === 'neon' && !front) { ctx.save(); ctx.font = `900 64px ${FONT}`; ctx.fillStyle = '#FF5FA2'; ctx.shadowColor = '#FF5FA2'; ctx.shadowBlur = 24; ctx.globalAlpha = Math.sin(clock * 3) > -0.8 ? 0.9 : 0.3; ctx.fillText(d.text, d.x, d.y); ctx.restore(); }
    if (d.type === 'cactus' && !front) { ctx.save(); ctx.strokeStyle = '#3A5A30'; ctx.lineCap = 'round'; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 120); ctx.moveTo(d.x, d.y - 60); ctx.lineTo(d.x - 30, d.y - 60); ctx.lineTo(d.x - 30, d.y - 95); ctx.moveTo(d.x, d.y - 75); ctx.lineTo(d.x + 26, d.y - 75); ctx.lineTo(d.x + 26, d.y - 105); ctx.stroke(); ctx.restore(); }
    if (d.type === 'flag' && !front) { ctx.save(); ctx.strokeStyle = '#ccc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 160); ctx.stroke(); ctx.fillStyle = '#9DFF5C'; ctx.beginPath(); ctx.moveTo(d.x, d.y - 160); const wv = Math.sign(weather.wind || -1); for (let i = 0; i <= 6; i++) ctx.lineTo(d.x + wv * i * 14, d.y - 160 + Math.sin(clock * 8 + i) * 4); for (let i = 6; i >= 0; i--) ctx.lineTo(d.x + wv * i * 14, d.y - 120 + Math.sin(clock * 8 + i) * 4); ctx.fill(); ctx.restore(); }
    if (d.type === 'barrel' && !front) { ctx.fillStyle = '#8A3A2A'; ctx.fillRect(d.x - 20, d.y - 56, 40, 56); ctx.fillStyle = '#E0A060'; ctx.fillRect(d.x - 20, d.y - 44, 40, 4); ctx.fillRect(d.x - 20, d.y - 18, 40, 4); }
    if (d.type === 'billboard' && !front) { ctx.save(); ctx.fillStyle = '#1A1E2C'; ctx.fillRect(d.x, d.y + 16, d.w, 120); ctx.font = `900 30px ${FONT}`; ctx.fillStyle = '#59D8FF'; ctx.shadowColor = '#59D8FF'; ctx.shadowBlur = 18; ctx.textAlign = 'center'; ctx.globalAlpha = Math.random() < 0.97 ? 0.9 : 0.2; ctx.fillText('ARENA', d.x + d.w / 2, d.y + 90); ctx.restore(); }
    if (d.type === 'beacon' && front) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const on = Math.sin(clock * 4) > 0; ctx.fillStyle = on ? '#FF3B3B' : '#401010'; ctx.shadowColor = '#FF3B3B'; ctx.shadowBlur = on ? 30 : 0; ctx.beginPath(); ctx.arc(d.x, d.y - 10, 9, 0, 7); ctx.fill(); ctx.restore(); }
  }
}
function drawFire(x, y, s) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const t = clock * 6 + i * 1.3, h = (40 + Math.sin(t) * 12 + i * 4) * s, w = (16 + Math.cos(t * 1.3) * 4) * s, xx = x + (i - 3) * 9 * s + Math.sin(t * 0.7) * 4;
    const g = ctx.createRadialGradient(xx, y - h * 0.3, 2, xx, y - h * 0.3, h); g.addColorStop(0, 'rgba(255,230,120,0.8)'); g.addColorStop(0.4, 'rgba(255,120,40,0.5)'); g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(xx, y - h * 0.4, w, h * 0.6, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (Math.random() < 0.15) particles.push({ x: x + (Math.random() - .5) * 40, y: y - 40, vx: (Math.random() - .5) * 30 + weather.wind * 0.05, vy: -60 - Math.random() * 60, life: 2.5, t: 0, ember: true, size: 1.5 + Math.random() * 1.5 });
}
function drawCar(x, y, flip) {
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = '#16121A'; ctx.beginPath(); ctx.moveTo(-110, -18); ctx.lineTo(-100, -50); ctx.lineTo(-50, -54); ctx.lineTo(-20, -86); ctx.lineTo(50, -86); ctx.lineTo(80, -54); ctx.lineTo(110, -50); ctx.lineTo(112, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0A080C'; ctx.beginPath(); ctx.arc(-62, -18, 22, 0, 7); ctx.arc(66, -18, 22, 0, 7); ctx.fill();
  ctx.restore();
}
// hotel da fase 2: por dentro (paredes, lâmpadas) e a fachada que some quando alguém entra
function drawBuildingInside(b) {
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, '#3A2A2A'); g.addColorStop(1, '#2A1C1A'); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#E0A060'; for (let x = b.x + 30; x < b.x + b.w; x += 60) ctx.fillRect(x, b.y, 18, b.h); ctx.restore();
  const levels = [b.y + b.h, ...b.floors, b.y];
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i + 1], y1 = levels[i];
    for (let x = b.x + 120; x < b.x + b.w - 60; x += 300) { // janelas com a chuva lá fora e lâmpadas
      ctx.fillStyle = '#0B1426'; ctx.fillRect(x, y0 + 60, 90, 110); ctx.strokeStyle = '#6A5040'; ctx.lineWidth = 4; ctx.strokeRect(x, y0 + 60, 90, 110);
      if (weather.flash > 0.2) { ctx.fillStyle = `rgba(200,220,255,${weather.flash * 0.6})`; ctx.fillRect(x, y0 + 60, 90, 110); }
      const lg = ctx.createRadialGradient(x + 200, y0 + 30, 4, x + 200, y0 + 30, 170); lg.addColorStop(0, 'rgba(255,210,140,0.45)'); lg.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = lg; ctx.fillRect(x + 30, y0, 340, y1 - y0); ctx.fillStyle = '#FFE0A0'; ctx.beginPath(); ctx.arc(x + 200, y0 + 30, 7, 0, 7); ctx.fill();
    }
  }
}
function drawBuildingFacade(b) {
  const inside = fighters.some(p => p.human && alive(p) && p.x > b.x && p.x < b.x + b.w && p.y > b.y + 10 && p.y <= b.y + b.h + 2);
  b.fade = (b.fade ?? 1) + ((inside ? 0.06 : 1) - (b.fade ?? 1)) * 0.08;
  if (b.fade < 0.03) return;
  ctx.save(); ctx.globalAlpha = b.fade;
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, '#2C3350'); g.addColorStop(1, '#171B2C'); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  const rr = rng(99);
  for (let y = b.y + 60; y < b.y + b.h - 180; y += 150) for (let x = b.x + 60; x < b.x + b.w - 80; x += 130) { const lit = rr() < 0.55; ctx.fillStyle = lit ? '#FFCF7A' : '#0B1020'; ctx.globalAlpha = b.fade * (lit ? 0.85 : 1); ctx.fillRect(x, y, 60, 80); }
  ctx.globalAlpha = b.fade; ctx.fillStyle = '#05070D'; ctx.fillRect(b.door.x, b.door.y, 110, b.door.h); // porta
  ctx.fillStyle = '#FFCF7A'; ctx.globalAlpha = b.fade * 0.5; ctx.fillRect(b.door.x + 10, b.door.y + 10, 90, b.door.h - 10);
  ctx.globalAlpha = b.fade; ctx.font = `900 54px ${FONT}`; ctx.fillStyle = '#FF5FA2'; ctx.shadowColor = '#FF5FA2'; ctx.shadowBlur = 24; ctx.textAlign = 'center';
  ctx.fillText(b.sign, b.x + b.w / 2, b.y + 50 + (Math.random() < 0.02 ? 2 : 0));
  ctx.shadowBlur = 0; ctx.font = `800 26px ${FONT}`; ctx.fillStyle = '#FFE9B0'; ctx.fillText('ENTRADA ▸', b.door.x + 160, b.door.y + 40);
  ctx.restore();
}
// chuva, poeira, vinheta e clarão (na tela)
function drawWeatherFront() {
  const wt = weather;
  if (wt.rain > 0) {
    ctx.save();
    // não chove dentro do prédio: recorta as áreas internas visíveis
    if (stage.buildings.length) { ctx.beginPath(); ctx.rect(0, 0, W, H); for (const b of stage.buildings) if ((b.fade ?? 1) < 0.5) { const a = toScreen(b.x, b.y), c = toScreen(b.x + b.w, b.y + b.h); ctx.rect(c.x, a.y, a.x - c.x, c.y - a.y); } ctx.clip('evenodd'); }
    ctx.strokeStyle = '#B8D0FF'; ctx.lineWidth = 1.4; const dx = wt.wind * 0.018;
    ctx.beginPath();
    for (const d of wt.drops) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + dx * d.l / 10, d.y + d.l); }
    ctx.globalAlpha = 0.45; ctx.stroke();
    ctx.restore();
    for (const d of wt.drops) { d.y += d.s / 60; d.x += wt.wind * 0.3 / 60 - (cam.x - (wt.lastCx ?? cam.x)) * cam.z * 0.6; if (d.y > H) { d.y = -30; d.x = Math.random() * W; } if (d.x < -40) d.x += W + 80; if (d.x > W + 40) d.x -= W + 80; }
  }
  if (wt.dust > 0) {
    const a = 0.16 + Math.min(0.2, Math.abs(wt.wind) / 5000);
    ctx.save(); ctx.fillStyle = `rgba(214,150,90,${a})`; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(240,200,150,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (const s of wt.streaks) { ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - Math.sign(wt.wind || -1) * s.l, s.y + 2); s.x += wt.wind * s.s / 60 * 1.6; if (s.x < -80) s.x = W + 60; if (s.x > W + 80) s.x = -60; }
    ctx.stroke(); ctx.restore();
  }
  wt.lastCx = cam.x;
  if (wt.flash > 0) { ctx.save(); ctx.globalAlpha = wt.flash * 0.5; ctx.fillStyle = '#EEF4FF'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (stage.theme !== 'wall') { const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
}
function drawBolts() {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const w of weather.warns) { // aviso: o chão pisca e solta faíscas antes do raio cair
    const k = w.t / w.dur, r = (90 - 40 * k) * SCL();
    ctx.globalAlpha = 0.35 + 0.5 * (Math.floor(clock * 14) % 2); ctx.strokeStyle = w.team ? '#FFE45C' : '#BFE4FF'; ctx.lineWidth = 4; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.ellipse(w.x, w.y - 4, r, r * 0.22, 0, 0, 7); ctx.stroke();
    if (Math.random() < 0.5) particles.push({ x: w.x + (Math.random() - .5) * r * 2, y: w.y - 2, vx: 0, vy: -200 - Math.random() * 200, life: .2, t: 0, color: '#EEF4FF' });
  }
  for (const b of weather.bolts) {
    const a = 1 - b.t / 0.35; ctx.globalAlpha = a; ctx.strokeStyle = '#F4F8FF'; ctx.shadowColor = '#9FD4FF'; ctx.shadowBlur = 30;
    const path = (pts, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke(); };
    path(b.main, 7); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; path(b.main, 3); ctx.strokeStyle = '#CFE4FF'; ctx.shadowBlur = 16; for (const br of b.branches) path(br, 2.5);
  }
  ctx.restore();
}
function toScreen(x, y) { return { x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 }; }

// Desenha tudo. index.html cuida da escala da tela (view) e chama esta função.
function renderWorld(edit, view, sk) {
  const vs = view.s, base = (a, e, f) => ctx.setTransform(vs * a, 0, 0, vs * a, view.ox + e * vs, view.oy + f * vs);
  base(1, 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  drawBackground();
  ctx.restore();
  const jx = (Math.random() - .5) * sk, jy = (Math.random() - .5) * sk;
  base(cam.z, W / 2 - cam.x * cam.z + jx, H / 2 - cam.y * cam.z + jy);
  if (calib && stage.wall) drawCalib();
  for (const b of stage.buildings) drawBuildingInside(b);
  drawDecor(false);
  if (stage.wall) arena.shapes.forEach(r => drawShape(r, edit)); else drawShapes();
  if (!edit) drawItems();
  drawVehicles();
  const sp = superT > 0 ? superBy : null;
  fighters.forEach(p => { if (p !== sp) drawStick(p, edit); });
  drawParticles();
  drawDecor(true);
  for (const b of stage.buildings) drawBuildingFacade(b);
  drawBolts();
  drawVehicleHints();
  if (!edit) drawTags();
  if (sp) { // antes do especial: escurece o resto, aura pulsando e raios em volta de quem vai atacar
    const k = 1 - superT / CHARGE, S = SC(sp), cx = sp.x, cy = sp.y - 45 * S, col = sp.color;
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.55 * Math.min(1, k * 3)})`; ctx.fillRect(cam.x - W / cam.z, cam.y - H / cam.z, W * 2 / cam.z, H * 2 / cam.z);
    const rad = (60 + 50 * k) * S, g = ctx.createRadialGradient(cx, cy, 5, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.35 * Math.sin(clock * 40); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = '#FFF6B0'; ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 16; ctx.lineWidth = 2.5 * S;
    for (let b = 0; b < 4; b++) {
      let an = Math.random() * 6.283, x = cx + Math.cos(an) * 18 * S, y = cy + Math.sin(an) * 18 * S; ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) { an += (Math.random() - .5) * 1.2; x += Math.cos(an) * 16 * S; y += Math.sin(an) * 16 * S; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    drawStick(sp, edit);
  }
  base(1, 0, 0);
  drawWeatherFront();
  if (sp) { const k = 1 - superT / CHARGE; ctx.save(); ctx.font = `900 italic ${70 + k * 30}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = sp.color; ctx.shadowColor = sp.color; ctx.shadowBlur = 30; ctx.globalAlpha = Math.min(1, k * 4); ctx.fillText('ESPECIAL!', W / 2, H * 0.3); ctx.restore(); }
}

// ================== Textos da partida (contagem, fase, chefe, vitória) ==================
function bigText(text, y, size, color, alpha = 1, italic = true) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.font = `900 ${italic ? 'italic ' : ''}${size}px ${FONT}`; ctx.textAlign = 'center';
  ctx.lineWidth = size / 9; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(text, W / 2, y);
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 30; ctx.fillText(text, W / 2, y); ctx.restore();
}
function drawMatchHUD() {
  if (mode !== 'play') return;
  const ph = round.phase;
  if (ph === 'count') { const n = 3 - Math.floor(round.t); bigText(n > 0 ? String(n) : 'LUTA!', H / 2 + 40, 150, '#fff', 1, false); }
  if (game.type === 'campaign') {
    if (ph === 'intro' || (ph === 'fight' && round.t < 0.6)) {
      const k = ph === 'intro' ? Math.min(1, round.t * 2) : 1 - round.t / 0.6;
      bigText(`FASE ${game.stage + 1}`, H * 0.36, 48, '#FFE45C', k);
      bigText(stage.name.toUpperCase(), H * 0.47, 96, '#fff', k);
      ctx.save(); ctx.globalAlpha = k; ctx.font = `700 26px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#E8ECF4'; ctx.fillText(stage.sub, W / 2, H * 0.55); ctx.restore();
    }
    if (ph === 'fight' && match.bossShow > 0) bigText(match.bossName, H * 0.42, 90, match.boss ? match.boss.accent : '#fff', Math.min(1, match.bossShow));
    if (ph === 'fight' && match.goT > 0 && Math.floor(clock * 3) % 2) bigText('SIGA ➜', H * 0.5, 70, '#FFE45C', 1);
    const boss = match.boss;
    if (boss && match.groups.boss && match.groups.boss.on && !boss.ko) { // barra do chefe embaixo
      const bw = 760, x = W / 2 - bw / 2, y = H - 64, v = boss.veh;
      ctx.save(); ctx.font = `900 22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = boss.accent; ctx.shadowColor = boss.accent; ctx.shadowBlur = 12;
      ctx.fillText(v ? `${boss.name} · ${v.label.toUpperCase()}` : boss.name, W / 2, y - 10);
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y, bw, 16);
      const k = v ? v.hp / v.hpMax : boss.hp / boss.hpMax; ctx.fillStyle = v ? '#C0CADA' : boss.accent; ctx.fillRect(x, y, bw * Math.max(0, k), 16);
      ctx.strokeStyle = boss.accent; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, 16); ctx.restore();
    }
    ctx.save(); ctx.font = `800 20px ${FONT}`; ctx.fillStyle = '#FF7A8A'; ctx.textAlign = 'left'; ctx.fillText(`♥ ${match.lives}`, 24, H - 24);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(`Fase ${game.stage + 1}/5 · ${stage.name}`, 80, H - 24); ctx.restore();
    if (ph === 'clear') { bigText('FASE CONCLUÍDA!', H * 0.45, 100, '#9DFF5C'); if (game.stage < STAGES.length - 1) bigText(`Próxima: ${STAGES[game.stage + 1].name}`, H * 0.56, 40, '#fff', Math.min(1, round.t)); }
    if (ph === 'over') { bigText('FIM DE JOGO', H * 0.45, 110, '#FF5A5A'); bigText('A fase vai recomeçar', H * 0.56, 36, '#fff'); }
    if (ph === 'win') {
      bigText('VOCÊS SALVARAM A CIDADE!', H * 0.4, 84, '#FFE45C');
      bigText('Fim da campanha · obrigado por jogar', H * 0.52, 36, '#fff');
      if (Math.random() < 0.3) particles.push({ x: cam.x + (Math.random() - .5) * W / cam.z, y: cam.y - H / 2 / cam.z, vx: (Math.random() - .5) * 100, vy: 100 + Math.random() * 200, life: 4, t: 0, color: PALETTE.f[Math.floor(Math.random() * 8)] });
    }
    if (!fighters.some(p => p.human)) bigText('Escaneie o QR Code para entrar', H * 0.62, 40, '#fff', 0.8 + 0.2 * Math.sin(clock * 3), false);
  } else {
    if (ph === 'ko') {
      const w = round.winner;
      if (w && w.human) bigText(`${tagOf(w)} VENCEU!`, H / 2, 120, w.color); else if (w) bigText('A MÁQUINA VENCEU', H / 2, 100, '#FF5A5A'); else bigText('EMPATE', H / 2, 120, '#fff');
    }
    if (fighters.filter(p => p.human).length < 2 && !(game.bots > 0) && ph !== 'count') bigText('Esperando mais jogadores · escaneie o QR Code', H - 90, 30, '#fff', 0.7, false);
  }
}
// tela de abertura: logo, modos e QR
function drawTitle(players) {
  const t = clock;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H); ctx.restore();
  bigText('PAREDE ARENA', 210, 140, '#FFFFFF');
  ctx.save(); ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#FFE45C'; ctx.fillText('luta de bonecos · quantos jogadores quiserem', W / 2, 262); ctx.restore();
  const opts = [['1', 'CAMPANHA', '5 fases contra a máquina, sozinho ou em grupo'], ['2', 'VERSUS', 'todos contra todos nos cenários'], ['3', 'ARENA DA PAREDE', 'monte a arena na parede de verdade']];
  opts.forEach(([k, a, b], i) => {
    const x = 120, y = 380 + i * 92, sel = (window.titleSel ?? 0) === i;
    ctx.save(); ctx.globalAlpha = sel ? 1 : 0.75; ctx.fillStyle = sel ? 'rgba(255,228,92,0.16)' : 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 20, y - 50, 620, 78);
    ctx.font = `900 40px ${FONT}`; ctx.fillStyle = sel ? '#FFE45C' : '#fff'; ctx.textAlign = 'left'; ctx.fillText(a, x, y);
    ctx.font = `600 20px ${FONT}`; ctx.fillStyle = '#C8D0DC'; ctx.fillText(b, x, y + 24); ctx.restore();
  });
  ctx.save(); ctx.font = `600 20px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.textAlign = 'left';
  ctx.fillText('No celular: menu ≡ › escolha o modo e toque em Começar. No teclado: 1, 2 ou 3 e Enter.', 100, H - 40); ctx.restore();
  // quem já entrou
  players.forEach((p, i) => {
    const x = 880 + (i % 6) * 110, y = 720 + Math.floor(i / 6) * 70;
    ctx.save(); ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(x, y, 22 + Math.sin(t * 4 + i) * 2, 0, 7); ctx.fill();
    if (p.char === 'f') { ctx.beginPath(); ctx.arc(x - 18, y - 14, 9, 0, 7); ctx.fill(); }
    ctx.shadowBlur = 0; ctx.fillStyle = '#111'; ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(p.tag, x, y + 6); ctx.restore();
  });
}

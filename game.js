// ================== Parede Arena · motor do jogo ==================
// Mundo lógico 1600x900. Tudo escala por arena.scale e pelo tamanho de cada boneco (proteína).

const W = 1600, H = 900, MAX_HP = 100;
const COLORS = ['#59D8FF', '#FF7466'];
const LINE = '#EAF2FF';
// Armas escolhidas no controle (mãos, bastão ou arma) e a proteína, que aparece nas plataformas
const ITEM = {
  staff:   { name: 'Bastão',   color: '#FFB347' },
  gun:     { name: 'Arma',     color: '#F4F4F4' },
  protein: { name: 'Proteína', color: '#9DFF5C' },
};
const WEAPONS = ['none', 'staff', 'gun'];
const AMMO = 6, RELOAD = 1.6;           // arma: 6 tiros e recarrega sozinha
const SPECIAL_DMG = MAX_HP / 3;         // especial tira 1/3 do sangue
const ENERGY = 100;                     // barra do especial
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

// Golpes. start/end = janela ativa (s), total = duração, range/hgt em unidades do boneco, yOff = altura do golpe (fração do corpo)
// Dano em pontos de sangue (sangue total = 100): pancada normal tira de 2 a 5.
const MOVES = {
  lp:    { start: .04, end: .12, total: .24, range: 44, yOff: .68, hgt: 24, dmg: 3, kx: 260, ky: 120, stun: .20, dz: 6 },
  lk:    { start: .06, end: .16, total: .34, range: 60, yOff: .42, hgt: 30, dmg: 4, kx: 420, ky: 160, stun: .25, dz: 8 },
  clp:   { start: .04, end: .12, total: .24, range: 46, yOff: .55, hgt: 22, dmg: 2, kx: 200, ky: 0,   stun: .18, dz: 5, crouch: true },
  clk:   { start: .08, end: .20, total: .45, range: 72, yOff: .10, hgt: 22, dmg: 4, kx: 150, ky: 300, stun: .40, dz: 10, kd: true, crouch: true }, // rasteira
  airp:  { start: .04, end: .18, total: .30, range: 46, yOff: .62, hgt: 30, dmg: 3, kx: 300, ky: 150, stun: .25, dz: 7, air: true },
  airk:  { start: .05, end: .30, total: .40, range: 54, yOff: .30, hgt: 42, dmg: 5, kx: 520, ky: 220, stun: .30, dz: 10, air: true },
  staff: { start: .10, end: .22, total: .42, range: 112, yOff: .72, hgt: 64, dmg: 5, kx: 480, ky: 180, stun: .30, dz: 9 },
  shoot: { start: .05, end: .05, total: .26 },
  special: { total: 1.05, hits: [.12, .24, .36, .48, .62, .80], range: 72, yOff: .6, hgt: 70 },
};
const BULLET = { dmg: 4, kx: 320, ky: 120, stun: .28, dz: 8 };
const SPECIAL_HIT = { dmg: SPECIAL_DMG / 6, kx: 120, ky: 60, stun: .35, dz: 0 };
const SPECIAL_LAST = { dmg: SPECIAL_DMG / 6, kx: 900, ky: 600, stun: .5, dz: 0, kd: true };

// ================== Estado ==================
let arena = { shapes: [{ id: 's1', kind: 'platform', x: 200, y: 760, w: 1200, h: 12 }], spawns: [{ x: 500, y: 700 }, { x: 1100, y: 700 }], scale: 1, showPlatforms: true, items: true };
let mode = 'edit', calib = false, lobby = { players: [false, false], url: '' };
const netKeys = [{}, {}], kbKeys = [{}, {}];
const TAP_KEYS = ['up', 'down', 'left', 'right', 'lp', 'lk', 'sp'];
const taps = [{}, {}];
const latch = (i, prev, next) => { for (const n of TAP_KEYS) if (next[n] && !prev[n]) taps[i][n] = true; };
const keysOf = (i) => { const a = netKeys[i], b = kbKeys[i]; return { left: a.left || b.left, right: a.right || b.right, up: a.up || b.up, down: a.down || b.down, blk: a.blk || b.blk }; };
const choices = ['none', 'none']; // arma escolhida no controle de cada jogador
function setChoice(i, w) { if (WEAPONS.includes(w)) choices[i] = w; }
let players = [], particles = [], bullets = [], items = [], round = { phase: 'fight', t: 0, winner: -1 }, clock = 0, hitstop = 0, itemTimer = 6;

// Teclado (teste): P1 A/D andar, W pular, S abaixar, F soco, G chute, R defesa, T especial, 1/2/3 arma
//                  P2 setas, K soco, L chute, I defesa, O especial, 8/9/0 arma
const KB = { KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'up'], KeyS: [0, 'down'], KeyF: [0, 'lp'], KeyG: [0, 'lk'], KeyR: [0, 'blk'], KeyT: [0, 'sp'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'], KeyK: [1, 'lp'], KeyL: [1, 'lk'], KeyI: [1, 'blk'], KeyO: [1, 'sp'] };
const KB_WEAPON = { Digit1: [0, 'none'], Digit2: [0, 'staff'], Digit3: [0, 'gun'], Digit8: [1, 'none'], Digit9: [1, 'staff'], Digit0: [1, 'gun'] };
addEventListener('keydown', e => {
  const w = KB_WEAPON[e.code]; if (w) { setChoice(w[0], w[1]); return; }
  const k = KB[e.code]; if (k) { if (!e.repeat) taps[k[0]][k[1]] = true; kbKeys[k[0]][k[1]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { const k = KB[e.code]; if (k) kbKeys[k[0]][k[1]] = false; });

// ================== Jogadores ==================
function makePlayer(i) {
  const sp = arena.spawns[i] || { x: 400 + i * 800, y: 700 };
  return { i, x: sp.x, y: sp.y, vx: 0, vy: 0, facing: i === 0 ? 1 : -1, onGround: false, jumps: 0, hp: MAX_HP,
    atk: null, cd: 0, stun: 0, anim: 0, flash: 0, inv: 0, crouch: false, dashT: 0, dropT: 0,
    lastL: -9, lastR: -9, lastD: -9, combo: 0, comboT: -9, dz: 0, dizzy: 0, tumble: false, spin: 0, down: 0, rise: 0,
    size: 1, sizeTarget: 1, bigT: 0, weapon: null, block: 0, guard: false, energy: 0, ammo: AMMO, reload: 0 };
}
function startRound() {
  players = [makePlayer(0), makePlayer(1)];
  particles = []; bullets = []; items = []; itemTimer = 5;
  round = { phase: mode === 'play' ? 'count' : 'fight', t: 0, winner: -1 };
}
const SC = (p) => (arena.scale || 1) * p.size;
const dims = (p) => { const S = SC(p); return { S, w: 28 * S, h: 86 * S * (p.crouch ? 0.62 : (p.down > 0 ? 0.25 : 1)) }; };
const canAct = (p) => p.stun <= 0 && !p.tumble && p.down <= 0 && p.rise <= 0 && p.dizzy <= 0;
function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }

// Soco: com bastão bate com o bastão, com arma atira. Chute é sempre chute.
function pickMove(p, btn) {
  if (btn === 'lp' && p.weapon === 'staff') return 'staff';
  if (btn === 'lp' && p.weapon === 'gun') return p.reload > 0 ? null : 'shoot';
  if (!p.onGround) return btn === 'lp' ? 'airp' : 'airk';
  if (p.crouch) return btn === 'lp' ? 'clp' : 'clk';
  return btn;
}

function step(p, dt) {
  const live = mode === 'play' && round.phase === 'fight';
  const k = live ? keysOf(p.i) : {};
  const t = taps[p.i]; if (!live) taps[p.i] = {};
  const tap = (n) => { if (t[n]) { t[n] = false; return true; } return false; };
  const tUp = tap('up'), tDown = tap('down'), tL = tap('left'), tR = tap('right');
  const btns = ['lp', 'lk'].filter(tap), tSp = tap('sp');

  p.stun -= dt; p.flash -= dt; p.inv -= dt; p.anim += dt; p.dashT -= dt; p.dropT -= dt; p.cd -= dt; p.block -= dt;
  // arma escolhida no controle (troca quando não está golpeando)
  const want = choices[p.i] === 'none' ? null : choices[p.i];
  if (want !== p.weapon && !p.atk) { p.weapon = want; if (want === 'gun') { p.ammo = AMMO; p.reload = 0; } }
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) p.ammo = AMMO; }
  if (p.dizzy > 0) p.dizzy -= dt; else p.dz = Math.max(0, p.dz - 8 * dt);
  if (p.down > 0) { p.down -= dt; if (p.down <= 0) p.rise = 0.35; }
  else if (p.rise > 0) { p.rise -= dt; if (p.rise <= 0) p.inv = 0.7; }
  if (p.bigT > 0) { p.bigT -= dt; if (p.bigT <= 0) { p.sizeTarget = 1; burst(p.x, p.y - 40, ITEM.protein.color, 14, 260); } }
  p.size += (p.sizeTarget - p.size) * Math.min(1, dt * 5);

  const sc = arena.scale || 1, S = SC(p), root = Math.sqrt(p.size);
  if (canAct(p)) {
    const dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    p.guard = !!k.blk && !p.atk && p.onGround; // defesa: segura o botão
    p.crouch = p.onGround && !!k.down && (!p.atk || !!MOVES[p.atk.kind].crouch);
    if (p.onGround && !p.atk) {
      if (tL) { if (clock - p.lastL < 0.25) dash(p, -1); p.lastL = clock; }
      if (tR) { if (clock - p.lastR < 0.25) dash(p, 1); p.lastR = clock; }
      if (tDown) { if (clock - p.lastD < 0.3 && standingOnPlatform(p)) { p.dropT = 0.3; p.onGround = false; p.crouch = false; p.y += 2; } p.lastD = clock; }
    }
    const run = 430 * sc * root, acc = (p.onGround ? 5200 : 2600) * sc * root;
    if (p.dashT > 0) { /* mantém o impulso */ }
    else if (p.guard) p.vx *= Math.pow(0.002, dt);
    else if (!p.crouch && (!p.atk || !p.onGround)) {
      if (dir) { p.vx += dir * acc * dt; p.vx = Math.max(-run, Math.min(run, p.vx)); if (!p.atk) p.facing = dir; }
      else if (p.onGround) p.vx *= Math.pow(0.0005, dt);
    } else p.vx *= Math.pow(0.002, dt);
    if (tUp && p.jumps < 2 && (!p.atk || !p.onGround)) { // pulo: analógico para cima
      p.vy = -900 * sc * root; p.jumps++; p.onGround = false; p.crouch = false; p.guard = false;
      burst(p.x, p.y, LINE, 5, 120);
    }
    if (tSp && !p.atk && p.energy >= ENERGY) { // especial: sequência de golpes
      p.energy = 0; p.guard = false; p.crouch = false;
      p.atk = { kind: 'special', t: 0, n: 0 };
      burst(p.x, p.y - 50 * S, '#FFE45C', 26, 380); hitstop = 0.08;
    } else if (!p.atk && p.cd <= 0 && btns.length) {
      const kind = pickMove(p, btns[0]);
      if (kind) {
        p.guard = false;
        p.atk = { kind, t: 0, hit: false, fired: false };
        if (kind === 'airk') { p.vx = p.facing * Math.max(Math.abs(p.vx), 380 * sc * root); p.vy = Math.max(p.vy, 150 * sc * root); }
      }
    }
  } else { p.crouch = false; p.guard = false; if (!(p.atk && p.atk.kind === 'special')) p.atk = null; if (p.onGround && !p.tumble) p.vx *= Math.pow(p.down > 0 ? 0.001 : 0.05, dt); }

  // ataque em andamento
  if (p.atk) {
    const m = MOVES[p.atk.kind]; p.atk.t += dt;
    const { w, h } = dims(p), o = players[1 - p.i];
    if (p.atk.kind === 'special') {
      if (p.atk.t < 0.85) p.vx = p.facing * 300 * sc * root; // avança enquanto bate
      const n = p.atk.n;
      if (n < m.hits.length && p.atk.t >= m.hits[n]) {
        p.atk.n++;
        const hx = p.facing > 0 ? p.x + w * 0.3 : p.x - w * 0.3 - m.range * S, hy = p.y - h * m.yOff - m.hgt * S / 2, od = dims(o);
        if (o && overlap(hx, hy, m.range * S, m.hgt * S, o.x - od.w / 2, o.y - od.h, od.w, od.h)) {
          const last = p.atk.n === m.hits.length;
          hitPlayer(p, o, last ? SPECIAL_LAST : SPECIAL_HIT, p.facing, p.facing > 0 ? hx + m.range * S * 0.6 : hx + m.range * S * 0.4, hy + m.hgt * S / 2, true);
        }
      }
    } else if (p.atk.kind === 'shoot') {
      if (!p.atk.fired && p.atk.t >= m.start) {
        p.atk.fired = true;
        bullets.push({ x: p.x + p.facing * (w * 0.5 + 34 * S), y: p.y - h * 0.68, vx: p.facing * 1500 * sc, owner: p.i, life: 1.6, S });
        p.vx -= p.facing * 120 * sc;
        burst(p.x + p.facing * (w * 0.5 + 34 * S), p.y - h * 0.68, '#fff', 6, 220);
        p.ammo--; if (p.ammo <= 0) p.reload = RELOAD;
      }
    } else if (!p.atk.hit && p.atk.t >= m.start && p.atk.t <= m.end && o) {
      const hx = p.facing > 0 ? p.x + w * 0.3 : p.x - w * 0.3 - m.range * S;
      const hy = p.y - h * m.yOff - m.hgt * S / 2;
      const od = dims(o);
      if (overlap(hx, hy, m.range * S, m.hgt * S, o.x - od.w / 2, o.y - od.h, od.w, od.h)) {
        p.atk.hit = true;
        hitPlayer(p, o, m, p.facing, p.facing > 0 ? hx + m.range * S : hx, hy + m.hgt * S / 2);
      }
    }
    if (p.atk && p.atk.t >= m.total) { p.atk = null; p.cd = 0.05; }
  }

  // física
  if (p.tumble) p.spin += dt * 14 * p.facing * -1;
  const g = 2400 * sc * p.size;
  p.vy += g * dt; if (p.vy > 1700 * sc * root) p.vy = 1700 * sc * root;
  const prevBottom = p.y;
  const { w, h } = dims(p);
  p.x += p.vx * dt;
  for (const r of arena.shapes) if (r.kind === 'block' && overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
    if (p.vx > 0 || p.x < r.x + r.w / 2) p.x = r.x - w / 2 - 0.01; else p.x = r.x + r.w + w / 2 + 0.01;
    p.vx = p.tumble ? -p.vx * 0.4 : 0;
  }
  p.x = Math.max(w / 2, Math.min(W - w / 2, p.x));
  p.y += p.vy * dt; p.onGround = false;
  for (const r of arena.shapes) {
    if (!(p.x + w / 2 > r.x && p.x - w / 2 < r.x + r.w)) continue;
    if (r.kind === 'platform') {
      if (p.dropT <= 0 && p.vy >= 0 && prevBottom <= r.y + 1 && p.y >= r.y) land(p, r.y);
    } else if (overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
      if (p.vy >= 0 && prevBottom <= r.y + 1) land(p, r.y);
      else if (p.vy < 0) { p.y = r.y + r.h + h; p.vy = 0; }
    }
  }
  if (p.y - h > H + 60) { // caiu da parede
    p.hp = Math.max(0, p.hp - 10);
    const sp = arena.spawns[p.i];
    Object.assign(p, { x: sp.x, y: sp.y - 40, vx: 0, vy: 0, inv: 1.2, atk: null, tumble: false, down: 0, rise: 0, dizzy: 0, stun: 0 });
    net({ type: 'hit', slot: p.i, strong: true });
  }
}
function dash(p, dir) { const sc = arena.scale || 1; p.vx = dir * 1100 * sc * Math.sqrt(p.size); p.dashT = 0.18; p.facing = dir; burst(p.x - dir * 20, p.y - 10, LINE, 6, 160); }
function standingOnPlatform(p) { return arena.shapes.some(r => r.kind === 'platform' && Math.abs(r.y - p.y) < 2 && p.x > r.x && p.x < r.x + r.w); }
function land(p, top) {
  if (mode === 'play' && !p.onGround && p.vy > 500) burst(p.x, top, LINE, 4, 90);
  p.y = top; p.vy = 0; p.onGround = true; p.jumps = 0;
  if (p.tumble) { p.tumble = false; p.spin = 0; p.down = 0.9; p.vx *= 0.3; burst(p.x, top, LINE, 10, 200); }
}

const gain = (p, v) => { p.energy = Math.min(ENERGY, p.energy + v); };
function hitPlayer(att, o, m, dir, sx, sy, special) {
  if (o.inv > 0 || o.down > 0 || o.rise > 0) return;
  if (o.atk && o.atk.kind === 'special') return; // quem está no especial não é interrompido
  const sc = arena.scale || 1, power = 1 + (att.size - 1) * 0.25, armor = o.size > 2 ? 0.5 : 1;
  const live = mode === 'play' && round.phase === 'fight';
  if (live && o.guard && canAct(o)) { // defesa: segura 80% do dano (no especial, 75%)
    const blocked = m.dmg * (special ? 0.25 : 0.2) * power * armor;
    o.hp = Math.max(0, o.hp - blocked);
    o.vx = dir * 180 * sc; o.block = 0.18; o.facing = -dir;
    if (!special) { gain(att, 3); gain(o, 4); }
    burst(sx, sy, '#fff', 6, 200); hitstop = 0.03; return;
  }
  const dmg = m.dmg * power * armor;
  o.hp = Math.max(0, o.hp - dmg); o.flash = 0.12;
  if (!special) { gain(att, dmg * 2.5); gain(o, dmg * 1.5); } // barra do especial enche batendo e apanhando
  o.combo = clock - o.comboT < 1.2 ? o.combo + dmg : dmg; o.comboT = clock;
  const kb = sc * Math.sqrt(att.size) / Math.sqrt(o.size);
  let knock = m.kd || (!special && (o.combo >= 13 || (o.dizzy > 0 && dmg >= 4)));
  if (o.dizzy <= 0) o.dz += m.dz;
  o.atk = null; o.guard = false;
  if (knock) {
    o.tumble = true; o.dizzy = 0; o.combo = 0; o.stun = 0;
    o.vx = dir * Math.max(m.kx, 500) * kb; o.vy = -Math.max(m.ky, 520) * kb; o.onGround = false; o.facing = -dir;
  } else if (o.dz >= 50) {
    o.dizzy = 2.6; o.dz = 0; o.stun = 0; o.vx = dir * 200 * kb; o.vy = -150 * kb; o.onGround = false;
  } else {
    o.stun = m.stun; o.vx = dir * m.kx * kb; o.vy = -m.ky * kb; if (m.ky) o.onGround = false;
  }
  const strong = knock || special;
  burst(sx, sy, COLORS[att.i], strong ? 22 : 12, strong ? 480 : 360);
  net({ type: 'hit', slot: o.i, strong });
  hitstop = strong ? 0.09 : 0.04;
}

// ================== Itens ==================
function spawnItem() { // só a proteína aparece nas plataformas; as armas são escolhidas no controle
  const tops = arena.shapes.filter(r => r.w > 60);
  if (!tops.length) return;
  const r = tops[Math.floor(Math.random() * tops.length)];
  items.push({ type: 'protein', x: r.x + 30 + Math.random() * (r.w - 60), y: Math.max(20, r.y - 260), vx: 0, vy: 0, t: 0, life: 15 });
}
function gearOf(p) { // texto curto para o HUD e para o controle
  let g = p.weapon === 'staff' ? 'Bastão' : p.weapon === 'gun' ? (p.reload > 0 ? 'Arma · recarregando' : `Arma ${p.ammo}/${AMMO}`) : '';
  if (p.bigT > 0) g += (g ? '   ' : '') + `Proteína ${Math.ceil(p.bigT)}s`;
  return g;
}
function stepItems(dt) {
  const sc = arena.scale || 1;
  if (mode === 'play' && round.phase === 'fight' && arena.items !== false) {
    itemTimer -= dt;
    if (itemTimer <= 0) { if (items.length < 1) spawnItem(); itemTimer = 10 + Math.random() * 6; }
  }
  for (const it of items) {
    it.t += dt; it.vy += 2000 * sc * dt; const prev = it.y; it.y += it.vy * dt; it.x += it.vx * dt; it.vx *= Math.pow(0.1, dt);
    for (const r of arena.shapes) if (it.x > r.x && it.x < r.x + r.w && it.vy >= 0 && prev <= r.y + 1 && it.y >= r.y) { it.y = r.y; it.vy = 0; }
    for (const p of players) {
      if (it.dead || it.t < 0.3 || !canAct(p)) continue;
      const { w, h } = dims(p), sz = 34 * sc;
      if (!overlap(p.x - w / 2, p.y - h, w, h, it.x - sz / 2, it.y - sz, sz, sz)) continue;
      if (it.type === 'protein') { p.sizeTarget = 5; p.bigT = 7; it.dead = true; burst(it.x, it.y - 20, ITEM.protein.color, 30, 420); hitstop = 0.06; }
    }
  }
  items = items.filter(it => !it.dead && it.t < it.life && it.y < H + 100);
  for (const b of bullets) {
    b.life -= dt; b.x += b.vx * dt;
    if (b.x < -50 || b.x > W + 50) b.life = 0;
    for (const r of arena.shapes) if (r.kind === 'block' && overlap(b.x - 4, b.y - 2, 8, 4, r.x, r.y, r.w, r.h)) { b.life = 0; burst(b.x, b.y, '#fff', 5, 160); }
    const o = players[1 - b.owner];
    if (b.life > 0 && o) { const { w, h } = dims(o); if (overlap(b.x - 6, b.y - 3, 12, 6, o.x - w / 2, o.y - h, w, h)) { b.life = 0; hitPlayer(players[b.owner], o, BULLET, Math.sign(b.vx), b.x, b.y); } }
  }
  bullets = bullets.filter(b => b.life > 0);
}

function burst(x, y, color, n, speed) {
  for (let j = 0; j < n; j++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0.4 + Math.random() * 0.4, t: 0, color });
  }
}

// ================== Desenho ==================
function drawWeapon(type, x, y, ang, S, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = color || ITEM[type].color; ctx.fillStyle = ctx.strokeStyle; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10 * S;
  if (type === 'staff') { // bastão longo de artes marciais, segurado a um terço
    ctx.lineWidth = 4.5 * S; ctx.beginPath(); ctx.moveTo(-30 * S, 0); ctx.lineTo(62 * S, 0); ctx.stroke();
    ctx.lineWidth = 7 * S; ctx.beginPath(); ctx.moveTo(-30 * S, 0); ctx.lineTo(-24 * S, 0); ctx.moveTo(56 * S, 0); ctx.lineTo(62 * S, 0); ctx.stroke();
  } else if (type === 'gun') {
    ctx.lineWidth = 3.5 * S; ctx.beginPath(); ctx.moveTo(-2 * S, 8 * S); ctx.lineTo(2 * S, 0); ctx.lineTo(24 * S, 0); ctx.lineTo(24 * S, -4 * S); ctx.lineTo(0, -4 * S); ctx.closePath(); ctx.stroke();
  } else if (type === 'protein') { // pote
    ctx.lineWidth = 3 * S; ctx.strokeRect(-10 * S, -26 * S, 20 * S, 26 * S); ctx.fillRect(-12 * S, -32 * S, 24 * S, 6 * S);
    ctx.font = `800 ${14 * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('P', 0, -8 * S);
  }
  ctx.restore();
}

function drawItems() {
  const sc = arena.scale || 1;
  for (const it of items) {
    if (it.life - it.t < 3 && Math.floor(it.t * 8) % 2) continue; // pisca antes de sumir
    const bob = it.vy === 0 ? Math.sin(it.t * 4) * 4 * sc : 0;
    if (it.type === 'protein') drawWeapon('protein', it.x, it.y - 4 * sc + bob, 0, sc * 1.1);
    else drawWeapon(it.type, it.x - 20 * sc, it.y - 12 * sc + bob, -0.3, sc * 0.9);
  }
  ctx.save(); ctx.strokeStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8; ctx.lineCap = 'round';
  for (const b of bullets) { ctx.lineWidth = 4 * b.S; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - Math.sign(b.vx) * 22 * b.S, b.y); ctx.stroke(); }
  ctx.restore();
}

function drawStick(p, ghost) {
  const S = SC(p), H0 = 86 * S, f = p.facing, lw = Math.max(2.5, 4.2 * S), col = COLORS[p.i];
  ctx.save();
  ctx.globalAlpha = ghost ? 0.55 : 1;
  if (p.inv > 0 && Math.floor(p.inv * 12) % 2) ctx.globalAlpha = 0.3;
  ctx.strokeStyle = p.flash > 0 ? '#fff' : col; ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 14 * S;
  if (p.atk && p.atk.kind === 'special') { ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 30 * S; }

  const line = (pts) => { ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); };
  const P = (x, y) => ({ x, y });

  // deitado no chão
  if (p.down > 0 || p.rise > 0) {
    const r = p.rise > 0 ? 1 - p.rise / 0.35 : 0; // 0 deitado -> 1 de pé
    const y = p.y, hipY = y - 6 * S - r * H0 * 0.3, shX = p.x - f * H0 * 0.38 * (1 - r), shY = y - 8 * S - r * H0 * 0.5;
    ctx.beginPath();
    line([P(shX, shY), P(p.x, hipY)]);
    line([P(p.x, hipY), P(p.x + f * H0 * 0.22 * (1 - r) + 0.1 * H0, y - 3 * S), P(p.x + f * H0 * 0.42 * (1 - r), y - 2 * S)]);
    line([P(p.x, hipY), P(p.x + f * H0 * 0.3 * (1 - r) - 0.1 * H0 * r, y - 1)]);
    line([P(shX, shY), P(shX + f * 0.12 * H0, y - 2 * S)]);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(shX - f * H0 * 0.12 * (1 - r), shY - 4 * S - r * 0.14 * H0, H0 * 0.085, 0, 7); ctx.fill();
    ctx.restore(); return;
  }

  if (p.tumble) { ctx.translate(p.x, p.y - H0 / 2); ctx.rotate(p.spin); ctx.translate(-p.x, -(p.y - H0 / 2)); }

  const run = p.onGround && Math.abs(p.vx) > 40 && !p.atk && !p.crouch;
  const ph = Math.sin(p.anim * 15);
  const kind = p.atk ? p.atk.kind : null, m = kind ? MOVES[kind] : null;
  const act = m && p.atk.t >= m.start * 0.6 && p.atk.t <= m.end + 0.06;
  const wind = m && p.atk.t < m.start * 0.6;
  let lean = 0;
  if (p.stun > 0 || p.tumble) lean = -f * 0.12 * H0;
  else if (p.dashT > 0) lean = f * 0.14 * H0;
  else if (run) lean = f * 0.05 * H0;
  else if (kind === 'special') lean = f * 0.08 * H0;
  if (p.dizzy > 0) lean = Math.sin(p.anim * 6) * 0.1 * H0;

  const cr = p.crouch ? 1 : 0;
  const hip = P(p.x, p.y - H0 * (0.44 - cr * 0.16));
  const sh = P(p.x + lean, p.y - H0 * (0.74 - cr * 0.24));
  const head = P(sh.x + lean * 0.4, p.y - H0 * (0.88 - cr * 0.26));
  let fB, fF, hB, hF; // pés e mãos (B = de trás, F = da frente)
  if (!p.onGround && !p.tumble) { fB = P(hip.x - f * 0.16 * H0, p.y - H0 * 0.08); fF = P(hip.x + f * 0.14 * H0, p.y - H0 * 0.16); }
  else if (run) { fB = P(hip.x - ph * 0.22 * H0, p.y - Math.max(0, ph) * 0.08 * H0); fF = P(hip.x + ph * 0.22 * H0, p.y - Math.max(0, -ph) * 0.08 * H0); }
  else if (p.crouch) { fB = P(hip.x - 0.2 * H0, p.y); fF = P(hip.x + 0.2 * H0, p.y); }
  else { fB = P(hip.x - 0.13 * H0, p.y); fF = P(hip.x + 0.13 * H0, p.y); }
  hB = P(sh.x - f * 0.14 * H0, sh.y + 0.26 * H0); hF = P(sh.x + f * 0.2 * H0, sh.y + 0.14 * H0);
  if (run) { hB.x = sh.x + ph * 0.2 * H0; hF.x = sh.x - ph * 0.2 * H0; }
  const guarding = p.block > 0 || (p.guard && canAct(p));
  if (guarding) { hF = P(sh.x + f * 0.16 * H0, sh.y - 0.1 * H0); hB = P(sh.x + f * 0.1 * H0, sh.y + 0.02 * H0); }
  if (p.weapon && !p.atk && !guarding) hF = P(sh.x + f * 0.18 * H0, sh.y + 0.18 * H0);

  let weaponAng = null, weaponHand = null;
  if (kind === 'special') { // alterna soco, chute e golpe com a arma
    const n = Math.min(p.atk.n, m.hits.length), ph2 = n % 3;
    if (p.weapon === 'staff') { hF = P(sh.x + f * 0.4 * H0, sh.y + (n % 2 ? -0.2 : 0.12) * H0); weaponAng = f > 0 ? (n % 2 ? -0.5 : 0.4) : Math.PI + (n % 2 ? 0.5 : -0.4); }
    else if (ph2 === 1) fF = P(hip.x + f * 0.56 * H0, hip.y - 0.2 * H0);
    else { hF = P(sh.x + f * 0.52 * H0, sh.y + (ph2 ? -0.1 : 0.04) * H0); hB = P(sh.x + f * 0.3 * H0, sh.y + 0.1 * H0); }
    if (p.weapon === 'gun') weaponAng = f > 0 ? 0 : Math.PI;
  } else if (m) {
    if (act) switch (kind) {
      case 'lp': case 'airp': hF = P(sh.x + f * 0.5 * H0, sh.y + 0.02 * H0); break;
      case 'clp': hF = P(sh.x + f * 0.48 * H0, sh.y + 0.08 * H0); break;
      case 'lk': fF = P(hip.x + f * 0.52 * H0, hip.y + 0.02 * H0); break;
      case 'clk': fF = P(p.x + f * 0.62 * H0, p.y - 2 * S); break;
      case 'airk': fF = P(hip.x + f * 0.5 * H0, hip.y + 0.3 * H0); fB = P(hip.x - f * 0.1 * H0, hip.y + 0.15 * H0); break;
      case 'staff': hF = P(sh.x + f * 0.34 * H0, sh.y + 0.04 * H0); hB = P(sh.x + f * 0.14 * H0, sh.y + 0.08 * H0); weaponAng = f > 0 ? 0.05 : Math.PI - 0.05; break;
      case 'shoot': hF = P(sh.x + f * 0.48 * H0, sh.y + 0.0 * H0); weaponAng = f > 0 ? 0 : Math.PI; break;
    }
    if (wind && kind === 'staff') { hF = P(sh.x - f * 0.05 * H0, sh.y - 0.16 * H0); weaponAng = f > 0 ? -Math.PI * 0.7 : -Math.PI * 0.3; }
  }
  if (p.stun > 0 || p.tumble) { hB = P(sh.x - f * 0.25 * H0, sh.y - 0.1 * H0); hF = P(sh.x - f * 0.1 * H0, sh.y - 0.18 * H0); }
  if (p.dizzy > 0) { hB = P(sh.x - 0.2 * H0, sh.y + 0.22 * H0); hF = P(sh.x + 0.2 * H0, sh.y + 0.22 * H0); }
  if (p.weapon) {
    weaponHand = hF;
    if (weaponAng === null) weaponAng = p.weapon === 'staff' ? (f > 0 ? -Math.PI * 0.38 : -Math.PI * 0.62) : (f > 0 ? 0.15 : Math.PI - 0.15);
  }

  const knee = (a, b, bend) => P((a.x + b.x) / 2 + f * bend * H0, (a.y + b.y) / 2 - (p.crouch ? 0.06 * H0 : 0));
  ctx.beginPath();
  line([hip, sh]);
  const kB = knee(hip, fB, p.crouch ? 0.12 : 0.05), kF = knee(hip, fF, p.crouch ? 0.14 : 0.07);
  ctx.moveTo(hip.x, hip.y); ctx.quadraticCurveTo(kB.x, kB.y, fB.x, fB.y);
  ctx.moveTo(hip.x, hip.y); ctx.quadraticCurveTo(kF.x, kF.y, fF.x, fF.y);
  line([sh, hB]); line([sh, hF]);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(head.x, head.y, H0 * 0.085, 0, Math.PI * 2); ctx.fill();
  if (weaponHand) drawWeapon(p.weapon, weaponHand.x, weaponHand.y, weaponAng, S);
  if (p.dizzy > 0) { // estrelinhas
    ctx.shadowBlur = 8; ctx.fillStyle = '#FFE45C'; ctx.shadowColor = '#FFE45C';
    for (let j = 0; j < 3; j++) {
      const a = p.anim * 5 + j * 2.094;
      ctx.beginPath(); ctx.arc(head.x + Math.cos(a) * 0.16 * H0, head.y - 0.12 * H0 + Math.sin(a) * 0.05 * H0, 3.5 * S, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function drawShape(r, edit) {
  ctx.save();
  if (edit) {
    const sel = arena._sel === r.id;
    ctx.fillStyle = r.kind === 'block' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.5)';
    ctx.fillRect(r.x, r.y, r.w, Math.max(r.h, 4));
    ctx.strokeStyle = sel ? '#FFE45C' : '#fff'; ctx.lineWidth = sel ? 4 : 2;
    if (!r.show) ctx.setLineDash([10, 8]); // tracejado = some na luta
    ctx.strokeRect(r.x, r.y, r.w, Math.max(r.h, 4)); ctx.setLineDash([]);
  } else if (r.show) { // na luta só aparece a forma marcada como "Aparece na luta" (ex.: um chão riscado)
    ctx.strokeStyle = LINE; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.shadowColor = LINE; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.w, r.y); ctx.stroke();
    if (r.kind === 'block') { ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.strokeRect(r.x, r.y, r.w, r.h); }
  } // o resto é invisível: o próprio cenário da parede é o chão e as paredes
  ctx.restore();
}

function drawCalib() {
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 100; x < W; x += 100) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 100; y < H; y += 100) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W - 4, H - 4);
  ctx.beginPath(); ctx.moveTo(W / 2 - 30, H / 2); ctx.lineTo(W / 2 + 30, H / 2); ctx.moveTo(W / 2, H / 2 - 30); ctx.lineTo(W / 2, H / 2 + 30); ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.save();
  ctx.font = `700 22px ${FONT}`;
  for (const p of players) {
    const bw = 360, x = p.i === 0 ? 60 : W - 60 - bw, y = 40, col = COLORS[p.i], left = p.i === 0;
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, 14);
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10;
    const fw = bw * p.hp / MAX_HP; ctx.fillRect(left ? x : x + bw - fw, y, fw, 14);
    // barra do especial (enche batendo e apanhando; cheia = pisca)
    const full = p.energy >= ENERGY, ew = bw * p.energy / ENERGY;
    ctx.shadowBlur = full ? 12 : 0; ctx.shadowColor = '#FFE45C';
    ctx.strokeStyle = 'rgba(255,228,92,0.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y + 20, bw, 7);
    ctx.globalAlpha = full ? 0.65 + 0.35 * Math.sin(clock * 10) : 0.8; ctx.fillStyle = '#FFE45C';
    ctx.fillRect(left ? x : x + bw - ew, y + 20, ew, 7); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    // medidor de tontura
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
    const dw = bw * Math.min(1, p.dz / 50) * 0.5; ctx.fillRect(left ? x : x + bw - dw, y + 31, dw, 3); ctx.globalAlpha = 1;
    ctx.fillStyle = col; ctx.textAlign = left ? 'left' : 'right';
    let label = lobby.players[p.i] ? `P${p.i + 1}` : `P${p.i + 1} · aguardando`;
    const g = gearOf(p); if (g) label += '   ' + g;
    if (full) label += '   ESPECIAL!';
    if (p.dizzy > 0) label += '   Tonto!';
    ctx.fillText(label, left ? x : x + bw, y + 60);
  }
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  if (round.phase === 'count') {
    const n = 3 - Math.floor(round.t);
    ctx.font = `800 140px ${FONT}`; ctx.shadowColor = '#fff'; ctx.shadowBlur = 30;
    ctx.fillText(n > 0 ? n : 'Luta!', W / 2, H / 2);
  }
  if (round.phase === 'ko') {
    ctx.font = `800 120px ${FONT}`;
    ctx.fillStyle = COLORS[round.winner]; ctx.shadowColor = COLORS[round.winner]; ctx.shadowBlur = 30;
    ctx.fillText(`P${round.winner + 1} venceu`, W / 2, H / 2);
  }
  ctx.restore();
}

// ================== Passo do mundo ==================
function worldStep(dt) {
  clock += dt;
  if (mode === 'play') {
    round.t += dt;
    if (round.phase === 'count' && round.t >= 3.6) { round.phase = 'fight'; round.t = 0; }
    if (round.phase === 'fight') {
      const dead = players.find(p => p.hp <= 0);
      if (dead) {
        round = { phase: 'ko', t: 0, winner: 1 - dead.i };
        if (!dead.tumble && dead.down <= 0) { dead.tumble = true; dead.vy = -500; dead.onGround = false; }
        net({ type: 'ko', winner: round.winner }); burst(dead.x, dead.y - 40, COLORS[dead.i], 40, 500);
      }
    }
    if (round.phase === 'ko' && round.t > 3.5) startRound();
  }
  players.forEach(p => step(p, dt));
  stepItems(dt);
  { // corpos não se atravessam
    const [a, b] = players, da = dims(a), db = dims(b), w = (da.w + db.w) / 2, dx = b.x - a.x;
    if (a.down <= 0 && b.down <= 0 && Math.abs(dx) < w && a.y - da.h < b.y && b.y - db.h < a.y) {
      const push = (w - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x = Math.max(da.w / 2, Math.min(W - da.w / 2, a.x - push)); b.x = Math.max(db.w / 2, Math.min(W - db.w / 2, b.x + push));
    }
  }
  if (mode === 'play' && round.phase !== 'ko') {
    const [a, b] = players;
    if (!a.atk && canAct(a) && Math.abs(a.vx) < 8) a.facing = b.x > a.x ? 1 : -1;
    if (!b.atk && canAct(b) && Math.abs(b.vx) < 8) b.facing = a.x > b.x ? 1 : -1;
  }
}

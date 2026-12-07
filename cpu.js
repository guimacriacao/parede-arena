// ================== Parede Arena · a máquina (soldados, chefes e pilotos) ==================
// A máquina "aperta" os mesmos botões que um jogador: segura direções (keys) e dá toques (taps).
// O nível (1 a 5) muda o tempo de reação, a defesa, a agressividade e o tamanho das sequências.

const AI_LVL = [
  null,
  { react: 0.55, block: 0.08, aggro: 0.45, combo: 1, jump: 0.05, power: 13 },
  { react: 0.42, block: 0.16, aggro: 0.6, combo: 2, jump: 0.08, power: 11 },
  { react: 0.32, block: 0.26, aggro: 0.72, combo: 2, jump: 0.12, power: 9.5 },
  { react: 0.24, block: 0.36, aggro: 0.82, combo: 3, jump: 0.16, power: 8 },
  { react: 0.17, block: 0.46, aggro: 0.92, combo: 4, jump: 0.2, power: 6.5 },
];
function makeAI(lvl, o = {}) {
  lvl = Math.max(1, Math.min(5, lvl | 0));
  return { lvl, P: AI_LVL[lvl], keys: {}, taps: {}, sleep: false, group: null, driver: false, pilot: false, powers: [], think: Math.random() * 0.4, hold: {}, holdT: 0,
    chain: 0, blockT: 0, stuckT: 0, lastX: null, wander: 0, powT: 4 + Math.random() * 4, plan: null, backT: 0, dropped: 0, dropT: 0, burstT: 0, strafe: 1, ...o };
}
const AIR_G = (p) => 2400 * SCL() * p.size;

function aiThink(p, dt) {
  aiCore(p, dt);
  if (alive(p) && !p.veh && !p.climb && !p.chute && !p.ai.sleep) gapGuard(p);
}
function aiCore(p, dt) {
  const ai = p.ai, sc = SCL(), K = ai.keys, T = ai.taps;
  for (const n in K) K[n] = false;
  if (!alive(p)) return;
  if (p.chute) { // descendo de paraquedas: cai devagar e se guia para perto dos jogadores
    p.vy = Math.min(p.vy, 190 * sc); p.inv = Math.max(p.inv, 0.1);
    const o = nearestEnemy(p, 3000); if (o) K[o.x > p.x ? 'right' : 'left'] = Math.abs(o.x - p.x) > 60;
    if (p.onGround || p.climb) { p.chute = false; burst(p.x, p.y - 150 * SC(p), '#E8ECF4', 10, 160); }
    return;
  }
  if (mode === 'play' && round.phase !== 'fight') return;
  if (ai.sleep) { // parado até o grupo dele ser chamado (ou levar um golpe)
    if (p.hp < p.hpMax) wake(p);
    else { const o = nearestEnemy(p, 420 * sc); if (o && Math.abs(o.y - p.y) < 160 * sc) wake(p); }
    if (ai.sleep) { if (p.onGround) p.vx = 0; return; } // parado de guarda: o vento não arrasta
  }
  if (p.veh) return vehicleAI(p, dt);
  const P = ai.P, o = nearestEnemy(p, 2600 * sc);
  ai.think -= dt; ai.blockT -= dt; ai.holdT -= dt; ai.backT -= dt;
  if (!o) { idle(p, dt); return; }
  const S = SC(p), dx = o.x - p.x, dy = o.y - p.y, dist = Math.abs(dx), dirTo = Math.sign(dx) || 1;
  const sameLevel = Math.abs(dy) < 60 * S || (!p.onGround && Math.abs(dy) < 160 * S);

  // ---- poderes do chefe
  if (ai.powers.length && p.boss) { ai.powT -= dt; if (ai.powT <= 0 && canAct(p) && !p.atk) { ai.powT = P.power * (0.7 + Math.random() * 0.6); usePower(p, o); } }

  // ---- foge do aviso de raio (o chão pisca antes de cair)
  for (const w of weather.warns) if (w.team !== p.team && Math.abs(w.x - p.x) < 130 * sc && Math.abs(w.y - p.y) < 120 * sc && Math.random() < 0.6 + ai.lvl * 0.08) { K[w.x > p.x ? 'left' : 'right'] = true; return; }

  // ---- defesa quando o adversário ataca de perto
  if (o.atk && dist < 170 * S && sameLevel && ai.blockT < -0.2 && p.onGround && !p.atk && Math.random() < P.block * dt * 12) ai.blockT = 0.35 + Math.random() * 0.25;
  if (ai.blockT > 0) { K.blk = true; return; }

  // ---- sequência: golpe que acertou emenda no próximo
  if (p.atk && p.atk.hitAny && ai.chain > 0 && p.atk.t >= p.atk.hitT + 0.04) { T[ai.chainBtn] = true; ai.chain--; if (Math.random() < 0.35) ai.chainBtn = ai.chainBtn === 'lp' ? 'lk' : 'lp'; }
  if (!canAct(p)) return;

  // ---- especial com a barra cheia
  if (p.energy >= ENERGY && !p.noSpecial && dist < 240 * S && sameLevel && Math.random() < dt * 2) { T.sp = true; return; }

  if (p.climb) { navigate(p, o, dt); if (dist < 90 * S && Math.abs(dy) < 80 * S && ai.think <= 0) { T[Math.random() < 0.5 ? 'lp' : 'lk'] = true; ai.think = P.react; } return; }
  // ---- subir e descer até o alvo (escadas, rampas, paredes, plataformas)
  if (!sameLevel && navigate(p, o, dt)) return stuckCheck(p, dt, true);

  // ---- muro entre mim e o alvo: pula por cima (ou sobe pela escada)
  const wall = p.onGround || p.vy > -200 ? wallAhead(p, o, dirTo) : null;
  if (wall) { navigate(p, { x: wall.x + wall.w / 2, y: wall.y, onGround: true }, dt); return stuckCheck(p, dt, true); }
  // ---- distância de luta conforme a arma
  const w = p.weapon, ranged = w === 'gun' || w === 'rocket';
  const want = ranged ? (w === 'rocket' ? 520 : 420) * sc : w === 'flame' ? 150 * S : w ? 78 * S : 56 * S;
  let move = 0;
  if (ranged) { if (dist > want + 160 * sc) move = dirTo; else if (dist < want - 220 * sc) move = -dirTo; }
  else if (dist > want) move = Math.random() < P.aggro || dist > want * 2.2 ? dirTo : 0;
  else if (dist < want * 0.55 && !p.atk) move = -dirTo * 0.5;
  if (ai.backT > 0) move = -dirTo; // recuo curto depois de levar sequência
  if (move) K[move > 0 ? 'right' : 'left'] = true;
  if (p.hitsCount > 0 && p.stun > -0.1 && Math.random() < dt * 2) ai.backT = 0.3;

  // ---- pulo: obstáculo, buraco à frente, ou ataque aéreo
  const ahead = p.x + (move || dirTo) * 70 * sc;
  if (p.onGround && move && weather.holes.length && nearHole(ahead, 10) && !nearHole(p.x, 0)) T.up = true;
  if (p.onGround && !p.atk && dist < 300 * S && dist > 120 * S && Math.random() < P.jump * dt * 4) { T.up = true; ai.airAtk = true; }
  if (!p.onGround && ai.airAtk && dist < 110 * S && !p.atk) { ai.airAtk = false; T[Math.random() < 0.5 ? 'lk' : 'lp'] = true; if (Math.random() < 0.4) K.down = true; }

  // ---- ataque
  if (ai.think <= 0) {
    ai.think = P.react * (0.6 + Math.random() * 0.8);
    if (ranged && sameLevel && dist < 900 * sc && Math.abs(dy) < 50 * sc && p.reload <= 0 && Math.random() < 0.7) { T.lp = true; return stuckCheck(p, dt, !!move); }
    if (!p.atk && dist < want * 1.35 && sameLevel && Math.random() < P.aggro + 0.1) {
      const r = Math.random(), btn = w && w !== 'gun' && w !== 'rocket' ? (r < 0.75 ? 'lp' : 'lk') : r < 0.55 ? 'lp' : 'lk';
      T[btn] = true; ai.chain = P.combo - 1 + (Math.random() < 0.3 ? 1 : 0); ai.chainBtn = btn;
      const m = Math.random(); // direção junto com o botão: muda o golpe
      if (m < 0.2) K.down = true; else if (m < 0.35) K[dirTo > 0 ? 'right' : 'left'] = true; else if (m < 0.42 && ai.lvl >= 3) K[dirTo > 0 ? 'left' : 'right'] = true;
      // rasteira contra quem está pulando nunca acerta: sobe junto
      if (!o.onGround && dist < 120 * S && Math.random() < 0.5) { K.down = false; T.up = true; T.lk = true; }
    } else if (dist < want * 2 && ai.lvl >= 3 && Math.random() < 0.12) { T[dirTo > 0 ? 'right' : 'left'] = true; ai.dashNext = true; } // investida (dois toques)
  }
  if (ai.dashNext && ai.think < P.react * 0.4) { ai.dashNext = false; if (dist > 90 * S) T[dirTo > 0 ? 'right' : 'left'] = true; }
  stuckCheck(p, dt, !!move);
}
// vão entre telhados / beira do prédio: pula se houver onde cair do outro lado; senão não anda para o abismo
function gapGuard(p) {
  const ai = p.ai, K = ai.keys, T = ai.taps, S = SC(p), dir = K.right ? 1 : K.left ? -1 : 0;
  if (!p.onGround) {
    if (ai.gapJump) { K[ai.gapJump > 0 ? 'right' : 'left'] = true; K[ai.gapJump > 0 ? 'left' : 'right'] = false; if (p.vy > -150 && p.jumps < 2 && !ai.gapJ2) { T.up = true; ai.gapJ2 = true; } }
    return;
  }
  ai.gapJump = 0; ai.gapJ2 = false;
  if (!dir || p.atk) return;
  const ahead = p.x + dir * 46 * S;
  if (groundAt(ahead, p.y - 40 * S, p.y + 200 * S) !== null) return;
  const o = nearestEnemy(p, 3000);
  if (o && o.y > p.y + 120 * S && Math.abs(o.x - p.x) < 900 * S && groundAt(ahead, p.y, stage.h - 30) !== null) return; // alvo lá embaixo: pode descer
  for (let d = 90 * S; d < 430 * S; d += 25 * S) if (groundAt(p.x + dir * d, p.y - 280 * S, p.y + 140 * S) !== null) { T.up = true; ai.gapJump = dir; return; }
  K.left = K.right = false; // sem chão do outro lado: para na beira
}
function wake(p) { p.ai.sleep = false; p.ai.think = 0.3 + Math.random() * 0.5; }
function idle(p, dt) { // sem ninguém por perto: anda um pouco e para
  const ai = p.ai; ai.wander -= dt;
  if (ai.wander < -1.5) ai.wander = Math.random() * 1.2, ai.wdir = Math.random() < 0.5 ? -1 : 1;
  if (ai.wander > 0) ai.keys[ai.wdir > 0 ? 'right' : 'left'] = true;
}
function stuckCheck(p, dt, moving) { // empacou andando: pula
  const ai = p.ai;
  if (moving && p.onGround && ai.lastX !== null && Math.abs(p.x - ai.lastX) < 30 * dt * SCL()) { ai.stuckT += dt; if (ai.stuckT > 0.5) { ai.taps.up = true; ai.stuckT = -0.3; if (ai.stuckN = (ai.stuckN || 0) + 1, ai.stuckN % 3 === 0) ai.flipAt = clock; } }
  else ai.stuckT = Math.max(0, ai.stuckT - dt);
  ai.lastX = p.x;
}

function wallAhead(p, o, dir) {
  const S = SC(p), reach = 90 * S;
  for (const r of stage.shapes) {
    if (r.kind !== 'block' || r.y > p.y - 40 * S || r.y + r.h < p.y - 5) continue;
    if (dir > 0 && r.x >= p.x - 10 && r.x < p.x + reach && o.x > r.x) return r;
    if (dir < 0 && r.x + r.w <= p.x + 10 && r.x + r.w > p.x - reach && o.x < r.x + r.w) return r;
  }
  return null;
}
// ---- caminho até um alvo em outro andar
function navigate(p, o, dt) {
  const ai = p.ai, K = ai.keys, T = ai.taps, sc = SCL(), S = SC(p), dy = o.y - p.y, dx = o.x - p.x;
  if (p.climb) { // na escada/parede: sobe ou desce até a altura do alvo
    const r = stage.byId[p.climb];
    if (dy > 60 * S) K.down = true; else K.up = true; // na altura do alvo e sem passagem: sobe até o topo e procura o caminho lá
    if (r && dy > 0 && p.y > r.y + r.h - 10) { T.down = true; }
    return true;
  }
  if (!p.onGround && dy > -100 * S) { K[dx > 0 ? 'right' : 'left'] = Math.abs(dx) > 20; return true; } // no ar: só se guia
  if (dy < -100 * S) { // alvo mais alto
    if (Math.abs(dx) < 260 * S && dy > -290 * S) { // dá para pular
      K[dx > 0 ? 'right' : 'left'] = Math.abs(dx) > 20;
      if (p.onGround) T.up = true; else if (p.vy > -80 && p.jumps < 2) T.up = true;
      return true;
    }
    // escada / parede escalável que começa no meu andar e sobe
    let best = null, bd = 1e9;
    for (const r of stage.shapes) {
      if (r.kind === 'climb' && r.y < p.y - 40 * S && r.y + r.h > p.y - 30 * S && r.y + r.h < p.y + 120 * S && r.y > o.y - 200 * S) {
        const cx = r.x + r.w / 2, d = Math.abs(cx - p.x) + Math.abs(cx - o.x) * 0.5; if (d < bd) { bd = d; best = { x: cx, climb: true }; }
      }
      if (r.kind === 'ramp') { // rampa: começa pelo pé que está no meu andar
        const lowX = r.dir > 0 ? r.x + 4 : r.x + r.w - 4, lowY = r.y + r.h;
        if (Math.abs(lowY - p.y) < 50 * S && r.y < p.y - 20 * S) { const d = Math.abs(lowX - p.x) + Math.abs(lowX - o.x) * 0.5; if (d < bd) { bd = d; best = { x: lowX, ramp: r }; } }
        if (p.gnd === r.id) { K[r.dir > 0 ? 'right' : 'left'] = true; return true; } // já na rampa: segue subindo
      }
    }
    if (best && bd < 2200 * sc) {
      const d = best.x - p.x;
      if (Math.abs(d) > 14 * S) K[d > 0 ? 'right' : 'left'] = true;
      if (best.climb && Math.abs(d) < 40 * S) { K.up = true; T.up = true; }
      if (best.ramp && Math.abs(d) < 30 * S) K[best.ramp.dir > 0 ? 'right' : 'left'] = true;
      return true;
    }
    return false;
  }
  if (dy > 100 * S) { // alvo mais baixo: desce da plataforma, ou segue para a borda/rampa
    const r = stage.byId[p.gnd];
    if (r && r.kind === 'platform' && !r.brk && Math.abs(dx) < 500 * sc && p.onGround) { if (ai.dropTap === undefined || clock - ai.dropTap > 0.6) { T.down = true; ai.dropTap = clock; ai.dropSecond = true; } else if (ai.dropSecond && clock - ai.dropTap > 0.08) { T.down = true; ai.dropSecond = false; } return true; }
    if (r && r.kind === 'ramp') { K[r.dir > 0 ? 'left' : 'right'] = true; return true; }
    const flip = clock - (ai.flipAt || -9) < 1.6 ? -1 : 1; // empacou: tenta o outro lado por um tempo
    K[(dx > 0 ? 1 : -1) * flip > 0 ? 'right' : 'left'] = true;
    return true;
  }
  return false;
}

// ---- poderes dos chefes
function usePower(p, o) {
  const ai = p.ai, sc = SCL(), S = SC(p), kind = ai.powers[Math.floor(Math.random() * ai.powers.length)];
  if (kind === 'summon') {
    const n = fighters.filter(f => f.kind === 'soldier' && alive(f) && f.team === p.team).length;
    if (n >= 3) return usePower2(p, o);
    floatText(p.x, p.y - 190 * S, 'REFORÇOS!', p.accent); snd('radio');
    const top = cam.y - H / 2 / cam.z - 60;
    for (let i = 0; i < (ai.lvl >= 5 ? 3 : 2); i++) {
      const x = o.x + (i ? 1 : -1) * (180 + Math.random() * 160) * sc;
      const lvl = stage.lvl || 3, s = makeFighter({ team: p.team, name: 'Soldado', kind: 'soldier', shadow: true, accent: '#FF4040', eyes: '#FFD0D0', hpMax: 20 + lvl * 4, noSpecial: true, band: false,
        fixedWeapon: [null, 'staff', 'sword', 'gun'][Math.floor(Math.random() * 4)], dmgMul: 0.55 + lvl * 0.09, x, y: top - i * 80, facing: -1, color: '#FF4040' });
      s.ai = makeAI(Math.max(1, lvl - 1), { group: ai.group }); s.chute = true; fighters.push(s);
    }
  } else if (kind === 'teleport') {
    const tx = o.x - o.facing * 90 * S, gy = groundAt(tx, o.y - 60 * sc, o.y + 60 * sc);
    if (gy === null) return;
    for (let j = 0; j < 26; j++) particles.push({ x: p.x + (Math.random() - .5) * 40, y: p.y - Math.random() * 120 * S, vx: (Math.random() - .5) * 200, vy: -Math.random() * 200, life: .6, t: 0, color: p.accent });
    snd('teleport'); p.x = tx; p.y = gy; p.vx = 0; p.vy = 0; p.facing = o.x > p.x ? 1 : -1; p.inv = 0.3;
    burst(p.x, p.y - 60 * S, p.accent, 24, 300);
    ai.think = 0.12; ai.taps.lk = true; ai.chain = ai.P.combo; ai.chainBtn = 'lp'; // aparece atacando pelas costas
  } else if (kind === 'lightning') {
    floatText(p.x, p.y - 190 * S, 'RAIO!', p.accent);
    const targets = fighters.filter(f => f.team !== p.team && alive(f));
    const n = ai.lvl >= 5 ? 3 : 2;
    for (let i = 0; i < n; i++) { const t = targets[i % targets.length] || o; setTimeout(() => { if (alive(p) && mode === 'play') callLightning(t.x + (Math.random() - .5) * 60 * sc, t.y, p); }, i * 450); }
    p.disp = null; burst(p.x, p.y - 130 * S, p.accent, 20, 260); snd('charge');
  } else if (kind === 'dash') {
    p.facing = o.x > p.x ? 1 : -1; dash(p, p.facing); p.dashT = 0.3; ai.taps.lp = true; ai.chain = ai.P.combo; ai.chainBtn = 'lk';
  } else if (kind === 'grenade') {
    const T0 = 0.85, g = 1300 * sc, hx = p.x + p.facing * 20 * S, hy = p.y - 100 * S;
    const vx = (o.x - hx) / T0, vy = (o.y - 20 * sc - hy - 0.5 * g * T0 * T0) / T0;
    bullets.push({ type: 'shell', x: hx, y: hy, vx, vy, owner: p, team: p.team, life: 3, S: sc * 0.8, dmg: 9 });
    p.facing = o.x > p.x ? 1 : -1; snd('swish', {}); floatText(p.x, p.y - 190 * S, 'GRANADA!', p.accent);
  }
}
function usePower2(p, o) { const ai = p.ai, alt = ai.powers.filter(k => k !== 'summon'); if (alt.length) { const save = ai.powers; ai.powers = alt; usePower(p, o); ai.powers = save; } }

// ---- a máquina pilotando
function vehicleAI(p, dt) {
  const ai = p.ai, v = p.veh, K = ai.keys, T = ai.taps, sc = SCL();
  ai.think -= dt;
  if (v.type === 'heli' && ai.pilot) return pilotAI(p, v, dt);
  const o = nearestEnemy(p, 3000 * sc);
  if (!o) return;
  const ox = o.veh ? o.veh.x : o.x, oy = o.veh ? o.veh.y : o.y, dx = ox - v.x, dist = Math.abs(dx), dirTo = Math.sign(dx) || 1;
  if (ai.homeX === undefined) ai.homeX = v.x;
  const leash = (dir) => p.human || ai.pilot || !(dir < 0 ? v.x < ai.homeX - 700 * sc : v.x > ai.homeX + 700 * sc); // a máquina não persegue longe de onde estava
  const go = (dir) => { if (leash(dir)) K[dir > 0 ? 'right' : 'left'] = true; else if (v.facing !== dirTo) K[dirTo > 0 ? 'right' : 'left'] = true; };
  if (v.type === 'tank') {
    const want = ai.driver ? 620 * sc : 720 * sc;
    if (dist > want + 200 * sc) go(dirTo);
    else if (dist < want - 300 * sc && !p.boss) go(-dirTo);
    else if (v.facing !== dirTo) K[dirTo > 0 ? 'right' : 'left'] = true; // vira para o alvo
    // mira balística: escolhe o ângulo que acerta a distância
    const g = 1300 * sc, sp = 980 * sc, hdx = Math.max(60, dist - v.w * 0.4), hdy = (v.y - v.h * 0.78) - (oy - 40 * sc);
    let best = 0.15, be = 1e9;
    for (let a = -0.05; a <= 0.75; a += 0.02) { const vx = Math.cos(a) * sp, t = hdx / vx, y = Math.sin(a) * sp * t - 0.5 * g * t * t; const e = Math.abs(y - hdy); if (e < be) { be = e; best = a; } }
    const err = best - v.aim;
    if (err > 0.03) K.up = true; else if (err < -0.03) K.down = true;
    if (v.facing === dirTo && Math.abs(err) < 0.06 && v.cd <= 0 && ai.think <= 0) { // a máquina erra um pouco e espera entre os tiros
      T.lp = true; ai.think = p.human ? 0.3 : 1.6 + Math.random() * 1.4 - ai.lvl * 0.12; v.aim += (Math.random() - 0.5) * (p.human ? 0 : 0.14 - ai.lvl * 0.015);
    }
    if (dist < 500 * sc && Math.abs(oy - v.y) < 60 * sc && v.facing === dirTo && v.burst <= 0 && Math.random() < dt * (0.6 + ai.lvl * 0.2)) T.lk = true;
  } else if (v.type === 'robot') {
    const want = 330 * sc;
    if (dist > want + 80 * sc) go(dirTo);
    else if (dist < 150 * sc) go(-dirTo);
    else if (v.facing !== dirTo) K[dirTo > 0 ? 'right' : 'left'] = true;
    if (ai.think <= 0 && v.facing === dirTo) {
      ai.think = ai.P.react * 2 + 0.5;
      const r = Math.random();
      if (dist < 360 * sc && o.onGround && v.cd2 <= 0 && r < 0.4) T.lk = true;
      else if (dist > 260 * sc && v.cd2 <= 0 && r < 0.65) T.sp = true;
      else if (v.cd <= 0 && Math.abs(oy - v.y) < 140 * sc) T.lp = true;
    }
  } else if (v.type === 'heli') pilotAI(p, v, dt);
}
function pilotAI(p, v, dt) { // helicóptero inimigo: solta soldados de paraquedas e depois metralha
  const ai = p.ai, K = ai.keys, T = ai.taps, sc = SCL();
  const tx = ai.dropX && ai.dropped < (ai.dropN || 0) ? ai.dropX : (() => { const o = nearestEnemy(p, 5000); return o ? o.x - ai.strafe * 260 * sc : v.x; })();
  const ground = groundAt(tx, cam.y - H / 2 / cam.z, stage.h) ?? stage.h;
  const ty = Math.max(cam.y - H / 2 / cam.z + v.h + 70, Math.min(ground - 480 * sc, cam.y - H * 0.08 / cam.z));
  if (Math.abs(tx - v.x) > 40 * sc) K[tx > v.x ? 'right' : 'left'] = true;
  if (ty < v.y - 30) K.up = true; else if (ty > v.y + 30) K.down = true;
  if (ai.dropX && ai.dropped < (ai.dropN || 0)) {
    if (Math.abs(ai.dropX - v.x) < 160 * sc) { ai.dropT -= dt; if (ai.dropT <= 0) { ai.dropT = 0.55; ai.dropped++; dropSoldier(v, ai.group); } }
    return;
  }
  const o = nearestEnemy(p, 5000); if (!o) return;
  v.facing = o.x > v.x ? 1 : -1;
  if (Math.abs(o.x - v.x) < 120 * sc) ai.strafe = -ai.strafe; // passa por cima e volta
  ai.think -= dt;
  if (ai.think <= 0) { ai.think = 1.4 + Math.random() * 1.2 - ai.lvl * 0.12; if (Math.random() < 0.65) T.lp = true; else T.lk = true; }
}

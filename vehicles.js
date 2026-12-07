// ================== Parede Arena · veículos: tanque, helicóptero e o robô do chefe ==================
// Para entrar: encoste no veículo vazio e toque duas vezes para baixo. B sai. Dentro: analógico pilota, X e A atiram.

const VEH = {
  tank: { label: 'Tanque', w: 210, h: 96, hp: 150, speed: 210 },
  heli: { label: 'Helicóptero', w: 240, h: 84, hp: 110, speed: 430, fuel: 40 },
  robot: { label: 'Robô', w: 170, h: 290, hp: 300, speed: 120 },
};
function makeVehicle(type, x, y, o = {}) {
  const d = VEH[type], k = SCL() / 1.5;
  return { type, label: d.label, x, y, vx: 0, vy: 0, w: d.w * k, h: d.h * k, hp: d.hp, hpMax: d.hp, speed: d.speed * k, facing: o.facing || -1, driver: null, team: null,
    onGround: false, aim: 0.15, cd: 0, cd2: 0, burst: 0, burstT: 0, fuel: d.fuel, fuelMax: d.fuel, t: 0, hitCd: {}, rotor: 0, tread: 0, locked: !!o.locked,
    flash: 0, dead: false, wreckT: 0, walk: 0, laser: null, stomp: 0, gnd: null, ...o };
}
function vehicleNear(p) {
  const sc = SCL();
  return vehicles.find(v => !v.dead && v.hp > 0 && !v.driver && !v.locked && v.type !== 'robot' && Math.abs(v.x - p.x) < v.w / 2 + 40 * sc && Math.abs(v.y - p.y) < 70 * sc);
}
function enterVehicle(p, v, silent) {
  v.driver = p; v.team = p.team; p.veh = v; p.atk = null; p.climb = null; p.guard = false; p.crouch = false; p.tail = null; p.hair = null;
  if (!silent) { snd('enter'); burst(v.x, v.y - v.h / 2, p.color, 14, 220); }
}
function exitVehicle(p) {
  const v = p.veh; if (!v) return;
  v.driver = null; v.team = null; p.veh = null; p.disp = null;
  p.x = v.x - v.facing * (v.w / 2 + 24 * SCL()); p.y = v.y - (v.type === 'heli' ? 0 : 4); p.vx = -v.facing * 120; p.vy = -500 * SCL(); p.onGround = false; p.inv = 0.6;
  snd('enter');
}
function hitVehicle(v, dmg, att, x, y) {
  if (v.dead || v.hp <= 0) return;
  if (!v.driver) { v.flash = 0.05; snd('clank'); return; } // veículo vazio é blindado: ninguém destrói o tanque antes de você chegar
  if (v.driver.human) dmg *= 0.6; // o veículo do jogador aguenta mais
  v.hp -= dmg; v.flash = 0.1;
  for (let j = 0; j < 6; j++) particles.push({ x, y, vx: (Math.random() - .5) * 400, vy: -Math.random() * 300, life: .3, t: 0, color: '#FFE0A0' });
  snd('clank');
  if (att && att.human) att.hitsShow = Math.max(att.hitsShow, 0.3);
  if (v.hp <= 0) destroyVehicle(v);
}
function destroyVehicle(v) {
  if (v.dead) return;
  v.dead = true; v.hp = 0; v.wreckT = 0;
  const sc = SCL(), p = v.driver;
  explode(v.x, v.y - v.h / 2, sc * 1.4, null, { team: v.team, dmg: 8, r: 120 });
  for (let j = 0; j < 20; j++) particles.push({ x: v.x + (Math.random() - .5) * v.w, y: v.y - v.h / 2, vx: (Math.random() - .5) * 700, vy: -200 - Math.random() * 500, life: 1.2, t: 0, color: '#3A3A3A' });
  shake = Math.max(shake, 0.6);
  if (p) { // o piloto é ejetado
    v.driver = null; p.veh = null; p.disp = null;
    Object.assign(p, { x: v.x, y: v.y - v.h * 0.6, vy: -900 * sc, vx: (Math.random() - .5) * 400, tumble: true, onGround: false, spinRate: 14, flyT: 0.6, inv: p.boss ? 1 : 0.4 });
    if (!p.boss) { p.hp = Math.max(0, p.hp - 15); if (p.hp <= 0) koFighter(p, null, 1); }
    else { floatText(p.x, p.y - 160, 'SAIU DO ROBÔ!', p.accent); match.bossShow = 2.5; }
  }
}
// ---------- pilotagem (jogador ou máquina) ----------
function driveVehicle(v, p, k, tp, dt) {
  const sc = SCL(), dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
  if (v.type === 'tank') {
    v.vx += (dir * v.speed - v.vx) * Math.min(1, dt * (dir ? 2.5 : 4));
    if (dir) v.facing = dir;
    if (k.up) v.aim = Math.min(0.75, v.aim + dt * 0.9);
    if (k.down) v.aim = Math.max(-0.05, v.aim - dt * 0.9);
    if (tp.lp && v.cd <= 0) fireShell(v, p);
    if (tp.lk && v.burst <= 0) v.burst = 6;
  } else if (v.type === 'heli') {
    const up = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (v.fuel > 0) {
      v.vx += (dir * v.speed - v.vx) * Math.min(1, dt * 2);
      v.vy += (up * v.speed * 0.75 - v.vy) * Math.min(1, dt * 2.4);
      if (dir) v.facing = dir;
      v.fuel -= dt; if (v.fuel <= 0) floatText(v.x, v.y - 120, 'SEM COMBUSTÍVEL', '#FFB347');
    }
    if (tp.lp && v.burst <= 0) v.burst = 8;
    if (tp.lk && v.cd <= 0) { // míssil inclinado para baixo
      v.cd = 1.2; const S = sc * 1.1;
      bullets.push({ type: 'rocket', x: v.x + v.facing * v.w * 0.3, y: v.y - v.h * 0.15, vx: v.facing * 400 * sc, vy: 260 * sc, ax: v.facing * 1600 * sc, owner: p, team: v.team, life: 2.5, S, dmg: 8 });
      snd('rocket');
    }
  } else if (v.type === 'robot') {
    v.vx += (dir * v.speed - v.vx) * Math.min(1, dt * 3);
    if (dir) v.facing = dir;
    if (tp.lp) robotAttack(v, p, 'fist');
    if (tp.lk) robotAttack(v, p, 'stomp');
    if (tp.sp) robotAttack(v, p, 'laser');
  }
}
function fireShell(v, p) {
  const sc = SCL(), a = v.aim, sp = 980 * sc, mx = v.x + v.facing * (v.w * 0.35 + Math.cos(a) * 60 * sc), my = v.y - v.h * 0.78 - Math.sin(a) * 60 * sc;
  v.cd = 1.15; v.vx -= v.facing * 120 * sc;
  bullets.push({ type: 'shell', x: mx, y: my, vx: v.facing * Math.cos(a) * sp, vy: -Math.sin(a) * sp, owner: p, team: v.team, life: 4, S: sc * 1.2, dmg: 12 });
  burst(mx, my, '#FFE0A0', 14, 300); for (let j = 0; j < 8; j++) particles.push({ x: mx, y: my, vx: v.facing * Math.random() * 200, vy: -Math.random() * 60, life: .8, t: 0, smoke: true, size: 10 });
  shake = Math.max(shake, 0.2); snd('cannon');
}
function robotAttack(v, p, kind) {
  const sc = SCL();
  if (kind === 'fist' && v.cd <= 0) { // soco-foguete
    v.cd = 2.6;
    bullets.push({ type: 'fist', x: v.x + v.facing * v.w * 0.5, y: v.y - v.h * 0.55, vx: v.facing * 900 * sc, vy: 0, owner: p, team: v.team, life: 2, S: sc * 1.3, dmg: 10 });
    snd('rocket');
  }
  if (kind === 'stomp' && v.cd2 <= 0 && v.onGround) { v.cd2 = 3.5; v.stomp = 0.55; v.vy = -700 * sc; v.onGround = false; snd('jump', { second: true }); }
  if (kind === 'laser' && !v.laser && v.cd2 <= 0) { v.cd2 = 5.5; v.laser = { t: 0, ang: 0.5 }; snd('charge'); }
}
// ---------- física e efeitos ----------
function stepVehicles(dt) {
  const sc = SCL();
  for (const v of vehicles) {
    v.t += dt; v.cd -= dt; v.cd2 -= dt; v.flash -= dt; v.rotor += dt * (v.type === 'heli' && (v.driver || !v.onGround) ? 40 : 4);
    if (v.dead) { v.wreckT += dt; if (Math.random() < dt * 10) particles.push({ x: v.x + (Math.random() - .5) * v.w * 0.6, y: v.y - v.h * 0.5, vx: weather.wind * 0.05, vy: -60, life: 1.4, t: 0, smoke: true, size: 12, color: '#333' }); if (v.wreckT < 4 && Math.random() < dt * 14) particles.push({ x: v.x + (Math.random() - .5) * v.w * 0.5, y: v.y - v.h * 0.4, vx: 0, vy: -80, life: .5, t: 0, fire: true, size: 8 }); continue; }
    for (const id in v.hitCd) v.hitCd[id] -= dt;
    // rajada da metralhadora
    if (v.burst > 0) {
      v.burstT -= dt;
      if (v.burstT <= 0) {
        v.burstT = 0.075; v.burst--;
        const heli = v.type === 'heli', mx = v.x + v.facing * v.w * (heli ? 0.35 : 0.42), my = v.y - v.h * (heli ? 0.2 : 0.55), vy = heli ? 520 * sc : (Math.random() - .5) * 60;
        bullets.push({ type: 'bullet', x: mx, y: my, vx: v.facing * 1500 * sc, vy, owner: v.driver, team: v.team, life: 1.4, S: sc, dmg: 2.5 });
        burst(mx, my, '#fff', 3, 160); snd('mg');
      }
    }
    if (v.type === 'heli') {
      const flying = v.driver && v.fuel > 0;
      if (!flying) { v.vy += 900 * sc * dt; v.vy = Math.min(v.vy, 260 * sc); v.vx *= Math.pow(0.3, dt); if (!v.driver) v.fuel = Math.min(v.fuelMax, v.fuel + dt * 2); }
      if (v.onGround && v.driver && v.fuel <= 0 && !v.driver.ai) { const p = v.driver; exitVehicle(p); }
      if (!v.onGround && !flying && v.driver && v.driver.ai && v.driver.ai.pilot) { /* piloto da máquina sem combustível só desce */ }
      if (!v.onGround) v.vx += weather.wind * 0.12 * dt; else if (!flying) v.vx = 0;
      // vento das hélices empurra quem está embaixo
      if (!v.onGround) for (const o of fighters) if (alive(o) && !o.veh && Math.abs(o.x - v.x) < v.w * 0.6 && o.y > v.y && o.y - v.y < 380 * sc) { o.vx += Math.sign(o.x - v.x) * 380 * dt; if (Math.random() < dt * 20) particles.push({ x: o.x, y: o.y, vx: Math.sign(o.x - v.x) * 200, vy: -40, life: .5, t: 0, color: 'rgba(200,210,230,0.5)' }); }
    } else {
      if (!v.driver) v.vx *= Math.pow(0.05, dt);
      v.vy += 2400 * sc * dt;
    }
    if (v.type === 'robot') robotStep(v, dt);
    if (v.type === 'tank') v.tread += v.vx * dt;
    vehiclePhysics(v, dt);
    // atropelar inimigos
    if ((v.type === 'tank' || v.type === 'robot') && Math.abs(v.vx) > 70 * sc && v.driver) for (const o of fighters) {
      if (o.team === v.team || !alive(o) || o.veh || o.down > 0 || (v.hitCd[o.id] || 0) > 0) continue;
      const od = dims(o);
      if (overlap(v.x - v.w / 2, v.y - v.h, v.w, v.h, o.x - od.w / 2, o.y - od.h, od.w, od.h)) { v.hitCd[o.id] = 0.8; hitPlayer(v.driver, o, { dmg: 5, kx: 650, ky: 520, stun: .5, kd: true }, Math.sign(v.vx), o.x, o.y - od.h / 2); }
    }
  }
  vehicles = vehicles.filter(v => !(v.dead && v.wreckT > 9) && !(v.gone));
}
function vehiclePhysics(v, dt) {
  const sc = SCL(), prevB = v.y, prevX = v.x;
  v.x += v.vx * dt;
  for (const r of stage.shapes) if (r.kind === 'block' && overlap(v.x - v.w / 2, v.y - v.h, v.w, v.h * 0.85, r.x, r.y, r.w, r.h)) {
    if (v.type !== 'heli' && r.y > v.y - v.h * (v.type === 'tank' ? 0.95 : 0.25) && prevB <= r.y + v.h) { v.y = r.y; v.vy = 0; v.climbT = 0.25; continue; } // a esteira passa por cima de caixas e muros baixos
    v.x = prevX; v.vx = 0;
  }
  const x0 = stage.x0 || 0, x1 = stage.x1 || stage.w; v.x = Math.max(x0 + v.w / 2, Math.min(x1 - v.w / 2, v.x));
  const wasG = v.onGround, wasGnd = v.gnd;
  v.y += v.vy * dt; v.onGround = false; v.gnd = null;
  if (v.type === 'heli' && v.y - v.h < 40) { v.y = 40 + v.h; v.vy = Math.max(0, v.vy); }
  let best = null;
  for (const r of stage.shapes) {
    let top = null;
    if (r.kind === 'ramp') { if (v.x >= r.x && v.x <= r.x + r.w) { const ys = rampY(r, v.x); if (v.vy >= 0 && ((wasG && wasGnd === r.id && Math.abs(v.y - ys) < 50 * sc) || (prevB <= rampY(r, prevX) + 4 && v.y >= ys))) top = ys; } }
    else if (r.kind !== 'climb' && v.x + v.w * 0.35 > r.x && v.x - v.w * 0.35 < r.x + r.w) { if (v.vy >= 0 && prevB <= r.y + 2 && v.y >= r.y) top = r.y; }
    if (top !== null && (best === null || top < best.top)) best = { top, r };
  }
  if (best) {
    if (!wasG && v.vy > 700 * sc) { shake = Math.max(shake, 0.25); burst(v.x, best.top, LINE, 16, 260); snd('land'); if (v.type === 'robot' && v.stomp > 0) robotShock(v, best.top); }
    v.y = best.top; v.vy = 0; v.onGround = true; v.gnd = best.r.id; v.tilt = best.r.kind === 'ramp' ? Math.atan2((best.r.dir > 0 ? -1 : 1) * best.r.h, best.r.w) : 0;
  } else v.tilt = (v.tilt || 0) * 0.9;
  if (v.y - v.h > stage.h + 100) { v.hp = 0; destroyVehicle(v); v.gone = true; }
}
// ---------- robô do chefe final ----------
function robotStep(v, dt) {
  const sc = SCL();
  v.walk += Math.abs(v.vx) * dt * 0.02; v.stomp -= dt;
  if (v.laser) { // raio laser que varre o chão na frente do robô
    const L = v.laser; L.t += dt;
    const eye = { x: v.x + v.facing * v.w * 0.18, y: v.y - v.h * 0.9 };
    const tgt = v.driver && nearestEnemy(v.driver, 2000);
    if (tgt && L.t < 0.7) L.ang = Math.atan2(tgt.y - 50 * sc - eye.y, Math.abs(tgt.x - eye.x)) - 0.25; // mira
    if (L.t >= 0.7) L.ang += dt * 0.45;
    L.ex = eye.x + v.facing * Math.cos(L.ang) * 1400 * sc; L.ey = eye.y + Math.sin(L.ang) * 1400 * sc; L.x0 = eye.x; L.y0 = eye.y;
    if (L.t >= 0.7 && Math.floor(L.t * 9) !== Math.floor((L.t - dt) * 9)) {
      snd('laser');
      for (const o of fighters) {
        if (o.team === v.team || !alive(o) || o.veh) continue;
        const { h } = dims(o), px = o.x, py = o.y - h / 2, dx = L.ex - L.x0, dy = L.ey - L.y0, k = Math.max(0, Math.min(1, ((px - L.x0) * dx + (py - L.y0) * dy) / (dx * dx + dy * dy)));
        if (Math.hypot(L.x0 + dx * k - px, L.y0 + dy * k - py) < 34 * sc) hitPlayer(v.driver, o, { dmg: 3, kx: 300, ky: 300, stun: .3, fire: true }, v.facing, px, py);
      }
      for (const u of vehicles) if (u !== v && u.hp > 0 && u.team !== v.team) { const dx = L.ex - L.x0, dy = L.ey - L.y0, k = Math.max(0, Math.min(1, ((u.x - L.x0) * dx + (u.y - u.h / 2 - L.y0) * dy) / (dx * dx + dy * dy))); if (Math.hypot(L.x0 + dx * k - u.x, L.y0 + dy * k - (u.y - u.h / 2)) < u.h / 2) hitVehicle(u, 4, v.driver, u.x, u.y - u.h / 2); }
    }
    if (L.t > 1.9) v.laser = null;
  }
}
function robotShock(v, y) { // pisão: onda de choque no chão (quem pula escapa)
  const sc = SCL();
  for (let j = 0; j < 30; j++) particles.push({ x: v.x + (Math.random() - .5) * 60, y, vx: (Math.random() < .5 ? -1 : 1) * (300 + Math.random() * 500), vy: -Math.random() * 120, life: .5, t: 0, color: v.driver ? v.driver.accent : '#fff' });
  shake = Math.max(shake, 0.5); snd('stomp');
  for (const o of fighters) if (o.team !== v.team && alive(o) && !o.veh && o.onGround && Math.abs(o.x - v.x) < 330 * sc && Math.abs(o.y - y) < 40 * sc) hitPlayer(v.driver, o, { dmg: 7, kx: 500, ky: 800, stun: .6, kd: true }, Math.sign(o.x - v.x) || 1, o.x, o.y - 30);
}
// helicóptero inimigo que traz reforços de paraquedas
function spawnDropship(xTarget, n) {
  const sc = SCL(), fromRight = Math.random() < 0.5 || xTarget < cam.x, sx = fromRight ? cam.x + W / cam.z : cam.x - W / cam.z;
  const v = makeVehicle('heli', sx, cam.y - H / 2 / cam.z + 260, { facing: fromRight ? -1 : 1, fuel: 999, locked: true });
  v.onGround = false; v.hp = 70; v.hpMax = 70;
  const pilot = makeFighter({ team: 'B', name: 'Piloto', kind: 'soldier', shadow: true, accent: '#FF4040', eyes: '#fff', hpMax: 30, noSpecial: true, band: false, x: v.x, y: v.y });
  pilot.ai = makeAI(stage.lvl || 3, { pilot: true, dropX: xTarget, dropN: n, group: match.lockGroup || 'boss' });
  fighters.push(pilot); vehicles.push(v); enterVehicle(pilot, v, true);
  match.drop = { group: pilot.ai.group, left: n };
  snd('radio'); floatText(cam.x, cam.y - 200, 'REFORÇOS!', '#FF4040');
}
function dropSoldier(v, group) {
  const lvl = stage.lvl || 3, p = makeFighter({ team: 'B', name: 'Soldado', kind: 'soldier', shadow: true, accent: '#FF4040', eyes: '#FFD0D0', hpMax: 22 + lvl * 4, noSpecial: true, band: false,
    fixedWeapon: [null, 'gun', 'staff', 'sword'][Math.floor(Math.random() * 4)], dmgMul: 0.55 + lvl * 0.09, x: v.x + (Math.random() - .5) * 60, y: v.y, facing: -v.facing, color: '#FF4040' });
  p.ai = makeAI(Math.max(1, lvl - 1), { group }); p.chute = true; p.onGround = false;
  fighters.push(p);
  if (match.drop) match.drop.left--;
}

// ================== Desenho dos veículos ==================
function drawVehicles() {
  for (const v of vehicles) {
    const col = v.dead ? '#3A3A3A' : v.flash > 0 ? '#fff' : v.driver ? (v.driver.shadow ? v.driver.accent : v.driver.color) : '#8A93A3';
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.tilt || 0); ctx.scale(v.facing, 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = v.dead ? 0 : 14; ctx.fillStyle = v.dead ? '#111' : '#10141C';
    const w = v.w, h = v.h, lw = 4 * SCL() / 1.5;
    ctx.lineWidth = lw;
    if (v.type === 'tank') {
      // esteira
      ctx.beginPath(); ctx.roundRect(-w / 2, -h * 0.34, w, h * 0.34, h * 0.17); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 6; i++) { const x = -w / 2 + h * 0.17 + i * (w - h * 0.34) / 5; ctx.save(); ctx.translate(x, -h * 0.17); ctx.rotate(v.tread / (h * 0.12)); ctx.beginPath(); ctx.arc(0, 0, h * 0.11, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-h * 0.1, 0); ctx.lineTo(h * 0.1, 0); ctx.stroke(); ctx.restore(); }
      // casco e torre
      ctx.beginPath(); ctx.moveTo(-w * 0.46, -h * 0.34); ctx.lineTo(-w * 0.4, -h * 0.58); ctx.lineTo(w * 0.42, -h * 0.58); ctx.lineTo(w * 0.5, -h * 0.34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.22, -h * 0.58); ctx.quadraticCurveTo(-w * 0.18, -h * 0.95, w * 0.05, -h * 0.95); ctx.quadraticCurveTo(w * 0.22, -h * 0.95, w * 0.24, -h * 0.58); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(w * 0.18, -h * 0.78); ctx.rotate(-v.aim); ctx.lineWidth = lw * 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.42, 0); ctx.stroke(); ctx.lineWidth = lw * 3.2; ctx.beginPath(); ctx.moveTo(w * 0.4, 0); ctx.lineTo(w * 0.45, 0); ctx.stroke(); ctx.restore();
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-w * 0.08, -h * 0.95); ctx.lineTo(-w * 0.08, -h * 1.1); ctx.stroke(); // antena
      if (v.driver) { ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(-w * 0.02, -h * 0.98, h * 0.09, Math.PI, 0); ctx.fill(); }
    } else if (v.type === 'heli') {
      // hélice principal (gira) e cauda
      ctx.beginPath(); ctx.moveTo(-w * 0.08, -h * 0.82); ctx.lineTo(-w * 0.08, -h * 1.02); ctx.stroke();
      const rl = w * 0.62 * Math.abs(Math.cos(v.rotor)); ctx.globalAlpha = 0.85; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo(-w * 0.08 - rl, -h * 1.03); ctx.lineTo(-w * 0.08 + rl, -h * 1.03); ctx.stroke();
      ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.ellipse(-w * 0.08, -h * 1.03, w * 0.62, h * 0.06, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(-w * 0.2, -h * 0.5); ctx.lineTo(-w * 0.62, -h * 0.62); ctx.lineTo(-w * 0.62, -h * 0.46); ctx.lineTo(-w * 0.2, -h * 0.32); ctx.stroke();
      ctx.save(); ctx.translate(-w * 0.62, -h * 0.58); ctx.rotate(v.rotor * 1.3); ctx.beginPath(); ctx.moveTo(-h * 0.2, 0); ctx.lineTo(h * 0.2, 0); ctx.stroke(); ctx.restore();
      // corpo e cabine
      ctx.beginPath(); ctx.moveTo(-w * 0.25, -h * 0.82); ctx.quadraticCurveTo(w * 0.32, -h * 0.9, w * 0.42, -h * 0.45); ctx.quadraticCurveTo(w * 0.38, -h * 0.18, w * 0.1, -h * 0.18); ctx.lineTo(-w * 0.25, -h * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
      const gl = ctx.createLinearGradient(0, -h * 0.8, 0, -h * 0.4); gl.addColorStop(0, 'rgba(160,210,255,0.55)'); gl.addColorStop(1, 'rgba(60,110,170,0.25)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(w * 0.05, -h * 0.78); ctx.quadraticCurveTo(w * 0.3, -h * 0.8, w * 0.37, -h * 0.48); ctx.lineTo(w * 0.05, -h * 0.48); ctx.closePath(); ctx.fill();
      if (v.driver) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w * 0.16, -h * 0.6, h * 0.1, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-w * 0.22, 0); ctx.lineTo(w * 0.22, 0); ctx.moveTo(-w * 0.12, 0); ctx.lineTo(-w * 0.1, -h * 0.2); ctx.moveTo(w * 0.1, 0); ctx.lineTo(w * 0.08, -h * 0.2); ctx.stroke();
      if (!v.onGround && ['night', 'storm', 'tower'].includes(stage.theme) && !v.dead) { // farol
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowBlur = 0; const g = ctx.createLinearGradient(w * 0.35, -h * 0.3, w * 1.2, h * 4); g.addColorStop(0, 'rgba(255,250,220,0.35)'); g.addColorStop(1, 'rgba(255,250,220,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w * 0.35, -h * 0.3); ctx.lineTo(w * 0.4, h * 5); ctx.lineTo(w * 1.6, h * 5); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    } else if (v.type === 'robot') {
      const s = Math.sin(v.walk), legA = s * 0.35, legB = -s * 0.35;
      const leg = (a, alpha) => { ctx.globalAlpha = alpha; ctx.lineWidth = lw * 3.4; ctx.beginPath(); const kx = Math.sin(a) * h * 0.2 + w * 0.08, ky = -h * 0.2; ctx.moveTo(0, -h * 0.42); ctx.lineTo(kx, ky); ctx.lineTo(Math.sin(a) * h * 0.25, 0); ctx.stroke(); ctx.lineWidth = lw * 5; ctx.beginPath(); ctx.moveTo(Math.sin(a) * h * 0.25 - w * 0.12, 0); ctx.lineTo(Math.sin(a) * h * 0.25 + w * 0.16, 0); ctx.stroke(); ctx.globalAlpha = 1; };
      leg(legB, 0.6); leg(legA, 1);
      ctx.lineWidth = lw; ctx.beginPath(); ctx.roundRect(-w * 0.42, -h * 0.86, w * 0.84, h * 0.46, 18); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-w * 0.16, -h * 1.0, w * 0.4, h * 0.16, 10); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.shadowColor = '#FF3B3B'; ctx.shadowBlur = 20; ctx.fillStyle = v.laser && v.laser.t < 0.7 && Math.floor(clock * 20) % 2 ? '#fff' : '#FF3B3B'; ctx.fillRect(w * 0.02, -h * 0.95, w * 0.2, h * 0.04); ctx.restore();
      // cabine com o chefe dentro
      const gl = ctx.createLinearGradient(0, -h * 0.8, 0, -h * 0.55); gl.addColorStop(0, 'rgba(200,160,255,0.5)'); gl.addColorStop(1, 'rgba(80,40,140,0.3)');
      ctx.fillStyle = gl; ctx.fillRect(-w * 0.28, -h * 0.8, w * 0.36, h * 0.2);
      if (v.driver) { ctx.fillStyle = '#0C0E13'; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-w * 0.1, -h * 0.68, h * 0.05, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = col; ctx.lineWidth = lw * 3; const arm = Math.sin(v.t * 2) * 0.1;
      ctx.beginPath(); ctx.moveTo(w * 0.36, -h * 0.78); ctx.lineTo(w * 0.62, -h * (0.62 + arm)); ctx.stroke(); ctx.lineWidth = lw * 6; ctx.beginPath(); ctx.moveTo(w * 0.62, -h * (0.62 + arm)); ctx.lineTo(w * 0.72, -h * (0.62 + arm)); ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(-w * 0.36, -h * 0.78); ctx.lineTo(-w * 0.55, -h * (0.55 - arm)); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (v.type === 'robot' && v.laser && v.laser.ex !== undefined) { // feixe
      const L = v.laser, on = L.t >= 0.7;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = on ? '#FF4A4A' : 'rgba(255,80,80,0.35)'; ctx.shadowColor = '#FF3B3B'; ctx.shadowBlur = 30; ctx.lineWidth = on ? 18 + Math.sin(clock * 60) * 5 : 2;
      ctx.beginPath(); ctx.moveTo(L.x0, L.y0); ctx.lineTo(L.ex, L.ey); ctx.stroke();
      if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); }
      ctx.restore();
    }
    if (v.chuteOpen) {}
  }
  // paraquedas dos soldados que descem
  for (const p of fighters) if (p.chute && !p.out) {
    const S = SC(p); ctx.save(); ctx.strokeStyle = '#E8ECF4'; ctx.lineWidth = 1.5; ctx.fillStyle = '#5A6270'; ctx.globalAlpha = 0.9;
    const cx = p.x, cy = p.y - 190 * S; ctx.beginPath(); ctx.arc(cx, cy, 55 * S, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 55 * S, cy); ctx.lineTo(p.x, p.y - 80 * S); ctx.lineTo(cx + 55 * S, cy); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y - 80 * S); ctx.stroke(); ctx.restore();
  }
}
function drawVehicleHints() { // "▼▼ entrar" em cima de veículo vazio quando um jogador está perto
  const sc = SCL();
  for (const v of vehicles) {
    if (v.dead || v.driver || v.locked || v.type === 'robot') continue;
    const near = fighters.some(p => p.human && alive(p) && !p.veh && Math.abs(p.x - v.x) < v.w / 2 + 120 * sc && Math.abs(p.y - v.y) < 140 * sc);
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `900 ${18 * sc}px ${FONT}`; ctx.fillStyle = '#FFE45C'; ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 12;
    ctx.globalAlpha = near ? 0.75 + 0.25 * Math.sin(clock * 6) : 0.35;
    ctx.fillText(near ? '▼▼ ENTRAR' : v.label.toUpperCase(), v.x, v.y - v.h - 24 * sc); ctx.restore();
  }
}

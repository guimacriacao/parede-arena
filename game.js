// ================== Parede Arena · motor do jogo ==================
// Mundo lógico 1600x900. Tudo escala por arena.scale e pelo tamanho de cada boneco (proteína).
// Bonecos com esqueleto (cotovelos e joelhos) e animação por quadros-chave: golpes de boxe, kung fu e capoeira.

const W = 1600, H = 900, MAX_HP = 100;
const COLORS = ['#59D8FF', '#FF7466'];
const LINE = '#EAF2FF';
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const ITEM = {
  staff:   { name: 'Bastão',       color: '#FFB347' },
  sword:   { name: 'Espada',       color: '#E8F0FF' },
  gun:     { name: 'Arma',         color: '#F4F4F4' },
  flame:   { name: 'Lança-chamas', color: '#FF8A2B' },
  rocket:  { name: 'Míssil',       color: '#C9A0FF' },
  protein: { name: 'Proteína',     color: '#9DFF5C' },
};
const WEAPONS = ['none', 'staff', 'sword', 'gun', 'flame', 'rocket'];
const FIREARMS = ['gun', 'flame', 'rocket'];
const AMMO = { gun: 6, rocket: 2 }, RELOAD = { gun: 1.6, rocket: 3 };
const FUEL = 100;
const SPECIAL_DMG = MAX_HP / 3;   // especial tira 1/3 do sangue
const ENERGY = 100;               // barra do especial
const D2R = Math.PI / 180;
const snd = (n, o) => window.SFX && SFX.play(n, o);
const CHARGE = 0.75; // tempo da aura antes do especial

// ================== Esqueleto e poses ==================
// Ângulos em graus, boneco olhando para a direita. Membros: 0 = para baixo, 90 = para a frente, 180 = para cima, -90 = para trás.
// Tronco: 0 = em pé, positivo = inclinado para a frente. hh = altura do quadril (fração da altura do boneco).
// Perna: { f: [dx, levanta] } = pé apoiado (o joelho é calculado) · { a: [coxa, canela] } = ângulos livres (chutes).
// rot = giro no plano (mortal, deitado) · turn = giro em volta do próprio eixo (armada, voadora giratória).
const L = { torso: .27, head: .39, hr: .085, ua: .15, fa: .15, th: .22, sh: .23 };
function ik(dx, dy) {
  const a = L.th, b = L.sh; let d = Math.hypot(dx, dy);
  const max = a + b - 0.002, min = 0.06;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; } else if (d < min) { const k = min / (d || 1e-6); dx *= k; dy *= k; d = min; }
  const base = Math.atan2(dx, dy);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const th = base + al, kx = a * Math.sin(th), ky = a * Math.cos(th);
  return [th / D2R, Math.atan2(dx - kx, dy - ky) / D2R];
}
const NUM = ['t', 'ua', 'fa', 'ub', 'fb', 'hh', 'hx', 'rot', 'turn'];
function resolve(p) {
  const o = {}; for (const n of NUM) o[n] = p[n] || 0;
  const leg = (s) => s.a ? s.a.slice() : ik(s.f[0], p.hh - (s.f[1] || 0));
  o.lf = leg(p.lf); o.lb = leg(p.lb); return o;
}
function mix(a, b, k) {
  const o = {}; for (const n of NUM) o[n] = a[n] + (b[n] - a[n]) * k;
  o.lf = [a.lf[0] + (b.lf[0] - a.lf[0]) * k, a.lf[1] + (b.lf[1] - a.lf[1]) * k];
  o.lb = [a.lb[0] + (b.lb[0] - a.lb[0]) * k, a.lb[1] + (b.lb[1] - a.lb[1]) * k];
  return o;
}
const ease = (k) => k * k * (3 - 2 * k);
function sample(kf, t) {
  if (t <= kf[0][0]) return kf[0][1];
  for (let i = 1; i < kf.length; i++) if (t <= kf[i][0]) { const [t0, a] = kf[i - 1], [t1, b] = kf[i]; return mix(a, b, ease((t - t0) / ((t1 - t0) || 1))); }
  return kf[kf.length - 1][1];
}

const STANCE = { t: 10, ua: 35, fa: 150, ub: 25, fb: 165, hh: .42, lf: { f: [.12, 0] }, lb: { f: [-.15, 0] } };
const AIRP = { t: 5, ua: 60, fa: 150, ub: 40, fb: 165, hh: .5, lf: { a: [75, -15] }, lb: { a: [20, -45] } };
const CROUCHP = { ...STANCE, hh: .27, t: 25, lf: { f: [.2, 0] }, lb: { f: [-.17, 0] }, ua: 45, fa: 150, ub: 30, fb: 165 };
const R = {
  stance: resolve(STANCE), air: resolve(AIRP), crouch: resolve(CROUCHP),
  fall: resolve({ ...AIRP, ua: 80, fa: 120, ub: 60, fb: 140, lf: { a: [30, -5] }, lb: { a: [-15, 5] } }),
  dash: resolve({ ...STANCE, t: 30, ua: -40, fa: 10, ub: 70, fb: 120, lf: { f: [.22, .02] }, lb: { f: [-.25, .06] }, hh: .4 }),
  hurt: resolve({ ...STANCE, t: -22, ua: 140, fa: 170, ub: -20, fb: 30, lf: { f: [.2, 0] }, lb: { f: [-.18, 0] } }),
  block: resolve({ ...STANCE, t: 0, ua: 60, fa: 175, ub: 45, fb: 172, hh: .4, lf: { f: [.14, 0] }, lb: { f: [-.2, 0] } }),
  cblock: resolve({ ...CROUCHP, ua: 60, fa: 175, ub: 45, fb: 172 }),
  down: resolve({ t: 10, ua: 170, fa: 175, ub: 150, fb: 160, hh: .06, lf: { a: [8, 5] }, lb: { a: [-5, -8] }, rot: -90 }),
  tuck: resolve({ t: 30, ua: 90, fa: 160, ub: 60, fb: 150, hh: .4, lf: { a: [100, -20] }, lb: { a: [80, -40] } }),
};

// ================== Golpes ==================
// kf = quadros-chave [tempo, pose]. hits = janelas de acerto: x/y em fração da altura do boneco (x para a frente, y para cima a partir do pé).
// Dano em pontos de sangue (sangue total = 100): pancada normal tira de 2 a 5.
const S0 = STANCE, A0 = AIRP, C0 = CROUCHP;
const K = (base, ...frames) => frames.map(([t, o]) => [t, resolve({ ...base, ...o })]);
const MV = {
  // ---- soco: sequência jab → direto → gancho → palma dupla (kung fu)
  jab: { total: .22, kf: K(S0, [0, {}], [.06, { ua: 85, fa: 88, t: 14 }], [.13, { ua: 85, fa: 88, t: 14 }], [.22, {}]),
    hits: [{ t0: .05, t1: .12, x: [.1, .62], y: [.55, .82], dmg: 2, kx: 180, ky: 0, stun: .32 }] },
  direto: { total: .28, kf: K(S0, [0, {}], [.08, { ub: 88, fb: 90, ua: 20, fa: 165, t: 22, turn: 25, lf: { f: [.16, 0] }, lb: { f: [-.18, 0] } }], [.16, { ub: 88, fb: 90, ua: 20, fa: 165, t: 22, turn: 25, lf: { f: [.16, 0] }, lb: { f: [-.18, 0] } }], [.28, {}]),
    hits: [{ t0: .07, t1: .15, x: [.1, .68], y: [.55, .82], dmg: 3, kx: 240, ky: 0, stun: .34 }] },
  gancho: { total: .4, kf: K(S0, [0, {}], [.08, { hh: .35, t: 25, ua: 10, fa: 60, lf: { f: [.16, 0] }, lb: { f: [-.2, 0] } }], [.16, { hh: .47, t: -8, ua: 150, fa: 175, lb: { f: [-.12, .05] } }], [.26, { hh: .47, t: -8, ua: 150, fa: 175, lb: { f: [-.12, .05] } }], [.4, {}]),
    hits: [{ t0: .13, t1: .22, x: [.05, .5], y: [.6, 1.05], dmg: 4, kx: 160, ky: 700, stun: .5 }] },
  palma: { total: .45, kf: K(S0, [0, {}], [.1, { hh: .4, t: -5, ua: 20, fa: 20, ub: 20, fb: 20, lb: { f: [-.1, 0] } }], [.18, { hh: .33, t: 15, ua: 88, fa: 80, ub: 85, fb: 75, lf: { f: [.28, 0] }, lb: { f: [-.22, 0] } }], [.3, { hh: .33, t: 15, ua: 88, fa: 80, ub: 85, fb: 75, lf: { f: [.28, 0] }, lb: { f: [-.22, 0] } }], [.45, {}]),
    hits: [{ t0: .16, t1: .26, x: [.1, .72], y: [.4, .78], dmg: 5, kx: 800, ky: 300, stun: .5, kd: true }] },
  // ---- chute: sequência chute baixo → chute médio → armada (capoeira) → voadora giratória
  chuteBaixo: { total: .32, kf: K(S0, [0, {}], [.08, { t: 0, hh: .44, lf: { a: [70, 10] } }], [.14, { t: -5, hh: .44, lf: { a: [75, 70] }, ub: 40, fb: 170 }], [.2, { t: -5, hh: .44, lf: { a: [75, 70] }, ub: 40, fb: 170 }], [.32, {}]),
    hits: [{ t0: .12, t1: .2, x: [.1, .62], y: [.05, .38], dmg: 3, kx: 220, ky: 0, stun: .32 }] },
  chuteMedio: { total: .38, kf: K(S0, [0, {}], [.1, { t: 0, hh: .44, lf: { a: [140, 60] } }], [.17, { t: -25, hh: .46, lf: { a: [95, 95] }, ua: 60, fa: 140 }], [.26, { t: -25, hh: .46, lf: { a: [95, 95] }, ua: 60, fa: 140 }], [.38, {}]),
    hits: [{ t0: .15, t1: .25, x: [.1, .82], y: [.3, .66], dmg: 4, kx: 380, ky: 0, stun: .36 }] },
  armada: { total: .55, kf: K(S0, [0, {}], [.1, { turn: 120, t: -10, lf: { a: [60, 20] } }], [.25, { turn: 270, t: -30, hh: .46, lf: { a: [130, 135] } }], [.38, { turn: 360, t: -25, hh: .46, lf: { a: [120, 125] } }], [.55, { turn: 360 }]),
    hits: [{ t0: .2, t1: .36, x: [-.05, .82], y: [.5, 1.02], dmg: 5, kx: 600, ky: 400, stun: .5, kd: true }] },
  // ---- golpes com direção
  cotovelada: { total: .3, kf: K(S0, [0, {}], [.07, { ua: 95, fa: -80, t: 25, lf: { f: [.2, 0] }, lb: { f: [-.16, 0] } }], [.16, { ua: 95, fa: -80, t: 25, lf: { f: [.2, 0] }, lb: { f: [-.16, 0] } }], [.3, {}]),
    hits: [{ t0: .06, t1: .15, x: [.05, .42], y: [.58, .86], dmg: 3, kx: 260, ky: 0, stun: .38 }] },
  socoGiratorio: { total: .42, kf: K(S0, [0, {}], [.1, { turn: 180, ua: 60, fa: 100 }], [.2, { turn: 360, ua: 90, fa: 92, t: 10 }], [.3, { turn: 360, ua: 90, fa: 92, t: 10 }], [.42, { turn: 360 }]),
    hits: [{ t0: .17, t1: .27, x: [.1, .66], y: [.58, .86], dmg: 4, kx: 350, ky: 0, stun: .42 }] },
  socoBaixo: { total: .24, crouch: true, kf: K(C0, [0, {}], [.06, { ua: 80, fa: 85 }], [.13, { ua: 80, fa: 85 }], [.24, {}]),
    hits: [{ t0: .05, t1: .12, x: [.1, .58], y: [.22, .5], dmg: 2, kx: 150, ky: 0, stun: .28 }] },
  joelhada: { total: .36, kf: K(S0, [0, {}], [.08, { t: -5, hh: .46, lf: { a: [110, -20] }, ua: 70, fa: 40, ub: 60, fb: 40 }], [.16, { t: 5, hh: .46, hx: .05, lf: { a: [128, -12] }, ua: 80, fa: 20, ub: 70, fb: 25 }], [.26, { t: 5, hh: .46, hx: .05, lf: { a: [128, -12] }, ua: 80, fa: 20, ub: 70, fb: 25 }], [.36, {}]),
    hits: [{ t0: .12, t1: .22, x: [.05, .42], y: [.35, .72], dmg: 4, kx: 200, ky: 380, stun: .42 }] },
  chuteAlto: { total: .45, kf: K(S0, [0, {}], [.1, { t: -10, lf: { a: [110, 60] } }], [.18, { t: -30, hh: .45, lf: { a: [170, 175] }, ua: 40, fa: 130 }], [.28, { t: -30, hh: .45, lf: { a: [170, 175] }, ua: 40, fa: 130 }], [.45, {}]),
    hits: [{ t0: .15, t1: .26, x: [0, .45], y: [.5, 1.15], dmg: 4, kx: 120, ky: 800, stun: .55 }] },
  rasteira: { total: .55, crouch: true, kf: K(C0, [0, {}], [.1, { hh: .2, t: 70, ua: 0, fa: 0, ub: 10, fb: 0, lb: { f: [-.05, 0] }, lf: { a: [60, 30] } }], [.22, { hh: .18, t: 70, ua: 0, fa: 0, ub: 10, fb: 0, turn: 200, lf: { a: [95, 92] }, lb: { f: [-.05, 0] } }], [.35, { hh: .18, t: 70, ua: 0, fa: 0, ub: 10, fb: 0, turn: 360, lf: { a: [92, 92] }, lb: { f: [-.05, 0] } }], [.55, { turn: 360 }]),
    hits: [{ t0: .18, t1: .36, x: [-.3, .78], y: [0, .2], dmg: 4, kx: 150, ky: 300, stun: .5, kd: true }] },
  // ---- no ar
  socoAereo: { total: .3, air: true, kf: K(A0, [0, {}], [.05, { ua: 75, fa: 70 }], [.18, { ua: 75, fa: 70 }], [.3, {}]),
    hits: [{ t0: .04, t1: .18, x: [.05, .6], y: [.42, .78], dmg: 3, kx: 250, ky: 150, stun: .32 }] },
  martelo: { total: .36, air: true, kf: K(A0, [0, {}], [.08, { ua: 170, fa: 175, t: -10 }], [.16, { ua: 70, fa: 30, t: 20 }], [.26, { ua: 70, fa: 30, t: 20 }], [.36, {}]),
    hits: [{ t0: .12, t1: .24, x: [.05, .5], y: [.1, .65], dmg: 3, kx: 150, ky: -400, stun: .42 }] },
  voadora: { total: .5, air: true, vel: [420, null], kf: K(A0, [0, {}], [.06, { t: -15, lf: { a: [100, 100] }, lb: { a: [30, -60] }, ua: 40, fa: 130 }], [.4, { t: -15, lf: { a: [100, 100] }, lb: { a: [30, -60] }, ua: 40, fa: 130 }], [.5, {}]),
    hits: [{ t0: .05, t1: .4, x: [.05, .78], y: [.25, .62], dmg: 4, kx: 450, ky: 200, stun: .38 }] },
  tornado: { total: .55, air: true, vel: [380, null], kf: K(A0, [0, {}], [.15, { turn: 300, lf: { a: [60, 40] } }], [.3, { turn: 540, t: -20, lf: { a: [110, 110] } }], [.45, { turn: 720, t: -15, lf: { a: [100, 100] } }], [.55, { turn: 720 }]),
    hits: [{ t0: .2, t1: .45, x: [-.1, .82], y: [.25, .72], dmg: 5, kx: 600, ky: 450, stun: .5, kd: true }] },
  chutePraBaixo: { total: 1.2, air: true, endOnLand: true, bounce: true, vel: [520, 1000], kf: K(A0, [0, {}], [.06, { t: 15, lf: { a: [40, 40] }, lb: { a: [-20, -110] }, ua: 10, fa: 170 }], [1.2, { t: 15, lf: { a: [40, 40] }, lb: { a: [-20, -110] }, ua: 10, fa: 170 }]),
    hits: [{ t0: .06, t1: 1.2, x: [.05, .58], y: [-.05, .38], dmg: 4, kx: 300, ky: 300, stun: .42 }] },
  mortal: { total: .5, air: true, inv: .35, chain: false, vel: [-480, -700], kf: K(A0, [0, {}], [.2, { rot: -180, ua: 120, fa: 60, lf: { a: [120, -30] }, lb: { a: [110, -20] } }], [.45, { rot: -360, lf: { a: [100, -60] }, lb: { a: [90, -50] } }], [.5, { rot: -360 }]), hits: [] },
  // ---- armas (o botão de soco usa a arma)
  bastao1: { total: .38, weapon: true, kf: K(S0, [0, {}], [.08, { ua: 20, fa: -40, t: 0, turn: -20 }], [.16, { ua: 80, fa: 95, t: 20, turn: 10, lf: { f: [.2, 0] } }], [.26, { ua: 80, fa: 95, t: 20, turn: 10, lf: { f: [.2, 0] } }], [.38, {}]),
    hits: [{ t0: .13, t1: .24, x: [0, 1.1], y: [.45, .88], dmg: 3, kx: 300, ky: 0, stun: .38 }] },
  bastao2: { total: .42, weapon: true, kf: K(S0, [0, {}], [.1, { ua: 160, fa: 200, t: -10 }], [.2, { ua: 80, fa: 60, t: 25, lf: { f: [.2, 0] } }], [.3, { ua: 80, fa: 60, t: 25, lf: { f: [.2, 0] } }], [.42, {}]),
    hits: [{ t0: .18, t1: .28, x: [0, 1.0], y: [.2, 1.0], dmg: 4, kx: 300, ky: 200, stun: .42 }] },
  bastao3: { total: .52, weapon: true, kf: K(S0, [0, {}], [.12, { turn: 180, ua: 60, fa: 90 }], [.26, { turn: 360, ua: 90, fa: 90, t: 25, hh: .36, lf: { f: [.3, 0] }, lb: { f: [-.22, 0] } }], [.36, { turn: 360, ua: 90, fa: 90, t: 25, hh: .36, lf: { f: [.3, 0] }, lb: { f: [-.22, 0] } }], [.52, { turn: 360 }]),
    hits: [{ t0: .24, t1: .34, x: [0, 1.25], y: [.48, .82], dmg: 5, kx: 750, ky: 300, stun: .5, kd: true }] },
  espada1: { total: .34, weapon: true, kf: K(S0, [0, {}], [.08, { ua: 150, fa: 190, t: -5 }], [.16, { ua: 60, fa: 40, t: 20, lf: { f: [.2, 0] } }], [.24, { ua: 60, fa: 40, t: 20, lf: { f: [.2, 0] } }], [.34, {}]),
    hits: [{ t0: .12, t1: .2, x: [0, .95], y: [.2, 1.0], dmg: 3, kx: 250, ky: 0, stun: .38 }] },
  espada2: { total: .36, weapon: true, kf: K(S0, [0, {}], [.08, { ua: 30, fa: 20, t: 15 }], [.16, { ua: 140, fa: 160, t: -5 }], [.24, { ua: 140, fa: 160, t: -5 }], [.36, {}]),
    hits: [{ t0: .12, t1: .22, x: [0, .95], y: [.3, 1.1], dmg: 4, kx: 200, ky: 500, stun: .48 }] },
  espada3: { total: .5, weapon: true, kf: K(S0, [0, {}], [.12, { turn: 180, ua: 90, fa: 90 }], [.26, { turn: 360, ua: 90, fa: 92, t: 15 }], [.34, { turn: 360, ua: 90, fa: 92, t: 15 }], [.5, { turn: 360 }]),
    hits: [{ t0: .18, t1: .32, x: [-.3, 1.0], y: [.35, .92], dmg: 5, kx: 650, ky: 350, stun: .5, kd: true }] },
  tiro: { total: .26, weapon: true, fire: .05, kf: K(S0, [0, {}], [.04, { ua: 90, fa: 90 }], [.2, { ua: 90, fa: 90 }], [.26, {}]), hits: [] },
  fogo: { total: .55, weapon: true, kf: K(S0, [0, {}], [.06, { ua: 88, fa: 88, ub: 75, fb: 80, t: 15 }], [.5, { ua: 88, fa: 88, ub: 75, fb: 80, t: 15 }], [.55, {}]), hits: [] },
  missil: { total: .6, weapon: true, fire: .15, kf: K(S0, [0, {}], [.1, { ua: 95, fa: 95, ub: 85, fb: 95, t: -5 }], [.25, { ua: 100, fa: 100, ub: 85, fb: 95, t: -20, hx: -.05 }], [.6, {}]), hits: [] },
};
MV.tornadoChao = { ...MV.tornado, vel: [300, -720] };
// especial: jab, direto, joelhada, cotovelada, armada e palma dupla; 6 golpes que somam 1/3 do sangue
{
  const sp = (t, x0 = 0) => ({ t0: t, t1: t + .08, x: [x0, .85], y: [.15, 1.05], dmg: SPECIAL_DMG / 6, kx: 120, ky: 60, stun: .4 });
  MV.special = { total: 1.5, chain: false, drive: [260, .95], kf: K(S0, [0, {}],
    [.1, { ua: 85, fa: 88, t: 14 }], [.2, { ub: 88, fb: 90, ua: 20, fa: 165, t: 22, turn: 25 }],
    [.32, { t: 5, hh: .46, lf: { a: [128, -12] }, ua: 80, fa: 20, ub: 70, fb: 25 }], [.46, { ua: 95, fa: -80, t: 25, lf: { f: [.2, 0] } }],
    [.6, { turn: 270, t: -30, hh: .46, lf: { a: [130, 135] } }], [.75, { turn: 360, t: -25, hh: .46, lf: { a: [120, 125] } }],
    [.95, { turn: 360, hh: .4, t: -5, ua: 20, fa: 20, ub: 20, fb: 20 }],
    [1.05, { turn: 360, hh: .33, t: 15, ua: 88, fa: 80, ub: 85, fb: 75, lf: { f: [.28, 0] }, lb: { f: [-.22, 0] } }],
    [1.25, { turn: 360, hh: .33, t: 15, ua: 88, fa: 80, ub: 85, fb: 75, lf: { f: [.28, 0] }, lb: { f: [-.22, 0] } }], [1.5, { turn: 360 }]),
    hits: [sp(.1), sp(.2), sp(.32), sp(.46), sp(.68, -.1), { ...sp(1.05), kx: 900, ky: 600, stun: .5, kd: true }] };
}
for (const k in MV) MV[k].hits = MV[k].hits || [];
// Peso dos golpes: forte arremessa para trás, gancho e chute alto jogam para cima, martelo aéreo crava no chão.
const KNOCK = {
  jab: { kx: 220 }, direto: { kx: 340 }, cotovelada: { kx: 320 }, socoGiratorio: { kx: 520 },
  gancho: { kx: 140, ky: 1150, kd: true }, chuteAlto: { kx: 100, ky: 1200, kd: true }, joelhada: { kx: 160, ky: 620 },
  palma: { kx: 1150, ky: 420, kd: true }, chuteMedio: { kx: 650, ky: 200 }, armada: { kx: 1000, ky: 520, kd: true },
  rasteira: { kx: 160, ky: 420, kd: true }, voadora: { kx: 750, ky: 300 }, tornado: { kx: 1000, ky: 620, kd: true },
  martelo: { kx: 120, ky: -700, kd: true }, chutePraBaixo: { kx: 350, ky: 380 },
  bastao2: { ky: 380 }, bastao3: { kx: 1100, ky: 460 }, espada2: { ky: 700 }, espada3: { kx: 1000, ky: 500 },
};
for (const k in KNOCK) Object.assign(MV[k].hits[0], KNOCK[k]);
MV.tornadoChao.hits = MV.tornado.hits;
MV.special.hits[5] = { ...MV.special.hits[5], kx: 1300, ky: 750 };
const BULLET_HIT = { dmg: 4, kx: 320, ky: 120, stun: .3 };
const ROCKET_HIT = { dmg: 7, kx: 900, ky: 950, stun: .5, kd: true };
const FLAME_HIT = { dmg: 1, kx: 160, ky: 80, stun: .22, fire: true };

// ================== Estado ==================
let arena = { shapes: [{ id: 's1', kind: 'platform', x: 200, y: 760, w: 1200, h: 12 }], spawns: [{ x: 500, y: 700 }, { x: 1100, y: 700 }], scale: 1, items: true };
let mode = 'edit', calib = false, lobby = { players: [false, false], url: '' };
const netKeys = [{}, {}], kbKeys = [{}, {}];
const TAP_KEYS = ['up', 'down', 'left', 'right', 'lp', 'lk', 'sp'];
const taps = [{}, {}];
const latch = (i, prev, next) => { for (const n of TAP_KEYS) if (next[n] && !prev[n]) taps[i][n] = true; };
const keysOf = (i) => { const a = netKeys[i], b = kbKeys[i]; return { left: a.left || b.left, right: a.right || b.right, up: a.up || b.up, down: a.down || b.down, blk: a.blk || b.blk }; };
const choices = [{ w: 'none', c: 'm' }, { w: 'none', c: 'm' }]; // arma e personagem escolhidos no controle
function setChoice(i, w) { if (WEAPONS.includes(w)) choices[i].w = w; }
function setChar(i, c) { if (c === 'm' || c === 'f') choices[i].c = c; }
let players = [], particles = [], stains = [], bullets = [], items = [], round = { phase: 'fight', t: 0, winner: -1 }, clock = 0, hitstop = 0, itemTimer = 6, shake = 0;
let superT = 0, superBy = -1, roundNo = 0; // superT: congelamento da aura do especial

// Teclado (teste): P1 A/D andar, W pular, S abaixar, F soco, G chute, R defesa, T especial, 1-6 arma, 7 homem/mulher
//                  P2 setas, K soco, L chute, I defesa, O especial
const KB = { KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'up'], KeyS: [0, 'down'], KeyF: [0, 'lp'], KeyG: [0, 'lk'], KeyR: [0, 'blk'], KeyT: [0, 'sp'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'], KeyK: [1, 'lp'], KeyL: [1, 'lk'], KeyI: [1, 'blk'], KeyO: [1, 'sp'] };
addEventListener('keydown', e => {
  const d = /^Digit([1-7])$/.exec(e.code);
  if (d) { const n = +d[1]; if (n <= 6) setChoice(0, WEAPONS[n - 1]); else setChar(0, choices[0].c === 'm' ? 'f' : 'm'); return; }
  const k = KB[e.code]; if (k) { if (!e.repeat) taps[k[0]][k[1]] = true; kbKeys[k[0]][k[1]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { const k = KB[e.code]; if (k) kbKeys[k[0]][k[1]] = false; });

// ================== Jogadores ==================
function makePlayer(i) {
  const sp = arena.spawns[i] || { x: 400 + i * 800, y: 700 };
  return { i, x: sp.x, y: sp.y, vx: 0, vy: 0, facing: i === 0 ? 1 : -1, onGround: false, jumps: 0, hp: MAX_HP, hpShow: MAX_HP,
    atk: null, cd: 0, stun: 0, anim: 0, flash: 0, inv: 0, crouch: false, dashT: 0, dropT: 0, flipT: 0,
    lastF: -9, lastB: -9, lastD: -9, lastL: -9, lastR: -9, combo: 0, comboT: -9, dz: 0, dizzy: 0, tumble: false, spin: 0, down: 0, rise: 0,
    size: 1, sizeTarget: 1, bigT: 0, weapon: null, block: 0, guard: false, energy: 0, ammo: 0, reload: 0, fuel: FUEL, fuelIdle: 0,
    buf: null, chainN: 0, airAtk: 0, climb: null, climbCd: 0, climbPh: 0, walkPh: 0, hitsCount: 0, hitsShow: 0, lastHitT: -9, disp: null };
}
function startRound() {
  players = [makePlayer(0), makePlayer(1)];
  particles = []; stains = []; bullets = []; items = []; itemTimer = 5;
  round = { phase: mode === 'play' ? 'count' : 'fight', t: 0, winner: -1 };
  superT = 0; superBy = -1;
  if (mode === 'play') { roundNo++; window.SFX && SFX.music(roundNo); } else window.SFX && SFX.stop();
}
const SC = (p) => (arena.scale || 1) * p.size;
const dims = (p) => { const S = SC(p); return { S, w: 28 * S, h: 86 * S * (p.crouch ? 0.62 : (p.down > 0 ? 0.25 : 1)) }; };
const canAct = (p) => p.stun <= 0 && !p.tumble && p.down <= 0 && p.rise <= 0 && p.dizzy <= 0;
function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }

// Escolhe o golpe pelo botão, pela direção (relativa a quem está olhando) e pelo passo da sequência
function choose(p, b, n) {
  const w = p.weapon, air = !p.onGround && !p.climb;
  if (b.btn === 'lp' && w) {
    if (w === 'gun') return p.reload > 0 ? null : 'tiro';
    if (w === 'rocket') return p.reload > 0 ? null : 'missil';
    if (w === 'flame') return p.fuel > 10 ? 'fogo' : null;
    if (n > 2) return null;
    return (w === 'staff' ? ['bastao1', 'bastao2', 'bastao3'] : ['espada1', 'espada2', 'espada3'])[n];
  }
  if (p.climb) return b.btn === 'lp' ? 'socoAereo' : 'voadora';
  if (air) {
    if (p.airAtk >= 2) return null;
    if (b.btn === 'lp') return b.dir === 'down' ? 'martelo' : 'socoAereo';
    return b.dir === 'down' ? 'chutePraBaixo' : b.dir === 'fwd' ? 'tornado' : 'voadora';
  }
  if (b.dir === 'down') return b.btn === 'lp' ? 'socoBaixo' : 'rasteira';
  if (b.dir === 'fwd') return b.btn === 'lp' ? 'cotovelada' : 'joelhada';
  if (b.dir === 'back') return b.btn === 'lp' ? 'socoGiratorio' : 'chuteAlto';
  return (b.btn === 'lp' ? ['jab', 'direto', 'gancho', 'palma'] : ['chuteBaixo', 'chuteMedio', 'armada', 'tornadoChao'])[Math.min(n, 3)];
}
function startMove(p, kind) {
  const m = MV[kind], sc = arena.scale || 1, root = Math.sqrt(p.size);
  p.atk = { kind, t: 0, hits: m.hits.map(() => false), hitAny: false, hitT: 9, fired: false, tick: 0 };
  p.guard = false;
  if (m.air && !p.onGround) p.airAtk++;
  if (m.vel && !p.climb) {
    if (m.vel[0] !== null) p.vx = p.facing * m.vel[0] * sc * root;
    if (m.vel[1] !== null) { p.vy = m.vel[1] * sc * root; p.onGround = false; }
  }
  if (m.inv) p.inv = Math.max(p.inv, m.inv);
  if (kind === 'mortal') snd('jump', { second: true });
  else if (kind.startsWith('espada')) snd('blade');
  else if (kind.startsWith('bastao')) snd('staff');
  else if (kind === 'fogo') snd('flame');
  else if (!m.fire && kind !== 'special') snd('swish', { kick: /chute|rasteira|voadora|tornado|armada|joelhada/i.test(kind) });
}
function climbWallAt(p) {
  const { w, h } = dims(p);
  return arena.shapes.find(r => r.kind === 'climb' && p.x > r.x - w * 0.3 && p.x < r.x + r.w + w * 0.3 && p.y > r.y + 6 && p.y - h < r.y + r.h);
}
function wallJump(p, dir) {
  const sc = arena.scale || 1, root = Math.sqrt(p.size);
  p.climb = null; p.climbCd = 0.35; p.vx = dir * 480 * sc * root; p.vy = -720 * sc * root; p.jumps = 1; p.facing = dir;
  burst(p.x, p.y - 40, LINE, 6, 160);
}

function step(p, dt) {
  const live = mode === 'play' && round.phase === 'fight';
  const k = live ? keysOf(p.i) : {};
  const t = taps[p.i]; if (!live) taps[p.i] = {};
  const tap = (n) => { if (t[n]) { t[n] = false; return true; } return false; };
  let tUp = tap('up');
  const tDown = tap('down'), tL = tap('left'), tR = tap('right'), tSp = tap('sp');
  const btn = tap('lp') ? 'lp' : tap('lk') ? 'lk' : null;

  p.stun -= dt; p.flash -= dt; p.inv -= dt; p.anim += dt; p.dashT -= dt; p.dropT -= dt; p.cd -= dt; p.block -= dt; p.flipT -= dt; p.climbCd -= dt; p.hitsShow -= dt;
  p.hpShow += (p.hp - p.hpShow) * Math.min(1, dt * 2.5);
  // arma escolhida no controle (troca quando não está golpeando)
  const want = choices[p.i].w === 'none' ? null : choices[p.i].w;
  if (want !== p.weapon && !p.atk) { p.weapon = want; p.ammo = AMMO[want] || 0; p.reload = 0; p.fuel = FUEL; }
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) p.ammo = AMMO[p.weapon] || 0; }
  if (!(p.atk && p.atk.kind === 'fogo')) { p.fuelIdle += dt; if (p.fuelIdle > 0.5) p.fuel = Math.min(FUEL, p.fuel + 35 * dt); }
  if (p.dizzy > 0) p.dizzy -= dt; else p.dz = Math.max(0, p.dz - 8 * dt);
  if (p.down > 0) { p.down -= dt; if (p.down <= 0) p.rise = 0.35; }
  else if (p.rise > 0) { p.rise -= dt; if (p.rise <= 0) p.inv = 0.7; }
  if (p.bigT > 0) { p.bigT -= dt; if (p.bigT <= 0) { p.sizeTarget = 1; burst(p.x, p.y - 40, ITEM.protein.color, 14, 260); } }
  p.size += (p.sizeTarget - p.size) * Math.min(1, dt * 5);

  const sc = arena.scale || 1, S = SC(p), root = Math.sqrt(p.size), o = players[1 - p.i], f = p.facing;
  const fwd = (k.right && f > 0) || (k.left && f < 0), back = (k.left && f > 0) || (k.right && f < 0);
  const tFwd = (tR && f > 0) || (tL && f < 0), tBack = (tL && f > 0) || (tR && f < 0);
  if (btn) p.buf = { btn, dir: k.down ? 'down' : fwd ? 'fwd' : back ? 'back' : '', t: clock };
  if (p.buf && clock - p.buf.t > 0.25) p.buf = null;

  if (canAct(p)) {
    // ---- parede escalável: segurar para cima encostado nela agarra
    const wall = !p.climb && p.climbCd <= 0 && !p.atk ? climbWallAt(p) : null;
    if (wall && k.up && (tUp || !p.onGround)) { snd('grab'); p.climb = wall.id; p.vx = p.vy = 0; p.jumps = 0; p.onGround = false; p.crouch = false; p.guard = false; tUp = false; }
    if (p.climb) {
      const r = arena.shapes.find(s => s.id === p.climb);
      if (!r) p.climb = null;
      else {
        const sp = 230 * sc * root, busy = !!p.atk;
        p.vy = busy ? 0 : ((k.down ? 1 : 0) - (k.up ? 1 : 0)) * sp;
        p.vx = busy ? 0 : ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * sp * 0.6;
        p.climbPh += (Math.abs(p.vy) + Math.abs(p.vx)) * dt * 0.035;
        if (o) p.facing = o.x > p.x ? 1 : -1;
        if (tL) { if (clock - p.lastL < 0.28) wallJump(p, -1); p.lastL = clock; }       // dois toques para o lado: pula da parede
        if (tR) { if (clock - p.lastR < 0.28) wallJump(p, 1); p.lastR = clock; }
        if (tDown) { if (clock - p.lastD < 0.3) { p.climb = null; p.climbCd = 0.4; } p.lastD = clock; } // dois toques para baixo: solta
      }
    }
    if (!p.climb) {
      const dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      p.guard = !!k.blk && !p.atk && p.onGround; // defesa: segura o botão
      p.crouch = p.onGround && !!k.down && (!p.atk || !!MV[p.atk.kind].crouch);
      if (p.onGround && !p.atk) {
        if (tFwd) { if (clock - p.lastF < 0.25) dash(p, f); p.lastF = clock; }
        if (tBack) { if (clock - p.lastB < 0.25) { startMove(p, 'mortal'); burst(p.x, p.y, LINE, 6, 140); } p.lastB = clock; } // mortal para trás
        if (tDown) { if (clock - p.lastD < 0.3 && standingOnPlatform(p)) { p.dropT = 0.3; p.onGround = false; p.crouch = false; p.y += 2; } p.lastD = clock; }
      }
      const run = 430 * sc * root, acc = (p.onGround ? 5200 : 2600) * sc * root;
      if (p.dashT > 0 || (p.atk && (MV[p.atk.kind].vel || MV[p.atk.kind].drive))) { /* mantém o impulso */ }
      else if (p.guard) p.vx *= Math.pow(0.002, dt);
      else if (!p.crouch && (!p.atk || !p.onGround)) {
        if (dir) { p.vx += dir * acc * dt; p.vx = Math.max(-run, Math.min(run, p.vx)); if (!p.onGround && !p.atk) p.facing = dir; }
        else if (p.onGround) p.vx *= Math.pow(0.0005, dt);
      } else p.vx *= Math.pow(0.002, dt);
      if (tUp && p.jumps < 2 && !p.atk) { // pulo: analógico para cima (o segundo pulo é um mortal para a frente)
        p.vy = -900 * sc * root; p.jumps++; p.onGround = false; p.crouch = false; p.guard = false;
        if (p.jumps === 2) p.flipT = 0.45;
        burst(p.x, p.y, LINE, 5, 120); snd('jump', { second: p.jumps === 2 });
      }
    }
    // ---- golpes
    if (tSp && p.energy >= ENERGY && !(p.atk && p.atk.kind === 'special') && !p.climb) {
      p.energy = 0; p.crouch = false; p.buf = null; p.chainN = 0; p.atk = null; p.guard = false;
      superT = CHARGE; superBy = p.i; snd('charge'); // aura com raios e tela escurecida; o golpe sai quando a aura termina
    } else if (p.buf) {
      const a = p.atk;
      if (!a) { if (p.cd <= 0) { const kind = choose(p, p.buf, 0); p.buf = null; if (kind) { p.chainN = 0; startMove(p, kind); } } }
      else if (a.hitAny && MV[a.kind].chain !== false && p.chainN < 3 && a.t >= a.hitT) { // sequência: golpe que acertou emenda no próximo
        const kind = choose(p, p.buf, p.chainN + 1); p.buf = null;
        if (kind) { p.chainN++; startMove(p, kind); }
      }
    }
  } else { p.crouch = false; p.guard = false; p.climb = null; if (!(p.atk && p.atk.kind === 'special')) p.atk = null; if (p.onGround && !p.tumble) p.vx *= Math.pow(p.down > 0 ? 0.001 : 0.05, dt); }

  // ---- golpe em andamento
  if (p.atk) {
    const a = p.atk, m = MV[a.kind]; a.t += dt;
    if (m.drive && a.t < m.drive[1]) p.vx = p.facing * m.drive[0] * sc * root;
    m.hits.forEach((h, j) => {
      if (a.hits[j] || a.t < h.t0 || a.t > h.t1 || !o || o.down > 0) return;
      const H0 = 86 * S, x1 = p.x + p.facing * h.x[0] * H0, x2 = p.x + p.facing * h.x[1] * H0;
      const bx = Math.min(x1, x2), bw = Math.abs(x2 - x1), by = p.y - h.y[1] * H0, bh = (h.y[1] - h.y[0]) * H0, od = dims(o);
      if (!overlap(bx, by, bw, bh, o.x - od.w / 2, o.y - od.h, od.w, od.h)) return;
      a.hits[j] = true;
      const res = hitPlayer(p, o, h, p.facing, p.facing > 0 ? Math.min(bx + bw, o.x) : Math.max(bx, o.x), by + bh / 2, a.kind === 'special');
      if (res) { a.hitAny = true; a.hitT = a.t; if (m.bounce) { p.vy = -520 * sc * root; a.t = m.total; } }
    });
    if (m.fire && !a.fired && a.t >= m.fire) { a.fired = true; fireWeapon(p, a.kind); }
    if (a.kind === 'fogo' && a.t > 0.06 && a.t < 0.5 && p.fuel > 0) flameStep(p, a, dt);
    if (p.atk && (a.t >= m.total || (m.endOnLand && p.onGround && a.t > 0.05))) { p.atk = null; p.cd = 0.04; }
  }

  // ---- física
  if (p.tumble) {
    p.spin += dt * (p.spinRate || 14) * -p.facing; p.flyT -= dt;
    if (p.flyT > 0 && Math.hypot(p.vx, p.vy) > 500 && Math.random() < 0.7) particles.push({ x: p.x, y: p.y - 40 * S, vx: -p.vx * 0.15, vy: -p.vy * 0.15, life: .25, t: 0, color: COLORS[p.i] }); // rastro de quem voa
  }
  const { w, h } = dims(p);
  if (p.climb) {
    const r = arena.shapes.find(s => s.id === p.climb);
    p.x = Math.max(r.x + 4, Math.min(r.x + r.w - 4, p.x + p.vx * dt));
    p.y += p.vy * dt;
    if (p.y - h * 0.55 < r.y && k.up) { p.y = r.y; p.vy = 0; p.onGround = true; p.climb = null; p.jumps = 0; burst(p.x, r.y, LINE, 5, 100); } // subiu no topo
    else if (p.y > r.y + r.h + h * 0.4) { p.climb = null; p.climbCd = 0.3; }  // passou do pé da parede: solta
    else if (p.y < r.y + h * 0.4) p.y = r.y + h * 0.4;
    p.onGround = false;
    // encostou no chão descendo: solta e fica de pé
    for (const s of arena.shapes) if (s.kind !== 'climb' && p.x > s.x && p.x < s.x + s.w && p.y >= s.y && p.y - 4 < s.y + 4 && p.vy > 0) { p.y = s.y; p.climb = null; p.onGround = true; p.climbCd = 0.3; }
  } else {
    const g = 2400 * sc * p.size;
    p.vy += g * dt; if (p.vy > 1700 * sc * root) p.vy = 1700 * sc * root;
    const prevBottom = p.y;
    p.x += p.vx * dt;
    for (const r of arena.shapes) if (r.kind === 'block' && overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
      if (p.vx > 0 || p.x < r.x + r.w / 2) p.x = r.x - w / 2 - 0.01; else p.x = r.x + r.w + w / 2 + 0.01;
      if (p.tumble && Math.abs(p.vx) > 300) { burst(p.x, p.y - 40 * S, LINE, 10, 240); shake = Math.max(shake, 0.12); snd('land'); }
      p.vx = p.tumble ? -p.vx * 0.4 : 0;
    }
    if (p.tumble && (p.x < w / 2 || p.x > W - w / 2) && Math.abs(p.vx) > 300) { p.vx = -p.vx * 0.45; burst(p.x < W / 2 ? w / 2 : W - w / 2, p.y - 40 * S, LINE, 12, 260); shake = Math.max(shake, 0.15); snd('land'); }
    p.x = Math.max(w / 2, Math.min(W - w / 2, p.x));
    const wasGround = p.onGround;
    p.y += p.vy * dt; p.onGround = false;
    for (const r of arena.shapes) {
      if (!(p.x + w / 2 > r.x && p.x - w / 2 < r.x + r.w)) continue;
      if (r.kind === 'platform' || r.kind === 'climb') { // plataforma e topo da parede escalável: sobe por baixo, pisa em cima
        if (p.dropT <= 0 && p.vy >= 0 && prevBottom <= r.y + 1 && p.y >= r.y) land(p, r.y);
      } else if (overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
        if (p.vy >= 0 && prevBottom <= r.y + 1) land(p, r.y);
        else if (p.vy < 0) { p.y = r.y + r.h + h; p.vy = 0; }
      }
    }
    if (!wasGround && p.onGround && p.atk && MV[p.atk.kind].air && !MV[p.atk.kind].endOnLand && p.atk.t > 0.05) { p.atk = null; p.cd = 0.06; }
  }
  if (p.y - h > H + 60) { // caiu da parede
    p.hp = Math.max(0, p.hp - 10);
    const sp = arena.spawns[p.i];
    Object.assign(p, { x: sp.x, y: sp.y - 40, vx: 0, vy: 0, inv: 1.2, atk: null, tumble: false, down: 0, rise: 0, dizzy: 0, stun: 0, climb: null });
    net({ type: 'hit', slot: p.i, strong: true });
  }

  // ---- pose suavizada (os golpes trocam rápido, o resto mistura com calma)
  const target = poseOf(p);
  p.disp = p.disp ? smooth(p.disp, target, Math.min(1, dt * (p.atk ? 60 : 22))) : target;
  if (p.onGround && Math.abs(p.vx) > 10) p.walkPh += p.vx * p.facing * dt * 0.034 / Math.max(0.3, S);
}
function smooth(cur, tg, k) {
  const o = {};
  for (const n of NUM) {
    let d = tg[n] - cur[n];
    if (n === 'turn' || n === 'rot') { d = ((d % 360) + 540) % 360 - 180; }
    o[n] = cur[n] + d * k;
    if (n === 'turn' || n === 'rot') o[n] = ((o[n] % 360) + 360) % 360;
  }
  o.lf = [cur.lf[0] + (tg.lf[0] - cur.lf[0]) * k, cur.lf[1] + (tg.lf[1] - cur.lf[1]) * k];
  o.lb = [cur.lb[0] + (tg.lb[0] - cur.lb[0]) * k, cur.lb[1] + (tg.lb[1] - cur.lb[1]) * k];
  return o;
}
function poseOf(p) {
  const air = !p.onGround && !p.climb;
  if (p.down > 0) return R.down;
  if (p.rise > 0) return mix(R.down, R.crouch, ease(1 - p.rise / 0.35));
  if (p.tumble) return { ...R.tuck, rot: (p.spin / D2R) % 360 };
  if (p.atk) {
    const m = MV[p.atk.kind]; let q = sample(m.kf, p.atk.t);
    if (p.climb) q = { ...q, lb: climbPose(p).lb, hh: Math.max(q.hh, .46) };
    else if (air && !m.air) q = { ...q, lf: R.air.lf, lb: R.air.lb, hh: Math.max(q.hh, .48) };
    return q;
  }
  if (p.climb) return climbPose(p);
  if (p.dizzy > 0) return resolve({ ...STANCE, t: 10 + Math.sin(p.anim * 6) * 14, ua: 10, fa: 20, ub: -10, fb: 10 });
  if (p.stun > 0) return R.hurt;
  if (p.block > 0 || p.guard) return p.crouch ? R.cblock : R.block;
  if (air) { const q = p.vy < 0 ? R.air : R.fall; return p.flipT > 0 ? { ...q, rot: (1 - p.flipT / 0.45) * 360 } : q; }
  if (p.crouch) return R.crouch;
  if (p.dashT > 0) return R.dash;
  if (Math.abs(p.vx) > 40) { // andar: pés alternam com o joelho calculado
    const s = Math.sin(p.walkPh), c = Math.cos(p.walkPh), big = Math.abs(p.vx) > 300 ? 1.25 : 1;
    return resolve({ ...STANCE, t: 14 * big, ua: 35 - s * 18, ub: 25 + s * 18, lf: { f: [.03 + s * .15 * big, Math.max(0, c) * .08] }, lb: { f: [-.05 - s * .15 * big, Math.max(0, -c) * .08] } });
  }
  return resolve({ ...STANCE, hh: STANCE.hh - (1 + Math.sin(p.anim * 3)) * .006, ua: 35 + Math.sin(p.anim * 3) * 3 }); // guarda respirando
}
function climbPose(p) {
  const s = Math.sin(p.climbPh);
  return resolve({ t: 0, hh: .48, ua: 160 + s * 15, fa: 175 + s * 10, ub: 160 - s * 15, fb: 180 - s * 10, lf: { a: [40 + s * 25, -20 + s * 15] }, lb: { a: [40 - s * 25, -20 - s * 15] } });
}
function dash(p, dir) { snd('dash'); const sc = arena.scale || 1; p.vx = dir * 1100 * sc * Math.sqrt(p.size); p.dashT = 0.18; burst(p.x - dir * 20, p.y - 10, LINE, 6, 160); }
function standingOnPlatform(p) { return arena.shapes.some(r => (r.kind === 'platform' || r.kind === 'climb') && Math.abs(r.y - p.y) < 2 && p.x > r.x && p.x < r.x + r.w); }
function land(p, top) {
  const vy0 = p.vy;
  if (mode === 'play' && !p.onGround && p.vy > 500) { burst(p.x, top, LINE, 4, 90); snd('land'); }
  p.y = top; p.vy = 0; p.onGround = true; p.jumps = 0; p.airAtk = 0; p.flipT = 0;
  if (p.tumble) { const hard = vy0 > 900; p.tumble = false; p.spin = 0; p.down = 0.9; p.vx *= 0.3; burst(p.x, top, LINE, hard ? 18 : 10, hard ? 320 : 200); if (hard) { shake = Math.max(shake, 0.15); snd('land'); } }
}

const gain = (p, v) => { p.energy = Math.min(ENERGY, p.energy + v); };
function hitPlayer(att, o, h, dir, sx, sy, special) {
  if (o.inv > 0 || o.down > 0 || o.rise > 0) return false;
  if (o.atk && o.atk.kind === 'special') return false; // quem está no especial não é interrompido
  const sc = arena.scale || 1, power = 1 + (att.size - 1) * 0.25, armor = o.size > 2 ? 0.5 : 1;
  const live = mode === 'play' && round.phase === 'fight';
  if (live && o.guard && canAct(o)) { // defesa: segura 80% do dano (no especial, 75%)
    o.hp = Math.max(0, o.hp - h.dmg * (special ? 0.25 : 0.2) * power * armor);
    o.vx = dir * 180 * sc; o.block = 0.18; o.facing = -dir;
    if (!special) { gain(att, 3); gain(o, 4); }
    burst(sx, sy, '#fff', 6, 200); hitstop = 0.03; snd('block'); return 'block';
  }
  const dmg = h.dmg * power * armor;
  o.hp = Math.max(0, o.hp - dmg); o.flash = 0.12;
  if (!special) { gain(att, dmg * 2.5); gain(o, dmg * 1.5); } // barra do especial enche batendo e apanhando
  bleed(o, sx, sy, dir, dmg);
  // contador de golpes seguidos (estilo KOF)
  if (o.stun > 0 || o.tumble || clock - o.lastHitT < 0.8) att.hitsCount++; else att.hitsCount = 1;
  o.lastHitT = clock; att.hitsShow = 1.3;
  o.combo = clock - o.comboT < 1.2 ? o.combo + dmg : dmg; o.comboT = clock;
  const kb = sc * Math.sqrt(att.size) / Math.sqrt(o.size);
  const knock = h.kd || (!special && (o.combo >= 16 || (o.dizzy > 0 && dmg >= 4)));
  if (o.dizzy <= 0 && !special) o.dz += 3 + dmg * 2;
  if (!(o.atk && MV[o.atk.kind].fire && o.atk.fired === false && special)) o.atk = null;
  o.guard = false; o.climb = null;
  if (knock) {
    o.tumble = true; o.dizzy = 0; o.combo = 0; o.stun = 0;
    o.vx = dir * h.kx * kb; o.vy = (h.ky < 0 ? -h.ky : -Math.max(h.ky, 420)) * kb; o.onGround = false; o.facing = -dir;
    o.spinRate = 8 + Math.hypot(h.kx, h.ky) / 90; o.flyT = 0.6; // gira mais rápido quanto mais forte
  } else if (o.dz >= 50) {
    o.dizzy = 2.6; o.dz = 0; o.stun = 0; o.vx = dir * 200 * kb; o.vy = -150 * kb; o.onGround = false;
  } else {
    o.stun = h.stun; o.vx = dir * h.kx * kb; o.vy = -h.ky * kb; if (h.ky) o.onGround = false;
  }
  const strong = knock || special || dmg >= 5;
  snd('hit', { dmg: special ? 6 : dmg, blade: att.weapon === 'sword' && att.atk && att.atk.kind.startsWith('espada'), fire: !!h.fire });
  burst(sx, sy, h.fire ? '#FFB347' : COLORS[att.i], strong ? 18 : 8, strong ? 460 : 320);
  if (strong) shake = Math.max(shake, 0.12);
  net({ type: 'hit', slot: o.i, strong });
  hitstop = Math.max(hitstop, knock ? 0.13 : strong ? 0.09 : 0.045);
  return 'hit';
}

// ================== Armas de fogo ==================
function muzzle(p) {
  const J = joints(p, p.disp || R.stance), dx = J.hF.x - J.eF.x, dy = J.hF.y - J.eF.y, d = Math.hypot(dx, dy) || 1, S = J.S;
  return { x: J.hF.x + dx / d * 30 * S, y: J.hF.y + dy / d * 30 * S, ux: dx / d, uy: dy / d, S };
}
function fireWeapon(p, kind) {
  const sc = arena.scale || 1, mz = muzzle(p), f = p.facing;
  if (kind === 'tiro') {
    bullets.push({ type: 'bullet', x: mz.x, y: mz.y, vx: f * 1500 * sc, owner: p.i, life: 1.6, S: mz.S });
    p.vx -= f * 120 * sc; burst(mz.x, mz.y, '#fff', 6, 220); snd('gun');
    p.ammo--; if (p.ammo <= 0) p.reload = RELOAD.gun;
  } else if (kind === 'missil') {
    bullets.push({ type: 'rocket', x: mz.x, y: mz.y, vx: f * 250 * sc, ax: f * 2200 * sc, owner: p.i, life: 2.5, S: mz.S });
    p.vx -= f * 260 * sc; burst(mz.x - f * 40 * mz.S, mz.y, '#ccc', 10, 200); shake = Math.max(shake, 0.1); snd('rocket');
    p.ammo--; if (p.ammo <= 0) p.reload = RELOAD.rocket;
  }
}
function flameStep(p, a, dt) {
  const mz = muzzle(p), f = p.facing, S = mz.S;
  p.fuel -= 110 * dt; p.fuelIdle = 0;
  for (let j = 0; j < 3; j++) particles.push({ x: mz.x, y: mz.y + (Math.random() - .5) * 8 * S, vx: f * (550 + Math.random() * 380) * (arena.scale || 1), vy: (Math.random() - .5) * 140, life: .28 + Math.random() * .14, t: 0, fire: true, size: (5 + Math.random() * 5) * S });
  a.tick -= dt;
  if (a.tick <= 0) {
    a.tick = 0.1;
    const o = players[1 - p.i], od = dims(o), x1 = mz.x, x2 = mz.x + f * 190 * S;
    if (o.down <= 0 && overlap(Math.min(x1, x2), mz.y - 42 * S, Math.abs(x2 - x1), 84 * S, o.x - od.w / 2, o.y - od.h, od.w, od.h)) hitPlayer(p, o, FLAME_HIT, f, o.x - f * od.w / 2, mz.y);
  }
}
function explode(x, y, S, owner) {
  for (let j = 0; j < 40; j++) { const an = Math.random() * 6.283, v = 120 + Math.random() * 520; particles.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 120, life: .35 + Math.random() * .35, t: 0, fire: true, size: (6 + Math.random() * 9) * S }); }
  for (let j = 0; j < 14; j++) particles.push({ x, y, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 160, life: .9 + Math.random() * .6, t: 0, smoke: true, size: (10 + Math.random() * 12) * S });
  shake = Math.max(shake, 0.35); hitstop = Math.max(hitstop, 0.06); snd('explosion');
  const o = players[1 - owner], od = dims(o);
  if (Math.hypot(o.x - x, o.y - od.h / 2 - y) < 130 * S + od.w) hitPlayer(players[owner], o, ROCKET_HIT, Math.sign(o.x - x) || 1, o.x, o.y - od.h / 2);
}

// ================== Itens e projéteis ==================
function spawnItem() { // só a proteína aparece nas plataformas; as armas são escolhidas no controle
  const tops = arena.shapes.filter(r => r.w > 60);
  if (!tops.length) return;
  const r = tops[Math.floor(Math.random() * tops.length)];
  items.push({ type: 'protein', x: r.x + 30 + Math.random() * (r.w - 60), y: Math.max(20, r.y - 260), vx: 0, vy: 0, t: 0, life: 15 });
}
function gearOf(p) { // texto curto para o HUD e para o controle
  const w = p.weapon; let g = '';
  if (w === 'staff' || w === 'sword') g = ITEM[w].name;
  else if (w === 'gun' || w === 'rocket') g = p.reload > 0 ? `${ITEM[w].name} · recarregando` : `${ITEM[w].name} ${p.ammo}/${AMMO[w]}`;
  else if (w === 'flame') g = `${ITEM.flame.name} ${Math.round(p.fuel)}%`;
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
      if (it.type === 'protein') { snd('protein'); p.sizeTarget = 5; p.bigT = 7; it.dead = true; burst(it.x, it.y - 20, ITEM.protein.color, 30, 420); hitstop = 0.06; }
    }
  }
  items = items.filter(it => !it.dead && it.t < it.life && it.y < H + 100);
  for (const b of bullets) {
    b.life -= dt;
    if (b.type === 'rocket') {
      b.vx += b.ax * dt; if (Math.abs(b.vx) > 1200 * sc) b.vx = Math.sign(b.vx) * 1200 * sc;
      if (Math.random() < 0.8) particles.push({ x: b.x - Math.sign(b.vx) * 20 * b.S, y: b.y, vx: -b.vx * 0.1, vy: -20, life: .5, t: 0, smoke: true, size: 6 * b.S });
    }
    b.x += b.vx * dt;
    let boom = b.x < -50 || b.x > W + 50 || b.life <= 0;
    for (const r of arena.shapes) if (r.kind === 'block' && overlap(b.x - 4, b.y - 2, 8, 4, r.x, r.y, r.w, r.h)) { boom = true; if (b.type === 'bullet') burst(b.x, b.y, '#fff', 5, 160); }
    const o = players[1 - b.owner];
    if (!boom && o && o.down <= 0) { const { w, h } = dims(o); if (overlap(b.x - 6, b.y - 3, 12, 6, o.x - w / 2, o.y - h, w, h)) { boom = true; if (b.type === 'bullet') hitPlayer(players[b.owner], o, BULLET_HIT, Math.sign(b.vx), b.x, b.y); } }
    if (boom) { b.life = 0; if (b.type === 'rocket' && b.x > -50 && b.x < W + 50) explode(b.x, b.y, b.S, b.owner); }
  }
  bullets = bullets.filter(b => b.life > 0);
}

// ================== Partículas e sangue ==================
function burst(x, y, color, n, speed) {
  for (let j = 0; j < n; j++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0.4 + Math.random() * 0.4, t: 0, color });
  }
}
function bleed(o, x, y, dir, dmg) { // jorra mais sangue quanto mais forte o golpe e quanto menos sangue ele tem
  const S = SC(o), n = Math.round(5 + dmg * 3 + (1 - o.hp / MAX_HP) * 12);
  for (let j = 0; j < n; j++) particles.push({ x, y, vx: dir * (60 + Math.random() * 420) + (Math.random() - .5) * 120, vy: -(60 + Math.random() * 400), life: 1.8, t: 0, blood: true, size: (1.6 + Math.random() * 2.8) * S, color: Math.random() < .5 ? '#D10A1E' : '#8E0012' });
}
function stepParticles(dt) {
  for (const pt of particles) {
    pt.t += dt; const prevY = pt.y;
    if (pt.fire) { pt.vy -= 260 * dt; pt.vx *= Math.pow(0.15, dt); }
    else if (pt.smoke) { pt.vy -= 30 * dt; pt.vx *= Math.pow(0.3, dt); }
    else pt.vy += 900 * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.blood && pt.vy > 0) for (const r of arena.shapes) if (pt.x > r.x && pt.x < r.x + r.w && prevY <= r.y && pt.y >= r.y) { // mancha no chão
      if (stains.length < 220) stains.push({ x: pt.x, y: r.y, w: pt.size * (1.6 + Math.random() * 2), t: 0, life: 9 });
      pt.t = pt.life; break;
    }
  }
  particles = particles.filter(pt => pt.t < pt.life && pt.y < H + 60);
  for (const s of stains) s.t += dt;
  stains = stains.filter(s => s.t < s.life);
  if (mode === 'play') for (const p of players) // pinga sangue quando a vida está baixa
    if (p.hp < 50 && p.down <= 0 && Math.random() < dt * (50 - p.hp) / 16) { const S = SC(p); particles.push({ x: p.x + (Math.random() - .5) * 10 * S, y: p.y - (40 + Math.random() * 25) * S, vx: (Math.random() - .5) * 30, vy: 30, life: 2, t: 0, blood: true, size: (1.5 + Math.random()) * S, color: '#B0001A' }); }
  shake = Math.max(0, shake - dt);
}
function drawParticles() {
  ctx.save();
  for (const s of stains) { ctx.globalAlpha = 0.8 * (1 - s.t / s.life); ctx.fillStyle = '#7A0010'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, s.w, s.w * 0.28, 0, 0, 7); ctx.fill(); }
  for (const pt of particles) {
    const k = pt.t / pt.life;
    if (pt.blood) { ctx.globalAlpha = 1 - k * 0.5; ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 7); ctx.fill(); }
    else if (pt.smoke) { ctx.globalAlpha = 0.35 * (1 - k); ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 + k), 0, 7); ctx.fill(); }
    else if (!pt.fire) { ctx.globalAlpha = 1 - k; ctx.fillStyle = pt.color; ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4); }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of particles) if (pt.fire) {
    const k = pt.t / pt.life; ctx.globalAlpha = 0.85 * (1 - k);
    ctx.fillStyle = k < 0.3 ? '#FFE45C' : k < 0.6 ? '#FF8A2B' : '#E8361A';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 + k * 0.8), 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ================== Desenho ==================
// Calcula as juntas no mundo a partir da pose (inclui cabelo, faixa e bandoleira, que seguem a cabeça e o tronco)
function joints(p, q) {
  const S = SC(p), H0 = 86 * S, f = p.facing;
  const dir = (a) => [Math.sin(a * D2R), Math.cos(a * D2R)];
  const tr = q.t * D2R, td = [Math.sin(tr), -Math.cos(tr)];
  const add = (o, d, l) => [o[0] + d[0] * l, o[1] + d[1] * l];
  const rotT = (x, y) => [x * Math.cos(tr) - y * Math.sin(tr), x * Math.sin(tr) + y * Math.cos(tr)];
  const hip = [0, 0], sh = add(hip, td, L.torso), head = add(hip, td, L.head);
  const eF = add(sh, dir(q.ua), L.ua), hF = add(eF, dir(q.fa), L.fa);
  const eB = add(sh, dir(q.ub), L.ua), hB = add(eB, dir(q.fb), L.fa);
  const kF = add(hip, dir(q.lf[0]), L.th), fF = add(kF, dir(q.lf[1]), L.sh);
  const kB = add(hip, dir(q.lb[0]), L.th), fB = add(kB, dir(q.lb[1]), L.sh);
  const pts = { hip, sh, head, eF, hF, eB, hB, kF, fF, kB, fB };
  const sway = Math.sin(p.anim * 7) * 0.012 - Math.max(-0.04, Math.min(0.04, p.vx * f * 0.00006));
  const rel = (x, y) => { const [a, b] = rotT(x, y); return [head[0] + a, head[1] + b]; };
  [[-.07, -.05], [-.13, -.03], [-.18, .02 + sway], [-.21, .08 + sway * 1.5]].forEach((v, j) => pts['hair' + j] = rel(v[0], v[1]));       // rabo de cavalo
  pts.bun = rel(-.05, -.06);
  pts.band0 = rel(.085, -.02); pts.band1 = rel(-.085, -.02); pts.tail0 = rel(-.17, .02 + sway); pts.tail1 = rel(-.2, -.02 + sway * 1.3);    // faixa na cabeça
  { const [a, b] = rotT(-.05, -.22); pts.belt0 = [a, b]; const [c, d] = rotT(.05, -.04); pts.belt1 = [c, d]; }                            // bandoleira
  const r = q.rot * D2R, cr = Math.cos(r), sr = Math.sin(r), cz = Math.cos(q.turn * D2R);
  const ox = p.x + q.hx * H0 * f, oy = p.y - q.hh * H0, out = { S, H0, cz };
  for (const key in pts) { const [x, y] = pts[key]; out[key] = { x: ox + (x * cr - y * sr) * cz * f * H0, y: oy + (x * sr + y * cr) * H0 }; }
  return out;
}

function drawWeapon(type, x, y, ang, S, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = color || ITEM[type].color; ctx.fillStyle = ctx.strokeStyle; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10 * S;
  const line = (w, ...p) => { ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(p[0] * S, p[1] * S); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * S, p[i + 1] * S); ctx.stroke(); };
  if (type === 'staff') { // bastão longo de artes marciais, segurado a um terço
    line(4.5, -34, 0, 66, 0); line(7, -34, 0, -28, 0); line(7, 60, 0, 66, 0);
  } else if (type === 'sword') { // espada / facão: cabo, guarda e lâmina
    line(5, -12, 0, 0, 0); line(4, 0, -8, 0, 8);
    ctx.shadowBlur = 22 * S; line(8, 4, 0, 62, 0); ctx.strokeStyle = '#fff'; line(3, 4, 0, 62, 0); // lâmina brilhante
  } else if (type === 'gun') {
    ctx.lineWidth = 3.5 * S; ctx.beginPath(); ctx.moveTo(-2 * S, 8 * S); ctx.lineTo(2 * S, 0); ctx.lineTo(24 * S, 0); ctx.lineTo(24 * S, -4 * S); ctx.lineTo(0, -4 * S); ctx.closePath(); ctx.stroke();
  } else if (type === 'flame') { // tanque e bico
    line(3, -4, 9, 0, 2); ctx.lineWidth = 3 * S; ctx.strokeRect(-8 * S, -5 * S, 26 * S, 9 * S); line(3, 18, -1, 34, -1); line(5, 34, -1, 36, -1);
  } else if (type === 'rocket') { // lança-mísseis no ombro
    line(3, 0, 2, 0, 10); ctx.lineWidth = 3 * S; ctx.strokeRect(-18 * S, -8 * S, 50 * S, 10 * S); line(5, 32, -9, 32, 3);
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
    drawWeapon('protein', it.x, it.y - 4 * sc + bob, 0, sc * 1.1);
  }
  ctx.save(); ctx.lineCap = 'round';
  for (const b of bullets) {
    const d = Math.sign(b.vx);
    if (b.type === 'rocket') {
      ctx.strokeStyle = ITEM.rocket.color; ctx.shadowColor = ITEM.rocket.color; ctx.shadowBlur = 12; ctx.lineWidth = 7 * b.S;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - d * 26 * b.S, b.y); ctx.stroke();
      ctx.fillStyle = '#FFE45C'; ctx.beginPath(); ctx.arc(b.x - d * 30 * b.S, b.y, (3 + Math.random() * 3) * b.S, 0, 7); ctx.fill();
    } else { ctx.strokeStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8; ctx.lineWidth = 4 * b.S; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - d * 22 * b.S, b.y); ctx.stroke(); }
  }
  ctx.restore();
}

function drawStick(p, ghost) {
  const q = p.disp || R.stance, J = joints(p, q), S = J.S, H0 = J.H0, col = COLORS[p.i];
  const lw = Math.max(2.5, 4.2 * S), main = p.flash > 0 ? '#fff' : col, female = choices[p.i].c === 'f';
  let base = ghost ? 0.55 : 1; if (p.inv > 0 && Math.floor(p.inv * 12) % 2) base = 0.3;
  ctx.save();
  ctx.strokeStyle = main; ctx.fillStyle = main; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = col; ctx.shadowBlur = 14 * S;
  if (p.atk && p.atk.kind === 'special') { ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 30 * S; }
  const seg = (pts, w, a = 1) => { ctx.globalAlpha = base * a; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); };
  const B = J.cz >= 0 ? 'B' : 'F', F = J.cz >= 0 ? 'F' : 'B';
  // membros de trás mais apagados (profundidade)
  seg([J.sh, J['e' + B], J['h' + B]], lw, 0.65); seg([J.hip, J['k' + B], J['f' + B]], lw, 0.65);
  // tronco: masculino reto; feminino com cintura
  if (female) {
    const vx = J.sh.x - J.hip.x, vy = J.sh.y - J.hip.y, d = Math.hypot(vx, vy) || 1, nx = -vy / d * H0, ny = vx / d * H0;
    const wx = J.hip.x + vx * 0.55, wy = J.hip.y + vy * 0.55;
    ctx.globalAlpha = base; ctx.beginPath();
    ctx.moveTo(J.sh.x + nx * .04, J.sh.y + ny * .04); ctx.quadraticCurveTo(wx + nx * .018, wy + ny * .018, J.hip.x + nx * .055, J.hip.y + ny * .055);
    ctx.lineTo(J.hip.x - nx * .055, J.hip.y - ny * .055); ctx.quadraticCurveTo(wx - nx * .018, wy - ny * .018, J.sh.x - nx * .04, J.sh.y - ny * .04); ctx.closePath(); ctx.fill();
  } else seg([J.hip, J.sh], lw * 1.2);
  // cabeça
  ctx.globalAlpha = base; ctx.beginPath(); ctx.arc(J.head.x, J.head.y, H0 * L.hr, 0, 7); ctx.fill();
  if (female) { // coque e rabo de cavalo
    ctx.beginPath(); ctx.arc(J.bun.x, J.bun.y, H0 * 0.04, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(J.hair0.x, J.hair0.y); ctx.quadraticCurveTo(J.hair1.x, J.hair1.y, J.hair2.x, J.hair2.y); ctx.quadraticCurveTo(J.hair3.x, J.hair3.y, J.hair3.x, J.hair3.y);
    ctx.lineWidth = lw * 1.3; ctx.stroke();
  }
  // visual de combate: armas de fogo = bandoleira de balas + faixa vermelha; bastão/espada = faixa branca de kung fu
  const w = p.weapon;
  if (w) {
    const fire = FIREARMS.includes(w), bandCol = fire ? '#E8361A' : '#FFFFFF';
    ctx.save(); ctx.shadowColor = bandCol; ctx.shadowBlur = 6 * S; ctx.strokeStyle = bandCol; ctx.globalAlpha = base;
    ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.moveTo(J.band0.x, J.band0.y); ctx.lineTo(J.band1.x, J.band1.y); ctx.stroke();
    ctx.lineWidth = 2.2 * S; ctx.beginPath(); ctx.moveTo(J.band1.x, J.band1.y); ctx.lineTo(J.tail0.x, J.tail0.y); ctx.moveTo(J.band1.x, J.band1.y); ctx.lineTo(J.tail1.x, J.tail1.y); ctx.stroke();
    if (fire) { // cinto de balas atravessado no peito
      const a = { x: J.hip.x + (J.belt0.x - J.hip.x), y: J.hip.y + (J.belt0.y - J.hip.y) }, b = { x: J.hip.x + (J.belt1.x - J.hip.x), y: J.hip.y + (J.belt1.y - J.hip.y) };
      const p0 = { x: J.sh.x + (a.x - J.hip.x) * 0.6, y: J.sh.y + (a.y - J.hip.y) * 0.25 }, p1 = { x: J.hip.x + (b.x - J.hip.x), y: J.hip.y + (b.y - J.hip.y) };
      ctx.strokeStyle = '#6B4A1F'; ctx.shadowBlur = 0; ctx.lineWidth = 4.5 * S; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 2 * S; ctx.lineCap = 'butt';
      for (let j = 1; j < 6; j++) { const k = j / 6, x = p0.x + (p1.x - p0.x) * k, y = p0.y + (p1.y - p0.y) * k, dx = p1.y - p0.y, dy = -(p1.x - p0.x), d = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo(x - dx / d * 3.5 * S, y - dy / d * 3.5 * S); ctx.lineTo(x + dx / d * 3.5 * S, y + dy / d * 3.5 * S); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.strokeStyle = main;
  seg([J.hip, J['k' + F], J['f' + F]], lw); seg([J.sh, J['e' + F], J['h' + F]], lw);
  if (w) { ctx.globalAlpha = base; drawWeapon(w, J.hF.x, J.hF.y, Math.atan2(J.hF.y - J.eF.y, J.hF.x - J.eF.x), S); }
  if (p.dizzy > 0) { // estrelinhas
    ctx.globalAlpha = base; ctx.shadowBlur = 8; ctx.fillStyle = '#FFE45C'; ctx.shadowColor = '#FFE45C';
    for (let j = 0; j < 3; j++) { const a = p.anim * 5 + j * 2.094; ctx.beginPath(); ctx.arc(J.head.x + Math.cos(a) * 0.16 * H0, J.head.y - 0.12 * H0 + Math.sin(a) * 0.05 * H0, 3.5 * S, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawShape(r, edit) {
  ctx.save();
  const climb = r.kind === 'climb';
  if (edit) {
    const sel = arena._sel === r.id;
    ctx.fillStyle = climb ? 'rgba(120,255,170,0.22)' : r.kind === 'block' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.5)';
    ctx.fillRect(r.x, r.y, r.w, Math.max(r.h, 4));
    if (climb) { ctx.strokeStyle = 'rgba(120,255,170,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let y = r.y + 30; y < r.y + r.h; y += 30) { ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); } ctx.stroke(); }
    ctx.strokeStyle = sel ? '#FFE45C' : climb ? '#78FFAA' : '#fff'; ctx.lineWidth = sel ? 4 : 2;
    if (!r.show) ctx.setLineDash([10, 8]); // tracejado = some na luta
    ctx.strokeRect(r.x, r.y, r.w, Math.max(r.h, 4)); ctx.setLineDash([]);
  } else if (r.show) { // na luta só aparece a forma marcada como "Aparece na luta" (ex.: um chão riscado)
    ctx.strokeStyle = LINE; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.shadowColor = LINE; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.w, r.y); ctx.stroke();
    if (r.kind === 'block') { ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.strokeRect(r.x, r.y, r.w, r.h); }
    if (climb) { ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.moveTo(r.x + r.w, r.y); ctx.lineTo(r.x + r.w, r.y + r.h); for (let y = r.y + 30; y < r.y + r.h; y += 30) { ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); } ctx.stroke(); }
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

function drawScene(edit) {
  if (calib) drawCalib();
  arena.shapes.forEach(r => drawShape(r, edit));
  if (!edit) drawItems();
  const sp = superT > 0 ? players[superBy] : null;
  players.forEach(p => { if (p !== sp) drawStick(p, edit); });
  drawParticles();
  if (sp) { // antes do especial: escurece o resto, aura pulsando e raios em volta de quem vai atacar
    const k = 1 - superT / CHARGE, S = SC(sp), cx = sp.x, cy = sp.y - 45 * S, col = COLORS[sp.i];
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.55 * Math.min(1, k * 3)})`; ctx.fillRect(-50, -50, W + 100, H + 100);
    const rad = (60 + 50 * k) * S, g = ctx.createRadialGradient(cx, cy, 5, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.35 * Math.sin(clock * 40); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = '#FFF6B0'; ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 16; ctx.lineWidth = 2.5 * S;
    for (let b = 0; b < 4; b++) { // raios
      let an = Math.random() * 6.283, x = cx + Math.cos(an) * 18 * S, y = cy + Math.sin(an) * 18 * S; ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) { an += (Math.random() - .5) * 1.2; x += Math.cos(an) * 16 * S; y += Math.sin(an) * 16 * S; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    drawStick(sp, edit);
    ctx.save(); ctx.font = `900 italic ${70 + k * 30}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 30;
    ctx.globalAlpha = Math.min(1, k * 4); ctx.fillText('ESPECIAL!', W / 2, H * 0.32); ctx.restore();
  }
}

function drawHUD() {
  ctx.save();
  for (const p of players) {
    const left = p.i === 0, bw = 440, bh = 24, x = left ? 90 : W - 90 - bw, y = 34, col = COLORS[p.i], female = choices[p.i].c === 'f';
    // ícone do boneco na cor dele
    const ix = left ? x - 42 : x + bw + 42;
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(ix, y + 12, 15, 0, 7); ctx.fill();
    if (female) { ctx.beginPath(); ctx.arc(ix + (left ? -11 : 11), y + 2, 7, 0, 7); ctx.fill(); }
    ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.shadowBlur = 0; ctx.fillText(`P${p.i + 1}`, ix, y + 17);
    // barra de sangue: fundo, rastro branco do dano e a vida na cor do boneco
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, bw, bh);
    const fw = bw * p.hp / MAX_HP, tw = bw * Math.max(p.hp, p.hpShow) / MAX_HP;
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(left ? x : x + bw - tw, y, tw, bh);
    ctx.fillStyle = p.hp < 25 && Math.floor(clock * 4) % 2 ? '#FF3B3B' : col; ctx.shadowColor = col; ctx.shadowBlur = 12;
    ctx.fillRect(left ? x : x + bw - fw, y, fw, bh);
    ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(x, y, bw, bh);
    ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = left ? 'right' : 'left';
    ctx.fillText(`${Math.ceil(p.hp)}`, left ? x + bw - 8 : x + 8, y + 19);
    // barra do especial (enche batendo e apanhando; cheia = pisca)
    const full = p.energy >= ENERGY, ew = bw * p.energy / ENERGY;
    ctx.shadowBlur = full ? 12 : 0; ctx.shadowColor = '#FFE45C';
    ctx.strokeStyle = 'rgba(255,228,92,0.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y + bh + 6, bw, 8);
    ctx.globalAlpha = full ? 0.65 + 0.35 * Math.sin(clock * 10) : 0.85; ctx.fillStyle = '#FFE45C';
    ctx.fillRect(left ? x : x + bw - ew, y + bh + 6, ew, 8); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    // medidor de tontura
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
    const dw = bw * Math.min(1, p.dz / 50) * 0.5; ctx.fillRect(left ? x : x + bw - dw, y + bh + 18, dw, 3); ctx.globalAlpha = 1;
    ctx.font = `700 20px ${FONT}`; ctx.fillStyle = col; ctx.textAlign = left ? 'left' : 'right';
    let label = lobby.players[p.i] ? `P${p.i + 1}` : `P${p.i + 1} · aguardando`;
    const g = gearOf(p); if (g) label += '   ' + g;
    if (full) label += '   ESPECIAL!';
    if (p.dizzy > 0) label += '   Tonto!';
    ctx.fillText(label, left ? x : x + bw, y + bh + 46);
    // contador de golpes seguidos
    if (p.hitsShow > 0 && p.hitsCount >= 2) {
      ctx.save(); ctx.globalAlpha = Math.min(1, p.hitsShow * 2);
      ctx.font = `900 italic 54px ${FONT}`; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.fillText(`${p.hitsCount} HITS`, left ? x : x + bw, y + bh + 110); ctx.restore();
    }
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
  if (superT > 0) { // aura do especial: o mundo congela, só quem carrega brilha
    superT -= dt;
    const p = players[superBy];
    if (p) {
      p.anim += dt; p.disp = smooth(p.disp || R.stance, R.block, Math.min(1, dt * 20));
      const S = SC(p); if (Math.random() < 0.6) { const an = Math.random() * 6.283, d = 120 * S; particles.push({ x: p.x + Math.cos(an) * d, y: p.y - 45 * S + Math.sin(an) * d, vx: -Math.cos(an) * d * 2.4, vy: -Math.sin(an) * d * 2.4, life: .4, t: 0, fire: true, size: 3 * S }); }
    }
    if (superT <= 0 && p) { startMove(p, 'special'); snd('special'); shake = 0.25; burst(p.x, p.y - 50 * SC(p), '#FFE45C', 30, 520); }
    return;
  }
  if (mode === 'play') {
    const before = round.t;
    round.t += dt;
    if (round.phase === 'count' && Math.floor(before) !== Math.floor(round.t) && round.t < 3.2) snd('beep', { go: Math.floor(round.t) === 3 });
    if (round.phase === 'count' && round.t >= 3.6) { round.phase = 'fight'; round.t = 0; }
    if (round.phase === 'fight') {
      const dead = players.find(p => p.hp <= 0);
      if (dead) {
        round = { phase: 'ko', t: 0, winner: 1 - dead.i };
        if (!dead.tumble && dead.down <= 0) { dead.tumble = true; dead.vy = -500; dead.onGround = false; dead.climb = null; }
        net({ type: 'ko', winner: round.winner }); snd('ko'); bleed(dead, dead.x, dead.y - 40, 1, 12); bleed(dead, dead.x, dead.y - 40, -1, 12);
      }
    }
    if (round.phase === 'ko' && round.t > 3.5) startRound();
  }
  players.forEach(p => step(p, dt));
  stepItems(dt);
  { // corpos não se atravessam
    const [a, b] = players, da = dims(a), db = dims(b), w = (da.w + db.w) / 2, dx = b.x - a.x;
    if (a.down <= 0 && b.down <= 0 && !a.climb && !b.climb && Math.abs(dx) < w && a.y - da.h < b.y && b.y - db.h < a.y) {
      const push = (w - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x = Math.max(da.w / 2, Math.min(W - da.w / 2, a.x - push)); b.x = Math.max(db.w / 2, Math.min(W - db.w / 2, b.x + push));
    }
  }
  if (mode === 'play' && round.phase !== 'ko') { // no chão, sempre de frente para o adversário (estilo jogo de luta)
    const [a, b] = players;
    if (!a.atk && canAct(a) && a.onGround && a.dashT <= 0 && Math.abs(b.x - a.x) > 4) a.facing = b.x > a.x ? 1 : -1;
    if (!b.atk && canAct(b) && b.onGround && b.dashT <= 0 && Math.abs(a.x - b.x) > 4) b.facing = a.x > b.x ? 1 : -1;
  }
}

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
let mode = 'title', calib = false, lobby = { players: [], url: '' };
// tipo de partida escolhido no menu: campanha (contra a máquina, 5 fases), versus (cenário pronto) ou arena (parede montada no editor)
let game = { type: 'campaign', stage: 0, bots: 0 };
const netKeys = {}, kbKeys = {}, taps = {};
const TAP_KEYS = ['up', 'down', 'left', 'right', 'lp', 'lk', 'sp', 'blk'];
const latch = (s, prev, next) => { const t = taps[s] || (taps[s] = {}); for (const n of TAP_KEYS) if (next[n] && !prev[n]) t[n] = true; };
const keysOf = (s) => { const a = netKeys[s] || {}, b = kbKeys[s] || {}; return { left: a.left || b.left, right: a.right || b.right, up: a.up || b.up, down: a.down || b.down, blk: a.blk || b.blk }; };

// cores: homem = azul, verde, vermelho, amarelo...; mulher = rosa, amarelo, roxo, lilás...
const PALETTE = {
  m: ['#4FA8FF', '#3DDC84', '#FF4D4D', '#FFD23F', '#22E1FF', '#FF9F1C', '#8BE04E', '#6C7CFF'],
  f: ['#FF5FA2', '#FFE066', '#A66BFF', '#D4A5FF', '#FF8FD8', '#FF3DCB', '#FFB3C7', '#C77DFF'],
};
const choices = {}, slotColor = {};
const choiceOf = (s) => choices[s] || (choices[s] = { w: 'none', c: 'm' });
function recolor(s) {
  const c = choiceOf(s).c, used = new Set(Object.keys(slotColor).filter(k => +k !== +s && fighters.some(p => p.slot === +k)).map(k => slotColor[k]));
  slotColor[s] = PALETTE[c].find(x => !used.has(x)) || PALETTE[c][Math.abs(+s) % PALETTE[c].length];
  for (const p of fighters) if (p.slot === +s) { p.color = slotColor[s]; p.char = c; }
}
const colorOf = (s) => slotColor[s] || (recolor(s), slotColor[s]);
function setChoice(s, w) { if (WEAPONS.includes(w)) choiceOf(s).w = w; }
function setChar(s, c) { if ((c === 'm' || c === 'f') && choiceOf(s).c !== c) { choiceOf(s).c = c; recolor(s); } }

let fighters = [], particles = [], stains = [], bullets = [], items = [], vehicles = [];
let round = { phase: 'fight', t: 0, winner: null };
let clock = 0, hitstop = 0, itemTimer = 6, shake = 0, superT = 0, superBy = null, roundNo = 0, nextId = 1;
let stage = null; // montado em world.js
const SCL = () => (stage && stage.scale) || 1;

// Teclado (teste no computador): T1 A/D andar, W pular, S abaixar, F soco, G chute, R defesa/sair, T especial, 1-6 arma, 7 homem/mulher
//                                T2 setas, K soco, L chute, I defesa/sair, O especial
const KB = { KeyA: [100, 'left'], KeyD: [100, 'right'], KeyW: [100, 'up'], KeyS: [100, 'down'], KeyF: [100, 'lp'], KeyG: [100, 'lk'], KeyR: [100, 'blk'], KeyT: [100, 'sp'],
  ArrowLeft: [101, 'left'], ArrowRight: [101, 'right'], ArrowUp: [101, 'up'], ArrowDown: [101, 'down'], KeyK: [101, 'lp'], KeyL: [101, 'lk'], KeyI: [101, 'blk'], KeyO: [101, 'sp'] };
addEventListener('keydown', e => {
  const d = /^Digit([1-7])$/.exec(e.code);
  if (d) { const n = +d[1]; if (n <= 6) setChoice(100, WEAPONS[n - 1]); else setChar(100, choiceOf(100).c === 'm' ? 'f' : 'm'); return; }
  const k = KB[e.code]; if (!k) return;
  if (!e.repeat) (taps[k[0]] || (taps[k[0]] = {}))[k[1]] = true;
  (kbKeys[k[0]] || (kbKeys[k[0]] = {}))[k[1]] = true; e.preventDefault();
  if (window.onKeyboardPlayer) onKeyboardPlayer(k[0]);
});
addEventListener('keyup', e => { const k = KB[e.code]; if (k && kbKeys[k[0]]) kbKeys[k[0]][k[1]] = false; });

// ================== Lutadores ==================
// human = jogador de celular/teclado (slot); ai = máquina. team decide quem bate em quem.
function makeFighter(o = {}) {
  const p = { id: nextId++, slot: -1, team: 'A', human: false, name: '', color: '#fff', char: 'm', kind: 'hero', hpMax: MAX_HP, dmgMul: 1, armor: 1, heavy: false,
    shadow: false, accent: '#FF3B3B', ai: null, boss: false, noSpecial: false, fixedWeapon: null, band: true, scarf: false,
    x: 0, y: 0, vx: 0, vy: 0, facing: 1, onGround: false, jumps: 0, hp: MAX_HP, hpShow: MAX_HP,
    atk: null, cd: 0, stun: 0, anim: Math.random() * 9, flash: 0, inv: 0, crouch: false, dashT: 0, dropT: 0, flipT: 0,
    lastF: -9, lastB: -9, lastD: -9, lastL: -9, lastR: -9, combo: 0, comboT: -9, dz: 0, dizzy: 0, tumble: false, spin: 0, down: 0, rise: 0,
    size: 1, sizeTarget: 1, bigT: 0, weapon: null, block: 0, guard: false, energy: 0, ammo: 0, reload: 0, fuel: FUEL, fuelIdle: 0,
    buf: null, chainN: 0, airAtk: 0, climb: null, climbCd: 0, climbPh: 0, walkPh: 0, hitsCount: 0, hitsShow: 0, lastHitT: -9, disp: null,
    ko: false, out: false, koT: 0, veh: null, landT: 0, gnd: null, safe: null, lastFace: 1, tail: null, hair: null, scarfCh: null, hint: '', fade: 1, ...o };
  p.hp = p.hpShow = p.hpMax; p.size = p.sizeTarget = o.size || 1; p.lastFace = p.facing;
  if (!p.safe) p.safe = { x: p.x, y: p.y };
  return p;
}
const alive = (p) => p && !p.ko && !p.out;
function nearestEnemy(p, maxD = 1e9) {
  let best = null, bd = maxD;
  for (const o of fighters) if (o !== p && o.team !== p.team && alive(o)) { const d = Math.hypot(o.x - p.x, (o.y - p.y) * 1.4); if (d < bd) { bd = d; best = o; } }
  return best;
}
const SC = (p) => SCL() * p.size;
const dims = (p) => { const S = SC(p); return { S, w: 28 * S, h: 86 * S * (p.crouch ? 0.62 : (p.down > 0 ? 0.25 : 1)) }; };
const canAct = (p) => !p.ko && p.stun <= 0 && !p.tumble && p.down <= 0 && p.rise <= 0 && p.dizzy <= 0;
function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }
const rampY = (r, x) => { const k = Math.max(0, Math.min(1, (x - r.x) / r.w)); return r.dir > 0 ? r.y + r.h - k * r.h : r.y + k * r.h; };
const tagOf = (p) => p.slot >= 100 ? `T${p.slot - 99}` : `P${p.slot + 1}`;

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
  const m = MV[kind], sc = SCL(), root = Math.sqrt(p.size);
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
  return stage.shapes.find(r => r.kind === 'climb' && p.x > r.x - w * 0.3 && p.x < r.x + r.w + w * 0.3 && p.y > r.y + 6 && p.y - h < r.y + r.h);
}
function wallJump(p, dir) {
  const sc = SCL(), root = Math.sqrt(p.size);
  p.climb = null; p.climbCd = 0.35; p.vx = dir * 480 * sc * root; p.vy = -720 * sc * root; p.jumps = 1; p.facing = dir;
  burst(p.x, p.y - 40 * sc, LINE, 6, 160);
}
function inputOf(p) {
  if (p.ai) return { k: p.ai.keys, t: p.ai.taps };
  return { k: keysOf(p.slot), t: taps[p.slot] || (taps[p.slot] = {}) };
}
const isLive = () => mode === 'play' && round.phase === 'fight';
const envOf = (p) => (window.envAt ? envAt(p) : { wind: 0, slip: false });

function step(p, dt) {
  if (p.out) return;
  const live = (isLive() || mode === 'title') && !p.ko;
  const inp = inputOf(p), k = live ? inp.k : {}, t = inp.t;
  if (!live) for (const n in t) t[n] = false;
  const tap = (n) => { if (t[n]) { t[n] = false; return true; } return false; };
  let tUp = tap('up');
  const tDown = tap('down'), tL = tap('left'), tR = tap('right'), tSp = tap('sp'), tBlk = tap('blk');
  const btn = tap('lp') ? 'lp' : tap('lk') ? 'lk' : null;

  p.stun -= dt; p.flash -= dt; p.inv -= dt; p.anim += dt; p.dashT -= dt; p.dropT -= dt; p.cd -= dt; p.block -= dt; p.flipT -= dt; p.climbCd -= dt; p.hitsShow -= dt; p.landT -= dt;
  p.hpShow += (p.hp - p.hpShow) * Math.min(1, dt * 2.5);
  if (p.ko) p.koT += dt;
  // arma: jogador escolhe no controle; a máquina vem armada pela fase
  let want = p.fixedWeapon || null;
  if (p.human) { const c = choiceOf(p.slot); want = c.w === 'none' ? null : c.w; p.char = c.c; p.color = colorOf(p.slot); }
  if (want !== p.weapon && !p.atk) { p.weapon = want; p.ammo = AMMO[want] || 0; p.reload = 0; p.fuel = FUEL; }
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) p.ammo = AMMO[p.weapon] || 0; }
  if (!(p.atk && p.atk.kind === 'fogo')) { p.fuelIdle += dt; if (p.fuelIdle > 0.5) p.fuel = Math.min(FUEL, p.fuel + 35 * dt); }
  if (p.dizzy > 0) p.dizzy -= dt; else p.dz = Math.max(0, p.dz - 8 * dt);
  if (p.down > 0 && !p.ko) { p.down -= dt; if (p.down <= 0) p.rise = 0.35; }
  else if (p.rise > 0) { p.rise -= dt; if (p.rise <= 0) p.inv = 0.7; }
  if (p.bigT > 0) { p.bigT -= dt; if (p.bigT <= 0) { p.sizeTarget = p.baseSize || 1; burst(p.x, p.y - 40, ITEM.protein.color, 14, 260); } }
  p.size += (p.sizeTarget - p.size) * Math.min(1, dt * 5);

  // ---- dentro de um veículo: o analógico e os botões pilotam
  if (p.veh) {
    if (tBlk && !p.veh.locked) exitVehicle(p);
    else {
      driveVehicle(p.veh, p, k, { up: tUp, down: tDown, left: tL, right: tR, lp: btn === 'lp', lk: btn === 'lk', sp: tSp }, dt);
      if (p.veh) { p.x = p.veh.x; p.y = p.veh.y; p.vx = p.veh.vx; p.vy = 0; p.onGround = true; p.atk = null; p.disp = p.disp || R.stance; return; }
    }
  }

  const sc = SCL(), S = SC(p), root = Math.sqrt(p.size), o = nearestEnemy(p, 1400), f = p.facing, env = envOf(p);
  const fwd = (k.right && f > 0) || (k.left && f < 0), back = (k.left && f > 0) || (k.right && f < 0);
  const tFwd = (tR && f > 0) || (tL && f < 0), tBack = (tL && f > 0) || (tR && f < 0);
  if (btn) p.buf = { btn, dir: k.down ? 'down' : fwd ? 'fwd' : back ? 'back' : '', t: clock };
  if (p.buf && clock - p.buf.t > 0.25) p.buf = null;

  if (canAct(p)) {
    // ---- parede escalável / escada: segurar para cima encostado nela agarra
    const wall = !p.climb && p.climbCd <= 0 && !p.atk ? climbWallAt(p) : null;
    if (wall && k.up && (tUp || !p.onGround)) { snd('grab'); p.climb = wall.id; p.vx = p.vy = 0; p.jumps = 0; p.onGround = false; p.crouch = false; p.guard = false; tUp = false; }
    if (p.climb) {
      const r = stage.byId[p.climb];
      if (!r) p.climb = null;
      else {
        const sp = 230 * sc * root, busy = !!p.atk;
        p.vy = busy ? 0 : ((k.down ? 1 : 0) - (k.up ? 1 : 0)) * sp;
        p.vx = busy ? 0 : ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * sp * 0.6;
        p.climbPh += (Math.abs(p.vy) + Math.abs(p.vx)) * dt * 0.035 / sc;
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
        if (tDown) {
          if (clock - p.lastD < 0.3) { // dois toques para baixo: entra no veículo ao lado ou desce da plataforma
            const v = window.vehicleNear ? vehicleNear(p) : null;
            if (v) { enterVehicle(p, v); return; }
            if (standingOnPlatform(p)) { p.dropT = 0.3; p.onGround = false; p.crouch = false; p.y += 2; }
          }
          p.lastD = clock;
        }
      }
      const run = 430 * sc * root, acc = (p.onGround ? 5200 : 2600) * sc * root;
      let cap = run; // vento contra deixa mais lento; a favor, um pouco mais rápido
      if (dir && env.wind) cap *= Math.sign(env.wind) === dir ? 1 + Math.abs(env.wind) / 2600 : Math.max(0.42, 1 - Math.abs(env.wind) / 1500);
      if (p.dashT > 0 || (p.atk && (MV[p.atk.kind].vel || MV[p.atk.kind].drive))) { /* mantém o impulso */ }
      else if (p.guard) p.vx *= Math.pow(0.002, dt);
      else if (!p.crouch && (!p.atk || !p.onGround)) {
        if (dir) {
          p.vx += dir * acc * dt; if (Math.abs(p.vx) > cap) p.vx = Math.sign(p.vx) * Math.max(cap, Math.abs(p.vx) - acc * dt * 1.5);
          if (!p.onGround && !p.atk) p.facing = dir;
          else if (p.onGround && !p.atk && !o) p.facing = dir; // sem inimigo por perto, olha para onde anda
        }
        else if (p.onGround) p.vx *= Math.pow(env.slip ? 0.04 : 0.0005, dt); // chuva: chão escorregadio
      } else p.vx *= Math.pow(env.slip ? 0.05 : 0.002, dt);
      if (tUp && p.jumps < 2 && !p.atk) { // pulo: analógico para cima (o segundo pulo é um mortal para a frente)
        p.vy = -900 * sc * root; p.jumps++; p.onGround = false; p.crouch = false; p.guard = false;
        if (p.jumps === 2) p.flipT = 0.45;
        burst(p.x, p.y, LINE, 5, 120); snd('jump', { second: p.jumps === 2 });
      }
    }
    // ---- golpes
    if (tSp && p.energy >= ENERGY && !p.noSpecial && !(p.atk && p.atk.kind === 'special') && !p.climb && superT <= 0) {
      p.energy = 0; p.crouch = false; p.buf = null; p.chainN = 0; p.atk = null; p.guard = false;
      superT = CHARGE; superBy = p; snd('charge'); // aura com raios e tela escurecida; o golpe sai quando a aura termina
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
      if (a.hits[j] || a.t < h.t0 || a.t > h.t1) return;
      const H0 = 86 * S, x1 = p.x + p.facing * h.x[0] * H0, x2 = p.x + p.facing * h.x[1] * H0;
      const bx = Math.min(x1, x2), bw = Math.abs(x2 - x1), by = p.y - h.y[1] * H0, bh = (h.y[1] - h.y[0]) * H0;
      let touched = false;
      for (const e of fighters) {
        if (e === p || e.team === p.team || !alive(e) || e.down > 0 || e.veh) continue;
        const od = dims(e);
        if (!overlap(bx, by, bw, bh, e.x - od.w / 2, e.y - od.h, od.w, od.h)) continue;
        touched = true;
        const res = hitPlayer(p, e, h, p.facing, p.facing > 0 ? Math.min(bx + bw, e.x) : Math.max(bx, e.x), by + bh / 2, a.kind === 'special');
        if (res) { a.hitAny = true; a.hitT = a.t; }
      }
      for (const v of vehicles) if (v.hp > 0 && v.team !== p.team && overlap(bx, by, bw, bh, v.x - v.w / 2, v.y - v.h, v.w, v.h)) {
        touched = true; a.hitAny = true; a.hitT = a.t; hitVehicle(v, h.dmg * (p.dmgMul || 1) * (a.kind === 'special' ? 1.5 : 1), p, bx + bw / 2, by + bh / 2);
      }
      if (touched) { a.hits[j] = true; if (m.bounce && a.hitAny) { p.vy = -520 * sc * root; a.t = m.total; } }
    });
    if (m.fire && !a.fired && a.t >= m.fire) { a.fired = true; fireWeapon(p, a.kind); }
    if (a.kind === 'fogo' && a.t > 0.06 && a.t < 0.5 && p.fuel > 0) flameStep(p, a, dt);
    if (p.atk && (a.t >= m.total || (m.endOnLand && p.onGround && a.t > 0.05))) { p.atk = null; p.cd = 0.04; }
  }

  // ---- física
  if (p.tumble) {
    p.spin += dt * (p.spinRate || 14) * -p.facing; p.flyT -= dt;
    if (p.flyT > 0 && Math.hypot(p.vx, p.vy) > 500 && Math.random() < 0.7) particles.push({ x: p.x, y: p.y - 40 * S, vx: -p.vx * 0.15, vy: -p.vy * 0.15, life: .25, t: 0, color: p.color }); // rastro de quem voa
  }
  if (env.wind && !p.climb && !p.ko) p.vx += env.wind * (p.onGround ? (p.guard || p.crouch ? 0.1 : k.left || k.right ? 0.45 : 0.2) : 0.9) * dt; // parado firme escorrega pouco; andando ou no ar o vento leva mais // o vento empurra
  physics(p, dt);

  // ---- pose suavizada (os golpes trocam rápido, o resto mistura com calma)
  if (p.facing !== p.lastFace) { if (p.disp && !p.atk && p.onGround) p.disp = { ...p.disp, turn: (p.disp.turn + 180) % 360 }; p.lastFace = p.facing; } // vira o corpo em vez de espelhar
  const target = poseOf(p);
  p.disp = p.disp ? smooth(p.disp, target, Math.min(1, dt * (p.atk ? 60 : 20))) : target;
  if (p.onGround && Math.abs(p.vx) > 10) p.walkPh += p.vx * p.facing * dt * 0.034 / Math.max(0.3, S);
  stepCloth(p, dt, env);
}

function physics(p, dt) {
  const sc = SCL(), S = SC(p), root = Math.sqrt(p.size);
  const { w, h } = dims(p);
  if (p.climb) {
    const r = stage.byId[p.climb];
    p.x = Math.max(r.x + 4, Math.min(r.x + r.w - 4, p.x + p.vx * dt));
    p.y += p.vy * dt;
    const k = inputOf(p).k;
    if (p.y - h * 0.55 < r.y && k.up) { p.y = r.y; p.vy = 0; p.onGround = true; p.climb = null; p.jumps = 0; p.gnd = r.id; burst(p.x, r.y, LINE, 5, 100); } // subiu no topo
    else if (p.y > r.y + r.h + h * 0.4) { p.climb = null; p.climbCd = 0.3; }  // passou do pé da parede: solta
    else if (p.y < r.y + h * 0.4) p.y = r.y + h * 0.4;
    p.onGround = false;
    for (const s of stage.shapes) if (s.kind !== 'climb' && s.kind !== 'ramp' && p.x > s.x && p.x < s.x + s.w && p.y >= s.y && p.y - 4 < s.y + 4 && p.vy > 0) { p.y = s.y; p.climb = null; p.onGround = true; p.climbCd = 0.3; p.gnd = s.id; }
    return;
  }
  const g = 2400 * sc * p.size;
  p.vy += g * dt; if (p.vy > 1700 * sc * root) p.vy = 1700 * sc * root;
  const prevBottom = p.y, prevX = p.x;
  p.x += p.vx * dt;
  for (const r of stage.shapes) if (r.kind === 'block' && overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
    if (p.y - h * 0.3 < r.y && p.vy >= 0 && prevBottom <= r.y + 14 * sc) { p.y = r.y; continue; } // degrau baixo: sobe
    if (p.vx > 0 || p.x < r.x + r.w / 2) p.x = r.x - w / 2 - 0.01; else p.x = r.x + r.w + w / 2 + 0.01;
    if (p.tumble && Math.abs(p.vx) > 300) { burst(p.x, p.y - 40 * S, LINE, 10, 240); shake = Math.max(shake, 0.12); snd('land'); }
    p.vx = p.tumble ? -p.vx * 0.4 : 0;
  }
  const x0 = stage.x0 || 0, x1 = stage.x1 || stage.w;
  if (p.tumble && (p.x < x0 + w / 2 || p.x > x1 - w / 2) && Math.abs(p.vx) > 300) { p.vx = -p.vx * 0.45; burst(p.x < (x0 + x1) / 2 ? x0 + w / 2 : x1 - w / 2, p.y - 40 * S, LINE, 12, 260); shake = Math.max(shake, 0.15); snd('land'); }
  p.x = Math.max(x0 + w / 2, Math.min(x1 - w / 2, p.x));
  const wasGround = p.onGround, wasGnd = p.gnd;
  p.y += p.vy * dt; p.onGround = false; p.gnd = null;
  for (const r of stage.shapes) {
    if (r.kind === 'ramp') { // escada inclinada e telhado: pisa por cima, gruda ao descer
      if (p.dropT > 0 || p.vy < 0 || p.x < r.x || p.x > r.x + r.w) continue;
      const ys = rampY(r, p.x), ysPrev = rampY(r, prevX);
      if ((wasGnd === r.id && wasGround && Math.abs(p.y - ys) < 40 * sc) || (prevBottom <= ysPrev + 3 && p.y >= ys)) land(p, ys, r);
      continue;
    }
    if (!(p.x + w / 2 > r.x && p.x - w / 2 < r.x + r.w)) continue;
    if (r.kind === 'platform' || r.kind === 'climb') { // plataforma e topo da parede escalável: sobe por baixo, pisa em cima
      if (p.dropT <= 0 && p.vy >= 0 && prevBottom <= r.y + 1 && p.y >= r.y) land(p, r.y, r);
    } else if (overlap(p.x - w / 2, p.y - h, w, h, r.x, r.y, r.w, r.h)) {
      if (p.vy >= 0 && prevBottom <= r.y + 1) land(p, r.y, r);
      else if (p.vy < 0) { p.y = r.y + r.h + h; p.vy = 0; }
    }
  }
  if (!wasGround && p.onGround && p.atk && MV[p.atk.kind].air && !MV[p.atk.kind].endOnLand && p.atk.t > 0.05) { p.atk = null; p.cd = 0.06; }
  if (p.onGround && p.gnd) { const r = stage.byId[p.gnd]; if (r && r.kind !== 'ramp' && !r.brk && p.x > r.x + 50 * sc && p.x < r.x + r.w - 50 * sc) p.safe = { x: p.x, y: p.y }; else if (r && r.brk && p.x > r.x + 80 * sc && p.x < r.x + r.w - 80 * sc && !(window.nearHole && nearHole(p.x, 140 * sc))) p.safe = { x: p.x, y: p.y }; }
  if (p.y - h > stage.h + 80) fellOut(p); // caiu fora do cenário (buraco, vão entre prédios, beira da parede)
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
  let q = basePose(p);
  if (p.landT > 0 && !p.atk && p.down <= 0) q = mix(q, R.crouch, 0.55 * p.landT / 0.14); // amortece a queda dobrando os joelhos
  if (p.onGround && !p.atk && !p.guard && p.down <= 0 && !p.tumble && !p.climb) { // inclina o tronco com a velocidade e contra o vento
    const env = envOf(p), lean = Math.max(-10, Math.min(14, p.vx * p.facing * 0.02 - env.wind * p.facing * 0.008));
    q = { ...q, t: q.t + lean };
  }
  return q;
}
function basePose(p) {
  const air = !p.onGround && !p.climb;
  if (p.down > 0 || (p.ko && p.onGround && !p.tumble)) return R.down;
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
  const sp = Math.abs(p.vx) / SCL();
  if (sp > 40) { // andar e correr: pés alternam, braços balançam ao contrário, o quadril sobe e desce
    const s = Math.sin(p.walkPh), c = Math.cos(p.walkPh), runK = Math.min(1, Math.max(0, (sp - 220) / 200)), big = 1 + runK * 0.45;
    const backward = p.vx * p.facing < 0;
    return resolve({ ...STANCE, t: (backward ? 4 : 12) + runK * 14, hh: STANCE.hh + Math.abs(c) * 0.018 * big - runK * 0.02,
      ua: 35 - s * (18 + runK * 30), fa: 150 - runK * 40 + Math.max(0, s) * 20, ub: 25 + s * (18 + runK * 30), fb: 160 - runK * 40 + Math.max(0, -s) * 20,
      lf: { f: [.03 + s * .15 * big, Math.max(0, c) * (.08 + runK * .08)] }, lb: { f: [-.05 - s * .15 * big, Math.max(0, -c) * (.08 + runK * .08)] } });
  }
  // guarda respirando, com o peso mudando de uma perna para a outra
  const br = Math.sin(p.anim * 2.6), sw = Math.sin(p.anim * 0.9);
  return resolve({ ...STANCE, hh: STANCE.hh - (1 + br) * .006, hx: sw * .012, t: STANCE.t + br * 1.5, ua: 35 + br * 3, fa: 150 - br * 4, ub: 25 - br * 2,
    lf: { f: [.12 - sw * .012, 0] }, lb: { f: [-.15 - sw * .012, 0] } });
}
function climbPose(p) {
  const s = Math.sin(p.climbPh);
  return resolve({ t: 0, hh: .48, ua: 160 + s * 15, fa: 175 + s * 10, ub: 160 - s * 15, fb: 180 - s * 10, lf: { a: [40 + s * 25, -20 + s * 15] }, lb: { a: [40 - s * 25, -20 - s * 15] } });
}
function dash(p, dir) { snd('dash'); const sc = SCL(); p.vx = dir * 1100 * sc * Math.sqrt(p.size); p.dashT = 0.18; burst(p.x - dir * 20, p.y - 10, LINE, 6, 160); }
function standingOnPlatform(p) { const r = p.gnd && stage.byId[p.gnd]; return !!r && (r.kind === 'platform' || r.kind === 'climb' || r.kind === 'ramp'); }
function land(p, top, r) {
  const vy0 = p.vy;
  if (mode !== 'edit' && !p.onGround && p.vy > 500 * SCL()) { burst(p.x, top, LINE, 4, 90); snd('land'); p.landT = Math.min(0.14, vy0 / 9000); }
  p.y = top; p.vy = 0; p.onGround = true; p.jumps = 0; p.airAtk = 0; p.flipT = 0; p.gnd = r ? r.id : null;
  if (p.tumble) { const hard = vy0 > 900 * SCL(); p.tumble = false; p.spin = 0; p.down = p.ko ? 99 : 0.9; p.vx *= 0.3; burst(p.x, top, LINE, hard ? 18 : 10, hard ? 320 : 200); if (hard) { shake = Math.max(shake, 0.15); snd('land'); } }
}

// ================== Faixa, rabo de cavalo e cachecol (seguem o corpo e o vento) ==================
function chainStep(ch, ax, ay, n, len, grav, wind, dt, damp) {
  if (!ch || Math.hypot(ch[0].x - ax, ch[0].y - ay) > 240) { ch = []; for (let i = 0; i < n; i++) ch.push({ x: ax, y: ay + i * len, px: ax, py: ay + i * len }); }
  ch[0].x = ch[0].px = ax; ch[0].y = ch[0].py = ay;
  const aw = Math.abs(wind);
  for (let i = 1; i < n; i++) {
    const c = ch[i], vx = (c.x - c.px) * damp, vy = (c.y - c.py) * damp; c.px = c.x; c.py = c.y;
    c.x += vx + (wind + Math.sin(clock * 9 + i * 1.7) * aw * 0.3) * dt * dt;
    c.y += vy + (grav + Math.cos(clock * 13 + i * 2.3) * aw * 0.45) * dt * dt;
  }
  for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
    const a = ch[i - 1], b = ch[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, k = (d - len) / d;
    if (i === 1) { b.x -= dx * k; b.y -= dy * k; } else { a.x += dx * k * .5; a.y += dy * k * .5; b.x -= dx * k * .5; b.y -= dy * k * .5; }
  }
  return ch;
}
function stepCloth(p, dt, env) {
  if (!p.disp || p.veh) return;
  const J = joints(p, p.disp), H0 = J.H0, wind = (env.wind || 0) * 2.2;
  if (p.band) p.tail = chainStep(p.tail, J.band1.x, J.band1.y, 6, H0 * 0.075, 700, wind, dt, 0.94);
  if (p.char === 'f') p.hair = chainStep(p.hair, J.bun.x, J.bun.y, 5, H0 * 0.07, 1500, wind * 0.6, dt, 0.9);
  if (p.scarf) p.scarfCh = chainStep(p.scarfCh, J.sh.x, J.sh.y - H0 * 0.03, 8, H0 * 0.075, 600, wind, dt, 0.95);
}
function drawRibbon(ch, w0, w1, color, alpha) {
  if (!ch) return;
  ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineCap = 'round';
  for (let i = 1; i < ch.length; i++) { const k = i / (ch.length - 1); ctx.lineWidth = w0 + (w1 - w0) * k; ctx.beginPath(); ctx.moveTo(ch[i - 1].x, ch[i - 1].y); ctx.lineTo(ch[i].x, ch[i].y); ctx.stroke(); }
}

// ================== Dano ==================
const gain = (p, v) => { if (p && !p.noSpecial) p.energy = Math.min(ENERGY, p.energy + v); };
function hitPlayer(att, o, h, dir, sx, sy, special) {
  if (!alive(o) || o.inv > 0 || o.down > 0 || o.rise > 0 || o.veh) return false;
  if (o.atk && o.atk.kind === 'special') return false; // quem está no especial não é interrompido
  const sc = SCL(), power = att ? (1 + (att.size - 1) * 0.25) * (att.dmgMul || 1) : 1, armor = (o.size > 2 ? 0.5 : 1) * (o.armor || 1);
  const live = isLive() || mode === 'title';
  if (live && o.guard && canAct(o) && !h.env) { // defesa: segura 80% do dano (no especial, 75%)
    o.hp = Math.max(0, o.hp - h.dmg * (special ? 0.25 : 0.2) * power * armor);
    o.vx = dir * 180 * sc; o.block = 0.18; o.facing = -dir;
    if (!special) { gain(att, 3); gain(o, 4); }
    burst(sx, sy, '#fff', 6, 200); hitstop = Math.max(hitstop, 0.03); snd('block');
    if (o.hp <= 0) koFighter(o, att, dir);
    return 'block';
  }
  const dmg = h.dmg * power * armor;
  o.hp = Math.max(0, o.hp - dmg); o.flash = 0.12;
  if (!special) { gain(att, dmg * 2.5); gain(o, dmg * 1.5); } // barra do especial enche batendo e apanhando
  bleed(o, sx, sy, dir, dmg);
  if (att) { // contador de golpes seguidos (estilo KOF)
    if (o.stun > 0 || o.tumble || clock - o.lastHitT < 0.8) att.hitsCount++; else att.hitsCount = 1;
    att.hitsShow = 1.3;
  }
  o.lastHitT = clock;
  o.combo = clock - o.comboT < 1.2 ? o.combo + dmg : dmg; o.comboT = clock;
  const kb = sc * (att ? Math.sqrt(att.size) : 1) / Math.sqrt(o.size) * (o.heavy ? 0.55 : 1);
  const knock = (h.kd && !(o.heavy && !special && Math.random() < 0.6)) || (!special && (o.combo >= (o.heavy ? 30 : 16) || (o.dizzy > 0 && dmg >= 4)));
  if (o.dizzy <= 0 && !special) o.dz += (3 + dmg * 2) * (o.heavy ? 0.5 : 1);
  if (!(o.atk && MV[o.atk.kind].fire && o.atk.fired === false && special)) o.atk = null;
  o.guard = false; o.climb = null;
  if (knock || o.hp <= 0) {
    o.tumble = true; o.dizzy = 0; o.combo = 0; o.stun = 0;
    o.vx = dir * Math.max(h.kx, o.hp <= 0 ? 500 : 0) * kb; o.vy = (h.ky < 0 ? -h.ky : -Math.max(h.ky, 420)) * kb; o.onGround = false; o.facing = -dir;
    o.spinRate = 8 + Math.hypot(h.kx, h.ky) / 90; o.flyT = 0.6; // gira mais rápido quanto mais forte
  } else if (o.dz >= 50) {
    o.dizzy = 2.6; o.dz = 0; o.stun = 0; o.vx = dir * 200 * kb; o.vy = -150 * kb; o.onGround = false;
  } else {
    o.stun = h.stun * (o.heavy ? 0.6 : 1); o.vx = dir * h.kx * kb; o.vy = -h.ky * kb; if (h.ky) o.onGround = false;
  }
  const strong = knock || special || dmg >= 5;
  snd('hit', { dmg: special ? 6 : dmg, blade: !!(att && att.weapon === 'sword' && att.atk && att.atk.kind.startsWith('espada')), fire: !!h.fire });
  burst(sx, sy, h.fire ? '#FFB347' : att ? att.color : '#FFF6B0', strong ? 18 : 8, strong ? 460 : 320);
  if (strong) shake = Math.max(shake, 0.12);
  if (o.human) net({ type: 'hit', slot: o.slot, strong });
  hitstop = Math.max(hitstop, knock ? 0.11 : strong ? 0.08 : 0.04);
  if (o.hp <= 0) koFighter(o, att, dir);
  return 'hit';
}
function koFighter(o, att, dir) {
  if (o.ko) return;
  o.ko = true; o.koT = 0; o.atk = null; o.climb = null; o.guard = false;
  if (!o.tumble) { o.tumble = true; o.vy = -560 * SCL(); o.vx = (dir || 1) * 380 * SCL(); o.onGround = false; o.spinRate = 12; }
  bleed(o, o.x, o.y - 40 * SC(o), 1, 10); bleed(o, o.x, o.y - 40 * SC(o), -1, 10);
  if (window.onKO) onKO(o, att);
}

// ================== Armas de fogo ==================
function muzzle(p) {
  const J = joints(p, p.disp || R.stance), dx = J.hF.x - J.eF.x, dy = J.hF.y - J.eF.y, d = Math.hypot(dx, dy) || 1, S = J.S;
  return { x: J.hF.x + dx / d * 30 * S, y: J.hF.y + dy / d * 30 * S, ux: dx / d, uy: dy / d, S };
}
function fireWeapon(p, kind) {
  const sc = SCL(), mz = muzzle(p), f = p.facing;
  if (kind === 'tiro') {
    bullets.push({ type: 'bullet', x: mz.x, y: mz.y, vx: f * 1500 * sc, vy: 0, owner: p, team: p.team, life: 1.6, S: mz.S, dmg: BULLET_HIT.dmg * (p.dmgMul || 1) });
    p.vx -= f * 120 * sc; burst(mz.x, mz.y, '#fff', 6, 220); snd('gun');
    p.ammo--; if (p.ammo <= 0) p.reload = RELOAD.gun;
  } else if (kind === 'missil') {
    bullets.push({ type: 'rocket', x: mz.x, y: mz.y, vx: f * 250 * sc, vy: 0, ax: f * 2200 * sc, owner: p, team: p.team, life: 2.5, S: mz.S, dmg: ROCKET_HIT.dmg * (p.dmgMul || 1) });
    p.vx -= f * 260 * sc; burst(mz.x - f * 40 * mz.S, mz.y, '#ccc', 10, 200); shake = Math.max(shake, 0.1); snd('rocket');
    p.ammo--; if (p.ammo <= 0) p.reload = RELOAD.rocket;
  }
}
function flameStep(p, a, dt) {
  const mz = muzzle(p), f = p.facing, S = mz.S;
  p.fuel -= 110 * dt; p.fuelIdle = 0;
  for (let j = 0; j < 3; j++) particles.push({ x: mz.x, y: mz.y + (Math.random() - .5) * 8 * S, vx: f * (550 + Math.random() * 380) * SCL(), vy: (Math.random() - .5) * 140, life: .28 + Math.random() * .14, t: 0, fire: true, size: (5 + Math.random() * 5) * S });
  a.tick -= dt;
  if (a.tick <= 0) {
    a.tick = 0.1;
    const x1 = mz.x, x2 = mz.x + f * 190 * S;
    for (const o of fighters) {
      if (o.team === p.team || !alive(o) || o.down > 0 || o.veh) continue;
      const od = dims(o);
      if (overlap(Math.min(x1, x2), mz.y - 42 * S, Math.abs(x2 - x1), 84 * S, o.x - od.w / 2, o.y - od.h, od.w, od.h)) hitPlayer(p, o, FLAME_HIT, f, o.x - f * od.w / 2, mz.y);
    }
    for (const v of vehicles) if (v.hp > 0 && v.team !== p.team && overlap(Math.min(x1, x2), mz.y - 42 * S, Math.abs(x2 - x1), 84 * S, v.x - v.w / 2, v.y - v.h, v.w, v.h)) hitVehicle(v, 1.2, p, v.x, mz.y);
  }
}
// explosão: dano em área em todo mundo que não é do time de quem atirou (opt.team = null machuca todos)
function explode(x, y, S, owner, opt = {}) {
  const team = 'team' in opt ? opt.team : owner ? owner.team : null, r = (opt.r || 130) * S, hit = { ...ROCKET_HIT, dmg: opt.dmg || ROCKET_HIT.dmg };
  for (let j = 0; j < 40; j++) { const an = Math.random() * 6.283, v = 120 + Math.random() * 520; particles.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 120, life: .35 + Math.random() * .35, t: 0, fire: true, size: (6 + Math.random() * 9) * S }); }
  for (let j = 0; j < 14; j++) particles.push({ x, y, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 160, life: .9 + Math.random() * .6, t: 0, smoke: true, size: (10 + Math.random() * 12) * S });
  shake = Math.max(shake, 0.35); hitstop = Math.max(hitstop, 0.05); snd('explosion');
  for (const o of fighters) {
    if (!alive(o) || o.veh || (team !== null && o.team === team)) continue;
    const od = dims(o);
    if (Math.hypot(o.x - x, o.y - od.h / 2 - y) < r + od.w) hitPlayer(owner && owner.team !== o.team ? owner : null, o, hit, Math.sign(o.x - x) || 1, o.x, o.y - od.h / 2);
  }
  for (const v of vehicles) if (v.hp > 0 && (team === null || v.team !== team) && Math.abs(v.x - x) < r + v.w / 2 && y > v.y - v.h - r && y < v.y + r) hitVehicle(v, hit.dmg * 1.6, owner, x, y);
}

// ================== Itens e projéteis ==================
function topShapes() { return stage.shapes.filter(r => (r.kind === 'platform' || r.kind === 'block') && r.w > 60 && (!stage.vs || (r.x + r.w > stage.x0 && r.x < stage.x1))); }
function spawnItem(type, x, y) {
  if (x === undefined) {
    const tops = topShapes(); if (!tops.length) return;
    const r = tops[Math.floor(Math.random() * tops.length)], lo = Math.max(r.x + 30, stage.x0 || 0), hi = Math.min(r.x + r.w - 30, stage.x1 || stage.w);
    if (hi <= lo) return;
    x = lo + Math.random() * (hi - lo); y = Math.max(20, r.y - 260);
  }
  items.push({ type: type || 'protein', x, y, vx: 0, vy: -300, t: 0, life: 15 });
}
function gearOf(p) { // texto curto para o HUD e para o controle
  if (p.veh) return p.veh.label + (p.veh.fuel !== undefined ? ` · ${Math.ceil(p.veh.fuel)}s` : '') + ` · ${Math.ceil(p.veh.hp)}`;
  const w = p.weapon; let g = '';
  if (w === 'staff' || w === 'sword') g = ITEM[w].name;
  else if (w === 'gun' || w === 'rocket') g = p.reload > 0 ? `${ITEM[w].name} · recarregando` : `${ITEM[w].name} ${p.ammo}/${AMMO[w]}`;
  else if (w === 'flame') g = `${ITEM.flame.name} ${Math.round(p.fuel)}%`;
  if (p.bigT > 0) g += (g ? '   ' : '') + `Proteína ${Math.ceil(p.bigT)}s`;
  return g;
}
function stepItems(dt) {
  const sc = SCL();
  if (isLive() && (stage.items !== false)) {
    itemTimer -= dt;
    if (itemTimer <= 0) { if (items.length < 1) spawnItem(stage.campaign ? (Math.random() < 0.6 ? 'medkit' : 'protein') : 'protein'); itemTimer = 12 + Math.random() * 8; }
  }
  for (const it of items) {
    it.t += dt; it.vy += 2000 * sc * dt; const prev = it.y; it.y += it.vy * dt; it.x += it.vx * dt; it.vx *= Math.pow(0.1, dt);
    for (const r of stage.shapes) {
      if (r.kind === 'ramp') { if (it.x > r.x && it.x < r.x + r.w && it.vy >= 0) { const ys = rampY(r, it.x); if (prev <= ys + 2 && it.y >= ys) { it.y = ys; it.vy = 0; } } continue; }
      if (it.x > r.x && it.x < r.x + r.w && it.vy >= 0 && prev <= r.y + 1 && it.y >= r.y) { it.y = r.y; it.vy = 0; }
    }
    for (const p of fighters) {
      if (it.dead || it.t < 0.3 || !canAct(p) || !p.human || p.veh) continue;
      const { w, h } = dims(p), sz = 40 * sc;
      if (!overlap(p.x - w / 2, p.y - h, w, h, it.x - sz / 2, it.y - sz, sz, sz)) continue;
      it.dead = true;
      if (it.type === 'protein') { snd('protein'); p.sizeTarget = 2.6 * (p.baseSize || 1); p.bigT = 7; burst(it.x, it.y - 20, ITEM.protein.color, 30, 420); hitstop = 0.06; }
      if (it.type === 'medkit') { snd('protein'); p.hp = Math.min(p.hpMax, p.hp + 35); burst(it.x, it.y - 20, '#7CFF9B', 24, 320); floatText(p.x, p.y - 120 * sc, '+35', '#7CFF9B'); }
    }
  }
  items = items.filter(it => !it.dead && it.t < it.life && it.y < stage.h + 100);
  for (const b of bullets) {
    b.life -= dt;
    if (b.type === 'rocket') {
      b.vx += (b.ax || 0) * dt; if (Math.abs(b.vx) > 1200 * sc) b.vx = Math.sign(b.vx) * 1200 * sc;
      if (Math.random() < 0.8) particles.push({ x: b.x - Math.sign(b.vx) * 20 * b.S, y: b.y, vx: -b.vx * 0.1, vy: -20, life: .5, t: 0, smoke: true, size: 6 * b.S });
    }
    if (b.type === 'shell') { b.vy += 1300 * sc * dt; if (Math.random() < 0.6) particles.push({ x: b.x, y: b.y, vx: 0, vy: -10, life: .4, t: 0, smoke: true, size: 5 * b.S }); }
    if (b.type === 'fist') { if (Math.random() < 0.9) particles.push({ x: b.x - Math.sign(b.vx) * 30 * b.S, y: b.y, vx: -b.vx * 0.1, vy: 0, life: .3, t: 0, fire: true, size: 7 * b.S }); }
    b.x += b.vx * dt; b.y += (b.vy || 0) * dt;
    let boom = b.x < -50 || b.x > stage.w + 50 || b.y > stage.h + 100 || b.life <= 0;
    for (const r of stage.shapes) {
      if (r.kind === 'block' && overlap(b.x - 4, b.y - 2, 8, 4, r.x, r.y, r.w, r.h)) { boom = true; if (b.type === 'bullet') burst(b.x, b.y, '#fff', 5, 160); break; }
      if (b.type === 'shell' && b.vy > 0 && (r.kind === 'platform' || r.kind === 'climb') && b.x > r.x && b.x < r.x + r.w && Math.abs(b.y - r.y) < 14) { boom = true; break; }
      if (b.type === 'shell' && r.kind === 'ramp' && b.x > r.x && b.x < r.x + r.w && b.y >= rampY(r, b.x)) { boom = true; break; }
    }
    if (!boom) for (const o of fighters) {
      if (o.team === b.team || !alive(o) || o.down > 0 || o.veh) continue;
      const { w, h } = dims(o);
      if (overlap(b.x - 6, b.y - 3, 12, 6, o.x - w / 2, o.y - h, w, h)) {
        boom = true;
        if (b.type === 'bullet') hitPlayer(b.owner && alive(b.owner) ? b.owner : null, o, { ...BULLET_HIT, dmg: b.dmg || BULLET_HIT.dmg }, Math.sign(b.vx), b.x, b.y);
        if (b.type === 'fist') hitPlayer(null, o, { dmg: b.dmg, kx: 900, ky: 600, stun: .5, kd: true }, Math.sign(b.vx), b.x, b.y);
        break;
      }
    }
    if (!boom) for (const v of vehicles) if (v.hp > 0 && v.team !== b.team && overlap(b.x - 6, b.y - 3, 12, 6, v.x - v.w / 2, v.y - v.h, v.w, v.h)) { boom = true; if (b.type === 'bullet') hitVehicle(v, (b.dmg || 4) * 0.7, b.owner, b.x, b.y); break; }
    if (boom) {
      b.life = 0;
      if ((b.type === 'rocket' || b.type === 'shell' || b.type === 'fist') && b.x > -50 && b.x < stage.w + 50 && b.y < stage.h + 60) explode(b.x, b.y, b.S, b.owner, { team: b.team, dmg: b.dmg, r: b.type === 'shell' ? 150 : 130 });
    }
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
  const S = SC(o), n = Math.min(40, Math.round(5 + dmg * 3 + (1 - o.hp / o.hpMax) * 12));
  for (let j = 0; j < n; j++) particles.push({ x, y, vx: dir * (60 + Math.random() * 420) + (Math.random() - .5) * 120, vy: -(60 + Math.random() * 400), life: 1.8, t: 0, blood: true, size: (1.6 + Math.random() * 2.8) * S, color: Math.random() < .5 ? '#D10A1E' : '#8E0012' });
}
let floaters = [];
function floatText(x, y, text, color) { floaters.push({ x, y, text, color, t: 0 }); }
function stepParticles(dt) {
  if (particles.length > 1400) particles.splice(0, particles.length - 1400);
  for (const pt of particles) {
    pt.t += dt; const prevY = pt.y;
    if (pt.fire) { pt.vy -= 260 * dt; pt.vx *= Math.pow(0.15, dt); }
    else if (pt.smoke) { pt.vy -= 30 * dt; pt.vx *= Math.pow(0.3, dt); }
    else if (pt.ember) { pt.vy -= 20 * dt; pt.vx += ((window.weather && weather.wind) || 0) * 0.3 * dt; }
    else pt.vy += 900 * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.blood && pt.vy > 0) for (const r of stage.shapes) if (r.kind !== 'ramp' && r.kind !== 'climb' && pt.x > r.x && pt.x < r.x + r.w && prevY <= r.y && pt.y >= r.y) { // mancha no chão
      if (stains.length < 260) stains.push({ x: pt.x, y: r.y, w: pt.size * (1.6 + Math.random() * 2), t: 0, life: 9 });
      pt.t = pt.life; break;
    }
  }
  particles = particles.filter(pt => pt.t < pt.life && pt.y < stage.h + 80);
  for (const s of stains) s.t += dt;
  stains = stains.filter(s => s.t < s.life);
  for (const f of floaters) { f.t += dt; f.y -= 50 * dt; }
  floaters = floaters.filter(f => f.t < 1.2);
  if (mode === 'play') for (const p of fighters) // pinga sangue quando a vida está baixa
    if (!p.veh && !p.out && p.hp < p.hpMax / 2 && p.down <= 0 && Math.random() < dt * (0.5 - p.hp / p.hpMax) * 6) { const S = SC(p); particles.push({ x: p.x + (Math.random() - .5) * 10 * S, y: p.y - (40 + Math.random() * 25) * S, vx: (Math.random() - .5) * 30, vy: 30, life: 2, t: 0, blood: true, size: (1.5 + Math.random()) * S, color: '#B0001A' }); }
  shake = Math.max(0, shake - dt);
}
function drawParticles() {
  ctx.save();
  for (const s of stains) { ctx.globalAlpha = 0.8 * (1 - s.t / s.life); ctx.fillStyle = '#7A0010'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, s.w, s.w * 0.28, 0, 0, 7); ctx.fill(); }
  for (const pt of particles) {
    const k = pt.t / pt.life;
    if (pt.blood) { ctx.globalAlpha = 1 - k * 0.5; ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 7); ctx.fill(); }
    else if (pt.smoke) { ctx.globalAlpha = 0.35 * (1 - k); ctx.fillStyle = pt.color || '#9aa0a8'; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 + k), 0, 7); ctx.fill(); }
    else if (!pt.fire && !pt.ember) { ctx.globalAlpha = 1 - k; ctx.fillStyle = pt.color; ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4); }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of particles) if (pt.fire || pt.ember) {
    const k = pt.t / pt.life; ctx.globalAlpha = (pt.ember ? 0.9 * Math.sin(k * Math.PI) : 0.85 * (1 - k));
    ctx.fillStyle = pt.ember ? '#FFB04A' : k < 0.3 ? '#FFE45C' : k < 0.6 ? '#FF8A2B' : '#E8361A';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (pt.ember ? 1 : 1 + k * 0.8), 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.save(); ctx.textAlign = 'center';
  for (const f of floaters) { ctx.globalAlpha = 1 - f.t / 1.2; ctx.font = `900 ${28 * SCL()}px ${FONT}`; ctx.fillStyle = f.color; ctx.shadowColor = f.color; ctx.shadowBlur = 10; ctx.fillText(f.text, f.x, f.y); }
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
  const rel = (x, y) => { const [a, b] = rotT(x, y); return [head[0] + a, head[1] + b]; };
  pts.bun = rel(-.06, -.05); pts.eye = rel(.045, -.01); pts.eye2 = rel(.075, -.012);
  pts.band0 = rel(.085, -.025); pts.band1 = rel(-.085, -.025);
  { const [a, b] = rotT(-.05, -.22); pts.belt0 = [a, b]; const [c, d] = rotT(.05, -.04); pts.belt1 = [c, d]; } // bandoleira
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
  } else if (type === 'sword') { // espada de luz: cabo, guarda e lâmina brilhante
    line(5, -12, 0, 0, 0); line(4, 0, -8, 0, 8);
    ctx.shadowBlur = 22 * S; line(8, 4, 0, 62, 0); ctx.strokeStyle = '#fff'; line(3, 4, 0, 62, 0);
  } else if (type === 'gun') {
    ctx.lineWidth = 3.5 * S; ctx.beginPath(); ctx.moveTo(-2 * S, 8 * S); ctx.lineTo(2 * S, 0); ctx.lineTo(24 * S, 0); ctx.lineTo(24 * S, -4 * S); ctx.lineTo(0, -4 * S); ctx.closePath(); ctx.stroke();
  } else if (type === 'flame') { // tanque e bico
    line(3, -4, 9, 0, 2); ctx.lineWidth = 3 * S; ctx.strokeRect(-8 * S, -5 * S, 26 * S, 9 * S); line(3, 18, -1, 34, -1); line(5, 34, -1, 36, -1);
  } else if (type === 'rocket') { // lança-mísseis no ombro
    line(3, 0, 2, 0, 10); ctx.lineWidth = 3 * S; ctx.strokeRect(-18 * S, -8 * S, 50 * S, 10 * S); line(5, 32, -9, 32, 3);
  } else if (type === 'protein') { // pote
    ctx.lineWidth = 3 * S; ctx.strokeRect(-10 * S, -26 * S, 20 * S, 26 * S); ctx.fillRect(-12 * S, -32 * S, 24 * S, 6 * S);
    ctx.font = `800 ${14 * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('P', 0, -8 * S);
  } else if (type === 'medkit') { // maleta de primeiros socorros
    ctx.fillStyle = '#F4F4F4'; ctx.fillRect(-14 * S, -24 * S, 28 * S, 22 * S); ctx.fillStyle = '#E8361A';
    ctx.fillRect(-3 * S, -21 * S, 6 * S, 16 * S); ctx.fillRect(-8 * S, -16 * S, 16 * S, 6 * S); ctx.strokeStyle = '#F4F4F4'; line(3, -5, -24, -5, -28, 5, -28, 5, -24);
  }
  ctx.restore();
}

function drawItems() {
  const sc = SCL();
  for (const it of items) {
    if (it.life - it.t < 3 && Math.floor(it.t * 8) % 2) continue; // pisca antes de sumir
    const bob = it.vy === 0 ? Math.sin(it.t * 4) * 4 * sc : 0;
    drawWeapon(it.type, it.x, it.y - 4 * sc + bob, 0, sc * 1.1, it.type === 'medkit' ? '#7CFF9B' : undefined);
  }
  ctx.save(); ctx.lineCap = 'round';
  for (const b of bullets) {
    const d = Math.sign(b.vx) || 1;
    if (b.type === 'rocket' || b.type === 'fist') {
      const c = b.type === 'fist' ? '#FF6A3D' : ITEM.rocket.color;
      ctx.strokeStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.lineWidth = (b.type === 'fist' ? 16 : 7) * b.S;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - d * 26 * b.S, b.y); ctx.stroke();
      ctx.fillStyle = '#FFE45C'; ctx.beginPath(); ctx.arc(b.x - d * 30 * b.S, b.y, (3 + Math.random() * 3) * b.S, 0, 7); ctx.fill();
    } else if (b.type === 'shell') {
      ctx.fillStyle = '#FFD27A'; ctx.shadowColor = '#FF9F1C'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(b.x, b.y, 6 * b.S, 0, 7); ctx.fill();
    } else {
      const c = b.team === 'B' ? '#FF8A7A' : '#fff', vy = b.vy || 0, sp = Math.hypot(b.vx, vy) || 1;
      ctx.strokeStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 8; ctx.lineWidth = 4 * b.S; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / sp * 22 * b.S, b.y - vy / sp * 22 * b.S); ctx.stroke();
    }
  }
  ctx.restore();
}

// Desenha o boneco. Heróis: traço brilhante na cor do jogador. Sombras (máquina): corpo escuro com contorno aceso e olhos brilhando.
function drawStick(p, ghost) {
  if (p.veh || p.out) return;
  const q = p.disp || R.stance, J = joints(p, q), S = J.S, H0 = J.H0, col = p.color;
  const lw = Math.max(2.5, 4.2 * S) * (p.boss ? 1.15 : 1), female = p.char === 'f', dark = p.shadow;
  const main = p.flash > 0 ? '#fff' : dark ? '#0C0E13' : col;
  let base = (ghost ? 0.55 : 1) * p.fade; if (p.inv > 0 && !p.ko && Math.floor(p.inv * 12) % 2) base *= 0.35;
  if (base <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const glow = dark ? p.accent : col;
  ctx.shadowColor = glow; ctx.shadowBlur = (dark ? 10 : 14) * S;
  if (p.atk && p.atk.kind === 'special') { ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 30 * S; }
  const seg = (pts, w, a = 1) => {
    ctx.globalAlpha = base * a; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    if (dark) { ctx.strokeStyle = glow; ctx.lineWidth = w + 3.2 * S; ctx.stroke(); }
    ctx.strokeStyle = main; ctx.lineWidth = w; ctx.stroke();
  };
  const dot = (pt, r, a = 1) => {
    ctx.globalAlpha = base * a;
    if (dark) { ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(pt.x, pt.y, r + 1.6 * S, 0, 7); ctx.fill(); }
    ctx.fillStyle = main; ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, 7); ctx.fill();
  };
  const B = J.cz >= 0 ? 'B' : 'F', F = J.cz >= 0 ? 'F' : 'B';
  if (p.scarf && p.scarfCh) { ctx.shadowBlur = 8 * S; drawRibbon(p.scarfCh, 6 * S, 2 * S, p.accent, base); ctx.shadowBlur = (dark ? 10 : 14) * S; }
  if (female && p.hair) { ctx.shadowBlur = 4 * S; drawRibbon(p.hair, lw * 1.9, lw * 0.7, main, base); }
  // membros de trás mais apagados (profundidade)
  seg([J.sh, J['e' + B], J['h' + B]], lw, 0.65); seg([J.hip, J['k' + B], J['f' + B]], lw, 0.65);
  // tronco: masculino reto; feminino com cintura e quadril
  if (female) {
    const vx = J.sh.x - J.hip.x, vy = J.sh.y - J.hip.y, d = Math.hypot(vx, vy) || 1, nx = -vy / d * H0, ny = vx / d * H0;
    const wx = J.hip.x + vx * 0.55, wy = J.hip.y + vy * 0.55;
    ctx.globalAlpha = base; ctx.beginPath();
    ctx.moveTo(J.sh.x + nx * .04, J.sh.y + ny * .04); ctx.quadraticCurveTo(wx + nx * .018, wy + ny * .018, J.hip.x + nx * .055, J.hip.y + ny * .055);
    ctx.lineTo(J.hip.x - nx * .055, J.hip.y - ny * .055); ctx.quadraticCurveTo(wx - nx * .018, wy - ny * .018, J.sh.x - nx * .04, J.sh.y - ny * .04); ctx.closePath();
    if (dark) { ctx.strokeStyle = glow; ctx.lineWidth = 3 * S; ctx.stroke(); }
    ctx.fillStyle = main; ctx.fill();
  } else seg([J.hip, J.sh], lw * 1.2);
  // cabeça
  dot(J.head, H0 * L.hr);
  if (female) dot(J.bun, H0 * 0.042);
  if (dark) { // olhos acesos
    ctx.globalAlpha = base; ctx.shadowColor = p.accent; ctx.shadowBlur = 12 * S; ctx.fillStyle = p.eyes || '#fff';
    ctx.beginPath(); ctx.ellipse(J.eye.x, J.eye.y, 3.2 * S, 2 * S, 0, 0, 7); ctx.fill();
    if (Math.abs(J.cz) > 0.3) { ctx.beginPath(); ctx.ellipse(J.eye2.x, J.eye2.y, 2.4 * S, 1.8 * S, 0, 0, 7); ctx.fill(); }
  }
  // faixa na cabeça (voa com o vento); armas de fogo = faixa vermelha e bandoleira; bastão/espada = faixa dourada
  const w = p.weapon;
  if (p.band) {
    const fire = w && FIREARMS.includes(w), bandCol = p.bandColor || (fire ? '#E8361A' : w ? '#FFD23F' : '#FFFFFF');
    ctx.save(); ctx.shadowColor = bandCol; ctx.shadowBlur = 6 * S; ctx.strokeStyle = bandCol; ctx.globalAlpha = base;
    ctx.lineWidth = 3.4 * S; ctx.beginPath(); ctx.moveTo(J.band0.x, J.band0.y); ctx.lineTo(J.band1.x, J.band1.y); ctx.stroke();
    drawRibbon(p.tail, 3.4 * S, 1.2 * S, bandCol, base);
    ctx.restore();
  }
  if (w && FIREARMS.includes(w)) { // cinto de balas atravessado no peito
    ctx.save(); ctx.globalAlpha = base;
    const a = J.belt0, b = J.belt1;
    const p0 = { x: J.sh.x + (a.x - J.hip.x) * 0.6, y: J.sh.y + (a.y - J.hip.y) * 0.25 }, p1 = { x: b.x, y: b.y };
    ctx.strokeStyle = '#6B4A1F'; ctx.shadowBlur = 0; ctx.lineWidth = 4.5 * S; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 2 * S; ctx.lineCap = 'butt';
    for (let j = 1; j < 6; j++) { const k = j / 6, x = p0.x + (p1.x - p0.x) * k, y = p0.y + (p1.y - p0.y) * k, dx = p1.y - p0.y, dy = -(p1.x - p0.x), d = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo(x - dx / d * 3.5 * S, y - dy / d * 3.5 * S); ctx.lineTo(x + dx / d * 3.5 * S, y + dy / d * 3.5 * S); ctx.stroke(); }
    ctx.restore();
  }
  ctx.shadowColor = glow; ctx.shadowBlur = (dark ? 10 : 14) * S;
  seg([J.hip, J['k' + F], J['f' + F]], lw); seg([J.sh, J['e' + F], J['h' + F]], lw);
  if (w) { ctx.globalAlpha = base; drawWeapon(w, J.hF.x, J.hF.y, Math.atan2(J.hF.y - J.eF.y, J.hF.x - J.eF.x), S, w === 'sword' && p.saberColor ? p.saberColor : undefined); }
  if (p.dizzy > 0) { // estrelinhas
    ctx.globalAlpha = base; ctx.shadowBlur = 8; ctx.fillStyle = '#FFE45C'; ctx.shadowColor = '#FFE45C';
    for (let j = 0; j < 3; j++) { const a = p.anim * 5 + j * 2.094; ctx.beginPath(); ctx.arc(J.head.x + Math.cos(a) * 0.16 * H0, J.head.y - 0.12 * H0 + Math.sin(a) * 0.05 * H0, 3.5 * S, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

// ================== Painel (HUD) ==================
function drawHUD() {
  ctx.save();
  const hs = fighters.filter(p => p.human), n = hs.length;
  if (n) {
    const per = Math.min(5, n), pw = Math.min(380, (W - 80) / per - 18);
    hs.forEach((p, idx) => {
      const r = Math.floor(idx / per), c = idx % per, cols = Math.min(per, n - r * per);
      const x = W / 2 - (cols * (pw + 18) - 18) / 2 + c * (pw + 18) + 34, bw = pw - 34, y = 22 + r * 78, bh = 18, col = p.color;
      // ícone na cor do boneco (com coque se for mulher)
      ctx.globalAlpha = p.ko ? 0.45 : 1;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(x - 18, y + 10, 14, 0, 7); ctx.fill();
      if (p.char === 'f') { ctx.beginPath(); ctx.arc(x - 29, y + 1, 6, 0, 7); ctx.fill(); }
      ctx.font = `800 12px ${FONT}`; ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.shadowBlur = 0; ctx.fillText(tagOf(p), x - 18, y + 14);
      // barra de sangue: fundo, rastro branco do dano e a vida na cor do boneco
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y, bw, bh);
      const fw = bw * p.hp / p.hpMax, tw = bw * Math.max(p.hp, p.hpShow) / p.hpMax;
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(x, y, tw, bh);
      ctx.fillStyle = p.hp < p.hpMax / 4 && Math.floor(clock * 4) % 2 ? '#FF3B3B' : col; ctx.shadowColor = col; ctx.shadowBlur = 12;
      ctx.fillRect(x, y, fw, bh);
      ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, bw, bh);
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(`${Math.ceil(p.hp)}`, x + bw - 6, y + 14);
      // barra do especial
      const full = p.energy >= ENERGY, ew = bw * p.energy / ENERGY;
      ctx.strokeStyle = 'rgba(255,228,92,0.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(x, y + bh + 4, bw, 6);
      ctx.globalAlpha = (p.ko ? 0.45 : 1) * (full ? 0.65 + 0.35 * Math.sin(clock * 10) : 0.85); ctx.fillStyle = '#FFE45C';
      ctx.shadowBlur = full ? 12 : 0; ctx.shadowColor = '#FFE45C'; ctx.fillRect(x, y + bh + 4, ew, 6); ctx.shadowBlur = 0;
      ctx.globalAlpha = p.ko ? 0.6 : 1;
      ctx.font = `700 15px ${FONT}`; ctx.fillStyle = col; ctx.textAlign = 'left';
      let label = p.ko ? (p.respawnT > 0 ? `Volta em ${Math.ceil(p.respawnT)}s` : 'Nocaute') : gearOf(p);
      if (!p.ko && full) label += (label ? '   ' : '') + 'ESPECIAL!';
      if (!p.ko && p.hint) label = p.hint + (label ? '   ' + label : '');
      ctx.fillText(label, x, y + bh + 26);
      ctx.globalAlpha = 1;
    });
  }
  ctx.restore();
  if (window.drawMatchHUD) drawMatchHUD();
}
// contador de golpes e nome em cima de cada boneco (no mundo)
function drawTags() {
  ctx.save(); ctx.textAlign = 'center';
  for (const p of fighters) {
    if (p.out) continue;
    const S = SC(p), top = p.y - 120 * S;
    if (p.hitsShow > 0 && p.hitsCount >= 2 && !p.ko) {
      ctx.globalAlpha = Math.min(1, p.hitsShow * 2); ctx.font = `900 italic ${34 * Math.sqrt(S)}px ${FONT}`;
      ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 14; ctx.fillText(`${p.hitsCount} HITS`, p.x, top - 26 * S);
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    if (p.human && !p.veh) { ctx.font = `800 ${13 * Math.sqrt(S) + 4}px ${FONT}`; ctx.fillStyle = p.color; ctx.globalAlpha = p.ko ? 0.4 : 0.9; ctx.fillText(tagOf(p), p.x, top + 8 * S); }
    if (!p.human && !p.boss && !p.ko && p.hp < p.hpMax && !p.veh) { // barrinha de vida dos soldados
      const bw = 50 * S; ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(p.x - bw / 2, top + 4 * S, bw, 5 * S);
      ctx.fillStyle = p.accent; ctx.fillRect(p.x - bw / 2, top + 4 * S, bw * p.hp / p.hpMax, 5 * S);
    }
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

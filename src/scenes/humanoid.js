// HB-02: a paper humanoid built the way the papercraft kit builds characters (references/mechanisms.md section 12):
// every part is a T of two cards, a frontal card and a profile card standing wholly behind it in a slightly darker tone;
// limbs hang on pivots just outside the body so nothing cuts through anything mid-stride; legs a layer behind the hem;
// chunky toy proportions with a head ~1.3x natural size; a dark visor with two softly lit eyes.
// The model faces +z. act({...}) poses it: knees (crouch), a bow from the hips, each arm (raise, elbow, out), a weight
// shift and breath, and a head that turns to whatever it is watching. hand(side, out) reads a hand's world position.
import * as THREE from 'three';

export function makeHumanoid({ card, C }) {
  // charcoal cardstock: the dark counterpart to the cream arm (and a nod to Akai's matte-black robot); prints in cream
  const K = { body: '#34302c', side: '#25221f', seam: '#8a8278', ink: '#efe7da', visor: '#0c0b0a' };
  const DARK = K.side, INK = K.ink;
  const T = 0.05;                       // card thickness
  const AIR = 0.03;                     // gap between a frontal card's back face and its profile card

  // shapes (y up). Limbs hang down from their pivot: y from -L to 0.
  const rr = (w, h, r, y0 = 0, n = 6) => {   // rounded rectangle, counter-clockwise
    const out = [], c = [[w / 2 - r, y0 + r, -Math.PI / 2], [w / 2 - r, y0 + h - r, 0], [-w / 2 + r, y0 + h - r, Math.PI / 2], [-w / 2 + r, y0 + r, Math.PI]];
    for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
  };
  const limb = (w, L) => rr(w, L, w / 2 - 0.001, -L, 8);
  const taper = (wTop, wBot, h, r = 0.08, y0 = 0) => {   // torso: wide shoulders, narrower waist, rounded corners
    const out = [], arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * (i / 6); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(wBot / 2 - r, y0 + r, -Math.PI / 2, 0); arc(wTop / 2 - r, y0 + h - r, 0, Math.PI / 2);
    arc(-wTop / 2 + r, y0 + h - r, Math.PI / 2, Math.PI); arc(-wBot / 2 + r, y0 + r, Math.PI, Math.PI * 1.5);
    return out;
  };

  // prints
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const plain = (col) => (P) => P.fill(col);
  const seams = (col, lines = []) => (P) => {
    P.fill(col);
    P.draw((g) => { g.strokeStyle = K.seam; g.lineWidth = 0.014; g.setLineDash([0.05, 0.04]); for (const [x0, y0, x1, y1] of lines) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.setLineDash([]); });
  };
  const limbPaint = (w, L, tape = false) => (P) => {
    P.fill(K.body);
    P.draw((g) => {
      dot(g, 0, 0, w * 0.17, INK);
      g.strokeStyle = K.seam; g.lineWidth = 0.014; g.setLineDash([0.05, 0.04]);
      g.beginPath(); g.moveTo(0, -w * 0.5); g.lineTo(0, -L + w * 0.5); g.stroke(); g.setLineDash([]);
      if (tape) { g.fillStyle = C.red; g.fillRect(-w / 2, -L * 0.45, w, w * 0.16); }
    });
  };

  const named = (m, name) => { m.name = name; return m; };
  // a T: frontal card at z = 0 facing +z, profile card in the x = 0 plane from z = -(T/2 + AIR) back to -depth
  const tee = (name, front, frontPaint, profile, profilePaint, frontOpts = {}) => {
    const g = new THREE.Group(); g.name = name;
    g.add(named(card(front, frontPaint, { seed: hash(name), ...frontOpts }), `${name}.front`));
    const side = new THREE.Group(); side.rotation.y = Math.PI / 2;   // local +x runs to world -z
    const p = named(card(profile.map(([x, y]) => [x + T / 2 + AIR, y]), profilePaint, { seed: hash(name) + 7 }), `${name}.side`);
    side.add(p); g.add(side);
    return g;
  };

  // ---- proportions (units: the arm's world; the arm stands ~4 tall) -------------------------------------------------
  const THIGH = 0.7, SHIN = 0.66, ANKLE = 0.11, HIP = THIGH + SHIN + ANKLE;
  const UPPER = 0.48, FORE = 0.44, SH_X = 0.6, HIP_X = 0.2;

  const root = new THREE.Group(); root.name = 'HB-02';
  const body = new THREE.Group(); root.add(body);   // carries the hips; legs hang from it
  const UPPER_Y = HIP + 0.12;
  const upper = new THREE.Group(); upper.position.y = UPPER_Y; body.add(upper);   // torso, head, arms: bows from the hips

  // pelvis + torso + neck + head, front to back layered
  const pelvis = tee('pelvis', rr(0.62, 0.3, 0.07, -0.08), seams(K.body, [[-0.25, 0.14, 0.25, 0.14]]), rr(0.34, 0.26, 0.05, -0.06).map(([x, y]) => [x + 0.17, y]), plain(DARK));
  pelvis.position.y = HIP; body.add(pelvis);

  const torsoH = 0.92;
  const chest = (P) => {
    P.fill(K.body);
    P.draw((g) => {
      g.strokeStyle = K.seam; g.lineWidth = 0.014; g.setLineDash([0.05, 0.04]);
      g.beginPath(); g.moveTo(-0.3, 0.12); g.lineTo(-0.36, torsoH - 0.14); g.moveTo(0.3, 0.12); g.lineTo(0.36, torsoH - 0.14); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.red; g.fillRect(-0.46, torsoH * 0.36, 0.92, 0.045);          // the same red tape as the arm
      g.strokeStyle = INK; g.lineWidth = 0.028; g.lineJoin = 'round';              // the Heisenbug delta, printed on the chest
      g.beginPath(); g.moveTo(-0.075, torsoH * 0.6); g.lineTo(0.075, torsoH * 0.6); g.lineTo(0.0, torsoH * 0.6 + 0.15); g.closePath(); g.stroke();
      g.save(); g.translate(0, torsoH * 0.18); g.scale(1, -1); g.fillStyle = INK; g.font = '500 0.075px "Geist Mono", monospace'; g.textAlign = 'center'; g.fillText('HB-02', 0, 0); g.restore();
      dot(g, -0.34, torsoH - 0.1, 0.022, INK); dot(g, 0.34, torsoH - 0.1, 0.022, INK);
    });
  };
  const torso = tee('torso', taper(0.92, 0.64, torsoH, 0.1), chest, rr(0.5, torsoH - 0.06, 0.08, 0.02).map(([x, y]) => [x + 0.25, y]), seams(DARK, [[0.1, 0.2, 0.1, torsoH - 0.2]]),
    { back: seams(K.side, [[0, 0.15, 0, torsoH - 0.15]]) });
  torso.position.y = HIP + 0.2 - UPPER_Y; upper.add(torso);

  const neck = named(card(rr(0.18, 0.16, 0.04), plain(K.visor), { seed: 41 }), 'neck');
  neck.position.set(0, HIP + 0.2 + torsoH - 0.04 - UPPER_Y, -0.12); upper.add(neck);

  const headH = 0.62, headW = 0.66;
  const face = (P) => {
    P.fill(K.body);
    P.draw((g) => {
      g.fillStyle = K.visor; const vy = headH * 0.36, vh = headH * 0.3;
      g.beginPath(); g.roundRect(-headW * 0.4, vy, headW * 0.8, vh, vh / 2); g.fill();
      dot(g, -0.13, vy + vh / 2, 0.058, '#bfeeff'); dot(g, 0.13, vy + vh / 2, 0.058, '#bfeeff');
      g.strokeStyle = K.seam; g.lineWidth = 0.014; g.beginPath(); g.moveTo(-0.12, 0.1); g.lineTo(0.12, 0.1); g.stroke();
    });
    P.glow((g) => { g.beginPath(); g.arc(-0.13, headH * 0.51, 0.06, 0, 7); g.arc(0.13, headH * 0.51, 0.06, 0, 7); g.fill(); });
  };
  const head = new THREE.Group(); head.position.set(0, HIP + 0.2 + torsoH + 0.06 - UPPER_Y, 0.04); upper.add(head);
  const headT = tee('head', rr(headW, headH, 0.2), face, rr(0.38, headH - 0.34, 0.1, 0.08).map(([x, y]) => [x + 0.19, y]), plain(DARK),
    { back: seams(K.side, [[0, 0.12, 0, headH - 0.12]]), glowColor: '#9fe6ff', glow: 2.2 });
  head.add(headT);

  // legs: thigh -> knee -> shin -> ankle -> foot, a layer behind the pelvis hem
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * HIP_X, HIP, -0.07); body.add(hip);
    const thigh = tee(`thigh${side}`, limb(0.3, THIGH), limbPaint(0.3, THIGH), limb(0.28, THIGH).map(([x, y]) => [x + 0.14, y]), plain(DARK));
    hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
    const shin = tee(`shin${side}`, limb(0.26, SHIN), limbPaint(0.26, SHIN, true), limb(0.25, SHIN).map(([x, y]) => [x + 0.125, y]), plain(DARK));
    knee.add(shin);
    const ankle = new THREE.Group(); ankle.position.y = -SHIN; knee.add(ankle);
    const boot = new THREE.Group(); boot.position.y = -ANKLE + 0.005; ankle.add(boot);
    const toe = named(card(rr(0.3, 0.14, 0.05), plain(K.visor), { seed: 60 + side }), `toe${side}`); toe.position.z = 0.17; boot.add(toe);
    const sole = new THREE.Group(); sole.rotation.y = Math.PI / 2; sole.position.z = 0.17;
    sole.add(named(card([[T / 2 + AIR, 0], [0.5, 0], [0.5, 0.14], [0.2, 0.15], [T / 2 + AIR, 0.13]], plain(K.visor), { seed: 70 + side }), `sole${side}`));
    boot.add(sole);
    legs.push({ side, hip, knee, ankle });
  }

  // arms: shoulder pivot just outside the torso's edge
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * SH_X, HIP + 0.2 + torsoH - 0.12 - UPPER_Y, 0); upper.add(sh);
    sh.add(tee(`upper${side}`, limb(0.21, UPPER), limbPaint(0.21, UPPER), limb(0.2, UPPER).map(([x, y]) => [x + 0.1, y]), plain(DARK)));
    const el = new THREE.Group(); el.position.y = -UPPER; sh.add(el);
    el.add(tee(`fore${side}`, limb(0.19, FORE), limbPaint(0.19, FORE, true), limb(0.18, FORE).map(([x, y]) => [x + 0.09, y]), plain(DARK)));
    const hand = named(card(rr(0.18, 0.2, 0.08, -0.2), plain(K.visor), { seed: 80 + side }), `hand${side}`); hand.position.y = -FORE; el.add(hand);
    const tip = new THREE.Object3D(); tip.position.set(0, -FORE - 0.13, 0.05); el.add(tip);   // where a held thing sits
    arms.push({ side, sh, el, tip });
  }

  // ---- acting -------------------------------------------------------------------------------------------------------
  // pose: { crouch 0..1, bow (rad), arms: { [-1]: {a, e, ab}, [1]: {a, e, ab} } (raise forward, elbow, out to the side),
  //         sway -1..1 (weight shift), breath (units), look (world point or null), tilt (head roll), dt (head follow) }
  const legLen = THIGH + SHIN;
  let headYaw = 0, headPitch = 0, headRoll = 0;
  const tmp = new THREE.Vector3();

  function act({ crouch = 0, bow = 0, arms: A = {}, sway = 0, breath = 0, look = null, viewer = null, tilt = 0, dt = 1 / 60, snap = false } = {}) {
    const th = 0.8 * crouch, bend = 1.6 * crouch;                      // thighs forward, shins back: the feet stay put
    for (const L of legs) {
      L.hip.rotation.x = -th + L.side * sway * 0.03;
      L.knee.rotation.x = bend;
      L.ankle.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x);    // soles flat on the page
      L.hip.rotation.z = -sway * 0.02;
    }
    body.position.y = -(legLen - (THIGH * Math.cos(th) + SHIN * Math.cos(th - bend))) + breath;
    body.position.x = sway * 0.035;
    upper.rotation.x = bow;
    upper.rotation.z = -sway * 0.025;
    for (const R of arms) {
      const p = A[R.side] || { a: 0.08, e: 0.28, ab: 0.06 };
      R.sh.rotation.x = -p.a;
      R.sh.rotation.z = R.side * (p.ab ?? 0.06);
      R.el.rotation.x = -p.e;
    }
    let wy = 0, wp = 0;
    if (look) {
      root.updateMatrixWorld(true);
      tmp.copy(look); upper.worldToLocal(tmp); tmp.sub(head.position); tmp.y -= headH * 0.5;
      wy = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -1.1, 1.1);
      wp = THREE.MathUtils.clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.25, 0.32);   // never so far down the face is lost
      if (viewer) {   // whatever it watches, the face stays at least three-quarters toward the viewer
        tmp.copy(viewer); upper.worldToLocal(tmp); tmp.sub(head.position);
        const toViewer = Math.atan2(tmp.x, tmp.z);
        wy = THREE.MathUtils.clamp(wy, toViewer - 0.7, toViewer + 0.7);
      }
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * 5);
    headYaw += (wy - headYaw) * k; headPitch += (wp - headPitch) * k; headRoll += (tilt - headRoll) * k;
    head.rotation.set(headPitch, headYaw, headRoll, 'YXZ');
  }
  const hand = (side, out = new THREE.Vector3()) => { root.updateMatrixWorld(true); return arms.find((R) => R.side === side).tip.getWorldPosition(out); };
  // which side of the body (-1 / +1) points along a world direction
  const sideToward = (dir) => { root.updateMatrixWorld(true); const x = new THREE.Vector3(1, 0, 0).transformDirection(root.matrixWorld); return x.dot(dir) >= 0 ? 1 : -1; };

  return { group: root, act, hand, sideToward, height: HIP + 0.2 + torsoH + 0.06 + headH };
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 10007; }

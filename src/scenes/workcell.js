// The paper workcell: a die-cut cardstock robot arm and HB-02, a paper humanoid, on a printed calibration mat, passing a
// paper ladybird (the bug) between them in one 14-second loop with no seam (see "the story" below).
// Built on the papercraft kit (MIT, vendored in ../lib): matte paper BRDF, cut cards with printed edges, flap-spring
// hinges, PCSS soft shadows that leak umber instead of black, and the macro lens (tilt-shift DOF, AO, grade, grain).
import * as THREE from 'three';
import { paperTextures, paperMaterial, makeCard, crossCard, prismFold, hinge, paperLights, enableSoftShadows, PaperPost, PAPER_LIGHT } from '../lib/paperkit-3d.js';
import { rng } from '../lib/paperkit-2d.js';
import { makeHumanoid } from './humanoid.js';

const C = { mat: '#eeebe4', card: '#f6f3ec', cardB: '#e8e3d8', ink: '#2a221b', inkSoft: '#8c8172', red: '#d2412f', black: '#1c1712' };

export function mountWorkcell(stage, { reduce = false, look = 'paper', sound = null, og = false } = {}) {
  // "tall" is any portrait screen narrower than a tablet: real phones, and phones in "Request desktop site" mode,
  // which report a ~980px-wide, ~2000px-tall page. Those get the phone framing, not the wide desktop one.
  const mobile = () => innerWidth < 700 || innerWidth / innerHeight < 0.75;
  // Pixel budget: the post chain (AO, depth of field) costs per pixel, so cap the drawing buffer, not just the ratio.
  // Touch devices get a smaller budget; quality drops one more step if frames still run slow (see the loop).
  const coarse = matchMedia('(pointer: coarse)').matches;
  let budget = (coarse ? 1.6 : 6.5) * 1e6;
  const pixelRatio = (w, h) => Math.max(0.5, Math.min(devicePixelRatio || 1, mobile() ? 1.5 : 1.75, Math.sqrt(budget / (w * h))));

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;   // the PCSS patch reads raw depth
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.mat);
  const camera = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 2, 200);
  const paper = paperTextures(renderer, { color: C.card, seed: 4, unitsPerTile: 5, fibres: 1.0, mottle: 0.018, normalStrength: 2.6 });

  // light: a soft north window, a cool fill, shadows that leak warm umber (never black)
  PAPER_LIGHT.wrap.value = 0.32; PAPER_LIGHT.leak.value.set('#9a7a5e'); PAPER_LIGHT.trans.value = 0.22;
  const lights = paperLights(scene, {
    key: '#fff4e6', keyIntensity: 3.0, keyDir: [-0.75, 0.92, 0.42], fill: '#e2e6f0', fillIntensity: 0.85, fillDir: [0.5, 0.55, 1.0],
    sky: '#fbf6ee', ground: '#a89a86', skyIntensity: 0.5, shadowExtent: 9, distance: 40, mapSize: 2048,
  });
  enableSoftShadows(lights.key, { softness: 0.24, maxPenumbra: 0.7 });

  const card = (pts, paint, o = {}) => makeCard(pts, { paper, paint, thickness: 0.05, edgeWidth: 0.035, back: 'mirror', folds: [], pxPerUnit: 150, contact: null, seed: o.seed ?? 1, ...o });

  // ---- the arm ------------------------------------------------------------------------------------------------------
  const L1 = 2.5, L2 = 2.15, W1 = 0.62, W2 = 0.5, SHOULDER = 1.35, GRIP = 0.95;
  const link = (L, w, gap, label, seed) => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) { const m = card(stadium(w, L), linkPaint(L, w, s > 0 ? label : null), { seed: seed + (s > 0 ? 0 : 5) }); m.position.z = s * gap; g.add(m); }
    return g;
  };
  const disc = (r, z, seed) => { const m = card(circle(r), discPaint(r), { seed }); m.position.z = z; return m; };

  const arm = new THREE.Group(); scene.add(arm);
  const base = prismFold(ring(12, 1.15), {
    h: 0.55, roof: 'flat', paper, thickness: 0.05, edgeWidth: 0.03, center: true, seed: 3,
    paints: {
      wall: (P) => { P.fill(C.card); P.draw((g) => { g.fillStyle = C.ink; g.fillRect(P.box.x0, 0.38, P.box.w, 0.05); }); },
      roof: (P) => { P.fill(C.cardB); P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = 0.03; g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke(); }); },
    },
  });
  const baseHinge = hinge(base, { at: new THREE.Vector3(0, 0, 0.6), size: 0.5, open: reduce ? 1 : 0 });
  arm.add(baseHinge.group);

  const yaw = new THREE.Group(); yaw.position.y = 0.55; arm.add(yaw);
  const yokeTop = SHOULDER - 0.55;
  const yokePts = [[-0.55, 0], [0.55, 0], ...arc(0.55, 0, yokeTop, 0, Math.PI, 16)];
  for (const s of [-1, 1]) {
    const m = card(yokePts, (P) => { P.fill(C.card); P.draw((g) => { dot(g, 0, yokeTop, 0.14, C.ink); g.fillStyle = C.ink; g.fillRect(-0.55, 0.12, 1.1, 0.05); }); }, { seed: 20 + s });
    m.position.z = s * 0.42; yaw.add(m);
  }
  const shoulder = new THREE.Group(); shoulder.position.y = yokeTop; yaw.add(shoulder);
  shoulder.add(link(L1, W1, 0.3, 'HB-01', 30), disc(0.36, 0.33, 40), disc(0.36, -0.33, 41));
  const elbow = new THREE.Group(); elbow.position.y = L1; shoulder.add(elbow);
  elbow.add(link(L2, W2, 0.2, 'VLA', 50), disc(0.3, 0.33, 60), disc(0.3, -0.33, 61), disc(0.26, 0.23, 62), disc(0.26, -0.23, 63));
  const wrist = new THREE.Group(); wrist.position.y = L2; elbow.add(wrist);
  wrist.add(disc(0.24, 0.23, 70), disc(0.24, -0.23, 71));
  wrist.add(card([[-0.36, 0], [0.36, 0], [0.3, 0.42], [-0.3, 0.42]], (P) => { P.fill(C.card); P.draw((g) => { g.fillStyle = C.ink; g.fillRect(-0.36, 0.3, 0.72, 0.04); }); }, { seed: 80 }));
  const fingers = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(s * 0.22, 0.4, 0);
    let pts = [[-0.055, 0], [0.055, 0], [0.055, 0.44], [-0.1, 0.56], [-0.055, 0.42]];
    if (s < 0) pts = pts.map(([x, y]) => [-x, y]).reverse();
    f.add(card(pts, (P) => P.fill(C.ink), { seed: 90 + s, edgeWidth: 0.02 }));
    wrist.add(f); fingers.push([f, s]);
  }

  // ---- the bug: a die-cut ladybird on a slotted cross, so it has a body from every side ------------------------------
  const bugPts = [[-0.38, 0], [0.38, 0], ...arc(0.34, 0, 0.04, 0, Math.PI, 30, 0.26 / 0.34)];
  const bug = crossCard(bugPts, {
    paper, thickness: 0.035, edgeWidth: 0.02, pxPerUnit: 240, contact: null, folds: ['bottom'], seed: 5,
    paint: (P) => {
      P.fill(C.red);
      P.draw((g) => {
        g.fillStyle = C.black; g.beginPath(); g.ellipse(-0.3, 0.1, 0.1, 0.1, 0, 0, 7); g.fill(); g.fillRect(-0.005, 0.04, 0.01, 0.28);
        for (const [x, y] of [[-0.15, 0.17], [0.1, 0.2], [0.2, 0.1], [-0.05, 0.09]]) dot(g, x, y, 0.035, C.black);
      });
    },
  });
  const bugHolder = new THREE.Group(); bugHolder.add(bug); scene.add(bugHolder);

  // ---- the story ------------------------------------------------------------------------------------------------------
  // One loop, 14 s, with no seam. The bug walks its printed route from the place mark to the pick mark; the arm, which has
  // watched it come, catches it and swings it across to HB-02; HB-02 takes it, looks at it, bows and sets it down on the
  // place mark; the bug sets off again. Every pose is a function of the loop time, so the last frame is the first frame.
  // The stage is laid out along the desktop camera's own axes (RIGHT across the screen, AWAY into it) so each robot shows
  // its best side: HB-02 faces you (three-quarters at most) and the arm's work swings across the view, side-on.
  const LOOP = 14;
  const K = {
    arrive: 4.2, closed: 4.45, lifted: 5.2, there: 6.9, release: 7.6, retreat: 7.75, back: 8.8, watch: 11.6, tracking: 12.6,   // arm
    reach0: 5.6, inspect0: 7.75, inspect1: 8.6, place0: 9.3, place1: 10.4, drop: 10.7, land: 11.25, stand1: 12.2,               // HB-02
    walk0: 11.6, eye0: 12.3, eye1: 1.3,   // eye contact runs across the loop's seam                                                                                       // bug, eye contact
  };
  const YAW_C = -0.55, UP = new THREE.Vector3(0, 1, 0);
  const RIGHT = new THREE.Vector3(Math.cos(YAW_C), 0, -Math.sin(YAW_C)), AWAY = new THREE.Vector3(-Math.sin(YAW_C), 0, -Math.cos(YAW_C));
  const at = (u, v, y = 0) => new THREE.Vector3().addScaledVector(RIGHT, u).addScaledVector(AWAY, v).setY(y);
  const towardCam = AWAY.clone().negate();
  const face = (turn) => { const d = towardCam.clone().applyAxisAngle(UP, turn); return Math.atan2(d.x, d.z); };

  // HB-02 stands left of the arm, facing you, turned a little toward the arm
  const bot = makeHumanoid({ card, C });
  const BOT_SCALE = 0.8;
  bot.group.scale.setScalar(BOT_SCALE); scene.add(bot.group);
  bot.group.position.copy(at(-4.3, -0.3));
  const FACE0 = face(0.42), FACE_R = face(0.82), FACE_I = face(0.55);
  const REST = { a: 0.08, e: 0.28, ab: 0.06 }, REACH = { a: 1.3, e: 0.1, ab: 0.22 }, INSPECT = { a: 1.0, e: 1.55, ab: -0.1 }, PLACE = { a: 0.62, e: 0.3, ab: 0.04 };
  const CROUCH = 0.62, BOW = 0.3;   // a small bend of the knees, torso upright: the face stays yours
  bot.group.rotation.y = FACE_R;
  const NEAR = bot.sideToward(RIGHT), FAR = -NEAR;                  // the hand on the arm's side does the work
  const armsOf = (p, q = REST) => ({ [NEAR]: p, [FAR]: q });
  // the handoff and the place mark are where HB-02's own hand is in those poses: the arm brings the bug to the hand
  bot.act({ arms: armsOf(REACH), snap: true });
  const HANDOFF = bot.hand(NEAR);
  bot.group.rotation.y = FACE0;
  bot.act({ crouch: CROUCH, bow: BOW, arms: armsOf(PLACE), snap: true });
  const HAND_AT_PLACE = bot.hand(NEAR);
  const PLACE_PT = HAND_AT_PLACE.clone().addScaledVector(towardCam, 0.42).addScaledVector(RIGHT, 0.12).setY(0);   // the bug hops off the palm, forward
  const PICK_PT = at(-1.45, -1.7);
  const PICK_LIFT = PICK_PT.clone().setY(1.7);
  const REST_T = at(-1.35, 0.5, 2.45);

  // the bug's route: a gentle curve from the place mark to the pick mark, bowed toward you
  const route = curveRoute(PLACE_PT, PLACE_PT.clone().add(PICK_PT).multiplyScalar(0.5).add(at(0, -0.85)), PICK_PT, 240);

  // ---- the mat: a printed calibration sheet, with the route and its two marks ----------------------------------------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), paperMaterial({ map: matTexture(renderer, paper, { route, pick: PICK_PT, place: PLACE_PT }), normalMap: paper.normalMap, normalScale: 0.45 }));
  ground.material.normalMap.repeat.set(8, 8);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---- props: fiducial blocks (camera calibration targets), behind the action -------------------------------------
  const props = [];
  const block = (p, s, h, yawA, seed) => {
    const b = prismFold([[-s / 2, 0], [s / 2, 0], [s / 2, -s], [-s / 2, -s]], { h, roof: 'flat', paper, thickness: 0.04, edgeWidth: 0.03, center: true, seed, paints: { wall: [tag(seed), (P) => P.fill(C.cardB), tag(seed + 3), (P) => P.fill(C.cardB)], roof: tag(seed + 7) } });
    const hg = hinge(b, { at: p, yaw: yawA, size: 0.35, open: reduce ? 1 : 0 });
    scene.add(hg.group); props.push(hg);
  };
  block(at(2.2, 3.1), 0.8, 0.8, 0.4, 101);
  block(at(3.7, 1.2), 0.6, 0.6, -0.3, 111);
  block(at(-6.6, 2.6), 0.7, 1.1, 0.2, 121);
  const hinges = [baseHinge, ...props];
  if (!reduce) { baseHinge.set(1, 0.15); props.forEach((h, i) => h.set(1, 0.5 + [0, 0.1, 0.17][i])); }

  // ---- lens + framing ---------------------------------------------------------------------------------------------------
  const post = new PaperPost(renderer, scene, camera, {
    exposure: 1.05, tint: [0.995, 1.0, 1.005], saturation: 0.96, contrast: 1.06, greenDesat: 0, shadowLift: 0.02,
    haze: C.mat, hazeStart: 10, hazeEnd: 24, hazeAmount: 0.55, vignette: 0.03, vignetteColor: '#5a4a38',
    focusBand: 0.4, ramp: 0.45, maxBlur: 9, nearGain: 1.2, depthWeight: 0.75, ao: 0.9, aoRadius: 0.7, aoBias: 0.03, aoTint: '#6a4a30', shadowTint: '#3a2a1c',
    edgeLine: 0.25, grain: 0.01, chroma: 0.3, falloff: 0.06, falloffTint: 0.03,
  });
  const focus = at(-2.2, -0.6, 1.0);   // the middle of the story: between the two robots
  function frame() {
    const w = innerWidth, h = innerHeight, m = mobile();
    camera.aspect = w / h; camera.fov = m ? 40 : 24; camera.updateProjectionMatrix();
    // one camera direction everywhere (the stage is built for it); phones step back and lift the stage above the type
    let pitch = m ? 0.56 : 0.48, dist = m ? 20 : 18.5;
    let tgt = m ? at(-2.05, -2.05, 0.7) : at(-3.1, -1.25, 1.0);
    if (og) { pitch = 0.42; dist = 15.8; tgt = at(-4.55, -0.9, 1.3); }   // the share card: closer on the handoff
    camera.position.set(tgt.x + Math.sin(YAW_C) * Math.cos(pitch) * dist, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(YAW_C) * Math.cos(pitch) * dist);
    camera.lookAt(tgt);
    renderer.setPixelRatio(pixelRatio(w, h)); renderer.setSize(w, h); post.setSize(w, h);
  }
  frame(); addEventListener('resize', frame);

  // ---- attention: HB-02 notices your pointer between jobs ---------------------------------------------------------------
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ptr = new THREE.Vector2(), hit = new THREE.Vector3();
  let cursor = null, lastMove = -1e9;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    if (ray.ray.intersectPlane(plane, hit)) { cursor = hit.clone().setY(1.2); lastMove = performance.now(); }
  });
  const tmp = new THREE.Vector3();
  const screenPan = (v) => THREE.MathUtils.clamp(tmp.copy(v).project(camera).x, -1, 1);

  // ---- the clock and the choreography ----------------------------------------------------------------------------------
  const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };   // smootherstep
  const span = (t, a, b) => sm((t - a) / (b - a));
  const lerp = (a, b, u) => a + (b - a) * u;
  const lerpPose = (p, q, u) => ({ a: lerp(p.a, q.a, u), e: lerp(p.e, q.e, u), ab: lerp(p.ab, q.ab, u) });
  const lerpAng = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
  const CRAWL = K.arrive + LOOP - K.walk0;
  const crawlFrac = (t) => { const d = (((t - K.walk0) % LOOP) + LOOP) % LOOP; const f = Math.min(1, d / CRAWL); return f * 0.72 + sm(f) * 0.28; };
  const crawling = (t) => t >= K.walk0 || t < K.arrive;

  function armTarget(t, out) {
    const track = () => route.at(crawlFrac(t), out).setY(1.15);
    if (t >= K.tracking || t < 3.4) return track();
    if (t < K.arrive) { route.at(crawlFrac(t), out); return out.setY(lerp(1.15, 0.02, span(t, 3.4, K.arrive))); }
    if (t < K.closed) return out.copy(PICK_PT).setY(0.02);
    if (t < K.lifted) return out.copy(PICK_PT).setY(lerp(0.02, 1.7, span(t, K.closed, K.lifted)));
    if (t < K.there) { const u = span(t, K.lifted, K.there); out.copy(PICK_LIFT).lerp(HANDOFF, u); out.y += Math.sin(Math.PI * u) * 0.35; return out; }
    if (t < K.retreat) return out.copy(HANDOFF);
    if (t < K.back) { const u = span(t, K.retreat, K.back); out.copy(HANDOFF).lerp(REST_T, u); out.y += Math.sin(Math.PI * u) * 0.25; return out; }
    if (t < K.watch) return out.copy(REST_T).setY(REST_T.y + 0.04 * Math.sin(((t - K.back) / (K.watch - K.back)) * Math.PI));
    const u = span(t, K.watch, K.tracking), a = out.copy(REST_T), b = route.at(crawlFrac(t), new THREE.Vector3()).setY(1.15);
    return a.lerp(b, u);
  }
  const gripAt = (t) => (t < K.arrive || t >= K.release + 0.2 ? 0.3 : t < K.arrive + 0.2 ? lerp(0.3, 0.02, span(t, K.arrive, K.arrive + 0.2)) : t < K.release ? 0.02 : lerp(0.02, 0.3, span(t, K.release, K.release + 0.2)));

  function botPose(t) {
    let near = REST, crouch = 0, bow = 0, yawB = FACE0, tilt = 0;
    if (t >= K.reach0 && t < K.there) { const u = span(t, K.reach0, K.there); near = lerpPose(REST, REACH, u); yawB = lerpAng(FACE0, FACE_R, u); }
    else if (t >= K.there && t < K.inspect0) { near = REACH; yawB = FACE_R; }
    else if (t >= K.inspect0 && t < K.inspect1) { const u = span(t, K.inspect0, K.inspect1); near = lerpPose(REACH, INSPECT, u); yawB = lerpAng(FACE_R, FACE_I, u); tilt = 0.15 * u; }
    else if (t >= K.inspect1 && t < K.place0) { near = INSPECT; yawB = FACE_I; tilt = 0.15; }
    else if (t >= K.place0 && t < K.place1) { const u = span(t, K.place0, K.place1); near = lerpPose(INSPECT, PLACE, u); crouch = CROUCH * u; bow = BOW * u; yawB = lerpAng(FACE_I, FACE0, u); tilt = 0.15 * (1 - u); }
    else if (t >= K.place1 && t < K.drop + 0.1) { near = PLACE; crouch = CROUCH; bow = BOW; }
    else if (t >= K.drop + 0.1 && t < K.stand1) { const u = span(t, K.drop + 0.1, K.stand1); near = lerpPose(PLACE, REST, u); crouch = CROUCH * (1 - u); bow = BOW * (1 - u); }
    const calm = 1 - Math.min(1, crouch / CROUCH);
    return { near, crouch, bow, yawB, tilt, sway: 0.7 * Math.sin((t / LOOP) * Math.PI * 2) * calm, breath: 0.01 * Math.sin((t / LOOP) * Math.PI * 6) };
  }

  // ---- the arm: IK in its plane, elbow up, gripper plumb --------------------------------------------------------------------
  const solve = (T) => {
    const yawA = Math.atan2(-T.z, T.x), r = Math.hypot(T.x, T.z), wx = r, wy = T.y + GRIP - SHOULDER;
    const d = Math.min(Math.hypot(wx, wy), L1 + L2 - 0.02);
    const a1 = Math.atan2(wy, wx) + Math.acos(Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const a2 = Math.atan2(wy - Math.sin(a1) * L1, wx - Math.cos(a1) * L1);
    return [yawA, a1, a2];
  };
  let yawPrev = 0;
  const unwrap = (a, ref) => a + Math.round((ref - a) / (Math.PI * 2)) * Math.PI * 2;

  const T_ = new THREE.Vector3(), bugPos = new THREE.Vector3(), gaze = new THREE.Vector3(), tan = new THREE.Vector3();
  const START = K.stand1 + 0.05;         // first frame: HB-02 has just set the bug down and looks up at you; the bug sets off
  let clock = START, elapsed = 0, bugHead = 0, paused = false;
  const startHead = Math.atan2(-(route.tangent(0).z), route.tangent(0).x), endHead = Math.atan2(-(route.tangent(1).z), route.tangent(1).x);

  function pose(t, dt) {
    // the arm
    const awake = reduce ? 1 : Math.min(1, Math.max(0, (elapsed - 0.75) / 0.7));      // it stands up after its base pops
    armTarget(t, T_);
    const [yA, a1, a2] = solve(T_);
    const yy = unwrap(yA, yawPrev); yawPrev = yy;
    const A1 = lerp(0.08, a1, sm(awake)), A2 = lerp(-0.1, a2, sm(awake));
    yaw.rotation.y = yy;
    shoulder.rotation.z = A1 - Math.PI / 2;
    elbow.rotation.z = A2 - A1;
    wrist.rotation.z = -Math.PI / 2 - A2;
    const G = gripAt(t);
    for (const [f, s] of fingers) f.position.x = s * (0.06 + G * 0.55);

    // HB-02
    const b = botPose(t);
    bot.group.rotation.y = b.yawB;

    // the bug: on its route, in the arm's fingers, in HB-02's hand, falling to the place mark, resting
    if (crawling(t)) {
      route.at(crawlFrac(t), bugPos);
      route.tangent(crawlFrac(t), tan); bugHead = Math.atan2(-tan.z, tan.x);
      bug.position.y = Math.abs(Math.sin(t * 22)) * 0.012;
    } else if (t < K.release) {
      arm.updateMatrixWorld(true); bugPos.set(0, 0.78, 0).applyMatrix4(wrist.matrixWorld); bugPos.y -= 0.17; bugHead = endHead; bug.position.y = 0;
    } else if (t < K.drop) {
      bugPos.copy(bot.hand(NEAR)); bugHead = lerpAng(endHead, startHead, span(t, K.release, K.drop));
    } else if (t < K.land) {   // a hop off the palm: up a little, then down onto the place mark
      const u = Math.min(1, (t - K.drop) / (K.land - K.drop));
      bugPos.copy(HAND_AT_PLACE).lerp(PLACE_PT, sm(u)); bugPos.y = HAND_AT_PLACE.y * (1 - u) + Math.sin(Math.PI * u) * 0.32 - HAND_AT_PLACE.y * 0 ; bugPos.y = Math.max(0, bugPos.y); bugHead = startHead;
    } else { bugPos.copy(PLACE_PT); bugHead = startHead; }
    bugHolder.position.copy(bugPos);
    bugHolder.rotation.y = bugHead;

    // what HB-02 watches: the bug, the catch, the bug in its hand, you (once a loop), or your pointer between jobs
    const eye = t >= K.eye0 || t < K.eye1;
    const free = (t >= K.eye1 && t < 3.2) || (t >= K.land && t < K.eye0);
    if (cursor && (free || eye) && performance.now() - lastMove < 2500) gaze.copy(cursor);
    else if (eye) gaze.copy(camera.position);
    else gaze.copy(bugPos).setY(Math.max(bugPos.y, 0.15));
    bot.act({ crouch: b.crouch, bow: b.bow, arms: armsOf(b.near, REST), sway: b.sway, breath: b.breath, look: gaze, viewer: camera.position, tilt: b.tilt, dt });
  }

  // sound: a soft mallet note on each beat of the story (the catch, the handoff, the bug landing)
  const EVENTS = [[K.arrive + 0.05, () => sound?.cue('catch', screenPan(PICK_PT))],
                  [K.release, () => sound?.cue('handoff', screenPan(HANDOFF))],
                  [K.land, () => sound?.cue('land', screenPan(PLACE_PT))]];
  function step(dt) {
    for (const h of hinges) h.update(dt);
    elapsed += dt;
    const prev = clock; clock = (clock + dt) % LOOP;
    for (const [te, fire] of EVENTS) { const crossed = prev <= clock ? te > prev && te <= clock : te > prev || te <= clock; if (crossed && !reduce) fire(); }
    pose(clock, dt);
  }
  let render = (time) => { post.focus.copy(focus); post.render(time); };
  if (look === 'riso') render = risoPrint(renderer, scene, camera, { reduce });

  if (reduce) {
    // the still: the handoff, the bug between the arm's fingers and HB-02's open hand
    for (const h of hinges) h.reset(1);
    elapsed = 99; clock = 7.2;
    for (let i = 0; i < 90; i++) pose(clock, 1 / 30);
    render(0);
    addEventListener('resize', () => render(0));
  } else {
    pose(clock, 1);
    let last = performance.now(), slow = 0, frames = 0;
    renderer.setAnimationLoop((now) => {
      const raw = now - last, dt = Math.min(0.05, Math.max(0, raw / 1000)); last = now;
      if (document.hidden || paused) return;
      // a weak GPU: if most of 40 frames take over 40 ms, halve the pixel budget (down to a floor)
      if (frames++ > 10 && raw < 500) { if (raw > 40) slow++; if (frames % 40 === 0) { if (slow > 24 && budget > 0.5e6) { budget /= 2; frame(); } slow = 0; } }
      step(dt); render(now / 1000);
    });
  }
  requestAnimationFrame(() => stage.classList.add('on'));
  return {
    step, render, setPaused(v) { paused = v; },
    state: () => ({ t: clock, bug: bugPos.clone().project(camera), bot: bot.group.position.clone().project(camera), reach: Math.hypot(HANDOFF.x, HANDOFF.z), handoffY: HANDOFF.y, placeY: HAND_AT_PLACE.y }),
    setTime(x) { clock = ((x % LOOP) + LOOP) % LOOP; pose(clock, 1); render(0); },
  };
}

// A quadratic route from a through b to c, by arc length: at(f, out) and tangent(f, out) for f in 0..1.
function curveRoute(a, b, c, n) {
  const pts = [], cum = [0];
  for (let i = 0; i <= n; i++) { const u = i / n, k0 = (1 - u) * (1 - u), k1 = 2 * u * (1 - u), k2 = u * u; pts.push(new THREE.Vector3(a.x * k0 + b.x * k1 + c.x * k2, 0, a.z * k0 + b.z * k1 + c.z * k2)); }
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const length = cum[n];
  const find = (f) => { const s = Math.min(1, Math.max(0, f)) * length; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } return [lo, hi, (s - cum[lo]) / (cum[hi] - cum[lo] || 1)]; };
  return {
    length, pts,
    at(f, out = new THREE.Vector3()) { const [lo, hi, k] = find(f); return out.copy(pts[lo]).lerp(pts[hi], k); },
    tangent(f, out = new THREE.Vector3()) { const [lo, hi] = find(f); return out.copy(pts[hi]).sub(pts[lo]).normalize(); },
  };
}

// ---- shapes and prints ---------------------------------------------------------------------------------------------------
function arc(r, cx, cy, a0, a1, n, sy = 1) { const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy]); } return out; }
function stadium(w, L, n = 14) {   // a link plate from y = 0 to y = L with round ends, counter-clockwise
  const r = w / 2;
  return [...arc(r, 0, 0, Math.PI, 2 * Math.PI, n), ...arc(r, 0, L, 0, Math.PI, n)];
}
function circle(r, n = 40) { return arc(r, 0, 0, 0, Math.PI * 2, n - 1).slice(0, n); }
function ring(n, r) { return Array.from({ length: n }, (_, i) => { const a = -(i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }); }
function dot(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function linkPaint(L, w, label) {
  return (P) => {
    P.fill(C.card);
    P.draw((g) => {
      dot(g, 0, 0, w * 0.16, C.ink); dot(g, 0, L, w * 0.16, C.ink);
      g.strokeStyle = C.inkSoft; g.lineWidth = 0.02; g.setLineDash([0.06, 0.05]);
      g.beginPath(); g.moveTo(-w * 0.32, w * 0.45); g.lineTo(-w * 0.32, L - w * 0.45); g.moveTo(w * 0.32, w * 0.45); g.lineTo(w * 0.32, L - w * 0.45); g.stroke();
      g.setLineDash([]);
      if (label) { g.save(); g.translate(w * 0.08, L * 0.5); g.rotate(Math.PI / 2); g.scale(1, -1); g.fillStyle = C.ink; g.font = `500 ${w * 0.2}px "Geist Mono", monospace`; g.textAlign = 'center'; g.fillText(label, 0, 0); g.restore(); }
      g.fillStyle = C.red; g.fillRect(-w * 0.5, L * 0.5 + w * 0.55, w, w * 0.08);
    });
  };
}
function discPaint(r) {
  return (P) => { P.fill(C.cardB); P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = 0.025; g.beginPath(); g.arc(0, 0, r * 0.62, 0, 7); g.stroke(); dot(g, 0, 0, r * 0.18, C.ink); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; dot(g, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.05, C.inkSoft); } }); };
}
function tag(seed) {   // a printed fiducial (AprilTag-like) on a block face
  return (P) => {
    P.fill(C.card); const r = rng(seed);
    P.draw((g) => { const s = Math.min(P.box.w, P.box.h) * 0.72, x0 = -s / 2, y0 = (P.box.h - s) / 2, n = 6, c = s / n; g.fillStyle = C.black; g.fillRect(x0, y0, s, s); g.fillStyle = C.card; for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) if (r() > 0.5) g.fillRect(x0 + i * c, y0 + j * c, c, c); });
  };
}
function matTexture(renderer, paper, { route, pick, place }) {
  const N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), U = N / 40, cx = N / 2, cy = N / 2;
  g.fillStyle = C.mat; g.fillRect(0, 0, N, N);
  g.globalAlpha = 0.28; g.globalCompositeOperation = 'multiply'; g.drawImage(paper.sheet, 0, 0, N, N); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const lines = (step, a, w) => { g.strokeStyle = `rgba(70,56,42,${a})`; g.lineWidth = w; for (let i = -20; i <= 20; i += step) { g.beginPath(); g.moveTo(cx + i * U, 0); g.lineTo(cx + i * U, N); g.moveTo(0, cy + i * U); g.lineTo(N, cy + i * U); g.stroke(); } };
  lines(1, 0.08, 1.2); lines(5, 0.17, 2);
  // the bug's route, dashed, from the place mark to the pick mark, with a mark and a word at each end
  const px = (p) => [cx + p.x * U, cy + p.z * U];
  g.setLineDash([12, 10]); g.strokeStyle = 'rgba(42,33,26,.42)'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath(); route.pts.forEach((p, i) => { const [x, y] = px(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(42,33,26,.62)'; g.lineWidth = 2.6;
  for (const p of [pick, place]) { const [x, y] = px(p); const r = U * 0.32; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 1.6, y); g.lineTo(x - r * 0.55, y); g.moveTo(x + r * 0.55, y); g.lineTo(x + r * 1.6, y); g.moveTo(x, y - r * 1.6); g.lineTo(x, y - r * 0.55); g.moveTo(x, y + r * 0.55); g.lineTo(x, y + r * 1.6); g.stroke(); }
  g.fillStyle = 'rgba(42,33,26,.6)'; g.font = `500 ${U * 0.26}px "Geist Mono", monospace`; g.textAlign = 'center';
  { const [x, y] = px(pick); g.fillText('pick', x, y + U * 0.85); }
  { const [x, y] = px(place); g.fillText('place', x, y + U * 0.85); }
  g.textAlign = 'left';
  g.strokeStyle = 'rgba(42,33,26,.48)'; g.lineWidth = 2.4;
  const cross = (x, y, s) => { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.45, 0, 7); g.stroke(); };
  for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6], [-11, 0], [11, 0], [0, -11], [0, 9]]) cross(cx + x * U, cy + y * U, U * 0.35);
  g.fillStyle = 'rgba(42,33,26,.5)'; g.font = `${U * 0.3}px "Geist Mono", monospace`;
  for (let i = -15; i <= 15; i += 5) if (i) { g.fillText(String(i), cx + i * U + 6, cy - 6); g.fillText(String(-i), cx + 6, cy + i * U - 6); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// ---- the riso look: the same scene printed in two inks, plate by plate -----------------------------------------------
// HyperFrames' "a look built from a medium": paper, a black plate and a fluorescent-red plate, every tone is dots, the
// frame is printed (a roller sweeps each plate down the sheet), not faded in; plates sit a hair out of register.
function risoPrint(renderer, scene, camera, { reduce }) {
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: rt.texture }, uRes: { value: new THREE.Vector2() }, uCell: { value: 3.4 * pr }, uRed: { value: 0 }, uBlack: { value: 0 }, uMis: { value: new THREE.Vector2() }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tScene; uniform vec2 uRes; uniform float uCell; uniform float uRed; uniform float uBlack; uniform vec2 uMis; uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float screenDot(vec2 px, float ang, float cell, float amt) {
        mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
        vec2 q = R * px / cell; vec2 f = fract(q) - .5;
        float r = sqrt(clamp(amt, 0., 1.)) * .72;
        float d = length(f);
        return 1. - smoothstep(r - .6 / cell * 1.5, r + .6 / cell * 1.5, d);
      }
      vec3 srgbIn(vec3 c){ return c; }
      void main(){
        vec2 px = vUv * uRes;
        vec3 c = texture2D(tScene, vUv).rgb;
        vec3 cr = texture2D(tScene, vUv + uMis / uRes).rgb;
        float lum = dot(c, vec3(.299, .587, .114));
        float redK = smoothstep(.12, .32, cr.r - max(cr.g, cr.b));
        float blackK = smoothstep(.2, .86, 1. - lum) * (1. - .85 * smoothstep(.12, .32, c.r - max(c.g, c.b)));
        blackK = pow(blackK, .9);
        // the roller: each plate arrives as a sweep down the sheet with a soft inked edge
        float yb = 1. - vUv.y;
        float sweepR = smoothstep(uRed * 1.25 - .25, uRed * 1.25 - .05, yb);
        float sweepB = smoothstep(uBlack * 1.25 - .25, uBlack * 1.25 - .05, yb);
        float inkR = screenDot(px + uMis, .2618, uCell, redK) * (1. - sweepR);
        float inkB = screenDot(px, .7854, uCell, blackK) * (1. - sweepB);
        vec3 paperC = vec3(.945, .933, .905);
        float g = hash(floor(px / 1.5)) - .5;
        paperC += g * .018;
        vec3 red = vec3(.89, .27, .2), black = vec3(.13, .12, .115);
        vec3 col = paperC * mix(vec3(1.), red, inkR * .92);
        col *= mix(vec3(1.), black / paperC, inkB * .94);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const qScene = new THREE.Scene(); qScene.add(quad); const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = () => { const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); rt.setSize(v.x, v.y); mat.uniforms.uRes.value.copy(v); };
  size(); addEventListener('resize', size);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.75;
  const t0 = performance.now();
  return (time) => {
    const s = reduce ? 9 : (performance.now() - t0) / 1000;
    const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    mat.uniforms.uRed.value = ease((s - 0.2) / 1.1);
    mat.uniforms.uBlack.value = ease((s - 0.9) / 1.2);
    const m = (2.5 + 3.5 * Math.max(0, 1 - s / 2.6)) * pr;   // out of register, settling to a hair
    mat.uniforms.uMis.value.set(m, -m * 0.6);
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(qScene, qCam);
  };
}

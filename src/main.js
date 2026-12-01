// Page entry: the clock, the scene, and two quiet controls (sound, pause) next to the email.
// ?og renders the share-card composition (1200x630), used to make public/og.png.
import './page.css';
import { startClock } from './clock.js';
import { mountWorkcell } from './scenes/workcell.js';
import { SoftSound } from './sound.js';

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: the toggle still works for this visit */ } },
};

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function boot({ look = 'paper' } = {}) {
  startClock(document.getElementById('clock'));
  const og = new URLSearchParams(location.search).has('og');
  if (og) document.body.classList.add('og');
  const reduce = og || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const soundBtn = document.getElementById('sound'), pauseBtn = document.getElementById('pause');

  if (!webglOK()) { document.body.classList.add('still'); return; }
  await document.fonts.ready;   // the mat and the arm print their labels in Geist Mono

  // Soft, slow sound: a breathing chord and three mallet notes on the story's beats. Off until the visitor asks.
  const sfx = new SoftSound({ loop: 14 });
  let soundOn = store.get('hb-sound') === '1', paused = false;
  const showSound = () => { soundBtn.setAttribute('aria-pressed', String(soundOn)); soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off'; };
  const applySound = () => sfx.setOn(soundOn && !paused);
  const unlockOnGesture = () => { if (soundOn) { sfx.unlock(); applySound(); } };
  addEventListener('pointerdown', unlockOnGesture, { once: true });
  addEventListener('keydown', unlockOnGesture, { once: true });
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; store.set('hb-sound', soundOn ? '1' : '0'); showSound();
    if (soundOn) sfx.unlock();
    applySound();
  });
  showSound();

  let scene;
  try {
    scene = mountWorkcell(document.getElementById('stage'), { reduce, look, og, sound: { cue: (name, pan) => soundOn && !paused && sfx.cue(name, pan) } });
  } catch (err) {
    console.error(err);
    document.body.classList.add('still');
    return;
  }

  window.__heisenbug = { sfx, scene };   // console handle for checks (no effect on the page)
  if (reduce) { document.body.classList.add('calm'); return; }   // a composed still: nothing to pause, nothing to hear
  pauseBtn.addEventListener('click', () => {
    paused = !paused; scene.setPaused(paused); applySound();   // the sound rests with the robots
    pauseBtn.setAttribute('aria-pressed', String(paused)); pauseBtn.textContent = paused ? 'Play' : 'Pause';
  });
}

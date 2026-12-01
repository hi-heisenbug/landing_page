# Heisenbug teaser

One screen: the Heisenbug lockup, "Robotic general intelligence / is the way.", and a papercraft workcell where two
robots pass a paper ladybird (the bug) between them in one 14-second loop with no seam:

1. The bug walks its printed route from the `place` mark to the `pick` mark. The arm watches it come.
2. The arm catches it at `pick` and swings it across to HB-02, the charcoal-card humanoid (`src/scenes/humanoid.js`).
3. HB-02 takes it, looks at it, lowers its hand, and the bug hops off onto `place`. HB-02 looks up at you.
4. The bug sets off again: the last frame of the loop is the first.

Every pose is a function of the loop time (`src/scenes/workcell.js`, "the story"), so it never visibly restarts. The
stage is laid out along the camera's own axes so each robot shows its best side: HB-02 faces you (its face is never
turned more than three-quarters away, whatever it watches) and the arm works side-on across the view. The handoff
point and the place mark are read from HB-02's own hand in those poses, so the arm brings the bug exactly to the hand.

Stack: Vite + three.js r187. The paper look comes from the papercraft kit (MIT, by Shikhar; vendored in `src/lib/`,
licence in `src/lib/LICENSE-papercraft.txt`) as used in Folded Earth: matte paper BRDF, cut cards with printed edges,
flap-spring hinges, PCSS soft shadows that leak umber, and the macro lens (tilt-shift DOF, AO, grade, grain).

```bash
npm install
npm run dev       # http://127.0.0.1:5180/
npm run build && npm run preview   # http://127.0.0.1:5181/
```

Pages: `/` (the site), `/protos/a.html` (paper workcell, same as `/`), `/protos/c.html` (the same scene printed as a
two-ink risograph, the runner-up).

## Interaction

- HB-02 notices your pointer between jobs and looks at it; once a loop it looks straight at you.
- Sound (off by default, remembered per browser, `src/sound.js`): a quiet, warm ambient chord that breathes once per
  loop, and three soft mallet notes on the story's beats: the catch (E), the handoff (G), the bug landing (C). All
  synthesised with Web Audio; fades in and out, rests when paused or in a background tab. Browsers allow audio only
  after a click or key press.
- Pause stops all motion (WCAG 2.2.2); the animation also stops in background tabs.
- Reduced motion: one composed still (the handoff), the headline appears without moving, and the sound and pause
  controls are hidden.
- No WebGL, a failed start or no JavaScript: `public/still.jpg`, the same handoff as a photo.

`public/og.jpg` is the 1200x630 share card (JPEG, kept small: WhatsApp drops preview images over ~300-600 kB), rendered from the live scene with `/?og` at 1200x630 (the camera closes
in on the handoff; type on the left, the address bottom right). `og:image` points at https://www.heisenbug.ai/og.jpg; change it if the
site lives elsewhere. `window.__heisenbug` exposes the scene and sound objects for console checks (`scene.state()`, `scene.setTime(0..14)` to
jump to a moment of the loop, `scene.setPaused(bool)`).

# Aero: procedural badminton athlete (V86)

Aero is a new, free **Locker → Athlete model** choice. Male athlete, Female athlete, Court Blue · Male and Court Navy · Female are unchanged and still selectable. The new choice uses the same match, stamina, shuttle trajectory, collision and shot rules as other Locker choices. Existing uploaded models removed in the V85.1 main commit are not reintroduced.

## Drop into a scene

Copy `assets/procedural-player.js`, `assets/procedural-racket.js`, `assets/procedural-badminton.js`, `assets/vendor/BufferGeometryUtils.js` and `three.module.min.js` (preserving the relative paths) or use the project's bundled Three.js imports directly. No `.glb`, textures, DOM canvas or network asset requests are involved in these builders. The separate [athlete lab](procedural-athlete-demo.html) is a runnable example.

```js
import * as THREE from './three.module.min.js';
import {
  createBadmintonPlayer, createBadmintonRacket,
  updateIdle, updateFootwork, playForehandSwing,
  playBackhandSwing, playSmash,
} from './assets/procedural-badminton.js';

const scene = new THREE.Scene();
const player = createBadmintonPlayer({
  shirtColor: '#1988ad', shortsColor: '#152b3b',
  skinColor: '#bc865f', hairColor: '#262021',
  shoeColor: '#f4f4eb', number: '07',
});
const racket = createBadmintonRacket({frameColor: '#28bad1'});
player.racketSocket.add(racket); // correct grip pivot/orientation provided
scene.add(player.root);

// One animation function per frame; let your physics control root position.
let mode = 'idle';
let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (mode === 'walk') updateFootwork(player, dt, {vx: 1.1, vz: -.8});
  else if (mode === 'forehand') playForehandSwing(player, dt);
  else if (mode === 'backhand') playBackhandSwing(player, dt);
  else if (mode === 'smash') playSmash(player, dt);
  else updateIdle(player, dt);
  renderer.render(scene, camera);
});
```

`createBadmintonPlayer(options)` returns the root Group, pelvis/torso/head and named anatomical joints; shoulder/upper arm, elbow/forearm, hip/thigh, knee/shin and ankle/shoe share their real common pivot. `player.bones` maps all 17 canonical joints, and `player.materials` exposes shirt, skin, hair, shoe and shorts materials. Modifying those materials recolors the athlete without re-creating geometry. The default root faces -Z; its anatomical right is local +X in scene orientation. The actual articulation is a +Z-facing rig with anatomical right at -X and a 180° root conversion for standalone use. All mesh dimensions are baked into vertex geometry; no skin weights or per-limb scale animation. Rigid links overlap smoothly at anatomical joints.

`createBadmintonRacket(options)` returns an independently colored Group with a grip-origin pivot, +Y shaft, XY stringbed, +Z normal, and exact `(0, .63, 0)` contact datum. `racket.userData.materials` exposes its instance-specific materials. The separate racket can be attached to any player's socket; each player has its own animation state.

The native Arena adapter uses the same 17 local rest positions as its existing contact and replay solvers. The Arena does not run the standalone helpers over the match IK: its existing foot locks, aim target, kinetic whip, wrist/forearm contact, hydration, cinematic intro and replay directly control the rigid joints instead. These helpers are for an independent Three.js scene or preview; they do not drive authoritative shuttle motion.

## Try it

Serve the repository using a static HTTP server (ES modules cannot reliably load through `file://`). Visit `procedural-athlete-demo.html`, drag to orbit, and choose Idle, Footwork, Forehand, Backhand or Smash. Select Aero in the real game's Locker to play a full match with the new athlete.

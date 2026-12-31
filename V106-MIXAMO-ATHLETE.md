# Mixamo · Badminton Pro (optional Locker athlete)

The original uploaded male badminton player GLB is retained as
`assets/mixamo-player.glb` (11,463,980 bytes, SHA-256
`d9b5f6bb892e7168ffe42fdd2ac6d42333c06272a3e2fec0d5be72e145968ff0`).
Source: user supplied directly and requested its addition to their game.
It contains 52 Mixamo bones, 227,200 vertices and three real clips:
Walking, Running and Casual_Walk. It has no supplied materials or textures.

Original procedural vertex colors follow the model's actual sculpted
jersey, shorts, neckline, sleeves, shoes and hair. Existing cosmetics
remain per-instance; no mesh positions, skin weights, normals, indices,
or source skeleton are changed. The optional new model is cached by hash;
the five existing Locker athletes are untouched.

Motion uses the real AnimationMixer clips with position and scale channels
removed, plus damped athletic ready and procedural badminton upper-body
quaternions. Rotational IK and wrist roll target the actual racket
stringbed and maintain native bone lengths. Grounding and extra reach use
the visual group transform, not the skeleton offsets or physics actor.
Racket is original procedural geometry with a white wrapped handle, pivot
at its grip and direct attachment to the actual Mixamo RightHand bone.
All 52 unique bones are retained in the replay capture with a distinct
model flag; Mixamo replays/intro never write local bone translations or
scales. Nonmatching model replay poses are not applied to the new rig.

Debug: choose **Mixamo · Badminton Pro** in Locker and open with
`?rigdebug=1` (or Alt+G). A small opt-in panel displays local grip
rotation in degrees and local offset in metres, a skeleton toggle,
and a calibration reset. Source bone names are logged on initial load.
Developer APIs: Arena.getMixamoGrip(), setMixamoGrip(partial radians/metres),
resetMixamoGrip(), setMixamoSkeleton(visible), getMixamoRigQA().

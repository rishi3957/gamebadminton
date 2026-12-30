# Pro Court presentation (V101)

The reference frontend is a Vite-bundled client: its main entry imports a
rules/data bundle, character and court systems, Three.js, audio and ceremony
modules. The WebSocket client and HTTP requests are visible but its server,
accounts, authorization, ranking and database are not part of those bundles.
Do not run or copy the reference application's scripts, analytics identifier,
backend URLs, proprietary shaders or branded UI into Arena.

The V101 compatible visual trial adds a separate athlete-follow camera preset
("Pro Court · athlete follow"), close native PlayerNew Pro guard stance,
court-service receiver ring, and adapted courtside props; it uses Arena's own
scoring, authoritative service court/receiver, swipe and button controls,
contact and trajectory solver, game state, networking, replay, and existing
device settings. Prior camera presets and Locker models remain selectable.

The camera follows the user-controlled athlete's court coordinates, with
separate mobile and landscape framing, bounded yaw/pitch, default inbound
marker safety, and preserved explicit manual zoom. Receiver feedback is drawn
only for the actual designated local receiver while waiting to serve/receive,
and respects the user's contact-marker visibility preference. No indicator is
used for gameplay authority. Pro Court is an optional setting; choosing it
does not change court movement or physics.

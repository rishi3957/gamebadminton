# Pro Court presentation (V101)

The reference frontend is a Vite-bundled client: its main entry imports a
rules/data bundle, character and court systems, Three.js, audio and ceremony
modules. The WebSocket client and HTTP requests are visible but its server,
accounts, authorization, ranking and database are not part of those bundles.
Do not run or copy the reference application's scripts, analytics identifier,
backend URLs, proprietary shaders or branded UI into Arena.

The V101 compatible visual trial adds a separate athlete-follow camera preset
("Pro Court · athlete follow"), close native PlayerNew Pro guard stance,
court-service receiver ring, eight attributed stadium props/officials, and optional post-match awards ceremony; it uses Arena's own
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

At the completed match, Award Ceremony is opt-in. Its native podium uses the real champion/finalist actors and a separate rendered stage, with skip/back, reduced-motion/Lite fallback and existing replay controls preserved.

Stadium provenance and license credits: [reference stadium assets](assets/STADIUM-REFERENCE-PROVENANCE.md). All 16 game GLBs use the content-addressed cache.

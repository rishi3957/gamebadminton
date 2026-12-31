# V103 — original Arena restored
The production tree is based on V98 (367947f), minus the experimental
PlayerNew model and adapter. Only the five prior Locker models remain.
All reference-engine routes, scripts, downloaded reference props and
derived PlayerNew assets are removed from the current application tree.
Prior Git history is retained, not rewritten. Reference notes are archived
separately, not included or loaded in the game.

Native Arena animation, footwork, shuttle physics, scoring, multiplayer,
control customization and replay are retained from V98. Its existing
locally-authored stadium signage, coach, walk-out kit bag and introduction
are retained. New original hydration crate, cooler, equipment kit, officials'
desk/chair/laptop and service/line officials are created at runtime from
Three.js primitives in assets/original-courtside.mjs. They are visual only,
outside the playing lines and material-batched. V104 keeps them visible in Auto, Low and High.
No external assets or scripts are needed for these new props.

The shared native rules use 7 seconds of silent grace and a visible
5-second countdown (12 seconds total); timeout awards the opponent a point.
The same rules apply to singles, doubles and the host-authoritative browser
match; a guest mirrors the host countdown. The training drill is exempt.
Removed public model cache entries are pruned using the revalidated
manifest; the unchanged six GLB cache entries and player preferences persist.

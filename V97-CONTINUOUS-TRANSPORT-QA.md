# V97 Play All transport stays continuous

The recorded between-point, serve-ready, interval and hydration phases are match events, not replay transport pauses. Full-match playback retains the real continuous timeline from ready to winning point, with normal PLAYING status and the selected camera across chapters.

V96's transport unconditionally stopped on a timeline input. In an actual 14-point Lite best-of-three, seeking into a recorded point break changed the HUD to PAUSED and `playing=false`. V97 keeps playback running when scrubbing the full match while playing; a user who explicitly pauses can still seek without restarting. Autoplay into Play All paints PLAYING before the initial native draw, rather than emitting a transient PAUSED status during the switch.

A recoverable native rendering exception displays a tactical frame and continues playback instead of treating a transient draw issue as a user pause. A genuine manual pause remains PAUSED, and the full end frame stays held with MATCH COMPLETE and Play Again (without a misleading PAUSED suffix). Existing individual point replay, archive, timing, score and physics behavior are unchanged. Actual user-paused wall time is not present in the fixed-step archived match timeline.

Browser acceptance:
- V96 baseline controlled with original replay controller: reproduced PAUSED on full timeline scrub during the inter-point break.
- V97 Lite real 14-point match, 66,750 ms timeline: crossed chapter boundary with PLAYING; scrub during play retained PLAYING and progressed; manual pause plus paused seek retained PAUSED; Play All emitted no PAUSED status mutation; held ending MATCH COMPLETE; score/point/winning replay/exit preserves authority.
- Native browser variant additionally tests recoverable draw exception while Play All runs, with native camera restoration and no transport pause.

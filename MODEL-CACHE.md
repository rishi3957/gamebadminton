# Public model cache

Arena's static character/racket/official GLBs are read through
`assets/model-cache.mjs`. On each document load the browser revalidates the
small public `assets/model-manifest.json` once. Actual assets are keyed by their
SHA-256 fingerprint, not the Arena release number. A cache hit avoids the
model HTTP request even when HTTP caching is disabled; a first-use or changed
asset is downloaded, verified and stored. Each GLTF parse gets a separate scene
hierarchy. Concurrent byte requests in the document are coalesced.

Only manifest-declared, public GLBs within the origin's `assets/` directory are
eligible; this never caches authentication, private account data, API requests or
match state. The implementation does not install a service worker. CacheStorage
is best effort (browser eviction, private browsing, disabled storage, quota,
etc.). If it is unavailable, Arena still uses the network and renders normally.
An unavailable manifest falls back to the original loader. Older fingerprints for
the same model are removed only after a successful verified cache write.

When changing or adding a GLB:

1. `npm run models:manifest` regenerates byte counts and SHA-256 fingerprints.
2. Commit the changed model and manifest together.
3. `npm run models:check` validates the checked-in manifest. The normal test
   suite also runs this check, so a stale fingerprint cannot pass release QA.
   Models must be self-contained GLBs so related textures/buffers cannot bypass
   content invalidation.

`ARENA_CHROMIUM=/tmp/chromium node tests/v95-model-cache-browser.cjs` exercises
actual locker previews, all five model options, simultaneous legacy loads,
first download, real page reload, changed model invalidation, stale-entry cleanup,
a subsequent refresh and a storage-disabled browser context. It serves a valid
modified GLB in memory; it never edits the actual model files.

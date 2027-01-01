// Pure engine fixtures run a copy of game.js with injected DOM/clock mocks
// in a data URL. Resolve all static relative imports against the real game
// module, so future independent modules do not break unrelated QA scripts.
// Keep optional dynamic imports untouched (native browser tests exercise them).
export function resolveGameStaticImports(source){
 const base=new URL('../game.js',import.meta.url);
 return source.replace(/(\bfrom\s+)(['"])(\.\/[^'"\n]+)\2/g,(_,prefix,q,specifier)=>prefix+JSON.stringify(new URL(specifier,base).href));
}

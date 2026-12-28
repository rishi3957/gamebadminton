// Copies exact numeric/referee modules into Edge Function directory for deploy.
// Run before deploying; generated files are not a second implementation.
import fs from 'node:fs/promises';
const files=['referee-http.mjs','authoritative-match.mjs','match-rules.js','match-ledger.mjs','shuttle-physics.js'];
for(const file of files)await fs.copyFile(new URL('../server/'+file,import.meta.url),new URL('../supabase/functions/arena-referee/'+file,import.meta.url));
console.log('Exact shared referee modules prepared for deployment; not deployed.');

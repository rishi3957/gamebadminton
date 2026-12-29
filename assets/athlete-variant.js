/* Optional original CC0/MIT female visual variant. Same skeleton, clips, hand
 * datums, shoe sole and common runtime pose solver as the default athlete. */
import {GLTFLoader} from './vendor/GLTFLoader.js';
export async function loadFemaleAthlete(sharedMotion){
 const template=await new GLTFLoader().loadAsync(new URL('./court-athlete-female.glb?v=55',import.meta.url).href);
 template.sportsMotion=sharedMotion;
 return template;
}

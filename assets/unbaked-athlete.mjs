/* User-selected Unbaked is a distinct Locker choice. Its supplied FBX is
 * byte-for-byte identical to PlayerMale, so share the same source asset,
 * loading promise, texture appearance and canonical rig adapter. The
 * distinct model ID keeps selection and replay identity independent. */
import {loadUploadedMale,makeUploadedMale,applyUploadedMaleAppearance} from './uploaded-male.mjs?v=116';
export const loadUnbakedAthlete=loadUploadedMale;
export function makeUnbakedAthlete(template,actor,driverTemplate,color,scale=.98,number='07'){
 return makeUploadedMale(template,actor,driverTemplate,color,scale,number,'unbaked');
}
export const applyUnbakedAppearance=applyUploadedMaleAppearance;

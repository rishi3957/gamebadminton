/* Operator-only helper. Requires an explicit test room and secret injected
 * into the trusted shell environment. Never log the secret; the printed
 * short-lived routing capability is not player authentication. */
import {mintPilotTicket} from '../server/pilot-ticket.mjs';
const code=process.env.ARENA_EXPERIMENTAL_ROOM;
const secret=process.env.ARENA_PILOT_SECRET;
const seconds=Number(process.env.ARENA_PILOT_SECONDS||600);
console.log(await mintPilotTicket(code,secret,{seconds}));

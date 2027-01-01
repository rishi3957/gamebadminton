import assert from 'node:assert/strict';
import {planInterception,contactEligible,withinPhysicalReach,highBackhandContact} from '../server/match-rules.js';
import {solveTrajectory} from '../server/shuttle-physics.js';
for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const left of [false,true]){
 const actor={x:(left?.8:-.8)*side,z:3.5*side,side},x=(left?-1:1)*side,a={x,y:1.7,z:-4*side},b={x,y:.035,z:5.6*side},duration=2.1,vel=solveTrajectory(a,b,duration),f={a,b:vel.landing,...vel,duration},cfg={speed:5.85,contact:2.43,reachScale:1};
 const p=planInterception(actor,f,{mode,cfg,manual:true,reaction:.14,stanceAligned:true,backhandStance:true});
 assert(p.c.y>=1.65&&p.slack>=0);
 const actual={...actor,...p.zone};
 assert(withinPhysicalReach(actual,p.c,cfg.contact));
 assert.equal(highBackhandContact((p.c.x-p.zone.x)*side,p.c.y),left);
 assert(contactEligible(actual,{...f,plan:p},p.c,p.t,{manual:true,maxY:cfg.contact}));
}
for(const side of [-1,1]){
 const actor={x:0,z:.85*side,side},ball={x:0,y:1.16,z:.16*side},f={duration:1,plan:{t:.8,zone:{x:0,z:actor.z}}};
 assert(contactEligible(actor,f,ball,.8,{manual:false,maxY:2.43,frontReach:true}));
 assert(!contactEligible(actor,f,ball,.8,{manual:false,maxY:2.43,frontReach:false}));
 assert(!contactEligible(actor,f,{...ball,z:-ball.z},.8,{manual:false,maxY:2.43,frontReach:true}));
 assert(!contactEligible(actor,f,{...ball,x:2},.8,{manual:false,maxY:2.43,frontReach:true}));
}
console.log('V153 mirrored legal backhand/forehand stances and own-side net reach PASS');

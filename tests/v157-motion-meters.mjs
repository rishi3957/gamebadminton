import assert from 'node:assert/strict';
import {swipeMotionReadout} from '../assets/swipe-motion-meters.mjs';
import {swipePower,swipePowerBreakdown,swipeDeadZone} from '../assets/swipe-shot.mjs';
let count=0;
for(const serving of [false,true])for(const [width,height] of [[390,844],[844,390],[1200,800]])for(const distance of [30,100,200,450])for(const velocity of [0,.4,1,2.2,8])for(const velocitySensitivity of [0,50,100,200,1000])for(const velocityPowerSensitivity of [0,50,100,1000])for(const powerSensitivity of [0,50,100,1000]){
 const opts={width,height,serving,velocity,velocitySensitivity,velocityPowerSensitivity,powerSensitivity};
 const full=swipePowerBreakdown(distance,opts),base=swipePower(distance,{...opts,velocityPowerSensitivity:0});
 assert.equal(full.power,swipePower(distance,opts));
 assert.ok(Math.abs(full.velocityBonus-(full.power-base))<1e-10);
 const row=swipeMotionReadout({...full,gainSetting:velocityPowerSensitivity});
 assert.equal(row.bonus,full.velocityBonus);assert.equal(row.velocity,full.velocity);
 assert.ok(row.velocityFill>=0&&row.velocityFill<=100&&row.bonusFill>=0&&row.bonusFill<=100);
 if(!velocityPowerSensitivity||!velocitySensitivity||!powerSensitivity){assert.equal(row.bonus,0);assert.equal(full.launchResponse,serving?1:.75);}
 assert.ok(full.launchResponse>=.75&&full.launchResponse<=1);
 count++;
}
assert.equal(swipeMotionReadout({velocity:.65}).band,'slow');
assert.equal(swipeMotionReadout({velocity:1}).band,'controlled');
assert.equal(swipeMotionReadout({velocity:1.5}).band,'fast');
assert.equal(swipeMotionReadout({velocity:2.2}).band,'very-fast');
assert.equal(swipeMotionReadout({velocity:8}).velocityFill,100);
console.log('V157 actual marginal power and calibrated speed meter PASS',count);

const normal={width:844,height:390,velocity:8},d=122;
const launchAt=g=>swipePowerBreakdown(d,{...normal,velocityPowerSensitivity:g}).launchResponse;
assert.equal(launchAt(0),.75);assert.ok(Math.abs(launchAt(50)-.875)<1e-9);assert.equal(launchAt(100),1);assert.equal(launchAt(200),1);
assert.equal(swipePowerBreakdown(d,{...normal,velocity:0,velocityPowerSensitivity:0}).launchResponse,.75);
assert.equal(swipePowerBreakdown(d,{...normal,serving:true,velocityPowerSensitivity:0}).launchResponse,1);

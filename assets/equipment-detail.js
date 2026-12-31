/* Original tournament equipment details. The game keeps the established
 * shuttle scale, contact origin, racket radius and court/net dimensions.
 * Geometry/texture data only: no rules, trajectory or simulation state. */
export const equipmentDimensions=Object.freeze({shuttleScale:.528,corkRadius:.041,corkCenter:.024,corkYScale:.97,featherRadius:.113,featherTipY:-.187,racketHeadRadius:.14,racketHeadTube:.015,racketHeadY:.63,racketHeadStretch:1.27,netWidth:6.22,netHeight:.76,netCenterY:1.095,tapeWidth:6.28,tapeHeight:.052,tapeDepth:.034,tapeY:1.53,postX:3.19,postHeight:1.6,postTopRadius:.046,postBottomRadius:.066});
const lerp=(a,b,t)=>a+(b-a)*t;
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
export function featherBladeData(){
 const position=[],color=[],uv=[],index=[],rows=[[.030,-.015,.085],[.037,-.037,.098],[.046,-.059,.118],[.056,-.081,.143],[.066,-.103,.158],[.078,-.125,.177],[.091,-.147,.187],[.104,-.169,.191],[.113,-.184,.192]],across=[-1,-.70,-.36,0,.36,.70,1];
 for(let j=0;j<16;j++){
  const start=position.length/3,a=j*Math.PI/8;
  for(let k=0;k<rows.length;k++){
   const [rad,y,width]=rows[k],t=k/(rows.length-1);
   for(const u of across){
    const r=rad-((1-u*u)*Math.sin(Math.PI*t)*.0012),angle=a+u*width+.012*t*t;
    const rounded=k===rows.length-1?.004*Math.abs(u)**3-.003:0;
    position.push(r*Math.cos(angle),y+rounded,r*Math.sin(angle));
    const shade=Math.min(1,.92+.065*t-.023*Math.abs(u)+.012*(j%2)+.009*Math.cos((u+1)*Math.PI*2));
    color.push(linear(shade),linear(shade*.993),linear(shade*.962));uv.push((u+1)/2,t);
   }
  }
  for(let k=0;k<rows.length-1;k++)for(let u=0;u<across.length-1;u++){
   const n=start+k*across.length+u,m=n+across.length;
   index.push(n,m,n+1,n+1,m,m+1);
  }
 }
 return {position,color,uv,index,feathers:16,rows:rows.length,across:across.length};
}
// Lathe dome and flattened skirt connector. Top/pinch datum matches the
// existing scaled cork sphere exactly; no change to visible radius or pivot.
export function corkDomeProfile(){const top=.024+.041*.97,bottom=.024-.041*.97;return [[0,bottom],[.031,bottom],[.036,bottom+.002],[.040,bottom+.010],[.041,.008],[.041,.024],[.039,.036],[.033,.047],[.024,.056],[.013,.0618],[0,top]];}
export function racketStringLayout(){const vertical=[],horizontal=[];for(let i=-6;i<=6;i++){const x=i*.020;vertical.push({x,y:.63,length:2*.170*Math.sqrt(1-(x/.139)**2)});}for(let i=-7;i<=7;i++){const y=i*.022;horizontal.push({x:0,y:.63+y,length:2*.135*Math.sqrt(1-(y/.178)**2)});}return {vertical,horizontal,thickness:.0032};}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}
function seedNoise(g,w,h,n,seed=891){let q=seed>>>0;for(let i=0;i<n;i++){q=(Math.imul(q,1664525)+1013904223)>>>0;const x=q%w;q=(Math.imul(q,1664525)+1013904223)>>>0;const y=q%h;g.fillStyle=i%2?'#ffffff16':'#4036290c';g.fillRect(x,y,1+(i%5===0),1);}}
export function featherFabric(){const [c,g]=canvas(128,256),grad=g.createLinearGradient(0,0,128,0);grad.addColorStop(0,'#e5e1d3');grad.addColorStop(.22,'#fbf8eb');grad.addColorStop(.48,'#fffdf2');grad.addColorStop(.57,'#f2efde');grad.addColorStop(.82,'#fcfaed');grad.addColorStop(1,'#e5e1d3');g.fillStyle=grad;g.fillRect(0,0,128,256);g.lineWidth=.72;for(let y=-20;y<270;y+=4){g.strokeStyle=y%8?'#8e87762b':'#fdfdf7aa';g.beginPath();g.moveTo(64,y);g.lineTo(0,y+15);g.moveTo(64,y);g.lineTo(128,y+13);g.stroke();}g.fillStyle='#c7bfa76a';g.fillRect(62,0,2,256);g.fillStyle='#ffffff7d';g.fillRect(64,0,1,256);seedNoise(g,128,256,2300,611);return c;}
export function corkFabric(){const [c,g]=canvas(256,128);const grad=g.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#fbf4dc');grad.addColorStop(.55,'#e7d7b4');grad.addColorStop(.77,'#d8c7a3');grad.addColorStop(.80,'#1b282d');grad.addColorStop(.89,'#2d3e43');grad.addColorStop(.92,'#f0dec1');grad.addColorStop(1,'#c6b491');g.fillStyle=grad;g.fillRect(0,0,256,128);seedNoise(g,256,128,5800,419);g.strokeStyle='#f8e6b878';g.lineWidth=1;g.beginPath();g.moveTo(0,100);g.lineTo(256,100);g.moveTo(0,116);g.lineTo(256,116);g.stroke();return c;}
// Real net cord pitch remains 8px in the same 2048x256 map. Alternating
// weaving depth highlights make the grid feel like cord, not a flat overlay.
export function wovenNetFabric(){const [c,g]=canvas(2048,256);for(let y=0;y<=256;y+=8){g.fillStyle='#17242acd';g.fillRect(0,y-.75,2048,1.5);g.fillStyle='#c0d1ce72';g.fillRect(0,y-.38,2048,.45);}for(let x=0;x<=2048;x+=8){g.fillStyle='#283b41d7';g.fillRect(x-.75,0,1.5,256);g.fillStyle='#bac4be72';g.fillRect(x-.38,0,.45,256);for(let y=(x/8%2)*8;y<256;y+=16){g.fillStyle='#a5b0ac9c';g.fillRect(x-.76,y-.58,1.52,1.16);}}return c;}
export function stitchedTapeFabric(){const [c,g]=canvas(1024,64);const gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'#d2d9d6');gr.addColorStop(.10,'#f7f9f2');gr.addColorStop(.48,'#fdfdf7');gr.addColorStop(.89,'#eef1e8');gr.addColorStop(1,'#a9b5b1');g.fillStyle=gr;g.fillRect(0,0,1024,64);seedNoise(g,1024,64,9500,163);for(const y of [8,56]){g.strokeStyle='#899b98aa';g.lineWidth=.9;g.setLineDash([3,4]);g.beginPath();g.moveTo(0,y);g.lineTo(1024,y);g.stroke();}return c;}

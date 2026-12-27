const clamp=(v)=>Math.max(0,Math.min(1,v)),span=(p,a,b)=>clamp((p-a)/(b-a)),ease=(t)=>1-(1-t)**3;
export const createLesson=(scene,{captions=true}={})=>{
let seed=11;const R=()=>(seed=(seed*16807)%2147483647)/2147483647,J=(n)=>(R()-.5)*n;
const washes=[],strokes=[],words=[];
const wash=(x,y,w,h,colors,a,b,z=0)=>{const id='w'+washes.length,n=document.createElement('div');n.className='wash';n.style.cssText=`left:${x-w*.2}px;top:${y-h*.2}px;width:${w*1.4}px;height:${h*1.4}px;z-index:${z}`;
 const blobs=colors.map(([c,cx,cy,rx,ry,o])=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`).join('');
 const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 140 140" width="${w*1.4}" height="${h*1.4}" preserveAspectRatio="none"><filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="${washes.length*7+3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G" result="d"/><feMorphology in="d" operator="erode" radius=".7" result="e"/><feComposite in="d" in2="e" operator="out" result="edge"/><feTurbulence type="fractalNoise" baseFrequency=".016 .024" numOctaves="3" seed="${washes.length+40}" result="g"/><feColorMatrix in="g" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 -2.6 0 2" result="pool"/><feComposite in="d" in2="pool" operator="in" result="body"/><feMerge><feMergeNode in="body"/><feMergeNode in="edge"/></feMerge></filter><g filter="url(#${id})">${blobs}</g></svg>`,sheet=document.createElement('canvas'),im=new Image();sheet.width=w*2.1;sheet.height=h*2.1;sheet.style.cssText='width:100%;height:100%;display:block';im.onload=()=>sheet.getContext('2d').drawImage(im,0,0,sheet.width,sheet.height);im.src='data:image/svg+xml,'+encodeURIComponent(art);
 n.append(sheet);scene.append(n);washes.push({n,a,b})};
const S='http://www.w3.org/2000/svg',ink=document.createElementNS(S,'svg');ink.setAttribute('viewBox','0 0 1280 800');ink.classList.add('ink');
const line=(pts,a,b,w=2)=>{let d=`M${pts[0].map(v=>v.toFixed(1))}`;for(let i=1;i<pts.length-1;i++){const m=[(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2];d+=`Q${pts[i].map(v=>v.toFixed(1))} ${m.map(v=>v.toFixed(1))}`}d+=`L${pts.at(-1).map(v=>v.toFixed(1))}`;const p=document.createElementNS(S,'path');p.setAttribute('d',d);p.setAttribute('pathLength',1);p.setAttribute('stroke-width',w);p.style.strokeDasharray='1 1.01';ink.append(p);strokes.push({p,a,b})};
const say=(html,x,y,a,b,cls='pen',w=300,turn=0)=>{if(!captions&&cls!=='pen')return;const n=document.createElement('div');n.className=`say ${cls}`;n.innerHTML=html;n.style.cssText=`left:${x}px;top:${y}px;width:${w}px;rotate:${turn}deg`;scene.append(n);words.push({n,a,b})};
const G=560,X=820;
wash(420,-40,820,470,[['#cfe6f6',50,42,50,40,.75],['#a8d0ec',74,26,28,22,.55],['#fbe3c4',24,60,30,24,.7]],.0,.07);
wash(330,G-44,1000,340,[['#d9b48f',50,50,52,36,.85],['#a9714b',34,66,34,20,.55],['#7d4d3a',74,74,26,14,.5]],.06,.2);
wash(X-26,G+44,56,46,[['#8a4b2d',50,50,44,38,.95]],.13,.2,1);
wash(X-190,300,250,150,[['#9ccb6b',52,50,48,36,.85],['#3f8d4f',34,60,30,22,.7],['#f2d95c',74,34,20,16,.7]],.42,.54,1);wash(X-20,215,260,160,[['#86bf62',48,50,48,36,.85],['#2f7d5a',68,62,28,20,.7],['#e9dc6a',26,34,20,16,.7]],.46,.58,1);wash(X-150,120,230,150,[['#a7d275',50,50,46,36,.8],['#4d9c5b',62,64,26,20,.65]],.52,.62,1);
wash(1040,36,180,180,[['#ffc93d',50,50,42,42,.9],['#ff8f3f',60,62,24,22,.6]],.36,.46);
wash(X-70,G+70,150,190,[['#6fb1dd',50,50,30,44,.55]],.26,.36,1);
const noisy=(x0,y0,x1,y1,n,j)=>Array.from({length:n+1},(_,i)=>[x0+(x1-x0)*i/n+J(j),y0+(y1-y0)*i/n+J(j)]);
line(noisy(400,G+6,1240,G-4,26,9),.05,.14,2.4);for(let i=0;i<26;i++){const x=430+R()*780,y=G+40+R()*190;line(noisy(x,y,x+8+R()*22,y+J(8),3,3),.1+R()*.08,.2,1.3)}
line(Array.from({length:22},(_,i)=>{const a=i/20*Math.PI*2-1;return[X+22*Math.cos(a)+J(2),G+66+16*Math.sin(a)+J(2)]}),.13,.19,2.4);
const root=(x,y,a,len,d,t)=>{const p=[[x,y]];let q=a;for(let i=0;i<9;i++){q+=J(.55)+(Math.PI/2-q)*.07;x+=Math.cos(q)*len/9;y+=Math.sin(q)*len/9;p.push([x,y]);if(d<3&&i>1&&R()<.42)root(x,y,q+(R()<.5?-1:1)*(.5+R()*.6),len*.5,d+1,t+i*.006)}line(p,t,t+.07,Math.max(.8,3-d*.8))};root(X,G+82,Math.PI/2,150,0,.2);root(X-8,G+78,2.2,120,1,.22);root(X+8,G+78,.9,120,1,.22);
const stem=Array.from({length:18},(_,i)=>[X+Math.sin(i/17*3)*22,G+50-i/17*486]);line(stem,.28,.46,3.4);line(stem.map(([x,y])=>[x+7+J(1),y+4]),.3,.47,1.8);
const leaf=(bx,by,tx,ty,bulge,a)=>{const nx=-(ty-by),ny=tx-bx,L=Math.hypot(nx,ny),n=14,side=(s,o=0)=>Array.from({length:n+1},(_,i)=>{const t=i/n,w=Math.sin(Math.PI*t**.8)*bulge*s;return[bx+(tx-bx)*t+nx/L*w+J(2)+o,by+(ty-by)*t+ny/L*w+J(2)]});line(side(1),a,a+.05,2.3);line(side(-1),a+.02,a+.07,2.3);line(noisy(bx,by,tx,ty,8,2),a+.04,a+.08,1.7);for(let i=2;i<7;i++){const t=i/8.5,w=Math.sin(Math.PI*t**.8)*bulge*.8;for(const s of[1,-1])line([[bx+(tx-bx)*t,by+(ty-by)*t],[bx+(tx-bx)*(t+.08)+nx/L*w*s*.5,by+(ty-by)*(t+.08)+ny/L*w*s*.5],[bx+(tx-bx)*(t+.13)+nx/L*w*s,by+(ty-by)*(t+.13)+ny/L*w*s]],a+.06,a+.1,1.1)}};
leaf(X+20,430,X-180,340,56,.4);leaf(X+22,350,X+226,266,60,.44);leaf(X+10,220,X-138,158,54,.5);leaf(X+4,130,X+70,24,34,.54);
for(let i=0;i<13;i++){const a=i/13*Math.PI*2+J(.1);line(noisy(1130+92*Math.cos(a),126+92*Math.sin(a),1130+(112+R()*18)*Math.cos(a),126+(112+R()*18)*Math.sin(a),3,2),.42,.47,2)}
const arrow=(p,a)=>{line(p,a,a+.05,2);const[e,f]=[p.at(-1),p.at(-3)],q=Math.atan2(e[1]-f[1],e[0]-f[0]);line([[e[0]-14*Math.cos(q-.5),e[1]-14*Math.sin(q-.5)],e,[e[0]-14*Math.cos(q+.5),e[1]-14*Math.sin(q+.5)]],a+.045,a+.06,2)};
arrow([[1066,222],[1040,244],[1010,256],[976,262]],.6);arrow([[500,286],[536,292],[570,308],[604,332]],.63);arrow([[912,690],[878,672],[858,650],[846,622]],.3);arrow([[700,150],[668,126],[640,104],[596,92]],.68);
scene.append(ink);
say('Every plant starts with a problem. It can’t go and find lunch.',84,190,.14,.26,'mid',430);
say('So it builds a straw.',84,190,.29,.39,'mid',420);say('water goes up',918,680,.32,1.1,'pen',220,-4);
say('And then it opens its hands to the light.',84,190,.42,.58,'mid',420);say('light in',1050,232,.62,1.1,'pen',160,5);say('air in',430,262,.65,1.1,'pen',160,-5);say('oxygen out\n(that’s your breath)',430,58,.7,1.1,'pen',180,-3);
say('Water, air and light. That’s the whole recipe.',84,190,.64,.78,'mid',430);
return Object.assign((p)=>{
 for(const{n,a,b}of washes){const t=ease(span(p,a-.0001,b));if(n.r===t)continue;n.r=t;n.style.opacity=Math.min(1,t*1.6);n.style.maskImage=t>=1?'none':`radial-gradient(circle at 50% 55%,#000 ${t*88-22}%,transparent ${t*88}%)`}
 for(const{p:q,a,b}of strokes){const t=span(p,a,b);if(q.t===t)continue;q.t=t;q.style.strokeDashoffset=1-t;q.style.opacity=t?1:0}
 for(const{n,a,b}of words){const i=span(p,a,a+.03),v=i*(1-span(p,b-.025,b));if(n.v===v)continue;n.v=v;n.style.opacity=v;n.style.transform=`translateY(${(1-i)*18}px)`;n.style.visibility=v?'visible':'hidden'}},{sun:washes.find(({a})=>a===.36)?.n,water:washes.find(({a})=>a===.26)?.n});
};

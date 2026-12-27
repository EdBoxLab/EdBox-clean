const rnd=Math.random,TAU=Math.PI*2;
export const TOPICS={
 leaf:[/plant|leaf|photosyn|biolog|tree|flower/i,'Photosynthesis','A leaf is a small kitchen that runs on light. It takes in water and air, and makes its own sugar. The oxygen you’re breathing is what it had left over.'],
 pendulum:[/gravity|pendul|physics|force|newton|motion/i,'Gravity','Pull it aside and let go. Gravity drags it back to the middle, but it arrives moving too fast to stop. So it climbs, slows, and falls again.'],
 helix:[/dna|gene|cell|chem|heredit/i,'DNA','A twisted ladder with only four kinds of rung. The order of those rungs is the recipe for you, copied into almost every cell you have.'],
 heart:[/heart|blood|anatomy|body|love/i,'The heart','Two pumps, side by side. One sends blood to your lungs to pick up oxygen. The other sends it everywhere else.'],
 planet:[/planet|space|saturn|astro|solar|orbit/i,'Saturn','Those rings aren’t solid. They’re billions of pieces of ice, each on its own orbit, spread so thin that they’re mostly gaps.'],
 wave:[/wave|sound|music|sea|ocean|light/i,'Waves','The water isn’t travelling, only the push is. Each bit moves up and down and hands it to the next. Sound does the same through air.'],
 cube:[/cube|geometr|math|box|shape|volume/i,'A cube','Double each side and it doesn’t get twice as big. It gets eight times bigger, because it grew in three directions at once.']};
export const make={
 leaf(i){const u=rnd(),s=rnd()<.5?-1:1,w=.62*Math.sin(Math.PI*u**.8)*(1-.12*u);if(i%6===0)return[0,1.15-2.5*u,.0];if(i%4===0){const k=Math.floor(rnd()*7)/8+.06,q=rnd(),ww=.62*Math.sin(Math.PI*k**.8);return[s*ww*q*.95,1.1-1.9*k-.05+q*.2,.25*(q*ww)**2]}const x=(i%3===0?1:Math.sqrt(rnd()))*w*s;return[x,1.15-2*u,.55*x*x-.1]},
 pendulum(i){if(i%9===0)return[(rnd()-.5)*1.1,1.25,(rnd()-.5)*.06];if(i%5===0){const q=rnd();return[0,1.25-1.75*q,0]}const a=rnd()*TAU,z=rnd()*2-1,r=.44*Math.cbrt(.55+.45*rnd()),s=Math.sqrt(1-z*z);return[r*s*Math.cos(a),-.82+r*z,r*s*Math.sin(a)]},
 helix(i){const u=rnd()*2-1,a=u*5.6,s=i%2?0:Math.PI;if(i%3===0){const k=(Math.floor(rnd()*22)/22*2-1),b=k*5.6,q=rnd()*2-1;return[.55*Math.cos(b)*q,k*1.35,.55*Math.sin(b)*q]}const j=()=>(rnd()-.5)*.09;return[.55*Math.cos(a+s)+j(),u*1.35+j(),.55*Math.sin(a+s)+j()]},
 heart(){const a=rnd()*TAU,k=.72+.28*rnd(),x=16*Math.sin(a)**3,y=13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a);return[x*.068*k,(y+2)*.068*k,(rnd()-.5)*.75*Math.sqrt(1-k*k+.1)]},
 planet(i){if(i%5<2){const a=rnd()*TAU,r=1.05+.62*rnd()+(rnd()<.5?0:.02);return[r*Math.cos(a),.0+r*.12*Math.cos(a),r*Math.sin(a)]}const a=rnd()*TAU,z=rnd()*2-1,s=Math.sqrt(1-z*z);return[.72*s*Math.cos(a),.72*z,.72*s*Math.sin(a)]},
 wave(){const x=rnd()*3.6-1.8,z=rnd()*2-1;return[x,-.1,z]},
 cube(i){const v=[rnd()*2-1,rnd()*2-1,rnd()*2-1],a=i%3;v[a]=Math.sign(v[a]);if(i%2)v[(a+1)%3]=Math.sign(v[(a+1)%3]);return v.map(q=>q*.82)}};
export const text=(word)=>{const c=document.createElement('canvas');c.width=1000;c.height=360;const x=c.getContext('2d',{willReadFrequently:true});let s=230;do x.font=`400 ${s-=8}px Hedvig`;while(x.measureText(word).width>940&&s>40);x.textAlign='center';x.textBaseline='middle';x.fillText(word,500,185);const d=x.getImageData(0,0,1000,360).data,o=[];for(let y=0;y<360;y+=2)for(let i=0;i<1000;i+=2)if(d[(y*1000+i)*4+3]>128)o.push([(i-500)/290,(180-y)/290]);return()=>{const p=o[Math.floor(rnd()*o.length)]??[0,0];return[p[0],p[1],(rnd()-.5)*.14]}};

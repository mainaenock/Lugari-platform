// Regenerate the small, self-hosted chat reactions with node scripts/chat-gifs.mjs.
import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';

const folder=new URL('../public/chat/',import.meta.url);
await mkdir(folder,{recursive:true});
const colors={laugh:'#fff0ce',love:'#ffe1eb',party:'#dcf6ea',cool:'#d5efff',wow:'#e6e1ff',wink:'#ffebd3',sad:'#dae9ff',think:'#e3f4cc'};
function frame(kind,i){
  const a=i*Math.PI/10,s=Math.sin(a),c=Math.cos(a);
  const path=(d,fill='none',stroke='#402618',width=5)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const heart=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">${path('M0 16C-36 -6 -13 -24 0 -10C13 -24 36 -6 0 16','#ed3760','#be2448',2)}</g>`;
  let eyes='',extras='',bg='';
  let mouth=path('M-23 12 Q0 38 23 12');
  for(const x of [-21,21]){
    const side=x/21;
    if(kind==='love')eyes+=heart(x,-10,0.9+0.12*s);
    else if(kind==='laugh'||kind==='party'||(kind==='wink'&&x>0&&c>-.35))
      eyes+=path(`M${x-10} -7 q10 -15 20 0`);
    else if(kind==='cool')eyes+=path(`M${x-19} -20h38v10q0 17 -19 17t-19 -17Z`,'#243849','#182528',3)+path(`M${x-8+4*s} -4 l9 -10`,'none','#94d4ed',3);
    else eyes+=`<ellipse cx="${x+(kind==='think'?6*c:0)}" cy="-10" rx="6" ry="${kind==='wow'?12+s*2:9}" fill="#402618"/><circle cx="${x+2+(kind==='think'?6*c:0)}" cy="-14" r="2" fill="white"/>`;
    if(kind==='sad'||kind==='laugh')extras+=`<g transform="translate(${side*38} ${13+(kind==='sad'?13*s:5*c)})">${path('M0 -12Q-16 10 0 11Q16 10 0 -12','#53c6ff','#269fdf',2)}</g>`;
    if(kind==='sad')eyes+=path(`M${x} -25l${side*12} 5`);
  }
  if(['laugh','party','love'].includes(kind))mouth=`<g transform="translate(0 10) scale(1 ${1+.16*Math.sin(2*a)})">${path('M-26 0Q0 6 26 0Q22 28 0 29Q-22 28 -26 0Z','#542032','#542032',3)}${path('M-15 21Q0 9 15 21Q0 34 -15 21','#ff7884','none')}</g>`;
  if(kind==='sad')mouth=path('M-15 25Q0 9 15 25');
  if(kind==='wow')mouth=`<ellipse cy="23" rx="${11+s*3}" ry="${14+s*3}" fill="#522731"/>`;
  if(kind==='cool')eyes+=path('M-5 -14h10');
  if(kind==='think'){
    mouth=path('M-11 22 Q0 16 14 19');
    eyes+=path('M-31 -28q8 -8 20 -2');
    extras+=`<g transform="translate(22 ${37+3*c})">${path('M-20 4q-4 -9 8 -10h30l10 -11q11 -6 9 6l-9 22q-2 12 -16 13h-24q-8 -3 -6 -11Z','#ffcb47','#c98122',3)}</g>`;
  }
  if(kind==='wink')extras+=heart(53,-40-6*s,.55+.13*c);
  for(let j=0;j<12;j++){
    const x=9+(j*43)%164,y=(j*59+i*9)%180;
    if(kind==='party')bg+=`<rect x="${x}" y="${y}" width="5" height="11" rx="2" fill="${['#f35159','#1c9568','#805dd7'][j%3]}" transform="rotate(${i*18} ${x} ${y})"/>`;
  }
  const move=kind==='laugh'?6*Math.cos(3*a):5*c;
  return Buffer.from(`<svg width="180" height="180" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="sun" cx="42%" cy="32%" r="70%"><stop stop-color="#fff58c"/><stop offset=".72" stop-color="#ffcd35"/><stop offset="1" stop-color="#ffa421"/></radialGradient></defs>
    <rect width="180" height="180" fill="${colors[kind]}"/>${bg}
    <ellipse cx="90" cy="163" rx="${37+move}" ry="5" fill="#502c32" opacity=".12"/>
    <g transform="translate(90 ${85+move}) rotate(${(kind==='wink'?-10:0)+s*7})">
    <circle r="62" fill="url(#sun)" stroke="#ed9d21" stroke-width="2"/>
    <ellipse cx="-39" cy="8" rx="10" ry="6" fill="#ffa352"/><ellipse cx="39" cy="8" rx="10" ry="6" fill="#ffa352"/>
    ${eyes}${mouth}${extras}</g></svg>`);
}
for(const kind of Object.keys(colors)){
  const frames=await Promise.all(Array.from({length:20},(_,i)=>sharp(frame(kind,i)).removeAlpha().raw().toBuffer()));
  const raw={width:180,height:180,channels:3};
  await writeFile(new URL(kind+'.webp',folder),await sharp(frames[0],{raw}).webp().toBuffer());
  const data=await sharp(Buffer.concat(frames),{raw:{...raw,height:3600,pageHeight:180}}).gif({loop:0,delay:65,colours:64,dither:0}).toBuffer();
  if((await sharp(data).metadata()).pages!==20)throw Error(kind);
  await writeFile(new URL(kind+'.gif',folder),data);
}

import {plates,bases,foods,toPlate} from './model.js';
export const images = {};
export const assetReady = Promise.all([...plates,...bases,...Object.keys(foods)].map(id=>new Promise(resolve=>{
  const image = new Image();
  images[id] = image;
  image.onload = () => resolve(true);
  image.onerror = () => resolve(false);
  image.src = './assets/'+id+'.webp';
})));
function sprite(ctx,id,x,y,size,angle=0) {
  const image=images[id];
  if (!image?.naturalWidth) return;
  const scale=size/Math.max(image.naturalWidth,image.naturalHeight);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(image,-image.naturalWidth*scale/2,-image.naturalHeight*scale/2,image.naturalWidth*scale,image.naturalHeight*scale);
  ctx.restore();
}
const spreadTextures = new Map();
function drawSpread(ctx,state) {
  if (!images[state.base]?.naturalWidth) return;
  const key = state.base + ':' + state.spread;
  if (!spreadTextures.has(key)) {
    const layer = document.createElement('canvas');
    layer.width = layer.height = 320;
    const paint = layer.getContext('2d');
    sprite(paint,state.base,160,160,354);
    const bread = paint.getImageData(0,0,320,320);
    const texture = paint.createImageData(320,320);
    const colors = {
      cream:[248,232,191],
      cocoa:[102,53,28],
      jam:[177,52,48],
    };
    const color = colors[state.spread];
    for (let y=0;y<320;y++) {
      for (let x=0;x<320;x++) {
        const px=x-160, py=y-160;
        const index=(y*320+x)*4;
        const angle=Math.atan2(py,px);
        // Uneven knife edges feather into the crumb with small uncovered patches.
        const edge=1+.055*Math.sin(angle*5+.7)+.025*Math.sin(angle*13);
        const power=['pancake','tart'].includes(state.base) ? 2 : 4.8;
        const distance=Math.pow(Math.pow(Math.abs(px/139),power)+Math.pow(Math.abs(py/141),power),1/power);
        const feather=Math.max(0,Math.min(1,(edge-distance)*13));
        if (!feather) continue;
        const grain=(Math.sin(x*127.1+y*311.7)*43758.5453)%1;
        const crumb=(bread.data[index]*.3+bread.data[index+1]*.59+bread.data[index+2]*.11)/255;
        const sweep=py+.17*px+11*Math.sin(px/72);
        const ridge=Math.pow(Math.max(0,Math.cos(sweep/10+Math.sin(px/45)*.7)),12);
        const thin=.5+.5*Math.sin(px/36+py/61);
        const pores=Math.max(0,(.52-crumb)*1.5);
        const opacity=(state.spread==='cream' ? .78 : .6)+thin*.13-pores*.6+ridge*.09;
        const light=(crumb-.64)*47+grain*5+ridge*18;
        for (let channel=0;channel<3;channel++) {
          texture.data[index+channel]=color[channel]+light;
        }
        texture.data[index+3]=255*feather*Math.max(0,opacity)*bread.data[index+3]/255;
      }
    }
    paint.clearRect(0,0,320,320);
    paint.putImageData(texture,0,0);
    // Short, curved ridges catch the light along the paths of the spreading knife.
    paint.save();
    paint.globalCompositeOperation='source-atop';
    paint.lineCap='round';
    for (let i=0;i<7;i++) {
      const y=54+i*32;
      paint.beginPath();
      paint.moveTo(49+i%3*8,y+16);
      paint.bezierCurveTo(90,y-4,194,y+30,259-i%2*14,y-3);
      paint.strokeStyle=state.spread==='cream' ? '#fffae8' : '#ffdbb8';
      paint.globalAlpha=state.spread==='cream' ? .22 : .1;
      paint.lineWidth=1.4;
      paint.stroke();
    }
    paint.restore();
    spreadTextures.set(key,layer);
  }
  ctx.drawImage(spreadTextures.get(key),-160,-160);
}
function background(ctx,id,width,height) {
  const colors={linen:'#f3ecdf',rose:'#efdfd6',sage:'#e3e8dc',blue:'#e2e8e9'};
  ctx.fillStyle=colors[id]||colors.linen;
  ctx.fillRect(0,0,width,height);
  if (id==='rose' || id==='blue') {
    ctx.fillStyle=id==='rose' ? '#bb786815' : '#7595a020';
    for (let x=0;x<width;x+=66) ctx.fillRect(x,0,24,height);
    if (id==='rose') for (let y=0;y<height;y+=66) ctx.fillRect(0,y,width,24);
  }
  ctx.strokeStyle='#ffffff20';
  ctx.lineWidth=.6;
  for (let x=0;x<width;x+=5) {
    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.lineTo(x,height);
    ctx.stroke();
  }
}
function drawCutlery(ctx) {
  const steel=ctx.createLinearGradient(-390,0,-355,0);
  steel.addColorStop(0,'#b2aaa1');
  steel.addColorStop(.4,'#efebe3');
  steel.addColorStop(.7,'#c1b8aa');
  steel.addColorStop(1,'#8d897e');
  ctx.save();
  ctx.fillStyle=steel;
  ctx.strokeStyle='#a79d8d';
  ctx.lineWidth=1.3;
  ctx.beginPath();
  ctx.roundRect(-387,-65,17,260,8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-397,-169,37,116,[5,5,18,18]);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle='#e6dfd3';
  ctx.lineWidth=5;
  for (let i=0;i<3;i++) {
    ctx.beginPath();
    ctx.moveTo(-389+i*10,-174);
    ctx.lineTo(-389+i*10,-98);
    ctx.stroke();
  }
  const spoon=ctx.createLinearGradient(352,0,405,0);
  spoon.addColorStop(0,'#aca395');
  spoon.addColorStop(.45,'#eee8dd');
  spoon.addColorStop(1,'#a49d91');
  ctx.fillStyle=spoon;
  ctx.beginPath();
  ctx.ellipse(378,-115,25,53,0,0,Math.PI*2);
  ctx.fill();
  ctx.strokeStyle='#a79d8d';
  ctx.lineWidth=1;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(370,-70,16,265,8);
  ctx.fill();
  ctx.restore();
}
function topping(ctx,item) {
  ctx.save();
  ctx.shadowColor='#53321830';
  ctx.shadowOffsetY=3;
  ctx.shadowBlur=5;
  sprite(ctx,item.id,item.x,item.y,foods[item.id]*item.scale,item.angle);
  ctx.restore();
}
function finish(ctx,state) {
  if (state.finish.includes('honey')) {
    ctx.strokeStyle='#b66d26b0';
    ctx.lineWidth=5;
    ctx.lineCap='round';
    ctx.beginPath();
    for (let i=0;i<5;i++) {
      const x=-90+i*43;
      ctx.moveTo(x-20,-88);
      ctx.bezierCurveTo(x+36,-42,x-24,36,x+26,88);
    }
    ctx.stroke();
  }
  if (state.finish.includes('sugar')) {
    ctx.fillStyle='#fffaf0c4';
    for (let i=0;i<100;i++) {
      const radius=125*Math.sqrt(i/100);
      ctx.beginPath();
      ctx.arc(Math.cos(i*2.4)*radius,Math.sin(i*2.4)*radius,1+i%3*.45,0,Math.PI*2);
      ctx.fill();
    }
  }
}
function outline(ctx,x,y,width,height,angle) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.strokeStyle='#386b76';
  ctx.lineWidth=2;
  ctx.setLineDash([7,5]);
  ctx.beginPath();
  ctx.roundRect(-width/2-8,-height/2-8,width+16,height+16,10);
  ctx.stroke();
  ctx.restore();
}
export function renderScene(canvas,state,{selected=null,ghost=null,exported=false,wallpaper=false}={}) {
  const ctx=canvas.getContext('2d');
  const height=wallpaper ? 1422 : 800;
  ctx.setTransform(canvas.width/800,0,0,canvas.height/height,0,0);
  ctx.clearRect(0,0,800,height);
  background(ctx,state.background,800,height);
  ctx.save();
  // Leave space for cutlery without shrinking the edit surface on mobile.
  ctx.translate(400,wallpaper ? 720 : 400);
  if (state.cutlery) ctx.scale(.9,.9);
  if (state.cutlery) drawCutlery(ctx);
  ctx.save();
  ctx.shadowColor='#60432a30';
  ctx.shadowBlur=18;
  ctx.shadowOffsetY=8;
  sprite(ctx,state.plate,0,0,694);
  ctx.restore();
  if (state.base) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0,0,342,0,Math.PI*2);
    ctx.clip();
    ctx.save();
    ctx.translate(state.x,state.y);
    ctx.rotate(state.angle);
    ctx.scale(state.scale,state.scale);
    ctx.save();
    ctx.shadowColor='#52301842';
    ctx.shadowBlur=13;
    ctx.shadowOffsetY=6;
    sprite(ctx,state.base,0,0,354);
    ctx.restore();
    if (state.spread!=='none') drawSpread(ctx,state);
    for (const item of state.toppings.filter(item=>item.space==='food')) topping(ctx,item);
    finish(ctx,state);
    ctx.restore();
    for (const item of state.toppings.filter(item=>item.space==='plate')) topping(ctx,item);
    ctx.restore();
    if (!exported && selected) {
      if (selected==='food') {
        const image=images[state.base];
        const ratio=image?.naturalWidth ? image.naturalHeight/image.naturalWidth : 1;
        const width=354*state.scale/Math.max(1,ratio);
        outline(ctx,state.x,state.y,width,width*ratio,state.angle);
      } else {
        const item=state.toppings.find(item=>item.uid===selected);
        if (item) {
          const point=item.space==='food' ? toPlate(state,item) : item;
          const size=foods[item.id]*item.scale*(item.space==='food' ? state.scale : 1);
          outline(ctx,point.x,point.y,size,size,item.angle+(item.space==='food' ? state.angle : 0));
        }
      }
    }
    if (!exported && ghost) {
      const point=ghost.space==='food' ? toPlate(state,ghost) : ghost;
      ctx.globalAlpha=.5;
      sprite(ctx,ghost.id,point.x,point.y,foods[ghost.id]*(ghost.space==='food' ? state.scale : 1),ghost.space==='food' ? state.angle : 0);
      ctx.globalAlpha=1;
    }
  }
  ctx.restore();
  if (exported && state.title.trim()) {
    ctx.textAlign='center';
    ctx.fillStyle='#493c33';
    ctx.font='26px "Songti SC", serif';
    ctx.fillText(state.title,400,wallpaper ? 1080 : 772,720);
  }
}
export function imageCanvas(state,{format='square',thumbnail=false}={}) {
  const canvas=document.createElement('canvas');
  canvas.width=thumbnail ? 280 : 1600;
  canvas.height=format==='wallpaper' ? 2844 : canvas.width;
  renderScene(canvas,state,{exported:true,wallpaper:format==='wallpaper'});
  return canvas;
}
export function missingAssets(state) {
  return [state.plate,state.base,...state.toppings.map(item=>item.id)].filter(id=>id && !images[id]?.naturalWidth);
}

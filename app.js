import {
  names,plates,bases,foods,spreads,backgrounds,steps,storageKey,albumKey,
  fresh,normalize,uid,clamp,radians,degrees,rotate,toFood,toPlate,foodPoint,itemPoint,allowed,platingPoint,
} from './model.js';
import {images,assetReady,renderScene,imageCanvas,missingAssets} from './renderer.js';

const $=id=>document.getElementById(id);
const canvas=$('plate');
let state=readDraft();
let history=[];
let ingredient=null, selected=null, space='food', category=0, ghost=null, drag=null;
let savedDelete=null, busy=false, assetsLoaded=false;
const titles=['选一份今天的甜点','抹一点喜欢的酱','摆上喜欢的配料','加一点点缀','挑盘子，自由摆'];
const descriptions=['吐司、松饼，或是新出炉的酥点。','薄薄涂开，让烤过的纹理透出来。','点选配料，再点画面放置；切到调整可拖动。','糖粉和蜂蜜可以单独添加。','点选食物或盘边配料，拖动调整位置。'];

function status(message='') {
  $('status').textContent=message;
  if ($('album-dialog').open) $('album-message').textContent=message;
}
function readDraft() {
  try { return normalize(JSON.parse(localStorage.getItem(storageKey))); }
  catch { return fresh(); }
}
function saveDraft() {
  try { localStorage.setItem(storageKey,JSON.stringify(state)); return true; }
  catch { status('草稿保存失败，浏览器存储可能已满。请先保存图片。'); return false; }
}
function record(previous) {
  if (JSON.stringify(previous)===JSON.stringify(state)) return;
  history.push(previous);
  if (history.length>80) history.shift();
  saveDraft();
  render();
}
function change(edit) {
  const previous=structuredClone(state);
  edit();
  record(previous);
}
function selectedItem() {
  return state.toppings.find(item=>item.uid===selected);
}
function draw() {
  const wallpaper=state.step===5 && state.format==='wallpaper';
  const height=wallpaper ? 1422 : 800;
  if (canvas.height!==height) canvas.height=height;
  renderScene(canvas,state,{selected:state.step<5 ? selected : null,ghost,wallpaper,exported:state.step===5});
}
function go(step) {
  state.step=step;
  state.reached=Math.max(step,state.reached);
  ingredient=null;
  selected=step===4 ? 'food' : null;
  ghost=null;
  cursor={x:0,y:0};
  saveDraft();
  status();
  render();
}
function button(text,callback,{active,disabled=false,primary=false,label}={}) {
  const el=document.createElement('button');
  el.type='button';
  el.textContent=text;
  el.disabled=disabled;
  if (active!==undefined) el.setAttribute('aria-pressed',active);
  if (primary) el.className='primary';
  if (label) el.setAttribute('aria-label',label);
  el.onclick=callback;
  return el;
}
function group(className,children=[]) {
  const el=document.createElement('div');
  el.className=className;
  el.append(...children);
  return el;
}
function text(tag,content,className='') {
  const el=document.createElement(tag);
  el.textContent=content;
  el.className=className;
  return el;
}
function card(id,active,callback,small=false) {
  const el=button(names[id],callback,{active});
  el.className=small ? 'card food' : 'card';
  if (images[id]) {
    const img=new Image();
    img.src=images[id].src;
    img.alt='';
    el.prepend(img);
  } else if (spreads[id]) {
    const swatch=group('swatch');
    swatch.style.setProperty('--swatch',spreads[id]);
    el.prepend(swatch);
  }
  return el;
}
function chooseBase(id) {
  if (state.base===id) return;
  change(()=>{
    state.base=id;
    Object.assign(state,platingPoint(state,state.x,state.y));
    state.toppings.forEach(item=>Object.assign(item,itemPoint(state,item,item.x,item.y)));
  });
}
function clampSelected() {
  if (selected==='food') Object.assign(state,platingPoint(state,state.x,state.y));
  else {
    const item=selectedItem();
    if (item) Object.assign(item,itemPoint(state,item,item.x,item.y));
  }
}
function nudge(x,y) {
  const item=selected==='food' ? state : selectedItem();
  if (!item) return;
  if (item.space==='food') {
    const vector=rotate(x/state.scale,y/state.scale,-state.angle);
    x=vector.x;
    y=vector.y;
  }
  change(()=>{
    Object.assign(item,selected==='food' ? platingPoint(state,item.x+x,item.y+y) : itemPoint(state,item,item.x+x,item.y+y));
  });
}
function transform(property,value) {
  const item=selected==='food' ? state : selectedItem();
  if (!item) return;
  change(()=>{
    item[property]=property==='angle' ? Math.atan2(Math.sin(value),Math.cos(value)) : value;
    clampSelected();
  });
}
function duplicate() {
  const original=selectedItem();
  if (!original) return;
  if (state.toppings.length>=60) { status('这一盘最多放 60 份配料。'); return; }
  change(()=>{
    const copy={...original,uid:uid()};
    Object.assign(copy,itemPoint(state,copy,copy.x+18,copy.y+18));
    state.toppings.push(copy);
    selected=copy.uid;
  });
}
function reorder(direction) {
  const item=selectedItem();
  if (!item) return;
  const siblings=state.toppings.filter(other=>other.space===item.space);
  const current=siblings.indexOf(item);
  const neighbor=siblings[current+direction];
  if (!neighbor) return;
  change(()=>{
    const from=state.toppings.indexOf(item);
    const to=state.toppings.indexOf(neighbor);
    [state.toppings[from],state.toppings[to]]=[state.toppings[to],state.toppings[from]];
  });
}
function removeSelected() {
  if (!selectedItem()) return;
  change(()=>{
    state.toppings=state.toppings.filter(item=>item.uid!==selected);
    selected=null;
  });
}
function slider(label,value,min,max,step,onInput) {
  const field=document.createElement('label');
  field.className='slider-field';
  const output=document.createElement('output');
  output.textContent=value+(label==='旋转' ? '°' : '%');
  const input=document.createElement('input');
  input.type='range';
  input.min=min;
  input.max=max;
  input.step=step;
  input.value=value;
  input.setAttribute('aria-label',label);
  let previous=null;
  input.oninput=()=>{
    previous ||= structuredClone(state);
    output.textContent=input.value+(label==='旋转' ? '°' : '%');
    onInput(Number(input.value));
    clampSelected();
    draw();
  };
  input.onchange=()=>{
    if (previous) record(previous);
    previous=null;
  };
  field.append(text('span',label),input,output);
  return field;
}
function selectionToolbar() {
  const item=selected==='food' ? state : selectedItem();
  if (!item) return null;
  const toolbar=group('selection-toolbar');
  toolbar.setAttribute('aria-label','选中物体的操作');
  toolbar.append(text('strong',selected==='food' ? '整份'+names[state.base] : names[item.id]+(item.space==='plate' ? ' · 盘边' : ' · 食物上')));
  toolbar.append(group('tools',[
    button('↶',()=>transform('angle',item.angle-radians(15)),{label:'向左旋转'}),
    button('↷',()=>transform('angle',item.angle+radians(15)),{label:'向右旋转'}),
    button('−',()=>transform('scale',clamp(item.scale-.1,selected==='food' ? .55 : .5,selected==='food' ? 1.2 : 1.6)),{label:'缩小'}),
    button('＋',()=>transform('scale',clamp(item.scale+.1,selected==='food' ? .55 : .5,selected==='food' ? 1.2 : 1.6)),{label:'放大'}),
    ...(selected==='food'
      ? [button('居中',()=>change(()=>{ state.x=0; state.y=0; }))]
      : [button('复制',duplicate),button('删除',removeSelected)]),
  ]));
  toolbar.append(slider('旋转',degrees(item.angle),-180,180,1,value=>{ item.angle=radians(value); }));
  toolbar.append(slider('大小',Math.round(item.scale*100),selected==='food' ? 55 : 50,selected==='food' ? 120 : 160,1,value=>{ item.scale=value/100; }));
  const nudgeButtons=[['←','左移',-8,0],['↑','上移',0,-8],['↓','下移',0,8],['→','右移',8,0]].map(([symbol,label,x,y])=>button(symbol,()=>nudge(x,y),{label}));
  if (selected!=='food') {
    const siblings=state.toppings.filter(other=>other.space===item.space);
    const index=siblings.indexOf(item);
    nudgeButtons.push(button('后移一层',()=>reorder(-1),{disabled:index===0}),button('前移一层',()=>reorder(1),{disabled:index===siblings.length-1}));
  }
  toolbar.append(group('tools',nudgeButtons));
  return toolbar;
}
function selectionList() {
  const list=document.createElement('select');
  list.className='placed';
  list.setAttribute('aria-label','选择要调整的物体');
  list.add(new Option('选择要调整的物体',''));
  list.add(new Option('整份'+names[state.base],'food'));
  state.toppings.forEach((item,index)=>list.add(new Option((index+1)+' · '+names[item.id]+(item.space==='plate' ? '（盘边）' : ''),item.uid)));
  list.value=selected||'';
  list.onchange=()=>{
    selected=list.value||null;
    ingredient=null;
    ghost=null;
    render();
  };
  return list;
}
function render() {
  const done=state.step===5;
  document.body.classList.toggle('done',done);
  $('undo').disabled=!history.length || busy;
  $('album-button').disabled=busy;
  $('steps').hidden=done;
  $('steps').replaceChildren(...steps.map((name,index)=>{
    const el=button(name,()=>go(index),{disabled:index>state.reached || (index>0 && !state.base)});
    if (index===state.step) el.setAttribute('aria-current','step');
    return el;
  }));
  const panel=$('panel');
  const oldScroll=panel.querySelector('.cards')?.scrollLeft||0;
  const focus=panel.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label')||document.activeElement.textContent : '';
  panel.replaceChildren(text('h1',done ? state.title||'可以开动了' : titles[state.step]));
  if (done) {
    renderFinish(panel);
  } else {
    panel.append(text('p',descriptions[state.step]));
    let cards=[];
    if (state.step===0) cards=bases.map(id=>card(id,state.base===id,()=>chooseBase(id)));
    if (state.step===1) cards=['none',...Object.keys(spreads)].map(id=>card(id,state.spread===id,()=>change(()=>{state.spread=id;})));
    if (state.step===2) {
      panel.append(group('tools',[
        button('放在食物上',()=>{space='food';ghost=null;render();},{active:space==='food'}),
        button('装饰盘边',()=>{space='plate';ghost=null;render();},{active:space==='plate'}),
      ]));
      const categories=['水果','香草','脆料'];
      const items=[['strawberry','banana','blueberry','kiwi','lemon'],['rosemary'],['caramel','chocolate']];
      panel.append(group('tools',categories.map((label,index)=>button(label,()=>{category=index;render();},{active:category===index}))));
      cards=items[category].map(id=>card(id,ingredient===id,()=>{ingredient=id;selected=null;ghost=null;render();},true));
    }
    if (state.step===3) cards=['sugar','honey'].map(id=>card(id,state.finish.includes(id),()=>change(()=>{
      state.finish=state.finish.includes(id) ? state.finish.filter(item=>item!==id) : [...state.finish,id];
    })));
    if (state.step===4) cards=plates.map(id=>card(id,state.plate===id,()=>change(()=>{state.plate=id;})));
    if (cards.length) {
      const choices=group('cards',cards);
      panel.append(choices);
      choices.scrollLeft=oldScroll;
    }
    if ([2,4].includes(state.step)) {
      if (state.step===2) panel.append(group('tools',[
        button('调整配料',()=>{ingredient=null;ghost=null;render();},{active:!ingredient}),
      ]));
      panel.append(selectionList());
      const toolbar=selectionToolbar();
      if (toolbar) panel.append(toolbar);
    }
  }
  $('hint').textContent=state.step===2
    ? ingredient ? '点'+(space==='plate' ? '盘面' : '食物')+'放一份'+names[ingredient] : '点选配料拖动，或用下方列表选择'
    : state.step===4 ? '拖动摆位 · 旋转和缩放在下方' : '';
  $('hint').hidden=done || ![2,4].includes(state.step);
  $('actions').replaceChildren(...(done ? [
    button('返回修改',()=>go(4)),button('再做一份',restart),button('保存图片',()=>exportImage(false),{primary:true,disabled:busy}),
  ] : [
    button('上一步',()=>go(state.step-1),{disabled:state.step===0}),
    button(state.step===4 ? '完成作品' : '下一步',()=>go(state.step+1),{disabled:!state.base,primary:true}),
  ]));
  $('selection-tray').replaceChildren();
  $('selection-tray').hidden=true;
  // The compact tray sits directly below the mobile stage when a topping is selected.
  if (state.step===2 && selectedItem()) {
    $('selection-tray').hidden=false;
    $('selection-tray').append(
      text('span',names[selectedItem().id]),
      button('↶',()=>transform('angle',selectedItem().angle-radians(15)),{label:'快捷左转'}),
      button('↷',()=>transform('angle',selectedItem().angle+radians(15)),{label:'快捷右转'}),
      button('复制',duplicate),
      button('删除',removeSelected),
    );
  }
  if (focus) {
    [...panel.querySelectorAll('button,select,input[type=range]')].find(el=>(el.getAttribute('aria-label')||el.textContent)===focus)?.focus({preventScroll:true});
  }
  draw();
}
function renderFinish(panel) {
  const used=[state.base,state.spread,...state.toppings.map(item=>item.id),...state.finish];
  panel.append(text('p',[...new Set(used)].filter(id=>id && id!=='none').map(id=>names[id]).join(' · '),'ingredients'));
  const titleLabel=document.createElement('label');
  titleLabel.className='title-field';
  const titleInput=document.createElement('input');
  titleInput.type='text';
  titleInput.maxLength=32;
  titleInput.value=state.title;
  titleInput.placeholder='给这一盘起个名字';
  titleInput.setAttribute('aria-label','作品名称');
  titleInput.oninput=()=>{
    state.title=titleInput.value;
    panel.querySelector('h1').textContent=state.title||'可以开动了';
    saveDraft();
    draw();
  };
  titleLabel.append(text('span','作品名称'),titleInput);
  panel.append(titleLabel,text('h2','桌面布景'));
  panel.append(group('backgrounds',Object.entries(backgrounds).map(([id,label])=>{
    const el=button(label,()=>change(()=>{state.background=id;}),{active:state.background===id});
    el.className='background-choice '+id;
    return el;
  })));
  panel.append(group('tools',[button('搭配餐具',()=>change(()=>{state.cutlery=!state.cutlery;}),{active:state.cutlery})]));
  panel.append(text('h2','保存尺寸'));
  panel.append(group('tools',[
    button('正方形',()=>change(()=>{state.format='square';}),{active:state.format==='square'}),
    button('手机壁纸',()=>change(()=>{state.format='wallpaper';}),{active:state.format==='wallpaper'}),
  ]));
  const saved=readAlbum().some(item=>item.id===state.id);
  panel.append(group('tools',[
    button(saved ? '更新相册作品' : '存入相册',saveToAlbum,{disabled:busy}),
    ...(navigator.canShare ? [button('分享图片',()=>exportImage(true),{disabled:busy})] : []),
  ]));
}
function add(point) {
  const local=space==='food' ? toFood(state,point) : point;
  if (!allowed(state,space,local.x,local.y)) { status(space==='food' ? '请点在食物上，或切换到装饰盘边。' : '请点在盘面内。'); return; }
  if (state.toppings.length>=60) { status('这一盘最多放 60 份配料。'); return; }
  change(()=>{
    const item={uid:uid(),id:ingredient,x:local.x,y:local.y,scale:1,angle:Math.sin(state.toppings.length*7)*.32,space};
    Object.assign(item,itemPoint(state,item,item.x,item.y));
    state.toppings.push(item);
  });
  status();
}
function eventPoint(event) {
  const rect=canvas.getBoundingClientRect();
  const stageScale=state.cutlery ? .9 : 1;
  return {x:((event.clientX-rect.left)*800/rect.width-400)/stageScale,
    y:((event.clientY-rect.top)*800/rect.height-400)/stageScale};
}
function hit(point) {
  const pixels=22*800/canvas.getBoundingClientRect().width/(state.cutlery ? .9 : 1);
  for (const location of ['plate','food']) {
    const candidates=state.toppings.filter(item=>item.space===location).toReversed();
    for (const item of candidates) {
      const center=location==='food' ? toPlate(state,item) : item;
      const size=foods[item.id]*item.scale*(location==='food' ? state.scale : 1);
      if (Math.hypot(center.x-point.x,center.y-point.y)<=Math.max(pixels,size/2)) return item.uid;
    }
  }
  const local=toFood(state,point);
  if (allowed(state,'food',local.x,local.y)) return 'food';
  return null;
}
canvas.onpointerdown=event=>{
  if (!event.isPrimary || event.button!==0 || ![2,4].includes(state.step)) return;
  const point=eventPoint(event);
  canvas.focus({preventScroll:true});
  if (state.step===2 && ingredient) {
    drag={id:event.pointerId,place:true,start:point};
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  selected=hit(point);
  ghost=null;
  render();
  const item=selected==='food' ? state : selectedItem();
  if (!item) return;
  drag={id:event.pointerId,previous:structuredClone(state),item,start:point,x:item.x,y:item.y};
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove=event=>{
  if (drag?.id===event.pointerId && drag.item) {
    const point=eventPoint(event);
    let vector={x:point.x-drag.start.x,y:point.y-drag.start.y};
    if (drag.item.space==='food') {
      vector=rotate(vector.x/state.scale,vector.y/state.scale,-state.angle);
    }
    const x=drag.x+vector.x, y=drag.y+vector.y;
    Object.assign(drag.item,selected==='food' ? platingPoint(state,x,y) : itemPoint(state,drag.item,x,y));
    draw();
  } else if (event.pointerType==='mouse' && state.step===2 && ingredient) {
    const point=eventPoint(event);
    const local=space==='food' ? toFood(state,point) : point;
    ghost=allowed(state,space,local.x,local.y) ? {...local,id:ingredient,space} : null;
    draw();
  }
};
canvas.onpointerup=event=>{
  if (drag?.id!==event.pointerId) return;
  const completed=drag;
  drag=null;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  if (completed.place) {
    const point=eventPoint(event);
    if (Math.hypot(point.x-completed.start.x,point.y-completed.start.y)<16) add(point);
  } else record(completed.previous);
};
function cancelDrag(event) {
  if (drag?.id!==event.pointerId) return;
  if (drag.previous) state=drag.previous;
  drag=null;
  render();
}
canvas.onpointercancel=cancelDrag;
canvas.onlostpointercapture=cancelDrag;
canvas.onpointerleave=()=>{ ghost=null; draw(); };
let cursor={x:0,y:0};
canvas.onkeydown=event=>{
  const moves={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};
  if (![2,4].includes(state.step)) return;
  if (moves[event.key]) {
    event.preventDefault();
    const [x,y]=moves[event.key];
    if (ingredient && state.step===2) {
      cursor=space==='food' ? foodPoint(state.base,cursor.x+x,cursor.y+y) : itemPoint(state,{space:'plate',id:ingredient,scale:1},cursor.x+x,cursor.y+y);
      ghost={...cursor,id:ingredient,space};
      draw();
    } else nudge(x,y);
  }
  if (event.key==='Enter' && ingredient && state.step===2) {
    event.preventDefault();
    add(space==='food' ? toPlate(state,cursor) : cursor);
  }
  if (event.key==='Delete' || event.key==='Backspace') {
    event.preventDefault();
    removeSelected();
  }
  if (event.key==='Escape') { ingredient=null;selected=null;ghost=null;render(); }
};
$('undo').onclick=()=>{
  const previous=history.pop();
  if (!previous) return;
  const step=previous.base ? state.step : 0;
  state={...previous,step,reached:Math.max(previous.reached,state.reached)};
  selected=null;
  ghost=null;
  saveDraft();
  render();
};
function restart() {
  if (!confirm('开始新作品会替换当前草稿。想保留的话，可以先存入相册。继续吗？')) return;
  state=fresh();
  history=[];
  go(0);
}
function readAlbum() {
  try {
    const value=JSON.parse(localStorage.getItem(albumKey)||'[]');
    return Array.isArray(value) ? value.filter(item=>item && typeof item.id==='string' && item.state) : [];
  } catch { return []; }
}
function writeAlbum(album) {
  try { localStorage.setItem(albumKey,JSON.stringify(album)); return true; }
  catch { status('相册保存失败，浏览器空间可能已满。请先保存图片或移除旧作品。'); return false; }
}
function saveToAlbum() {
  if (!assetsLoaded || missingAssets(state).length) { status('素材还没有就绪，请稍后重试。'); return; }
  const album=readAlbum();
  const index=album.findIndex(item=>item.id===state.id);
  if (index<0 && album.length>=24) { status('相册已存满 24 份作品，请先移除一份。'); return; }
  const entry={id:state.id,title:state.title||names[state.base]+'小点',updatedAt:new Date().toISOString(),
    state:structuredClone(state),thumbnail:imageCanvas(state,{thumbnail:true}).toDataURL('image/jpeg',.8)};
  if (index>=0) album.splice(index,1);
  album.unshift(entry);
  if (writeAlbum(album)) { render(); status('作品已存入相册，可随时打开继续修改。'); }
}
function openAlbum() {
  saveDraft();
  renderAlbum();
  $('album-message').textContent='';
  $('album-dialog').showModal();
}
function renderAlbum() {
  const grid=$('album-grid');
  const album=readAlbum();
  grid.replaceChildren();
  $('album-count').textContent=album.length+' / 24 份作品 · 保存在当前浏览器';
  $('restore-deleted').hidden=!savedDelete;
  if (!album.length) grid.append(text('p','还没有收藏，完成一盘后点「存入相册」。','empty-album'));
  for (const entry of album) {
    const article=document.createElement('article');
    article.className='album-card';
    const img=new Image();
    img.src=entry.thumbnail;
    img.alt=entry.title;
    article.append(img,text('h2',entry.title));
    article.append(group('tools',[
      button('继续编辑',()=>{
        if (state.base && state.id!==entry.id && !confirm('打开这份作品会替换当前草稿。继续吗？')) return;
        state=normalize(entry.state);
        history=[];
        $('album-dialog').close();
        go(4);
      }),
      button('移除',()=>{
        const latest=readAlbum();
        const index=latest.findIndex(item=>item.id===entry.id);
        if (index<0) return;
        const removed=latest[index];
        latest.splice(index,1);
        if (writeAlbum(latest)) { savedDelete=removed;renderAlbum(); }
      },{label:'移除'+entry.title}),
    ]));
    grid.append(article);
  }
}
$('album-button').onclick=openAlbum;
$('close-album').onclick=()=>$('album-dialog').close();
$('restore-deleted').onclick=()=>{
  const album=readAlbum();
  if (!savedDelete || album.length>=24) return;
  if (!album.some(item=>item.id===savedDelete.id)) album.unshift(savedDelete);
  if (writeAlbum(album)) { savedDelete=null;renderAlbum(); }
};
window.addEventListener('storage',event=>{
  if (event.key===albumKey && $('album-dialog').open) renderAlbum();
});
async function exportImage(share) {
  if (busy) return;
  if (!assetsLoaded || missingAssets(state).length) { status('素材还没有就绪，请稍后重试。'); return; }
  busy=true;
  render();
  try {
    const output=imageCanvas(state,{format:state.format});
    const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
    if (!blob) throw new Error('export');
    const file=new File([blob],'little-dessert-'+state.format+'.png',{type:'image/png'});
    if (share && navigator.canShare?.({files:[file]})) {
      await navigator.share({files:[file],title:state.title||'小小甜品桌'});
    } else {
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=file.name;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status(state.format==='wallpaper' ? '手机壁纸已生成，尺寸为 1600 × 2844。' : '成品图已生成，尺寸为 1600 × 1600。');
    }
  } catch (error) {
    if (error.name!=='AbortError') status('图片保存未完成，请重试，或使用浏览器的图片分享功能。');
  } finally {
    busy=false;
    render();
  }
}
render();
assetReady.then(results=>{
  assetsLoaded=true;
  draw();
  if (results.includes(false)) status('部分素材加载失败，请刷新页面重试。');
});

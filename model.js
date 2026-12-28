export const names = {
  ivory:'奶油白波纹', red:'陶红贝壳', blue:'蓝藤瓷', yellow:'黄蓝复古', pink:'粉色碎花', green:'绿叶花环',
  toast:'厚切吐司', pancake:'原味松饼', waffle:'华夫饼', croissant:'可颂', tart:'水果挞',
  strawberry:'草莓', banana:'香蕉', blueberry:'蓝莓', kiwi:'奇异果', lemon:'柠檬', rosemary:'迷迭香',
  caramel:'焦糖脆粒', chocolate:'巧克力碎', cream:'奶油', cocoa:'巧克力酱', jam:'草莓酱',
  sugar:'糖粉', honey:'蜂蜜淋线', none:'不加抹酱',
};
export const plates = ['ivory','red','blue','yellow','pink','green'];
export const bases = ['toast','pancake','waffle','croissant','tart'];
export const foods = {strawberry:98,banana:78,blueberry:39,kiwi:92,lemon:90,rosemary:92,caramel:65,chocolate:65};
export const spreads = {cream:'#fff1cf',cocoa:'#75402e',jam:'#bd4860'};
export const backgrounds = {linen:'暖白亚麻',rose:'陶粉格纹',sage:'鼠尾草绿',blue:'雾蓝条纹'};
export const steps = ['基底','抹酱','配料','点缀','摆盘'];
export const storageKey = 'little-dessert-table-v1';
export const albumKey = 'little-dessert-album-v1';
export const uid = () => crypto.randomUUID();
export const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
export const radians = degrees => degrees*Math.PI/180;
export const degrees = angle => Math.round(angle*180/Math.PI);
export function fresh() {
  return {version:2,id:uid(),step:0,reached:0,base:null,spread:'none',toppings:[],finish:[],plate:'ivory',
    x:0,y:0,angle:0,scale:1,background:'linen',cutlery:false,title:'',format:'square'};
}
function number(value,fallback,min=-10000,max=10000) {
  return Number.isFinite(value) ? clamp(value,min,max) : fallback;
}
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return fresh();
  const state = fresh();
  state.id = typeof raw.id==='string' ? raw.id : state.id;
  state.base = bases.includes(raw.base) ? raw.base : null;
  state.step = state.base ? Math.round(number(raw.step,0,0,5)) : 0;
  state.reached = Math.max(Math.round(number(raw.reached,0,0,5)),state.step);
  state.spread = Object.hasOwn(spreads,raw.spread) ? raw.spread : 'none';
  state.plate = plates.includes(raw.plate) ? raw.plate : 'ivory';
  state.angle = number(raw.angle,0,-Math.PI*2,Math.PI*2);
  state.scale = number(raw.scale,1,.55,1.2);
  state.x = number(raw.x,0);
  state.y = number(raw.y,0);
  state.background = Object.hasOwn(backgrounds,raw.background) ? raw.background : 'linen';
  state.cutlery = raw.cutlery===true;
  state.title = typeof raw.title==='string' ? raw.title.slice(0,32) : '';
  state.format = raw.format==='wallpaper' ? 'wallpaper' : 'square';
  state.finish = Array.isArray(raw.finish) ? [...new Set(raw.finish.filter(id=>['sugar','honey'].includes(id)))] : [];
  state.toppings = (Array.isArray(raw.toppings) ? raw.toppings : []).filter(item=>item && Object.hasOwn(foods,item.id)).slice(0,60).map(item=>({
    uid:typeof item.uid==='string' ? item.uid : uid(),id:item.id,x:number(item.x,0),y:number(item.y,0),
    angle:number(item.angle,0,-Math.PI*2,Math.PI*2),scale:number(item.scale,1,.5,1.6),
    space:item.space==='plate' ? 'plate' : 'food',
  }));
  Object.assign(state,platingPoint(state,state.x,state.y));
  state.toppings.forEach(item=>Object.assign(item,itemPoint(state,item,item.x,item.y)));
  return state;
}
export function limit(x,y,radius) {
  const scale = Math.min(1,radius/(Math.hypot(x,y)||1));
  return {x:x*scale,y:y*scale};
}
export function rotate(x,y,angle) {
  return {x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)};
}
export function toFood(state,point) {
  const local = rotate(point.x-state.x,point.y-state.y,-state.angle);
  return {x:local.x/state.scale,y:local.y/state.scale};
}
export function toPlate(state,point) {
  const rotated = rotate(point.x*state.scale,point.y*state.scale,state.angle);
  return {x:rotated.x+state.x,y:rotated.y+state.y};
}
export function foodPoint(base,x,y) {
  if (base==='pancake' || base==='tart') return limit(x,y,base==='tart' ? 128 : 146);
  if (base==='croissant') {
    const point = limit(x/145,y/94,1);
    return {x:point.x*145,y:point.y*94};
  }
  return {x:clamp(x,-138,138),y:clamp(y,-136,136)};
}
export function itemPoint(state,item,x,y) {
  return item.space==='plate' ? limit(x,y,331-foods[item.id]*item.scale/2) : foodPoint(state.base,x,y);
}
export function allowed(state,space,x,y) {
  const point = space==='plate' ? limit(x,y,310) : foodPoint(state.base,x,y);
  return Math.hypot(point.x-x,point.y-y)<.01;
}
export function platingPoint(state,x,y) {
  // Keep the whole pastry inside the plate, including its rotated corners.
  const round = ['pancake','tart'].includes(state.base);
  const outline = [];
  for (let i=0;i<32;i++) {
    const angle=i/32*Math.PI*2;
    const power=round ? 1 : state.base==='croissant' ? 1.25 : .5;
    const px=Math.sign(Math.cos(angle))*Math.pow(Math.abs(Math.cos(angle)),power)*177;
    const py=Math.sign(Math.sin(angle))*Math.pow(Math.abs(Math.sin(angle)),power)*(state.base==='croissant' ? 118 : 177);
    outline.push(rotate(px*state.scale,py*state.scale,state.angle));
  }
  const fits = fraction => outline.every(point=>Math.hypot(point.x+x*fraction,point.y+y*fraction)<=335);
  if (fits(1)) return {x,y};
  let low=0, high=1;
  for (let i=0;i<18;i++) {
    const middle=(low+high)/2;
    if (fits(middle)) low=middle;
    else high=middle;
  }
  return {x:x*low,y:y*low};
}

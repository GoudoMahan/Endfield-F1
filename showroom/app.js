import {createCar} from './engine.js';
const $=id=>document.getElementById(id);
const el=(tag,txt)=>{const n=document.createElement(tag); if(txt)n.textContent=txt; return n};
const press=(node,on)=>node.setAttribute('aria-pressed',String(on));
const icon=(node,name)=>node.querySelector('use').setAttribute('href','#'+name);
const cameras=[
 ['hero','主视角',1,.23],['front','车头',0,.16],['flank','侧面',Math.PI/2,.07],
 ['rear','车尾',2.42,.24],['top','俯视',Math.PI/2,Math.PI/2]
];
const gallery=[
["launch","发布主视角","工业黄从鼻锥接入侧箱，陶瓷白发动机罩托起罗德岛塔徽"],
["hero","前斜侧","收窄车鼻，抬高侧箱前肩，后段向内收束"],
["flank","左侧","侧箱保留 ENDFIELD 大字，冠名标识沿发动机罩展开"],
["other","右侧","另一侧独立排字，保留相同的黄黑分界"],
["top","俯视","鼻锥双徽、侧箱中文和前后翼分栏字标"],
["front","车头","黄色中线和 Halo 识别带"],
["rear","后斜侧","观察背鳍、尾翼端板和侧箱后段"],
["mark","发动机罩","罗德岛塔徽和莱茵双环，背鳍上是企鹅物流"],
["rearwing","尾翼","将 RHODES 和 ISLAND 分列中轴两侧"],
["tip","前翼端板","四之洲商事的中文标识"],
["nose","鼻锥","雷神工业改到车鼻，黑色短标位于倒三角与 EF-01 之间"],
["ledger","前轮后方","黄线上方是三大机构，下方是梅什科工业与玛尔特"],
["intake","散热口","观察主要伙伴字标、齿形开口和 Halo"],
["fence","尾翼端板","倒三角队徽、饮料品牌与背鳍快递图形"],
["cockpit","座舱","喀兰贸易山峰标志与 Halo 两侧的星芒"]
];
const livery=[
 ['mark','工业黄与陶瓷白','侧箱的工业黄属于终末地工业。上方的陶瓷白留给独家冠名商罗德岛制药，散热口两侧则是莱茵生命与金棕银行。'],
 ['nose','车鼻的中轴线','从出厂条码一路看到座舱。EF-01 标明底盘型号，雷神工业位于编号与倒三角之间，终末地的倒三角和罗德岛的塔尖在同一条中线上相望。'],
 ['ledger','文明环带','环塔商会、宏山科学院和联盟工团在黄线上方并列。三方分别参与物流协作、联合研究和技师培养。下方的金色 M 属于梅什科工业，再往下是玛尔特。'],
 ['flank','侧箱上的两行字','横向看车时，黄色侧箱上的 ENDFIELD 最醒目。换到高机位，侧箱上沿还能找到中文「终末地工业」。两侧字标均单独排版。'],
 ['fence','背鳍上的企鹅','背鳍尾端只容得下一枚圆章。企鹅侧影与定位针合在一起，指向车队负责急件直送的合作伙伴。尾翼端板下半部则留给丰蹄的闪电 F。'],
 ['rearwing','深蓝尾翼','驶过镜头后，白底的塔徽不再可见。罗德岛的名字在尾翼背面改成深蓝底白字，中央为支架留出了空隙。'],
 ['identity','标识演变','两列均为车队的同人设计稿。第三版给终末地的倒三角加上等高线，补回罗德岛塔顶的天线，同时调整了莱茵生命、企鹅物流等品牌的轮廓。']
];
const src=id=>'showroom/plates/'+id+'.webp';
const collection={gallery,livery,partners:[]};
const badge=['车鼻','导流板','侧箱','发动机罩','背鳍'];
const section=['showroom','livery','partners','gallery'];
const base='https://github.com/GoudoMahan/Endfield-F1/blob/main/';
let engine,active='showroom',selected=0,mode='',loading=false,spin=false,failed=false;
function terrain(){
 const svg=$('contour');
 for(let i=0;i<44;i++){
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');
  const s=i*9;
  line.setAttribute('d','M '+(188+s)+' -90 c 38 117 -153 197 -59 244 s 246 -94 318 -5 s -20 147 57 169 s 172 -75 319 -19');
  line.setAttribute('transform','rotate('+(-9+i*.43)+' 510 230) translate(0,'+(i*3-92)+')');
  svg.append(line);
 }
}
terrain();
function highlight(i){[...$('cameras').children].forEach((b,k)=>press(b,i===k))}
function rotate(on){
 spin=on;engine?.spin(on);press($('spinBtn'),on);
 icon($('spinBtn'),on?'stop':'play');
 $('spinBtn').querySelector('span').textContent=on?'停止环绕':'自动环绕';
 if(on)highlight(-1);
}
function preset(i){
 rotate(false);highlight(i);
 const [key,name,a,h]=cameras[i];
 $('poster').src=src(key);$('poster').alt='EF-01 '+name;
 engine?.preset(a,h);
}
function wide(v){
 document.body.classList.toggle('wide',v);
 icon($('wideBtn'),v?'close':'wide');
 press($('wideBtn'),v);$('wideBtn').title=v?'退出沉浸模式':'沉浸模式';
 if(engine)engine.resize();
}
for(const [i,[id,name]] of cameras.entries()){
 const b=el('button'),img=el('img');img.src=src(id);img.alt='';b.append(img,el('span',name));
 b.onclick=()=>preset(i);$('cameras').append(b);
}
highlight(0);
for(const [i,name] of badge.entries()){
 const b=el('button');b.title=name;b.setAttribute('aria-label','查看'+name+'涂装');b.append(el('span',name));
 b.onclick=()=>{location.hash='livery/'+[2,3,4,1,5][i]};
 $('pins').append(b);
}
function enable(ready){
 for(const id of ['spinBtn','markBtn','zoomIn','zoomOut','lightBtn','reset','wideBtn'])$(id).disabled=!ready;
}
enable(false);
$('spinBtn').onclick=()=>rotate(!spin);
$('lightBtn').onclick=()=>{press($('lightBtn'),document.body.classList.toggle('dark'));engine.request()};
$('wideBtn').onclick=()=>wide(!document.body.classList.contains('wide'));
$('zoomIn').onclick=()=>engine.magnify(1.25);
$('zoomOut').onclick=()=>engine.magnify(.8);
$('reset').onclick=$('car').ondblclick=()=>preset(0);
$('markBtn').onclick=()=>{
 $('pins').hidden=!$('pins').hidden;press($('markBtn'),!$('pins').hidden);
 if(!$('pins').hidden){rotate(false);engine.preset(1.35,.29);highlight(-1)}
 engine.request();
};
$('retry').onclick=()=>location.reload();
function fallback(){
 failed=true;rotate(false);wide(false);enable(false);
 $('pins').hidden=true;
 $('showroom').classList.remove('ready');$('showroom').classList.add('flat');
 $('loading').hidden=false;$('message').textContent='三维暂不可用，已切至静态机位';
 $('track').hidden=true;$('retry').hidden=false;$('guide').hidden=true;
}
$('car').addEventListener('webglcontextlost',fallback);
async function init(){
 if(loading||engine||failed)return;
 loading=true;
 try{
  engine=await createCar($('car'),p=>$('track').firstElementChild.style.width=p+'%',()=>{rotate(false);highlight(-1)});
  if(failed)return;
  const i=[...$('cameras').children].findIndex(e=>e.getAttribute('aria-pressed')==='true');
  if(i>0)engine.preset(...cameras[i].slice(2),true);
  $('showroom').classList.add('ready');$('loading').hidden=true;
  engine.show(active==='showroom');enable(true);
 }catch(err){console.warn('EF-01',err);fallback()}
}
const photo=$('photo');
function locate(){
 const area=collection.partners[selected]?.area;
 const m=$('locator');m.hidden=true;
 if(active!=='partners'||!area||!photo.complete||!photo.naturalWidth)return;
 const r=photo.naturalWidth/photo.naturalHeight;
 const w=photo.clientWidth,h=photo.clientHeight,sw=Math.min(w,h*r),sh=sw/r;
 const [x,y,a,b]=area;
 Object.assign(m.style,{left:((w-sw)/2+x*sw)+'px',top:((h-sh)/2+y*sh)+'px',width:a*sw+'px',height:b*sh+'px'});
 m.hidden=false;
}
photo.onload=()=>{photo.style.opacity='1';locate()};
photo.onerror=()=>{if(!photo.src.endsWith('.png'))photo.src=$('full').href};
new ResizeObserver(locate).observe($('photoFrame'));
function num(i){return String(i).padStart(2,'0')}
function step(delta){
 const n=collection[active].length;
 if(n)location.hash=active+'/'+((selected+delta+n)%n+1);
}
$('prevBtn').onclick=()=>step(-1);$('nextBtn').onclick=()=>step(1);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(active!=='showroom')location.hash='showroom';else wide(false)}
 if(active!=='showroom'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))step(e.key==='ArrowRight'?1:-1);
});
let start;
photo.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
photo.addEventListener('touchend',e=>{
 if(!start||e.touches.length)return;
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx>0?-1:1);
 start=null;
},{passive:true});
function galleryPage(index){
 const group=collection[active],partners=active==='partners';
 selected=Number.isInteger(index)&&index>=0&&index<group.length?index:0;
 const item=group[selected],choices=$('choices');
 if(mode!==active){
  mode=active;choices.replaceChildren();
  group.forEach((it,i)=>{
    const b=el('button');
    b.append(el('span',partners&&i>=17?'ABC'[i-17]:num(i+1)));
    if(!partners){
      const img=el('img');img.alt='';img.loading='lazy';img.src=src(it[0]);b.append(img);
    }
    b.append(el('b',partners?it.name:it[1]));
    b.onclick=()=>{location.hash=mode+'/'+(i+1)};choices.append(b);
  });
 }
 const [id,title,text]=partners?[item.shot,item.name,item.duty]:item;
 $('category').textContent=partners?item.role+'　/　'+item.place:active==='gallery'?'赛车图册　/　EF-01':'涂装解析　/　文明环带';
 $('headline').textContent=title;$('copy').textContent=text;
 $('read').href=base+(active==='gallery'?'images/README.md':'docs/'+active+'.md');
 $('counter').textContent=num(selected+1)+' / '+num(group.length);
 $('full').href='images/'+id+'.png';
 $('locator').hidden=true;photo.alt=title;
 if(photo.getAttribute('src')!==src(id)){photo.style.opacity='0';photo.src=src(id)}else locate();
 for(const b of choices.children)b.removeAttribute('aria-current');
 const current=choices.children[selected];current.setAttribute('aria-current','true');
 const article=choices.parentElement;article.scrollTop=0;
 if(choices.scrollHeight>choices.clientHeight)choices.scrollTop+=current.getBoundingClientRect().top-choices.getBoundingClientRect().top-50;
}
let partnersRequest;
async function route(){
 const [hash,item]=location.hash.slice(1).split('/');
 active=section.includes(hash)?hash:'showroom';
 const home=active==='showroom';
 for(const a of document.querySelectorAll('nav a')){
   if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 $('archive').hidden=home;$('showroom').hidden=!home;
 engine?.show(home);
 if(home){init();return}
 rotate(false);wide(false);
 if(active==='partners'&&!collection.partners.length){
  $('headline').textContent='合作档案';$('copy').textContent='正在载入名录…';$('category').textContent='';
  $('choices').replaceChildren();mode='';$('read').href=base+'docs/partners.md';
  $('full').href='images/partners.png';photo.src=src('partners');
  try{
    partnersRequest??=fetch('showroom/partners.json').then(r=>r.json());
    collection.partners=await partnersRequest;
  }catch{partnersRequest=null;if(active==='partners')$('copy').textContent='暂时无法载入，请打开详细资料查看完整名录。';return}
  if(active!=='partners')return;
 }
 galleryPage(Number(item)-1);
}
window.addEventListener('hashchange',route);route();

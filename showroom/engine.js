// EF-01 v03. Renderer for this car's packed GLB, including its independent wheel pivots.
// The camera fits the projected hull in the available space, not a fixed desktop aspect ratio.
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const tau=2*Math.PI;
const $=id=>document.getElementById(id);
export async function createCar(canvas,progress,manual){
 const g=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!g||!window.DecompressionStream)throw Error('当前浏览器不支持三维模式');
 const res=await fetch(new URL('./ef01-03.glb.gz',import.meta.url),{signal:AbortSignal.timeout(90000)});
 if(!res.ok)throw Error('模型加载失败');
 const reader=res.body.getReader(),chunks=[];
 let total=0;
 for(;;){
   const {value,done}=await reader.read();if(done)break;
   chunks.push(value);total+=value.length;progress(Math.min(88,total*88/(+res.headers.get('content-length')||5354713)));
 }
 const blob=new Blob(chunks);
 const stream=chunks[0][0]===31?blob.stream().pipeThrough(new DecompressionStream("gzip")):blob.stream();
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 if(String.fromCharCode(...bytes.slice(0,4))!=="glTF")throw Error("模型格式异常");
 progress(92);
 const dv=new DataView(bytes.buffer),n=dv.getUint32(12,true),base=28+n;
 const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 function view(i){const b=gltf.bufferViews[i],off=base+(b.byteOffset||0);return bytes.subarray(off,off+b.byteLength)}
 function shader(type,src){
  const s=g.createShader(type);g.shaderSource(s,"#version 300 es\nprecision highp float;\n"+src);g.compileShader(s);
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;
 }
 const prog=g.createProgram();
 g.attachShader(prog,shader(g.VERTEX_SHADER,`
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 tex;
 uniform vec2 shift;uniform vec3 eye,across,high,fwd,offset;
 uniform vec2 scale;
 out vec3 P,N;out vec2 uv;
 void main(){
    P=position+offset;N=normal;uv=tex;
    vec3 p=P-eye;float d=dot(p,fwd);
    gl_Position=vec4(vec2(dot(p,across),dot(p,high))*scale+shift*d,d*1.001-.10,d);
 }`));
 g.attachShader(prog,shader(g.FRAGMENT_SHADER,`
 uniform float night;uniform vec3 eye,body;uniform float gloss,metal;
 uniform highp sampler2D decal;uniform int which;
 in vec3 P,N;in vec2 uv;out vec4 col;
 float lobe(vec3 r,vec3 l,float power){return pow(max(0.,dot(r,normalize(l))),power);}
 void main(){
    if(which<0){
      vec2 v=P.xz;vec2 w=vec2(abs(v.x+.0325)-1.7,abs(v.y)-.75);
      float contact=exp(-dot(w*w,vec2(31,24)));
      float shell=exp(-pow(abs((v.x+.01)*.50),4.)-v.y*v.y*2.35);
      float front=exp(-pow(abs((v.x-2.49)*3.7),2.)-pow(abs(v.y*1.27),4.));
      col=vec4(.036,.049,.078,min(.93,1.12*contact+.74*shell+.43*front+.26*exp(-dot(v*v,vec2(.23,.65)))));return;
    }
    vec3 b=which==1?pow(texture(decal,uv).rgb,vec3(2.2)):body;
    vec3 n=normalize(N);vec3 v=normalize(eye-P);if(dot(v,n)<0.)n=-n;
    vec3 r=reflect(-v,n);
    float key=max(dot(n,normalize(vec3(.53,1.,-.56))),0.);
    float kick=max(dot(n,normalize(vec3(-.6,.45,.78))),0.);
    float fill=.39+.21*n.y+.53*key+.42*kick;
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.5);
    float light=lobe(r,vec3(.85,1.,.33),34.)+lobe(r,vec3(-.51,.62,-1.),17.)*.73;
    float strip=exp(-pow(abs(r.y-.68),2.)*260.)*(.42+.52*abs(r.z));
    float occlusion=.63+.37*smoothstep(.01,.55,P.y);
    vec3 paint=b*(fill+.13-.3*night)*occlusion;
    paint+=(.12+.18*metal)*gloss*(light+strip)*vec3(.89,.94,1.);
    paint+=vec3(.60,.8,1.)*(.058+.08*night+.16*metal)*rim*occlusion*(.22+.8*gloss);
    col=vec4(pow(min(vec3(1.),max(vec3(0.),paint)),vec3(.454545)),1.);
 }`));
 g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));g.useProgram(prog);
 const u={};for(const name of ["shift","night","eye","across","high","fwd","offset","scale","which","body","gloss","metal","decal"])u[name]=g.getUniformLocation(prog,name);
 g.uniform1i(u.decal,0);
 const ext=g.getExtension("EXT_texture_filter_anisotropic");
 const textures=[];
 for(const im of gltf.images){
  const image=new Image(),url=URL.createObjectURL(new Blob([view(im.bufferView)],{type:"image/png"}));
  try{
   image.src=url;await image.decode();const tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);
   if(Math.max(image.width,image.height)>g.getParameter(g.MAX_TEXTURE_SIZE))throw Error("设备支持的贴图尺寸不足");
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image);
   for(const a of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,a,g.CLAMP_TO_EDGE);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);
   if(ext)g.texParameterf(g.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   textures.push(tex);
  }finally{URL.revokeObjectURL(url)}
 }
 function add(target,data){let buf=g.createBuffer();g.bindBuffer(target,buf);g.bufferData(target,data,g.STATIC_DRAW)}
 function attr(i,data,size){add(g.ARRAY_BUFFER,data);g.enableVertexAttribArray(i);g.vertexAttribPointer(i,size,g.FLOAT,false,0,0)}
 const floor=g.createVertexArray();g.bindVertexArray(floor);attr(0,new Float32Array([-6,0,-4,6,0,-4,-6,0,4,6,0,4]),3);
 const draws=[], samples=[];
 // A sparse hull is sufficient to keep the entire car in frame during an orbit.
 for(const node of gltf.nodes){
  if(node.mesh===undefined)continue;
  for(const p of gltf.meshes[node.mesh].primitives){
   const vao=g.createVertexArray();g.bindVertexArray(vao);
   for(const [i,key] of ["POSITION","NORMAL","TEXCOORD_0"].entries()){
    if(p.attributes[key]===undefined)continue;const acc=gltf.accessors[p.attributes[key]];attr(i,view(acc.bufferView),i===2?2:3);
   }
   const v=view(gltf.accessors[p.attributes.POSITION].bufferView);
   const pts=new Float32Array(v.buffer,v.byteOffset,v.byteLength/4);
   for(let i=0;i<pts.length;i+=3*Math.max(1,Math.floor(pts.length/780))){
     for(let j=0;j<3;j++) samples.push(pts[i+j]+node.translation[j]);
   }
   const acc=gltf.accessors[p.indices];add(g.ELEMENT_ARRAY_BUFFER,view(acc.bufferView));
   const mat=gltf.materials[p.material].pbrMetallicRoughness;
   draws.push({vao,type:acc.componentType,count:acc.count,offset:node.translation,mat,tex:mat.baseColorTexture?textures[gltf.textures[mat.baseColorTexture.index].source]:null});
  }
 }

 const dist=12.8;
 let az=1,el=.23,zoom=1,x=0,y=0,spin=false,active=true,anim=null,frame,last=0;
 const root=$('showroom'), pins=[...$('pins').children];
 const bounds={};
 function measure(){
   const r=root.getBoundingClientRect(),tools=root.querySelector('.tools').getBoundingClientRect();
   if(!r.width||!r.height)return;
   const vertical=tools.width>tools.height;
   const full=document.body.classList.contains('wide');
   const header=root.querySelector('.identity').getBoundingClientRect();
   const bottom=root.querySelector('.console').getBoundingClientRect().top;
   const top=full?10:Math.max(10,header.bottom-r.top-(vertical?4:Math.min(34,r.height*.07)));
   const end=full?r.height-10:(vertical?tools.top:bottom)-r.top-6;
   const height=Math.max(116,end-top);
   bounds.w=r.width*(full ? .94 : vertical ? .955 : .805);
   bounds.h=height*.97;
   bounds.cy=(top+end)/2;
 }
 function draw(){
  if(!active||!canvas.clientWidth||g.isContextLost())return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3350000/(w*h)));
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(W!==canvas.width||H!==canvas.height){canvas.width=W;canvas.height=H}
  g.viewport(0,0,W,H);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  const a=Math.cos(az),b=Math.sin(az),c=Math.cos(el),j=Math.sin(el),dir=[a*c,j,-b*c];
  const right=[-b,0,-a],up=[-a*j,c,b*j],origin=[.22,.54,0];
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<samples.length;i+=3){
   const px=samples[i]-.22,py=samples[i+1]-.54,pz=samples[i+2];
   const depth=a*px-b*pz,k=dist/(dist-c*depth-j*py);
   const u=(-b*px-a*pz)*k,v=(-j*depth+c*py)*k;
   minX=Math.min(minX,u);maxX=Math.max(maxX,u);
   minY=Math.min(minY,v);maxY=Math.max(maxY,v);
  }
  // Capping the magnification keeps front and rear views stable at portrait aspect ratios.
  const fit=Math.min(bounds.w/(maxX-minX),bounds.h/(maxY-minY),bounds.w/2.96);
  const scale=fit*zoom;
  const dx=x-(minX+maxX)*.5*scale,dy=h/2-bounds.cy-y-(minY+maxY)*.5*scale;
  g.uniform2f(u.shift,2*dx/w,2*dy/h);
  g.uniform1f(u.night,document.body.classList.contains('dark')?1:0);
  g.uniform3fv(u.eye,origin.map((v,i)=>v+dist*dir[i]));g.uniform3fv(u.fwd,dir.map(t=>-t));g.uniform3fv(u.across,right);g.uniform3fv(u.high,up);
  g.uniform2f(u.scale,2*dist*scale/w,2*dist*scale/h);
  g.disable(g.DEPTH_TEST);g.bindVertexArray(floor);g.bindTexture(g.TEXTURE_2D,textures[0]);
  g.uniform3f(u.offset,0,0,0);g.uniform1i(u.which,-1);g.drawArrays(g.TRIANGLE_STRIP,0,4);
  g.enable(g.DEPTH_TEST);
  for(const d of draws){
   g.bindVertexArray(d.vao);g.uniform3fv(u.offset,d.offset);
   g.uniform1i(u.which,d.tex?1:0);g.bindTexture(g.TEXTURE_2D,d.tex||textures[0]);
   g.uniform3fv(u.body,(d.mat.baseColorFactor||[1,1,1,1]).slice(0,3));
   g.uniform1f(u.gloss,(1.-d.mat.roughnessFactor)**2);g.uniform1f(u.metal,d.mat.metallicFactor);g.drawElements(g.TRIANGLES,d.count,d.type,0);
  }
  if(g.getError()!==g.NO_ERROR)throw Error("WebGL 绘制异常");
  canvas.dataset.parts=String(gltf.meshes.length);

  if(!$('pins').hidden){
   const side=b>0?-1:1, used=[];
   for(const [i,p] of pins.entries()){
    const [vx,vy,vz]=[[2.40,.49,0],[.79,.33,.82],[-.10,.57,.78],[-.87,.93,.19],[-2.18,.79,.52]][i];
    const px=vx-.22,py=vy-.54,pz=vz*side;
    const depth=a*px-b*pz,k=dist/(dist-c*depth-j*py);
    const X=w/2+dx+(-b*px-a*pz)*k*scale,Y=h/2-dy-(-j*depth+c*py)*k*scale;
    p.hidden=X<23||X>w-23||Y<34||Y>h-22||used.some(([u,v])=>Math.abs(u-X)<(w<741?36:96)&&Math.abs(v-Y)<57);
    if(!p.hidden){p.style.left=X+'px';p.style.top=Y+'px';used.push([X,Y])}
   }
  }
 }
 function tick(now){
   frame=null;if(!active)return;
   if(anim){
    const t=clamp((now-anim.start)/520,0,1),ease=t*t*(3-2*t);
    [az,el,zoom,x,y]=anim.from.map((v,i)=>v+(anim.to[i]-v)*ease);
    if(t===1)anim=null;
   }
   if(spin)az+=Math.min(60,now-last)*.00031;
   last=now;draw();if(spin||anim)request();
 }
 function request(){if(active&&frame==null)frame=requestAnimationFrame(tick)}
 function resize(){if(!active)return;measure();x=0;y=0;request()}
 function preset(angle,height,instant=false){
  spin=false;
  const delta=angle-az;
  const to=[az+delta-tau*Math.round(delta/tau),height,1,0,0];
  if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){anim=null;[az,el,zoom,x,y]=to}
  else anim={start:performance.now(),from:[az,el,zoom,x,y],to};
  request();
 }
 function take(){spin=false;anim=null;manual();request()}
 function move(dx,dy){const m=zoom*.5;x=clamp(x+dx,-bounds.w*m,bounds.w*m);y=clamp(y+dy,-bounds.h*m,bounds.h*m)}
 function magnify(f,px=0,py=0){
  take();const z=clamp(zoom*f,.7,5.4),k=z/zoom;zoom=z;
  move((x-px)*(k-1),(y-py)*(k-1));
 }
 const points=new Map();
 const touch=()=>[...points.values()];
 const gap=([p,q])=>Math.hypot(q.x-p.x,q.y-p.y);
 const pos=e=>({x:e.clientX,y:e.clientY});
 canvas.onpointerdown=e=>{
   if(points.size>1)return;
   take();canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,pos(e));
 };
 canvas.onpointermove=e=>{
   const old=points.get(e.pointerId);if(!old)return;
   const dx=e.clientX-old.x,dy=e.clientY-old.y,before=touch();
   points.set(e.pointerId,pos(e));
   if(points.size===2){
     const [p,q]=touch(),rect=canvas.getBoundingClientRect();
     if(gap(before)>8)magnify(gap([p,q])/gap(before),(p.x+q.x)/2-rect.left-rect.width/2,(p.y+q.y)/2-rect.top-bounds.cy);
     move(dx/2,dy/2);
   }else if(e.shiftKey||(e.buttons&2)){move(dx,dy)}
   else{az+=dx*4.2/Math.min(650,canvas.clientWidth);el=clamp(el+dy*.007,.025,Math.PI/2)}
   request();
 };
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>points.delete(e.pointerId);
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{
   e.preventDefault();const r=canvas.getBoundingClientRect();
   magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-240,240)*.0014),e.clientX-r.left-r.width/2,e.clientY-r.top-bounds.cy);
 };
 canvas.onkeydown=e=>{
  if(e.key==='Home')return $('reset').click();
  if(e.key==='+'||e.key==='=')return magnify(1.22);
  if(e.key==='-')return magnify(1/1.22);
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();take();
  az+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight' ? .15 : 0;
  el=clamp(el+(e.key==='ArrowUp' ? .10 : e.key==='ArrowDown'?-.10:0),.025,Math.PI/2);
 };
 new ResizeObserver(resize).observe(root);
 function show(on){active=on;if(on)resize();else{spin=false;points.clear()}}
 measure();draw();
 return {preset,magnify,spin(v){spin=v;anim=null;last=performance.now();request()},show,resize,request};
}

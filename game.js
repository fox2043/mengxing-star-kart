(() => {
'use strict';
const $=id=>document.getElementById(id);
const pictures={
 sound:'<path d="M3 10h4l6-5v14l-6-5H3z" fill="currentColor"/><path d="M16.5 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 10h4l6-5v14l-6-5H3z" fill="currentColor"/><path d="m17 9 5 6m0-6-5 6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 shrink:'<path d="M9 4v5H4m16 0h-5V4M9 20v-5H4m16 0h-5v5"/>',
 play:'<path d="M4.5 4.9Q4.5.8 8 2.8l12.7 7.3q3.1 1.9 0 3.8L8 21.2q-3.5 2-3.5-2Z" fill="currentColor" stroke="none"/>',
 pad:'<path d="M5 6q-2 .7-3 6l-1 5q.5 5 5 1l2-2h8l2 2q4.5 4 5-1l-1-5q-1-5.3-3-6C16 4 14 6 12 6S8 4 5 6Z" fill="#196bdb" stroke="#196bdb" stroke-width="1.4"/><path stroke="white" d="M5.2 11h4M7.2 9v4M15 12h.1m2.6-2.8h.1"/>',
 cup:'<g fill="#ffbc00" stroke="#ed8900" stroke-width="1.4"><path d="M5 5H1q.4 7 6.4 7.2M19 5h4q-.4 7-6.4 7.2" fill="none" stroke-width="2.3"/><path d="M5 3h14q0 11-5.7 12v3h3l1 3H6.7l1-3H11v-3Q5 14 5 3Z"/></g><path d="m12 5 1 2 2.5.5-1.7 1.7.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.7-1.7L11 7Z" stroke="none" fill="white"/>',
 star:'<path d="m12 2 3 6.4 7 1-5.1 4.8L18 21l-6-3.2L5.8 21 7 14.2 2 9.4l7-1Z" fill="#ffe22f" stroke="#ffa203" stroke-width="2"/>',
 back:'<path d="M10 5 3 12l7 7M4 12h17"/>',
 next:'<path d="m6 5 7 7-7 7m8-14 7 7-7 7" stroke-width="3.3"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="5"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="4"/>',
 left:'<path d="M19 4 6 12l13 8Z" fill="currentColor"/>',
 right:'<path d="M5 4 18 12 5 20Z" fill="currentColor"/>',
 boost:'<path d="M14 2 4 14h7l-1 8L20 9h-7Z" fill="#ffe345" stroke="#fff4a0"/>',
 shield:'<path d="m12 2 9 3q0 14-9 17Q3 19 3 5z" fill="#3aeafa"/><path d="m8 12 3 3 5-6"/>',
 magnet:'<path d="M5 4v9a7 7 0 0 0 14 0V4" stroke="#ff545a" stroke-width="5"/><path d="M5 3v3m14-3v3" stroke-width="5"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5">'+pictures[k]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const drivers=['小狐狸','星星人','英短猫'],traits=['极速型','加速型','操控型'];
const courses=['海风晴湾','枫糖山谷','星月之城','极光冰川','熔岩峡谷','云霄天城'];
const courseHints=['简单 · 2 圈','进阶 · 2 圈','挑战 · 2 圈','困难 · 冰面侧滑','专家 · 滚石险弯','大师 · 双层窄桥'];
let screen='home',popup='',selection=0,driver=0,track=0,renderer,karts,preview,race,now=0,driverPicture;
let muted=false,records=[],touch=matchMedia('(pointer:coarse)').matches;
const audio=window.kartAudio;
const held=new Set();
const fmt=sec=>[Math.floor(sec/60),Math.floor(sec%60),Math.floor((sec%1)*100)].map(x=>String(x).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1');
try{
  let data=JSON.parse(localStorage.getItem('starKartV1')||'{}');
  muted=!!data.muted;
  if(Array.isArray(data.records))records=data.records.map(r=>r&&drivers[r.driver]&&Number.isFinite(r.time)&&[1,2,3].includes(r.rank)?r:null);
}catch{}
function save(){try{localStorage.setItem('starKartV1',JSON.stringify({muted,records}))}catch{}}
function soundState(){
  $('sound').innerHTML=icon(muted?'mute':'sound');audio.enable(!muted);
  $('sound').title=muted?'开启声音':'关闭声音';$('sound').setAttribute('aria-label',$('sound').title);
}
soundState();
$('sound').onclick=()=>{muted=!muted;soundState();save();audio.fx('click')};
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.webkitFullscreenElement)await document.webkitExitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else document.documentElement.webkitRequestFullscreen();
  }catch{ if(screen==='race')pause();else info('全屏模式','<p>当前浏览器无法开启全屏，可在浏览器菜单中选择全屏。</p>') }
};
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)$('full').hidden=true;
function updateFullScreen(){
  const active=document.fullscreenElement||document.webkitFullscreenElement;
  $('full').innerHTML=icon(active?'shrink':'full');
  $('full').title=active?'退出全屏':'全屏';
  $('full').setAttribute('aria-label',$('full').title);
}
document.addEventListener('fullscreenchange',updateFullScreen);
document.addEventListener('webkitfullscreenchange',updateFullScreen);
function show(name){
  held.clear();screen=name;popup='';preview=null;
  $('game').className=name+(touch?' touch':'');
  $('home').hidden=$('backdrop').hidden=name!=='home';
  $('select').hidden=name!=='drivers'&&name!=='courses';
  $('world').hidden=$('hud').hidden=$('pause').hidden=name!=='race';
  $('overlay').hidden=true;
  if(name!=='race')audio.mode('menu');
}
function dialog(name,title,html,closable=true){
  $('dialog').className=name;
  popup=name;$('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;
  $('close').hidden=!closable;$('overlay').hidden=false;
  $('dialog').scrollTop=0;
  $('dialogBody').querySelector('button')?.focus({preventScroll:true});
  $('dialog').scrollTop=0;
}
function info(title,html){
  dialog('info',title,html+'<button id="done" class="primary">知道了</button>');$('done').onclick=close;
}
function close(){
  if(popup==='results')return;
  if(popup==='pause'&&race){audio.mode(race.time<0?'pause':'race',track);held.clear()}
  popup='';$('overlay').hidden=true;
}
$('close').onclick=close;
$('overlay').onclick=e=>{if(e.target===$('overlay'))close()};
$('how').onclick=()=>info('玩法说明',
  '<div class="row"><b>加速 / 刹车</b><span>↑ / ↓　或　W / S</span></div>'+
  '<div class="row"><b>左右转向</b><span>← / →　或　A / D</span></div>'+
  '<div class="row"><b>漂移蓄力</b><span>转向时按住空格，松开加速</span></div>'+
  '<div class="row"><b>使用道具</b><span>E 键或点击道具图标</span></div>'+
  '<div class="row"><b>暂停</b><span>Esc 或 P 键</span></div>'+
  '<p class="note">每关跑完两圈。集齐 5 颗星星或冲上箭头加速带都能提速。彩色箱子里有闪电、护盾和磁铁，避开路上的锥桶！</p>'+
  '<p class="note">后三关要提早入弯，在冰面轻打方向，避开滚石，通过窄桥时尽量靠近路中央。</p>'+
  '<p class="note">触屏模式会自动加速，按住屏幕上的按钮转向、漂移或刹车。</p>');
$('records').onclick=()=>info('比赛记录',courses.map((n,i)=>{
  const r=records[i];
  return '<div class="row"><b>'+icon('cup')+n+'</b><span>'+(r?fmt(r.time)+' · 第 '+r.rank+' 名<br>'+drivers[r.driver]:'暂无记录')+'</span></div>';
}).join('')+'<p class="note">记录保存在本机浏览器，按每关最快用时展示。</p>');
function init3D(){
  if(renderer)return true;
  try{
    const gl=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true,powerPreference:'high-performance'});
    gl.setPixelRatio(1);gl.setClearColor(0x000000,0);
    karts=[0,1,2].map(toys.makeKart);
    renderer=gl;return true;
  }catch(e){
    console.warn(e);info('需要 3D 图形支持','<p>请启用浏览器的硬件加速，或使用支持 WebGL 的 Chrome、Edge 或 Safari 打开游戏。</p>');return false;
  }
}
function initPreview(){
  const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(33,1.1,.1,30);
  const key=new THREE.DirectionalLight(0xfff7e3,2.17),rim=new THREE.DirectionalLight(0xcceeff,2.85);
  key.position.set(-4,7,5);rim.position.set(2,4,-6);
  s.add(new THREE.HemisphereLight(0xffffff,0xffedff,1.70),key,rim);
  cam.position.set(0,2.96,6.6);cam.lookAt(0,1.24,0);
  renderer.setSize(480,450,false);
  const thumbs=Array.from(document.querySelectorAll('.preview canvas'),c=>c.getContext('2d'));
  preview={s,cam,thumbs,last:0};
  for(let i=0;i<3;i++)drawDriver(i,0);
}
function drawDriver(i,t){
  const k=karts[i],{s,cam,thumbs}=preview;
  k.root.position.set(0,0,0);k.root.rotation.set(0,-.44+.28*Math.sin(t*1.62),0);
  k.drive(t);s.add(k.root);renderer.render(s,cam);s.remove(k.root);
  thumbs[i].clearRect(0,0,480,450);thumbs[i].drawImage(renderer.domElement,0,0);
}
function choose(which){
  if(!init3D())return;
  const cars=which==='drivers';
  show(which);
  $('selectTitle').textContent=cars?'选择车手':'选择赛道';
  $('confirm').innerHTML=(cars?'选择赛道':'出发！')+icon('next');
  $('options').innerHTML=(cars?drivers:courses).map((n,i)=>{
    const hint=cars?traits[i]:courseHints[i],expert=!cars&&i>=3;
    const image=cars
      ?'<span class="preview" style="--tint:'+['#ffb994','#ffdf67','#85f2ed'][i]+'"><canvas width="480" height="450"></canvas></span>'
      :'<span class="preview track" style="--pos:'+50*(i%3)+'%"></span><span class="tag">第 '+(i+1)+' 关</span>';
    return '<button class="choice'+(expert?' expert':'')+'" aria-label="'+n+'" aria-description="'+hint+'">'+image+'<span class="label"><b>'+n+'</b><small>'+hint+'</small></span><span class="tick">'+icon('check')+'</span></button>';
  }).join('');
  if(cars)initPreview();
  Array.from($('options').children).forEach((el,i)=>{
    el.onclick=()=>pick(i);
    el.onfocus=()=>{if(el.matches(':focus-visible')&&i!==selection)pick(i)};
  });
  pick(cars?driver:track);
}
function pick(i){
  if(preview&&selection<drivers.length)drawDriver(selection,0);
  const count=$('options').childElementCount;
  selection=(i+count)%count;
  Array.from($('options').children).forEach((el,j)=>{
    el.classList.toggle('selected',selection===j);el.setAttribute('aria-pressed',selection===j);
  });
  audio.fx('select');
}
$('play').onclick=()=>choose('drivers');
$('back').onclick=()=>{if(screen==='courses')choose('drivers');else show('home')};
$('confirm').onclick=()=>{
  if(screen==='drivers'){
    driver=selection;drawDriver(driver,.18);
    driverPicture=preview.thumbs[driver].canvas;
    choose('courses');
  }
  else if(screen==='courses'){track=selection;start()}
};
function cleanup(){
  if(race){race.dispose();race=null}
  particles=[];clearFX();
}
function start(){
  cleanup();show('race');audio.mode('pause');
  race=new KartRace({$,renderer,karts,driver,track,name:courses[track],held,touch,audio,fmt,icon,finish});
  now=performance.now();
}
function pause(){
  if(screen!=='race'||popup||!race)return;
  held.clear();resetControls();audio.mode('pause');
  dialog('pause','比赛暂停','<button class="primary" id="resume">'+icon('play')+'继续比赛</button><button class="pearl" id="retry">重新开始</button><button class="pearl" id="homeBtn">返回首页</button>');
  $('resume').onclick=close;$('retry').onclick=start;$('homeBtn').onclick=home;
}
$('pause').onclick=pause;
function home(){cleanup();show('home')}
function finish(rank,time,stars){
  audio.mode('finish');audio.fx(rank===1?'win':'finish');resetControls();
  const best=!records[track]||records[track].time>time;
  if(best){records[track]={driver,rank,time};save()}
  const next=track<courses.length-1;
  dialog('results',rank===1?'冠军！':'第 '+rank+' 名',
    '<div id="prize"></div><p>'+courses[track]+' · '+drivers[driver]+' · '+stars+' 颗星</p><div class="resultTime">'+fmt(time)+'</div>'+(best?'<span class="best">个人新纪录</span>':'<p>最快用时　'+fmt(records[track].time)+'</p>')+
    '<button class="primary" id="continue">'+(next?'下一关':'返回首页')+icon('next')+'</button><button class="pearl" id="again">再跑一次</button><button class="pearl" id="other">更换车手</button>',false);
  $('prize').appendChild(driverPicture);
  $('continue').onclick=()=>{if(next){track++;start()}else{track=0;home()}};
  $('again').onclick=start;$('other').onclick=()=>{cleanup();choose('drivers')};
  celebrate();
}
let particles=[];
const effects=$('confetti'),ctx=effects.getContext('2d');
function clearFX(){ctx.clearRect(0,0,effects.width,effects.height)}
function celebrate(){
  effects.width=innerWidth;effects.height=innerHeight;
  for(let i=0;i<135;i++)particles.push({x:Math.random()*innerWidth,y:-Math.random()*innerHeight,vx:120*(Math.random()-.5),vy:160+Math.random()*235,phase:Math.random()*6.28,c:['#ff5863','#ffcc22','#24e5dd','#2096ff','#ff7ad3'][i%5]});
}
function celebrateFrame(dt){
  clearFX();
  particles=particles.filter(p=>{
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.phase+=dt*5;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.phase);ctx.fillStyle=p.c;ctx.fillRect(-5,-4,12,7*Math.sin(p.phase));ctx.restore();
    return p.y<innerHeight+20;
  });
}
function keyAction(e){
  audio.unlock();
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const key=e.code;
  if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(key))e.preventDefault();
  if(e.repeat){
    if(screen==='race'&&!popup&&key!=='KeyE')held.add(key);
    return;
  }
  if(key==='Escape'||key==='KeyP'){
    if(popup)close();else if(screen==='race')pause();else if(screen!=='home')$('back').click();return;
  }
  if(popup){
    if(key==='Enter'||key==='Space')$('dialog').querySelector('button:focus')?.click();return;
  }
  if(screen==='race'){
    held.add(key);
    if(key==='KeyE')race.useItem();
    return;
  }
  if(key==='Enter'||key==='Space'){
    const active=document.activeElement;
    if(active?.matches('button:focus-visible')&&!active.closest('[hidden]')&&!active.classList.contains('choice'))active.click();
    else $(screen==='home'?'play':'confirm').click();
  }else if(screen!=='home'){
    const columns=screen==='courses'?Number(getComputedStyle($('options')).getPropertyValue('--columns')):1;
    if(['ArrowLeft','KeyA'].includes(key))pick(selection-1);
    if(['ArrowRight','KeyD'].includes(key))pick(selection+1);
    if(['ArrowUp','KeyW'].includes(key))pick(selection-columns);
    if(['ArrowDown','KeyS'].includes(key))pick(selection+columns);
  }
}
window.addEventListener('keydown',keyAction);
window.addEventListener('keyup',e=>held.delete(e.code));
window.addEventListener('blur',()=>{held.clear();pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pointerdown',e=>{
  audio.unlock();
  if(e.pointerType==='touch'&&!touch){
    touch=true;$('game').classList.add('touch');if(race)race.touch=true;
  }
  if(e.target.closest('button')&&!e.target.closest('#touch'))audio.fx('click');
},{capture:true});
$('item').onclick=()=>race?.useItem();
const controlButtons=document.querySelectorAll('#touch button');
const fingers=new Map();
function resetControls(){
  fingers.clear();held.clear();
  for(const b of controlButtons)b.classList.remove('pressed');
}
function releaseFinger(e){
  const b=fingers.get(e.pointerId);
  if(!b)return;
  fingers.delete(e.pointerId);
  if(![...fingers.values()].includes(b)){
    held.delete(b.dataset.key);b.classList.remove('pressed');
  }
}
for(const b of controlButtons){
  b.onpointerdown=e=>{
    e.preventDefault();
    fingers.set(e.pointerId,b);
    held.add(b.dataset.key);b.classList.add('pressed');
    try{b.setPointerCapture(e.pointerId)}catch{}
  };
  b.onlostpointercapture=releaseFinger;
}
window.addEventListener('pointerup',releaseFinger,true);
window.addEventListener('pointercancel',releaseFinger,true);
function frame(t){
  const delta=Math.min(.16,Math.max(0,(t-now)/1000));now=t;
  if(!popup&&preview&&t-preview.last>40){drawDriver(selection,t*.001);preview.last=t}
  if(race&&!popup)race.frame(delta);
  if(particles.length)celebrateFrame(delta);
  requestAnimationFrame(frame);
}
show('home');requestAnimationFrame(frame);
})();


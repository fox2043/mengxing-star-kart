(() => {
'use strict';
const T=THREE, {PI, min, max, abs, sin, cos, sign}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const {group,gem,bar,ball,shadow}=toys;
const itemNames={boost:'闪电',magnet:'磁铁',shield:'护盾'};
const stats=[
  {top:35.8,accel:11.7,steer:9.7,grip:1.04},
  {top:34.5,accel:16.8,steer:10.1,grip:1},
  {top:34.8,accel:13.5,steer:11.25,grip:.76}
];
function atLane(row,x,h=0){
  const p=row.p.clone().addScaledVector(row.r,x);
  p.y+=h;return p;
}
function place(obj,row,x){
  obj.position.copy(atLane(row,x));
  obj.rotation.set(-Math.asin(row.f.y),row.yaw,0,'YXZ');
}
function makeBoard(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;return tex;
}
function boxTexture(c,w,h){
  const g=c.createLinearGradient(0,0,w,h);
  ['#ffff83','#ff8a6b','#fc57a8','#934bff','#45aaff','#4fffea'].forEach((v,i)=>g.addColorStop(i/5,v));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.strokeStyle='#fff';c.lineWidth=14;c.strokeRect(0,0,w,h);
  c.fillStyle='#fff';c.shadowColor='#342c90';c.shadowOffsetY=9;c.shadowBlur=4;
  c.textAlign='center';c.font='900 204px Arial';c.fillText('?',w/2,201);
}
function padTexture(c,w,h){
  let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffa600');g.addColorStop(.52,'#ff5122');g.addColorStop(1,'#ff9500');c.fillStyle=g;
  c.fillRect(0,0,w,h);
  c.fillStyle='#fff67e';c.fillRect(0,0,13,h);c.fillRect(w-13,0,13,h);
  for(let i=0;i<3;i++){
    c.beginPath();let y=12+i*168;
    c.moveTo(29,y+72);c.lineTo(192,y);c.lineTo(355,y+72);
    c.lineTo(355,y+144);c.lineTo(192,y+72);c.lineTo(29,y+144);c.closePath();
    c.fillStyle='#fffaca';c.fill();
  }
}
function prototypes(disposables,track){
  function own(o){disposables.push(o);return o}
  const star=new T.Group(),box=new T.Group(),pad=new T.Group(),cone=new T.Group();
  const boxGeo=own(new T.BoxGeometry(1.48,1.48,1.48));
  box.add(new T.Mesh(boxGeo,own(new T.MeshBasicMaterial({map:own(makeBoard(256,256,boxTexture))}))));
  gem(star,0xffb307,0,0,0,.78,.53,.17);
  for(let i of [-1,1])gem(star,0xffea44,0,0,i*.128,.626,.52,.21);
  let m=new T.Mesh(own(new T.PlaneGeometry(3.95,5.4)),own(new T.MeshBasicMaterial({map:own(makeBoard(384,512,padTexture)),side:T.DoubleSide})));
  m.rotation.x=-PI*.5;m.rotation.z=PI;m.position.y=.065;pad.add(m);
  bar(cone,0xe94013,0,.105,0,1.1,.21,1.1,.08);
  for(let i=0;i<4;i++){
    const radius=.49-i*.102;
    const geo=own(new T.CylinderGeometry(radius-.102,radius,.34,16));
    const part=new T.Mesh(geo,own(new T.MeshPhongMaterial({color:i%2?0xff4c14:0xfff5d4})));
    part.position.y=.37+.34*i;cone.add(part);
  }
  const rock=new T.Group();
  if(track===4){
    const core=new T.Mesh(own(new T.IcosahedronGeometry(.92,1)),own(new T.MeshBasicMaterial({color:0xff6916})));
    rock.add(core);
    const plate=own(new T.DodecahedronGeometry(.5)),basalt=own(new T.MeshPhongMaterial({color:0x51243a,flatShading:true}));
    for(let i=0;i<22;i++){
      const patch=new T.Mesh(plate,basalt);
      patch.position.setFromSphericalCoords(.805,Math.acos(1-2*(i+.5)/22),i*2.4);
      patch.lookAt(0,0,0);patch.scale.set(.84,.83,.56);
      rock.add(patch);
    }
  }
  return {box,cone,pad,star,rock};
}

// Same intervals drive the frozen surface, traction, and advance warnings.
const frostPatches=[[119,-2.75],[307,2.75],[428,-2.75],[589,2.75],[760,2.75],[900,-2.75],[1001,2.75]];
function layIce(race){
  const map=makeBoard(256,512,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,w,h);
    for(const stop of [0,.25,.5,.75,1]){
      gradient.addColorStop(stop,stop*4%2?'#abffff':'#58c6fe');
    }
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    c.lineWidth=5;c.strokeStyle='#eaffff';c.strokeRect(0,0,w,h);
    for(let i=0;i<6;i++){
      c.save();c.translate(64+128*(i%2),65+189*Math.floor(i/2));
      c.beginPath();
      for(let j=0;j<6;j++){
        c.moveTo(0,0);c.lineTo(0,33);
        c.moveTo(-10,27);c.lineTo(0,17);c.lineTo(10,27);
        c.rotate(PI/3);
      }
      c.stroke();c.restore();
    }
  });
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,opacity:.87,depthWrite:false});
  race.disposables.push(map,mat);
  for(const [d,x] of frostPatches){
    const pos=[],uv=[],index=[];
    for(let i=0;i<=48;i++){
      const row=race.course.at(d+i);
      for(let s=0;s<2;s++){
        pos.push(...atLane(row,x+(s?4.15:-4.15),.035).toArray());uv.push(s,i/24);
      }
      let a=2*i;
      if(i)index.push(a-2,a-1,a,a,a-1,a+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
    map.wrapT=T.RepeatWrapping;race.scene.add(new T.Mesh(geo,mat));race.disposables.push(geo);
  }
}
function buildMap(course){
  const points=Array.from({length:240},(_,i)=>course.at(i*course.length/240).p);
  const xx=points.map(p=>p.x),zz=points.map(p=>p.z);
  const x=(min(...xx)+max(...xx))/2,z=(min(...zz)+max(...zz))/2;
  const scale=min(294/(max(...xx)-min(...xx)),233/(max(...zz)-min(...zz)));
  const xy=p=>[180-(p.x-x)*scale,150-(p.z-z)*scale];
  const line=new Path2D();
  for(let p of points)line.lineTo(...xy(p));
  line.closePath();
  const colors=['#ff395a','#ffc51a','#03cdbc'];
  return (canvas,cars)=>{
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,360,300);
    ctx.lineJoin='round';ctx.lineWidth=27;ctx.strokeStyle='#102963ac';ctx.stroke(line);
    ctx.lineWidth=13;ctx.strokeStyle='#f8fdff';ctx.stroke(line);
    const [sx,sy]=xy(points[0]);
    for(let i=0;i<8;i++){
      ctx.fillStyle=(i+(i>>2))%2?'#193663':'#fff';
      ctx.fillRect(sx+(i%4-2)*7,sy+((i>>2)-1)*7,7,7);
    }
    for(let i=cars.length-1;i>=0;i--){
      const v=cars[i],r=i?12:18,[a,b]=xy(course.at(v.d).p);
      ctx.beginPath();ctx.arc(a,b,r,0,PI*2);
      ctx.lineWidth=8;ctx.strokeStyle='#143b71';ctx.stroke();
      ctx.lineWidth=5;ctx.strokeStyle='white';ctx.stroke();
      ctx.fillStyle=colors[v.id];ctx.fill();
      if(!i){ctx.beginPath();ctx.arc(a,b,6,0,PI*2);ctx.fillStyle='white';ctx.fill()}
    }
  };
}
class KartRace {
  constructor(options){
    Object.assign(this,options);
    this.course=makeCourse(this.track);
    this.length=this.course.length;
    this.scene=this.course.scene;
    this.cam=new T.PerspectiveCamera(56,1,.16,430);
    this.renderer.setClearColor(0x7bd1fd,1);
    this.stats=stats[this.driver];
    this.expert=this.track>=3;
    this.icy=false;this.halfWidth=7.24;
    this.cars=Array.from({length:3},(_,i)=>{
      const id=(this.driver+i)%3, kart=this.karts[id];
      this.scene.add(kart.root);
      return {id,kart,d:[-11,-5.8,-5.8][i],x:[0,-3.25,3.25][i],v:0,steer:0,boost:0,slide:0,side:0,hit:0,protect:0,done:false};
    });
    this.player=this.cars[0];
    this.map=buildMap(this.course);
    this.items=[];this.disposables=[];this.sparkles=[];
    this.addPickups();
    for(let i=0;i<42;i++){
      const obj=ball(this.scene,[0xffee51,0xff7433,0xfafdfc,0x4ddfff][i%4],0,0,0,.08,.08,.08,6);
      obj.visible=false;this.sparkles.push({obj,life:0,vel:new T.Vector3()});
    }
    this.charge=0;this.magnet=0;this.stars=0;this.nextItem=0;this.announceTime=0;
    this.item='';this.time=-3.05;this.lap=1;this.ended=false;this.lastCount=null;
    this.performanceScale=1;this.frameSamples=0;this.sampleTime=0;
    this.wind=this.$('wind').getContext('2d');
    this.noRush=matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.wind.clearRect(0,0,960,540);
    this.$('tips').hidden=false;
    this.$('raceName').textContent='第 '+(this.track+1)+' 关　'+this.name;
    this.$('notice').textContent='';this.$('countdown').textContent='';
    this.setItem('');this.resize();this.render(0);
  }
  addPickups(){
    const models=prototypes(this.disposables,this.track);
    if(this.track===3)layIce(this);
    const add=(type,d,x)=>{
      const base=group(this.scene),body=models[type].clone();
      base.add(body);
      place(base,this.course.at(d),x);
      if(type!=='pad')shadow(base,type==='cone'?1.9:2.5,1.8);
      if(type==='rock')body.position.y=1.11;
      this.items.push({type,d,x,base,body,used:-1});
    };
    const line=(d,x,n=3)=>{for(let j=0;j<n;j++)add('star',d+j*7.4,x)};
    const laneRow=d=>[-4.4,0,4.4].forEach(x=>add('box',d,x));
    const L=this.length;
    line(16,0);laneRow(52);
    add('pad',80,this.track?3.3:-3.3);
    if(this.expert){
      const zigzag=[
        [1,-1,1,0,-1,-1,1,0,1,-1],
        [1,-1,1,0,-1,1,-1,1,0,-1,1],
        [-1,1,0,-1,1,-1,0,1,1,-1,0,1,-1,1]
      ][this.track-3];
      const spacing=(L-128)/zigzag.length;
      zigzag.forEach((lane,i)=>{
        const d=106+i*spacing;
        const side=lane||((i%2)?-1:1);
        if(i%3===1)laneRow(d+9);
        else line(d,lane*3.35);
        if(this.track===4&&i%3!==2){
          add('rock',d+47,0);
        }else{
          add('cone',d+41,-side*3.4);
          if(this.track===5||i%2===0)add('cone',d+41,0);
          if(this.track===5&&i%3===1)add('cone',d+66,3.35*side);
        }
        if(i%2===0)add('pad',d+73,side*2.81);
        else line(d+74,-side*2.85,2);
      });
      return;
    }
    const lanes=[
      [0,3.6,-3.6,0,3.6,-3.6],
      [3.6,0,-3.6,0,3.6,-3.6,0],
      [3.6,-3.6,0,-3.6,0,3.6,-3.6,3.6]
    ][this.track];
    const step=(L-125)/lanes.length;
    lanes.forEach((x,i)=>{
      const d=105+step*i;
      if(i%3===1)laneRow(d+9);
      else line(d,x,i%2?4:3);
      add('cone',d+38,i%3===1?0:-x);
      if(this.track>0&&i%2===1)add('cone',d+38,i%4===1?3.8:-3.8);
      if(this.track===2&&i%2===0)add('cone',d+54,x===0?4:0);
      if(i%2===0)add('pad',d+65,x);
      else line(d+62,lanes[(i+1)%lanes.length],2);
    });
  }
  setItem(name){
    this.item=name;
    const $=this.$;
    $('itemIcon').innerHTML=name?this.icon(name):'?';
    $('itemText').textContent=name?itemNames[name]+(this.touch?'':' E'):(this.touch?'道具':'道具 E');
    $('item').classList.toggle('ready',!!name);
    $('item').setAttribute('aria-label',name?'使用'+itemNames[name]:'道具栏为空');
  }
  useItem(){
    if(!this.item||this.ended||this.time<0)return;
    if(this.item==='boost')this.burst(2.6,'闪电加速！');
    if(this.item==='shield'){
      this.player.protect=7;this.player.hit=0;this.audio.fx('shield');this.message('护盾开启！');
    }
    if(this.item==='magnet'){
      this.magnet=9;this.audio.fx('magnet');this.message('自动吸星！');
    }
    this.setItem('');
  }
  message(str,duration=1.25){
    this.$('notice').textContent=str;this.announceTime=duration;
  }
  burst(seconds,msg){
    this.player.boost=min(3.6,this.player.boost+seconds);
    this.audio.fx('boost');this.message(msg,1.04);
  }
  emit(amount,x,color){
    let v=this.player,row=this.course.at(v.d-1.04);
    for(let part of this.sparkles){
      if(part.life>0)continue;
      part.life=.23+Math.random()*.21;
      part.obj.visible=true;
      part.obj.position.copy(atLane(row,v.x+x,.24+Math.random()*.12));
      part.vel.copy(row.f).multiplyScalar(-1-Math.random()*6).addScaledVector(row.r,Math.random()*6-3);
      part.vel.y=2+Math.random()*5;
      part.obj.material=pickSpark(color,Math.random());
      if(--amount===0)break;
    }
  }
  interact(){
    const v=this.player,lap=Math.floor(v.d/this.length);
    if(lap<0)return;
    for(const o of this.items){
      if(o.used===lap)continue;
      const dz=o.d+lap*this.length-v.d;
      if(abs(dz)>(o.type==='pad'?2.8:1.46))continue;
      const width=o.type==='pad'?2.53:o.type==='cone'?1.32:o.type==='rock'?2.02:this.magnet>0&&o.type==='star'?20:1.8;
      if(abs(v.x-o.x)>width)continue;
      if(o.type==='box'&&this.item)continue;
      o.used=lap;
      if(o.type==='star'){
        this.stars++;this.audio.fx('star');this.emit(7,0,0);
        if(!(this.stars%5))this.burst(1.38,'集星加速！');
      }else if(o.type==='box'){
        const next=['boost','magnet','shield'][this.nextItem++%3];
        this.setItem(next);this.audio.fx('box');
        this.message(itemNames[next]+(this.touch?' · 点按道具使用':' · 按 E 使用'),1.55);
      }else if(o.type==='pad'){
        this.burst(1.13,'加速带！');
      }else if(v.protect>0||v.boost>0){
        this.emit(12,0,1);
      }else if(v.hit<=0){
        const rock=o.type==='rock';
        v.hit=rock?.92:.67;v.v*=rock?.40:.55;v.side=sign(v.x-o.x||1)*3;
        this.charge=0;this.audio.fx('hit');this.emit(12,0,0);this.message(rock?'撞到熔岩滚石！':'碰到锥桶！',.7);
      }
    }
  }
  step(dt){
    const v=this.player,s=this.stats,k=this.held;
    const action=(...codes)=>codes.some(code=>k.has(code));
    const brake=action('ArrowDown','KeyS'),gas=!brake&&(this.touch||action('ArrowUp','KeyW'));
    const turn=Number(action('ArrowRight','KeyD'))-Number(action('ArrowLeft','KeyA'));
    const drift=action('Space','ShiftLeft','ShiftRight')&&v.v>10&&v.hit<=0;
    this.magnet=max(this.magnet-dt,0);v.protect=max(v.protect-dt,0);v.hit=max(0,v.hit-dt);
    v.boost=max(0,v.boost-dt);this.announceTime=max(0,this.announceTime-dt);
    v.steer=lerp(v.steer,turn,1-Math.exp(-dt*(this.driver===2?14:11)));
    if(drift){
      if(turn){
        const last=this.charge;
        this.charge=min(1,this.charge+dt*1.08);
        if(last<.48&&this.charge>=.48)this.audio.fx('drift');
      }
    }else if(this.charge>0){
      if(this.charge>=.48&&!brake&&v.hit<=0)this.burst(.52+this.charge*.8,'漂移加速！');
      this.charge=0;
    }
    v.slide=lerp(v.slide,drift?turn:0,1-Math.exp(-dt*7));
    const row=this.course.at(v.d),ahead=this.course.at(v.d+4);
    const grade=this.expert?row.f.y:0;
    this.halfWidth=this.course.halfWidth(v.d);
    const local=v.d%this.length;
    this.icy=this.track===3&&!v.protect&&frostPatches.some(([d,x])=>local>=d&&local<d+48&&abs(v.x-x)<4.15);
    if(this.track===4){
      for(const o of this.items)if(o.type==='rock'){
        o.x=5.15*sin(this.time*1.59+o.d*.31);
      }
    }
    const edge=abs(v.x)>this.halfWidth-.92&&v.boost===0&&v.protect===0;
    const limit=v.boost>0?47:edge?s.top*.61:s.top-13*grade;
    const accel=(brake?-30:v.boost>0?23:!gas?-7.4:s.accel)-grade*10;
    if(v.v>limit)v.v=max(limit,v.v-(brake?35:edge?27:12)*dt);
    else v.v=clamp(v.v+accel*dt,0,limit);
    const curve=ahead.f.dot(row.r)/4;
    const cap=this.expert?5.7:4.75;
    const force=clamp(curve*v.v*v.v*.128,-cap,cap)*s.grip;
    const sideSpeed=(v.steer*s.steer*(drift?.82:1)*min(1,v.v/14)*(this.icy?.81:1)) - force*(drift?.65:1);
    v.side=lerp(v.side,sideSpeed,1-Math.exp(-dt*(this.icy?3.25:9.8)));
    v.x+=v.side*dt;
    if(abs(v.x)>this.halfWidth-.01){v.x=sign(v.x)*(this.halfWidth-.01);v.side=-sign(v.x)*1.8}
    v.d+=dt*v.v*clamp(1+curve*v.x,.88,1.13);
    this.interact();
    this.driveCPU(dt);
    if(v.d>=this.length&&this.lap===1){
      this.lap=2;this.audio.fx('lap');this.message('最后一圈！',1.75);
    }
    if(v.d>=this.length*2){
      this.ended=true;
      this.finish(this.rank(),this.time,this.stars);
    }
  }
  driveCPU(dt){
    const player=this.player;
    for(let i=1;i<3;i++){
      const a=this.cars[i],s=i===1?-1:1;
      if(a.done)continue;
      const gap=player.d-a.d;
      const base=[29.8,32.45,34.72,35.55,36.15,36.9][this.track]-(i-1)*1.22;
      const slope=this.expert?this.course.at(a.d).f.y:0;
      const pace=base+clamp(gap*.041,-2.7,2.35)+sin(a.d*.042+4*i)*1.22-13*slope;
      a.boost=max(0,a.boost-dt);
      if(Math.floor((a.d+57*i)/238)>Math.floor((a.d+57*i-a.v*dt)/238))a.boost=1.31;
      const target=pace+(a.boost>0?6.8:0);
      a.v+=clamp(target-a.v,-dt*8,dt*(10.5+i));
      let lane=s*(2.78+1.96*sin(a.d*.031+i)+.43*cos(a.d*.081));
      const bound=this.course.halfWidth(a.d)-.76;
      if(this.expert){
        const hazard=this.items.find(o=>(o.type==='cone'||o.type==='rock')&&o.used!==Math.floor(a.d/this.length)&&o.d-a.d%this.length>0&&o.d-a.d%this.length<30&&abs(lane-o.x)<2);
        if(hazard)lane=hazard.type==='rock'?s*4.9:-s*2.12;
      }
      if(abs(gap)<8&&abs(lane-player.x)<2.42)lane=clamp(player.x+(a.x>player.x?2.68:-2.68),-6,6);
      a.side=clamp((lane-a.x)*3.6,-6.2,6.2);
      a.x=clamp(a.x+a.side*dt,-bound,bound);a.steer=a.side*.09;a.d+=a.v*dt;
      if(abs(player.d-a.d)<2.7&&abs(a.x-player.x)<2.06){
        const dir=sign(a.x-player.x)||s;
        a.x=clamp(player.x+dir*2.07,-bound,bound);
        if(!player.protect&&!player.boost){
          player.side-=dir*dt*14;
          player.x=clamp(a.x-dir*2.06,.02-this.halfWidth,this.halfWidth-.02);
        }
      }
      if(a.d>=2*this.length){a.done=true;a.kart.root.visible=false}
    }
  }
  rank(){return 1+this.cars.slice(1).filter(a=>a.done||a.d>this.player.d).length}
  resize(){
    const w=innerWidth,h=innerHeight;
    const scale=min(window.devicePixelRatio||1,Math.sqrt(1780000/(w*h)))*this.performanceScale;
    this.renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    this.cam.aspect=w/h;this.cam.updateProjectionMatrix();
    this.width=w;this.height=h;
  }
  frame(delta){
    if(this.ended)return;
    this.sampleTime+=delta;this.frameSamples++;
    if(this.sampleTime>1.6){
      if(this.frameSamples/this.sampleTime<31&&this.performanceScale>.64){
        this.performanceScale-=.19;this.resize();
      }
      this.frameSamples=this.sampleTime=0;
    }
    if(this.width!==innerWidth||this.height!==innerHeight)this.resize();
    let remain=delta;
    while(remain>0&&!this.ended){
      let step=min(1/90,remain);remain-=step;
      const prev=this.time;this.time+=step;
      if(this.time>=0){
        if(prev<0){
          this.audio.mode('race',this.track);
          this.$('raceName').textContent='';this.audio.fx('go');
          step=this.time;
        }
        this.step(step);
      }
    }
    this.render(delta);
  }
  render(delta){
    const p=this.player,t=this.time,cam=this.cam;
    for(const v of this.cars){
      const row=this.course.at(v.d);
      place(v.kart.root,row,v.x);
      if(v.hit>0)v.kart.root.rotation.y+=sin(v.hit*17)*v.hit*.54;
      const near=((v.d-p.d)%this.length+this.length)%this.length;
      v.kart.root.visible=!v.done&&(near<150||near>this.length-10);
      if(v.kart.root.visible)v.kart.drive(t+v.id*.3,v.steer,v.slide,v.v,v.boost>0,v.protect>0);
    }
    const row=this.course.at(p.d);
    const tall=clamp(1.19-cam.aspect,0,.78);
    let distance=8.38+tall*3.36;
    const eye=atLane(row,p.x*.83,4.19+tall*1.34).addScaledVector(row.f,-distance);
    const aim=atLane(this.course.at(p.d+9.3),p.x*.65,1.02+tall*.07);
    cam.position.copy(eye);
    cam.lookAt(aim);
    cam.rotateZ(-p.steer*.022-p.slide*.021);
    const fov=55+tall*22+(p.boost>0?8:0);
    cam.fov=lerp(cam.fov,fov,delta?1-Math.exp(-delta*6):1);
    cam.updateProjectionMatrix();
    this.course.update(t,p.d);
    for(const o of this.items){
      const diff=(o.d-p.d+this.length*4)%this.length;
      o.base.visible=diff<149||diff>this.length-10;
      if(!o.base.visible)continue;
      const lap=Math.round((p.d-o.d)/this.length);
      if(o.used===lap&&o.type!=='pad'){o.base.visible=false;continue}
      if(o.type==='rock'){
        place(o.base,this.course.at(o.d),o.x);
        o.body.rotation.z=o.x/1.1;
      }
      if(o.type==='star'||o.type==='box'){
        o.body.position.y=1.27+sin(t*3.45+o.d)*.15;
        o.body.rotation.y=t*(o.type==='star'?2.2:1.25)+o.d*.21;
        o.body.rotation.z=o.type==='star'?.16*sin(t*4+o.d):.16;
        if(o.type==='star'&&this.magnet>0&&diff<18)o.body.position.x=(o.x-p.x)*(1-diff/18);
        else o.body.position.x=0;
      }
    }
    if(abs(p.slide)>.26&&p.v>12){
      this.emit(2,-1,this.charge>.48?0:1);this.emit(2,1,this.charge>.48?0:1);
    }
    for(const part of this.sparkles){
      if(part.life<=0)continue;
      part.life-=delta;part.obj.visible=part.life>0;
      part.obj.position.addScaledVector(part.vel,delta);
      part.vel.y-=14*delta;part.obj.scale.setScalar(max(0,part.life*.31));
    }
    this.renderer.render(this.scene,cam);
    if(!this.noRush)this.drawRush();
    this.hud();
  }
  drawRush(){
    const c=this.wind;
    c.clearRect(0,0,960,540);
    if(!this.player.boost)return;
    c.save();
    c.translate(480,225);
    c.scale(1,.57);
    const t=this.time;
    c.globalAlpha=min(1,this.player.boost*5);
    for(let i=0;i<38;i++){
      const phase=(t*2.4+i*.79)%1;
      const a=i*2.399+.016*sin(t*6+i);
      const r=305+phase*310,w=114+50*cos(i);
      c.save();c.rotate(a);
      c.fillStyle='rgba(255,255,255,'+(.37*sin(phase*PI))+')';
      c.beginPath();c.moveTo(r,0);c.lineTo(r+w,3.6);c.lineTo(r+w,-3.6);c.fill();
      c.restore();
    }
    c.restore();
  }
  hud(){
    const $=this.$,v=this.player,t=this.time,place=this.rank();
    const put=(id,text)=>{const el=$(id);if(el.textContent!==String(text))el.textContent=text};
    put('rank',place);put('suffix',['','st','nd','rd'][place]);
    put('lap','第 '+this.lap+' / 2 圈');
    put('timer',this.fmt(max(t,0)));
    put('speed',Math.round(3.6*v.v));
    const count=$('stars').querySelector('span');
    count.textContent=this.stars%5;
    const hudMeter=$('charge');
    hudMeter.style.width=Math.round(100*(this.charge||min(1,v.boost/1.5)))+'%';
    hudMeter.style.background=this.charge>.48?'#ffe02b':'linear-gradient(90deg,#1ce7fa,#a9fffc)';
    $('tips').hidden=t>4&&v.v>0;
    const cd=t<0?min(3,Math.ceil(-t)):t<.86?'GO!':'';
    if(cd!==this.lastCount){
      if(typeof cd==='number')this.audio.fx('count');
      put('countdown',cd);this.lastCount=cd;
    }
    if(!this.announceTime){
      let status='';
      if(this.icy)status='冰面侧滑 · 提前转向';
      else if(this.track===4&&this.items.some(o=>o.type==='rock'&&o.d-v.d%this.length>3&&o.d-v.d%this.length<46))status='前方滚石';
      else if(this.track===5&&this.halfWidth>6.4&&this.course.halfWidth(v.d+28)<6.4)status='前方窄桥';
      else if(v.protect>0)status='护盾 '+Math.ceil(v.protect)+' 秒';
      else if(this.magnet>0)status='磁铁 '+Math.ceil(this.magnet)+' 秒';
      else if(this.charge>=.48)status='松开漂移，加速！';
      else if(abs(v.x)>this.halfWidth-.92&&!v.boost)status='驶回赛道';
      put('notice',status);
    }
    this.map($('map'),this.cars);
    this.audio.engine(v.v/35,abs(v.slide)>.25);
  }
  dispose(){
    for(const v of this.cars){this.scene.remove(v.kart.root);v.kart.root.visible=true}
    this.course.dispose();
    for(const item of this.disposables)item.dispose();
    this.renderer.setClearColor(0,0);
  }
}
const sparkMats=[0xffd426,0xff751e,0x99ffff,0x16d6ff].map(color=>new T.MeshBasicMaterial({color}));
function pickSpark(c,t){return sparkMats[c*2+(t>.5?1:0)]}
window.KartRace=KartRace;
})();

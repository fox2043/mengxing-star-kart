// The three expert courses share the road renderer. Nearby props are stamped
// into its spatial batches and all scenery avoids the other legs of the route.
(() => {
'use strict';
window.decorateExpertCourse = function(env) {
  const {level,T,scene,at,length,rows,gap,point,delta,raise,stamp,stem,ball,Vec,mesh,texture,
         geometry,resources,up,moving,rand,pick,clear}=env;
  const {PI,sin,cos,abs,max,min}=Math, tau=PI*2, ice=level===3, lava=level===4;
  const both=[-1,1], floor=-37;
  const angle=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a);
  const invert=angle(Vec(1,0,0),PI);
  const front=p=>Vec(-sin(p.yaw),0,-cos(p.yaw));
  const face=(origin,toward)=>Math.atan2(toward.x-origin.x,toward.z-origin.z);
  const cylindrical=(p,d,a,y)=>delta(p,sin(a)*d,y,cos(a)*d);
  const along=(p,x,y,z,yaw)=>delta(p,x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw));
  const away=(a,b)=>{const n=abs(a-b);return min(n,length-n)};
  function faceted(top,bottom,sides){
    const smooth=new T.CylinderGeometry(top,bottom,1,sides);
    const angular=smooth.toNonIndexed();
    smooth.dispose();angular.computeVertexNormals();return angular;
  }
  geometry.rock=faceted(.83,1,7);
  function glow(p,w,c){stamp('small',p,w,w,w,c,0,true)}
  function joint(a,b,w,c,lit=false){
    const dv=b.clone().sub(a);
    stamp('box',a.clone().lerp(b,.5),w,dv.length()+w*.54,w,c,new T.Quaternion().setFromUnitVectors(up,dv.normalize()),lit);
  }
  // Keep a clear sightline at each overpass. Do not generate another gateway
  // if any other strip of the route passes through the same horizontal area.
  const gates=[];
  function spanOK(d){
    const row=at(d);
    if (!both.every(s=>clear(point(row,12.7*s),2.9)))return false;
    if (abs(row.f.y)>.165||abs(at(d-18).f.dot(row.r))>.52)return false;
    for(let i=0;i<rows.length;i+=3){
      const p=rows[i].p;
      if(away(i*gap,d)>32&&(row.p.x-p.x)**2+(row.p.z-p.z)**2<31**2)return false;
    }
    return true;
  }
  function gateLocations(n){
    for(let i=0;i<n;i++){
      const want=52+i*length/n;
      for(let j=0;j<22;j++){
        const d=want+(j%2?1:-1)*Math.ceil(j/2)*5;
        if(d<34||d>length-44||gates.some(g=>away(g,d)<87)||!spanOK(d))continue;
        gates.push(d);break;
      }
    }
  }
  // Reuse a single small particle field following the camera, with analytic
  // periodic motion. No dependence on render rate or accumulation over laps.
  function particles(){
    const count=ice?460:lava?230:185;
    const map=texture(32,32,c=>{
      c.fillStyle='white';c.beginPath();
      if(ice)c.arc(16,16,10,0,tau);
      else if(lava)c.ellipse(16,16,6,13,.3,0,tau);
      else c.ellipse(16,16,6.5,14,.82,0,tau);
      c.fill();
    });
    const cloud=new T.BufferGeometry(), a=new Float32Array(count*3), color=[];
    const palette=(ice?[0xe6fcff,0xffffff]:lava?[0xffcb36,0xff7a12,0xffff82]:[0xff87ad,0xffb3d4,0xffed9b]).map(n=>new T.Color(n));
    for(let i=0;i<count;i++)color.push(...pick(...palette).toArray());
    cloud.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));
    cloud.setAttribute('color',new T.Float32BufferAttribute(color,3));
    const material=new T.PointsMaterial({map,vertexColors:true,size:ice?.126:lava?.17:.195,sizeAttenuation:true,
      depthWrite:false,transparent:true,opacity:ice?.86:.91});
    const o=new T.Points(cloud,material);o.frustumCulled=false;scene.add(o);
    resources.add(material);resources.add(cloud);
    const wrap=(v,l)=>v-Math.floor(v/l+.5)*l;
    moving.push((t,d)=>{
      const p=at(d).p;
      for(let i=0;i<count;i++){
        const k=3*i,u=t*(1+i%6*.099);
        a[k]=p.x+wrap(i*31.7882-p.x+.64*sin(u+7*i)+u*.42,73);
        a[k+1]=p.y+wrap(i*37.1372-p.y+(lava?3.55:ice?-1.68:-.91)*u,19)+(lava?1.5:5.7);
        a[k+2]=p.z+wrap(i*92.4587-p.z+2.2*cos(.3*u+3*i),72);
      }
      cloud.attributes.position.needsUpdate=true;
    });
  }

  function winter(){
    geometry.peak=faceted(.037,1,8);
    geometry.shard=faceted(.76,1,6);
    geometry.shardTip=faceted(.01,1,6);
    function crystal(base,size,dir,theta,col){
      const q=angle(up,theta).multiply(angle(Vec(0,0,1),dir));
      const pos=k=>Vec(0,k*size,0).applyQuaternion(q).add(base);
      const r=.167*size;
      stamp('shard',pos(.28),r,.86*size,r,col,q);
      stamp('shardTip',pos(.848),r*.76,.29*size,r*.76,0xacf4ff,q);
      const edge=Vec(0,0,.142*size).applyQuaternion(q);
      joint(pos(.06).add(edge),pos(.709).add(edge),.024*size,0xd4ffff,true);
      glow(pos(.992),.037*size,0xdcffff);
    }
    function crystalSet(p,s,yaw){
      for(let j=-1;j<=1;j++)crystal(along(p,j*.152*s,0,0,yaw),j===0?s:s*.68,-j*.34,yaw,pick(0x16dbea,0x628aff,0x789cff,0x29baff));
      ball(p,.38*s,.12*s,.28*s,0xecfcff,true);
    }
    function pine(p,s){
      stamp('pole',raise(p,.72*s),.32*s,2.2*s,.32*s,0x5a4961);
      ball(p,s*1.12,s*.31,s,0xecfaff,true);
      for(let i=0;i<3;i++){
        const y=(2.27+1.27*i)*s,r=(2-.347*i)*s;
        stamp('cone',raise(p,y),r,2.84*s,r,i===1?0x117b89:0x194c82);
        stamp('cone',raise(p,y+.46*s),r*.973,2.77*s,r*.973,0xf0fcff);
      }
    }
    function snowman(p,yaw,size){
      const scarf=pick(0xff2e5d,0xfc5922,0xe23183);
      const pos=(x,y,z)=>along(p,x*size,y*size,z*size,yaw);
      const orb=(x,y,z,r,col)=>ball(pos(x,y,z),r*size,r*size,r*size,col);
      orb(0,1.14,0,1.31,0xffffff);orb(0,2.94,0,1.08,0xffffff);
      stamp('pole',pos(0,2.13,0),1.02*size,.32*size,1.02*size,scarf);
      stamp('box',pos(.57,1.8,1.025),.41*size,1.07*size,.177*size,scarf,yaw);
      stamp('pole',pos(0,3.7,0),.91*size,.23*size,.91*size,0xffe4eb);
      orb(0,3.76,0,.79,scarf);orb(0,4.62,0,.23,0xffffff);
      for(const side of both){
        orb(side*.395,3.1,.975,.134,0x19173c);
        orb(side*.65,2.81,.84,.154,0xff87a1);
        stem(pos(side*.82,1.52,0),pos(side*1.88,2.45,0),.08*size,0x6e3540);
        orb(side*1.91,2.5,0,.24,scarf);
      }
      stem(pos(0,2.9,.96),pos(0,2.81,1.65),.181*size,0xff7718,'cone');
      for(let i=0;i<2;i++)orb(0,.97+i*.55,1.288,.119,0x29396a);
    }
    gateLocations(5);
    for(const d of gates){
      const a=at(d);
      for(const side of both){
        const p=point(a,side*12.65);
        stamp('shard',raise(p,4.75),2.42,12.6,2.42,0x40c1ff);
        stamp('shardTip',raise(p,12.85),1.86,3.6,1.86,0xafffff);
        crystalSet(point(a,side*14.6),8.6,a.yaw+.54);
        joint(point(a,side*12,6.65),point(a,side*7.76,12.34),1.48,0x9aecff);
      }
      stamp('box',raise(a.p,12.31),24.15,1.49,2.7,0x47bffc,a.yaw);
      stamp('box',raise(a.p,13.06),25,.65,2.9,0xf6ffff,a.yaw);
      const fore=front(a);
      const pos=(x,y,z)=>point(a,x,12+y).addScaledVector(fore,z);
      joint(pos(-12,-.35,1.38),pos(12,-.35,1.38),.12,0xadfffd,true);
      for(let i=-8;i<=8;i++){
        const h=.35+rand()*1.01;
        stamp('shardTip',pos(i*1.21,-.41-h/2,0),.49,h,.49,0xadffff,invert);
      }
      // Snowflake medallion, with twelve smaller branches.
      const radial=(a,r)=>pos(r*cos(a),r*sin(a),1.68);
      stamp('orb',pos(0,0,1.31),2.12,2.12,.29,0x396ad9,a.yaw,true);
      for(let j=0;j<6;j++){
        const az=(j+.5)*PI/3;
        joint(radial(az,0),radial(az,1.84),.19,0xf7ffff,true);
        for(let side of both)joint(radial(az,.86),radial(az+side*.37,1.39),.159,0xd7ffff,true);
      }
    }
    for(let d=6,i=0;d<length;d+=8.6,i++){
      if(gates.some(n=>away(n,d)<7.5))continue;
      for(const side of both){
        const a=at(d+rand()*3),p=point(a,side*(12.65+rand()*2.29));
        if(!clear(p,2.74))continue;
        if((i+side+13)%13===3) snowman(p,face(p,at(d-15).p),1+rand()*.24);
        else if(i%4===0||rand()<.24)crystalSet(p,2.74+rand()*3.28,a.yaw+.49);
        else if(rand()<.82)pine(p,.81+rand()*.63);
        else ball(p,2.5,1.42,2,0xe9fcff,true);
      }
    }
    for(let d=17;d<length;d+=19)for(const side of both){
      const h=7+rand()*15,r=5+rand()*7,p=point(at(d),side*(24+rand()*10));
      if(!clear(p,r+.55))continue;
      const top=p.y+h;
      stamp('rock',raise(p,(floor-p.y+h)/2),r,top-floor,r,pick(0x4477c4,0x5273ca,0x3e64aa));
      stamp('rock',raise(p,h),r*.94,2.41,r*.94,0xc6f3ff);
      crystalSet(raise(p,h+1.2),.4*h,0);
    }
    for(let d=0;d<length;d+=27)for(const side of both){
      const r=18+rand()*21,h=57+rand()*42,p=point(at(d),side*(67+rand()*45));
      if(!clear(p,r+3))continue;
      stamp('peak',Vec(p.x,floor+h/2,p.z),r,h,r,pick(0x3d67b9,0x426bcd,0x7194e2));
      stamp('peak',Vec(p.x,floor+.848*h,p.z),r*.42,h*.338,r*.42,0xe7faff);
    }
  }

  function caldera(){
    const gold=0xffe657,hot=0xff621b,fire=0xff2807;
    geometry.volcano=faceted(.228,1,12);
    const basalt=()=>pick(0x623044,0x673641,0x472644,0x8a3733);
    function stack(p,r){
      const h=p.y-floor;
      if(h<1)return;
      const az=rand()*2, band=(y,h,r,c,bright=false)=>stamp('rock',raise(p,y),r,h,r,c,az,bright);
      band(-h/2,h+1.6,r,basalt());
      band(-h*.48,h*.14,r*.938,0xaf462b);
      band(-h*.429,h*.045,r*.957,0xe65b29);
      band(-h*.294,.51,r*.93,hot,true);
      band(-1.86,2.54,r*.937,0x852d2a);
      band(-1.03,.56,r*.972,0xff5413,true);
      band(-.31,.83,r*1.014,0x3b2036);
    }
    function guardian(p,yaw,s){
      const pos=(x,y,z)=>along(p,x*s,y*s,z*s,yaw);
      function block(x,y,z,w,h,d,col,g=false){
        stamp('box',pos(x,y,z),w*s,h*s,d*s,col,yaw,g);
      }
      block(0,1.61,0,2.84,3.4,2.32,0x64353a);
      block(0,.32,0,3.07,.48,2.41,0x432538);
      block(0,2.78,0,3.12,.52,2.47,0x432538);
      block(0,.97,1.21,1.26,.46,.16,0x462132);
      block(0,1.01,1.315,.97,.13,.05,0xff7664,true);
      block(0,1.73,1.36,.44,.72,.52,0xb75839);
      for(const side of both){
        block(side*.79,1.97,1.19,.98,.72,.17,0x3b1f33);
        block(side*.79,2,1.32,.73,.41,.12,gold,true);
        const q=angle(up,yaw).multiply(angle(Vec(0,0,1),side*.34));
        stamp('box',pos(side*.77,2.34,1.38),1.27*s,.29*s,.38*s,0xd06c39,q);
        stem(pos(.86*side,3.19,0),pos(side*1.61,4.38,0),.47*s,0xffc83c,'cone');
      }
      block(0,3.38,0,2.91,.23,2.35,hot,true);
      block(0,3.58,0,3.16,.23,2.43,0xb5592f);
    }
    // The summit of each volcano has a molten pool, lava channels, and
    // glowing fragments travelling on ballistic arcs.
    const vents=[];
    function volcano(p,r){
      const h=p.y-floor,az=rand()*tau;
      stamp('volcano',raise(p,-h/2),r,h,r,0x602635,az);
      stamp('pole',p,.232*r,.86,.232*r,hot,az,true);
      stamp('pole',raise(p,.48),.184*r,.17,.184*r,gold,az,true);
      for(let k=0;k<6;k++){
        const direction=az+k*tau/6,n=3+Math.floor(rand()*3);
        let prev=cylindrical(p,r*.219,direction,.34);
        for(let j=1;j<n;j++){
          const u=.062*j*j;
          const pos=cylindrical(p,r*(.235+.78*u),direction+sin(j*3+iSalt(p))*.106,-u*h);
          joint(prev,pos,r*.053,j===1?gold:hot,true);
          prev=pos;
        }
      }
      vents.push(p);
    }
    function iSalt(p){return .142*p.x+.14*p.z}
    gateLocations(5);
    for(const d of gates){
      const row=at(d), f=front(row),pos=(x,y,z=0)=>point(row,x,y).addScaledVector(f,z);
      for(let s of both){
        stack(pos(s*12.74,0),2.96);
        for(let j=0;j<5;j++){
          const size=2.72-j*.119;
          stamp('rock',pos(12.78*s,j*2.2+.975),size,2.25,size,j%2?0xa64831:0x643449);
          stamp('rock',pos(12.78*s,j*2.2+2.065),size*.945,.205,size*.945,j%2?gold:hot,0,true);
        }
        joint(pos(12.68*s,6.34),pos(7.72*s,12.27),2.28,0x873835);
        joint(pos(12.68*s,6.34,1.23),pos(7.72*s,12.27,1.23),.217,hot,true);
      }
      for(let i=-4;i<=4;i++){
        const x=2.88*i,y=12.68-.057*x*x*.13;
        stamp('box',pos(x,y),2.82,2.66,3.27,0x50243b,row.yaw);
        stamp('box',pos(x,y+.93,.11),2.93,.33,3.55,0xb74129,row.yaw);
        stamp('box',pos(x,y-.73,.12),2.9,.235,3.16,hot,row.yaw,true);
      }
      guardian(pos(0,10.07,1.37),row.yaw+PI,1.39);
    }
    // Cracked pillars rise through the sea of lava on each side of the road.
    for(let d=8,i=0;d<length;d+=10.8,i++){
      if(gates.some(g=>away(d,g)<10))continue;
      for(let s of both){
        const row=at(d),r=2.66+rand()*3.66;
        const p=point(row,(r+9.85+rand()*2.76)*s);
        if(!clear(p,r+.96))continue;
        const idol=(i+2*s+11)%7===0;
        const top=raise(p,idol?-1.3:rand()*10.5-4.9);
        stack(top,r);
        if(idol)guardian(top,face(top,at(d-17).p),1.26);
        else if(rand()<.29){
          stamp('pole',top,.57*r,.37,.57*r,hot,0,true);
          glow(raise(top,.26),.47*r,gold);
        }
        const r2=r*.46;
        const tooth=top.clone().addScaledVector(row.f,r+.6);
        if(clear(tooth,r2+1.05))stack(raise(tooth,rand()*5-4),r2);
      }
    }
    for(let d=0;d<length;d+=23)for(let s of both){
      const r=7+rand()*8,p=point(at(d),s*(24+rand()*21),5+rand()*24);
      if(!clear(p,r+1.45))continue;
      stack(p,r);
      if(rand()<.5){
        const q=raise(p,4+rand()*7);
        stack(q,.46*r);
      }else{
        // A falling ribbon of lava peeks out of polished black rock.
        const yaw=face(p,at(d-5).p);
        const start=cylindrical(p,r*.72,yaw,.36), edge=cylindrical(p,r*.976,yaw,-.05);
        const end=cylindrical(p,r*1.051,yaw,-p.y+floor);
        joint(start,edge,1.54,hot,true);joint(edge,end,1.54,hot,true);
        joint(cylindrical(edge,.71,yaw,0),cylindrical(end,.71,yaw,0),.45,gold,true);
      }
    }
    for(let d=43;d<length;d+=48){
      const a=at(d);
      for(const side of both){
        const p=point(a,(60+rand()*23)*side,22+rand()*9),r=18+rand()*14;
        if(clear(p,r+4)&&vents.every(q=>q.distanceTo(p)>86)){
          volcano(p,r);break;
        }
      }
    }
    const pieces=vents.length*14;
    if(!pieces)return;
    const g=new T.IcosahedronGeometry(1,0),m=new T.MeshBasicMaterial();
    const ejecta=new T.InstancedMesh(g,m,pieces),temp=new T.Object3D();
    for(let i=0;i<pieces;i++)ejecta.setColorAt(i,new T.Color(pick(hot,gold,fire,0xffcb45)));
    ejecta.instanceMatrix.setUsage(T.DynamicDrawUsage);ejecta.frustumCulled=false;
    scene.add(ejecta);resources.add(g);resources.add(m);resources.add(ejecta);
    moving.push(t=>{
      for(let i=0;i<pieces;i++){
        const p=vents[Math.floor(i/14)],u=(.39*t+.35137*i+4)%1;
        temp.position.copy(cylindrical(p,11*u,i*2.316,u*(1-u)*(48+9*(i%5))));
        temp.scale.setScalar(.31+.173*(i%4));temp.updateMatrix();ejecta.setMatrixAt(i,temp.matrix);
      }
      ejecta.instanceMatrix.needsUpdate=true;
    });
  }

  function cloudCity(){
    const gold=0xffae14,cream=0xfff7dc,blue=0x3075e2,pink=0xff638e;
    geometry.ring=new T.TorusGeometry(12.5,.65,8,42,PI);
    geometry.trim=new T.TorusGeometry(12.5,.155,6,42,PI);
    geometry.spire=faceted(.024,1,10);
    const star=new T.Shape();
    for(let i=0;i<10;i++){
      const az=i*PI/5,r=i%2?.535:.99;
      const x=sin(az)*r,y=cos(az)*r;
      if(i===0)star.moveTo(x,y);else star.lineTo(x,y);
    }
    star.closePath();
    geometry.star=new T.ExtrudeGeometry(star,{depth:.25,bevelSize:.05,bevelThickness:.063,bevelSegments:2}).center();
    function cloud(p,r){
      for(let j=-1;j<=1;j++){
        const size=j===0?r:r*.756;
        ball(delta(p,j*1.024*r,j===0?.16*r:-.115*r,j*.15*r),size,.685*size,size,0xfffaff);
      }
    }
    function island(p,r){
      stamp('cone',raise(p,-r*1.16),r*.89,1.99*r,r*.89,0xa3787f,invert);
      stamp('pole',raise(p,-r*.20),r*.94,.34*r,r*.94,0xd09e78);
      stamp('pole',raise(p,-r*.074),r,.22*r,r,0x6cce78);
      stamp('pole',raise(p,.022*r),r*.99,.091*r,r*.99,0xb4e764);
      for(let i=0;i<5;i++){
        const s=r*(.17+.11*rand());
        ball(cylindrical(p,r*.694,i*tau/5,-(.385+rand()*.2)*r),s,s*1.52,s,0xb57d68,true);
      }
    }
    function blossoms(p,s){
      stamp('taper',raise(p,s*1.46),s*.31,s*3.48,s*.31,0x964767);
      ball(p,1.23*s,.63*s,1.23*s,0x3ac385,true);
      const hue=pick(0xff76ad,0xff77c6,0xff6098,0xfe90cd);
      ball(raise(p,s*4.49),2.05*s,1.78*s,1.99*s,hue);
      for(let i=0;i<4;i++){
        const f=tau*i/4,u=1.46*s;
        ball(cylindrical(p,s*1.32,f,3.64*s),u,u*.883,u,i===0?0xffabcf:hue);
      }
      for(let j=0;j<6;j++)ball(cylindrical(p,1.51*s,tau*j/6,.34*s),.28*s,.25*s,.28*s,j%2?0xffee5d:0xfffbf6,true);
    }
    function turret(p,s,roof){
      function layer(shape,y,r,h,c){
        stamp(shape,raise(p,y*s),r*s,h*s,r*s,c);
      }
      layer('pole',3.85,2,8.4,cream);
      layer('pole',.58,2.26,.45,gold);
      layer('pole',1.15,2.18,.81,0xffe4b9);
      layer('pole',1.68,2.15,.34,gold);
      layer('pole',7.58,2.28,.44,0xffc330);
      layer('pole',8.06,2.34,.54,cream);
      layer('pole',8.4,2.45,.3,gold);
      layer('spire',11.27,2.48,5.62,roof);
      layer('pole',13.96,.088,1.93,gold);
      ball(raise(p,14.45*s),s*.405,s*.52,s*.405,0xffbd22,true);
      for(let k=0;k<5;k++){
        const a=(.5+2*k)*tau/10;
        const win=(y,r,w,h,c)=>stamp('box',cylindrical(p,s*r,a,s*y),s*w,s*h,.106*s,c,a);
        win(4.86,1.897,1.04,2.92,0xffba19);win(4.86,1.965,.777,2.62,0x46aaff);
        win(4.54,2.022,.77,.092,cream);
        ball(cylindrical(p,1.913*s,a,6.24*s),.44*s,.5*s,.44*s,0xffc739,true);
      }
    }
    function palace(p,r,big){
      island(p,r);
      const s=r*(big?.183:.29),c=pick(pink,blue,0x9252eb);
      turret(p,s,c);
      if(!big)return;
      const phi=rand()*tau;
      for(let i=0;i<4;i++){
        const az=phi+i*PI/2;
        turret(cylindrical(p,.653*r,az,.04*r),.67*s,c===pink?blue:pink);
        blossoms(cylindrical(p,.69*r,az+.79,.05*r),s*.46);
      }
    }
    gateLocations(6);
    for(const d of gates){
      const row=at(d),f=front(row);
      const pos=(x,y,z=0)=>point(row,x,y).addScaledVector(f,z);
      stamp('ring',pos(0,1.32),1,1,1,gold,row.yaw);
      stamp('trim',pos(0,1.32,.63),1,1,1,0xffffaf,row.yaw,true);
      for(const s of both){
        const foot=pos(s*12.52,.21);
        cloud(raise(foot,-.24),1.67);
        stamp('pole',foot,.74,2.38,.74,gold);
        stamp('pole',raise(foot,1.03),1.06,.49,1.06,cream);
        for(let j=0;j<3;j++){
          const q=angle(up,row.yaw).multiply(angle(Vec(0,0,1),-s*(.29-j*.116)));
          stamp('orb',pos(s*(3.22-j*.28),14.46-j*.82,1.3),1.89-.18*j,.585,.471,0xfffaff,q);
        }
      }
      for(let i=0;i<13;i++){
        const az=(i+1)*PI/14;
        glow(pos(12.5*cos(az),1.32+12.5*sin(az),.719),.253,i%2?0xffd6ff:0xffffaf);
      }
      stamp('star',pos(0,13.86,1.58),2.84,2.84,2.84,0xffca17,row.yaw);
      for(const s of both){
        ball(pos(.51*s,13.94,2.133),.152,.286,.152,0x44234d);
        ball(pos(.97*s,13.56,2.124),.255,.13,.158,0xfc7391);
        glow(pos(.51*s,14.054,2.277),.056,0xffffff);
      }
      ball(pos(0,13.46,2.12),.23,.18,.14,0x752547);
    }
    // Tiny garden islands define the edge rhythm. Leave open spans to see
    // the bridges and the lower half of the figure-eight through the clouds.
    for(let d=15,i=0;d<length;d+=13.93,i++){
      if(gates.some(g=>away(d,g)<9))continue;
      for(const s of both){
        const row=at(d+rand()*3);
        const r=3.22+rand()*1.91,p=point(row,s*(12.2+r),rand()*5-3.8);
        if(!clear(p,r+1.15))continue;
        if((i+s+9)%7===0)palace(p,r,false);
        else if(rand()<.65){
          island(p,r);blossoms(raise(p,.081*r),.287*r);
        }else cloud(raise(p,-2.5),2.67);
      }
    }
    const castles=[];
    for(let d=42;d<length;d+=31){
      for(const side of both){
        const row=at(d),r=9+rand()*6.23;
        const p=point(row,side*(r+26+rand()*17),rand()*13-7.5);
        if(clear(p,r+2)&&castles.every(q=>q.distanceTo(p)>54)){
          castles.push(p);palace(p,r,true);
          cloud(raise(p,-.7*r),.748*r);
        }
      }
    }
    for(let d=0;d<length;d+=18){
      for(const side of both){
        const p=point(at(d),side*(24+rand()*33),-14-rand()*8);
        if(clear(p,17))cloud(p,8+rand()*6);
      }
    }
    for(let d=0;d<length;d+=24){
      const a=at(d),p=point(a,pick(1,-1)*(22+rand()*18),17+rand()*13);
      if(!clear(p,4))continue;
      const r=.6+rand()*1.83;
      stamp('star',p,r,r,r,0xffc423,a.yaw);
      glow(raise(p,r*1.19),r*.107,0xfff8c5);
    }
  }
  if(ice)winter();else if(lava)caldera();else cloudCity();
  particles();
};
})();

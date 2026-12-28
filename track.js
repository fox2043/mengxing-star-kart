
(() => {
'use strict';
const T = THREE, {PI,sin,cos,abs,max,min} = Math, tau=PI*2;
const Vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);

// The control polygons are rounded and resampled by distance. This keeps the
// road mesh, traffic and the camera on exactly the same closed path.
function centerline(level) {
  const path = [
    [[0,0],[0,98],[81,151],[135,124],[150,24],[228,-4],[224,-86],[146,-132],[74,-88],[0,-114]],
    [[0,0],[0,98],[-78,161],[-55,241],[43,255],[94,165],[179,176],[194,95],[112,57],[159,-41],[95,-108],[0,-93]],
    [[0,0],[0,115],[82,175],[160,124],[207,200],[294,181],[305,69],[221,44],[276,-46],[202,-138],[101,-101],[110,-30],[0,-79]],
    [[0,0],[0,105],[-80,160],[-18,230],[115,164],[224,224],[270,139],[119,68],[245,-2],[275,-96],[174,-124],[112,-55],[0,-108]],
    [[0,0],[0,130],[128,225],[207,145],[75,87],[210,12],[305,126],[386,42],[290,-100],[164,-43],[136,-164],[0,-106]],
    [[0,0],[0,117],[85,166],[116,54],[168,87],[318,-104],[409,-147],[495,-76],[408,-3],[502,83],[440,166],[361,76],[316,116],[168,-101],[82,-48],[0,-112]]
  ][level].map(([x,z])=>Vec(x,0,z));
  const steps=1200;
  function resample(points) {
    const c = new T.CurvePath();
    points.forEach((p,i)=>c.add(new T.LineCurve3(p,points[(i+1)%points.length])));
    const lengths=c.getCurveLengths(), total=c.getLength();
    let j=0;
    return Array.from({length:steps},(_,i)=>{
      const d=i*total/steps;
      while(lengths[j]<d)j++;
      return c.curves[j].getPointAt((d-(lengths[j-1]||0))/c.curves[j].getLength());
    });
  }
  let ps=resample(path);
  const idx=i=>(i+steps)%steps;
  for(let pass=0;pass<4;pass++){
    const width= [39,33,31,29,25,19][level];
    const sum=Vec();
    for(let j=-width;j<=width;j++)sum.add(ps[idx(j)]);
    ps=ps.map((_,i)=>{
      const p=sum.clone().multiplyScalar(1/(width*2+1));
      sum.sub(ps[idx(i-width)]).add(ps[idx(i+width+1)]);
      return p;
    });
    ps=resample(ps);
  }
  const horizontal=ps.reduce((n,p,i)=>n+p.distanceTo(ps[idx(i+1)]),0);
  const scale=[740,850,970,1110,1250,1460][level]/horizontal;
  const origin=ps[0].clone();
  // Elevation landmarks are percentages of horizontal lap distance. Easing
  // through each crest keeps slopes continuous at the seam as well.
  const heights=[
    [[0,0],[4,0],[14,12],[29,-11],[41,8],[54,-13],[64,3],[71,-4],[83,13],[94,0],[100,0]],
    [[0,0],[4,0],[15,17],[33,-17],[43,1],[49,-6],[62,17],[79,-14],[88,3],[96,0],[100,0]],
    [[0,0],[4,0],[12,15],[28,-17],[41,9],[50,-9],[61,11],[68,2],[77,21],[90,-7],[96,0],[100,0]]
  ][level-3];
  function altitude(progress){
    const index=heights.findIndex(([d])=>d>progress);
    const [d0,y0]=heights[index-1],[d1,y1]=heights[index];
    return y0+(y1-y0)*(.5-.5*cos(PI*(progress-d0)/(d1-d0)));
  }
  ps.forEach((p,i)=>{
    const u=tau*i/steps;
    p.sub(origin).multiplyScalar(scale);
    p.y=heights?altitude(i*100/steps):[2.1,3.7,3][level]*(cos(2*u)-1)-1.25*(cos(5*u)-1);
  });
  const length=ps.reduce((n,p,i)=>n+p.distanceTo(ps[idx(i+1)]),0);
  ps=resample(ps);
  const fs=ps.map((_,i)=>ps[idx(i+2)].clone().sub(ps[idx(i-2)]).normalize());
  function at(d) {
    const u=((d%length+length)%length)*steps/length, i=Math.floor(u), k=u-i, j=idx(i+1);
    const p=ps[i].clone().lerp(ps[j],k), f=fs[i].clone().lerp(fs[j],k).normalize();
    return {p,f,r:Vec(-f.z,0,f.x).normalize(),yaw:Math.atan2(f.x,f.z)};
  }
  function halfWidth(d){
    if(level!==5)return 7.24;
    // The deck narrows gradually for the suspended sections. Physics,
    // lane markings, kerbs and parapets read the same cross-section.
    const s=(d%length+length)%length;
    for(const [lo,hi] of [[303,459],[665,787],[1068,1226],[1322,1417]]){
      if(s<lo||s>hi)continue;
      const t=min(1,(s-lo)/31,(hi-s)/31);
      return 7.24-1.97*t*t*(3-2*t);
    }
    return 7.24;
  }
  return {at,length,halfWidth};
}

window.makeCourse=function makeCourse(level){
  const {at,length,halfWidth}=centerline(level), night=level===2, fall=level===1;
  const expert=level>=3, ice=level===3, lava=level===4, cloud=level===5;
  const scene=new T.Scene(), moving=[], textures=[], resources=new Set();
  let seed=8303+level;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function pick(...items){return items[Math.floor(rand()*items.length)];}
  function texture(w,h,draw){
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    textures.push(t);return t;
  }
  function gradient(ctx,y,n,colors){
    const grad=ctx.createLinearGradient(0,y,0,n);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  }
  const haze=['#b6efff','#ffd2a2','#765fb1','#a8d8ff','#ffad7c','#ffe8d4'][level];
  scene.fog=new T.Fog(haze,night?58:62,cloud?248:night||ice?210:194);
  scene.add(new T.HemisphereLight(ice?0xc2edff:night?0xd6e7ff:0xe9f6ff,ice?0x898acc:lava?0xff6133:night?0x8a72de:fall?0xffb378:0xffd5b0,night?1.55:1.78));
  const key=new T.DirectionalLight(ice?0xd2e1ff:lava?0xffd2a8:night?0xffddff:fall?0xffe1ae:0xfff5e4,night?1.68:2.05);
  key.position.set(-32,50,15);scene.add(key);
  const fill=new T.DirectionalLight(night?0x61f9ff:0xffffff,night?1.32:.55);
  fill.position.set(20,13,-34);scene.add(fill);

  // A cylindrical painted sky with three seamless repetitions, centred on the camera.
  const sky=texture(2048,768,(ctx,w,h)=>{
    ctx.fillStyle=gradient(ctx,0,500,[
      ['#1265fa','#1197ff','#48c6ff','#99ebff','#faffff'],
      ['#724fc2','#d87bc1','#ff9988','#ffca84','#fff6c2'],
      ['#08093e','#171065','#312695','#6a57c8','#f597d7'],
      ['#04113a','#06217c','#164ed3','#4488ff','#c3faff'],
      ['#2a124b','#823159','#dc3945','#ff8144','#fff299'],
      ['#1983ff','#39a5ff','#54ceff','#aeeaff','#ffe2d9']
    ][level]);ctx.fillRect(0,0,w,h);
    function dot(x,y,r,col,ry=r){
      ctx.beginPath();ctx.ellipse(x,y,r,ry,0,0,tau);ctx.fillStyle=col;ctx.fill();
    }
    if(ice){
      for(let j=0;j<w;j++){
        const a=j*tau/w;
        const base=211+55*sin(a*3)+23*cos(a*4)+66*sin(a);
        const light=ctx.createLinearGradient(0,base-196,0,base+38);
        light.addColorStop(0,'#37fbfa00');light.addColorStop(.72,'#0dffdabf');
        light.addColorStop(.85,'#60ffeade');light.addColorStop(1,'#20fcfd00');
        ctx.fillStyle=light;ctx.globalAlpha=.62+.17*sin(a*100)+rand()*.18;
        ctx.fillRect(j,base-197,1,237);
      }
      ctx.globalAlpha=1;
    }
    if(night||ice){
      for(let i=0;i<300;i++){
        const x=rand()*w,y=rand()*460,r=rand()*1.65;
        dot(x,y,r,'#fff');
        if(i%9===0){dot(x,y,1,'#fff',6);dot(x,y,5,'#fff',1);}
      }
    }
    const sx=570,sy=ice?280:night?292:fall||lava?367:234;
    const halo=ctx.createRadialGradient(sx,sy,20,sx,sy,218);
    halo.addColorStop(0,night?'#ffdb87aa':'#fff8c7ee');halo.addColorStop(1,'#fff29a00');
    dot(sx,sy,218,halo);
    if(night){
      ctx.beginPath();ctx.arc(sx,sy,49,-.55,4,false);ctx.bezierCurveTo(sx-43,sy+8,sx+4,sy+35,sx+42,sy-26);ctx.fillStyle='#fff3ad';ctx.fill();
    }else dot(sx,sy,37,'#fffecd');
    for(let i=0;i<(ice?5:16);i++){
      const x=rand()*w, y=202+rand()*250, size=26+rand()*43;
      const cloud=gradient(ctx,y-size*1.3,y+size*.32,lava?['#b93742','#8f3448','#ff8155']:level===5?['#fffbeb','#ffdfcb','#f8bfdc']:night||ice?['#af9fef4a','#bca1ff1a']:fall?['#fff6d8','#ffc3ad','#f5a598']:['#ffffff','#ffffff','#c9edff']);
      const pieces=[[0,0,size*2,.36*size]];
      for(let j=-2;j<=2;j++){const r=(.7+rand()*.5-abs(j)*.19)*size;pieces.push([j*size*.62,-r*.49,r,r*.82]);}
      for(let off=-w;off<=w;off+=w)for(const [dx,dy,r,ry] of pieces)dot(x+dx+off,y+dy,r,cloud,ry);
    }
    if(night){
      for(let i=0;i<115;i++){
        const x=i*18,y=342+rand()*130;
        ctx.fillStyle=gradient(ctx,y,500,['#4c459b','#a585cd']);ctx.fillRect(x,y,18,160);
        ctx.fillStyle='#ffcbee';ctx.fillRect(x+3,y+3,12,2);
        for(let j=y+8;j<488;j+=8)if(rand()>.42)ctx.fillRect(x+3,j,5,3);
      }
    }else if(cloud){
      for(let i=0;i<130;i++){
        const x=rand()*w,y=460+rand()*52,r=rand()*72+21;
        for(const offset of [-w,0,w])dot(x+offset,y,2*r,gradient(ctx,y-r,y+r,['#fffbe7','#ffc9cd','#ebbadd']),r);
      }
    }else{
      for(let j=0;j<3;j++){
        ctx.fillStyle=ice?['#c7efff','#819aea','#526ac6'][j]:lava?['#ff956e','#ce6153','#8c4253'][j]:fall?['#f0a283','#dc8477','#b56872'][j]:['#8bcedf','#6cb5cc','#49a8b1'][j];
        ctx.beginPath();ctx.moveTo(0,h);
        for(let i=0;i<=w;i+=4){
          const a=tau*i/w+j;
          ctx.lineTo(i,458+j*18+sin(a*5)*24+cos(a*9)*19+sin(a*18)*7+cos(a*41)*3);
        }
        ctx.lineTo(w,h);ctx.fill();
      }
    }
  });
  sky.wrapS=T.RepeatWrapping;
  const dome=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    uniforms:{sky:{value:sky}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){ dir = position; vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=clip.xyww; }`,
    fragmentShader:`varying vec3 dir;uniform sampler2D sky;
      void main(){
        vec3 d=normalize(dir);
        gl_FragColor=texture2D(sky,vec2(atan(d.x,d.z)*.318309886+.25,.36+d.y*.87));
        #include <colorspace_fragment>
      }`
  }));
  dome.frustumCulled=false;dome.renderOrder=1000;scene.add(dome);

  function mesh(g,m,parent=scene){
    const obj=new T.Mesh(g,m);parent.add(obj);
    resources.add(g);resources.add(m);return obj;
  }
  resources.add(dome.geometry);resources.add(dome.material);
  // A flat repeat on the asphalt supplies grain, lane paint, reflected edge
  // colour and soft occlusion. Nearby geometry remains smooth across seams.
  const asphalt=texture(1024,768,(c,w,h)=>{
    c.fillStyle=['#686e87','#786574','#43436d','#5469a2','#554251','#6987ba'][level];c.fillRect(0,0,w,h);
    const tex=c.getImageData(0,0,w,h),data=tex.data;
    for(let i=0;i<data.length;i+=4){
      const x=(i/4)%w;
      const n=(rand()-.5)*14+sin(x*.14)*.64+cos(x*.061)*1.26;
      for(let j=0;j<3;j++)data[i+j]+=n;
    }
    c.putImageData(tex,0,0);
    const g=c.createLinearGradient(0,0,w,0);
    const edge=ice?'#92faffad':lava?'#ff4f16ac':cloud?'#ccefff99':'#20224766';
    g.addColorStop(0,night?'#12cbffb8':edge);g.addColorStop(.14,'#0c147300');
    g.addColorStop(.86,'#0c147300');g.addColorStop(1,night?'#ff68dbc0':edge);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle=night?'#a6eeff':'#fffdeb';
    for(const x of [24,w-34])c.fillRect(x,0,10,h);
    c.fillStyle=night?'#cccaff':'#fffdf4d0';
    for(const x of [w/3,w*2/3])c.fillRect(x-6,h*.3,12,h*.4);
  });
  asphalt.wrapT=T.RepeatWrapping;
  const intervals=Math.round(length/2.7)*2, gap=length/intervals;
  const rows=Array.from({length:intervals+1},(_,i)=>at(i*gap));
  rows.forEach((row,i)=>row.width=halfWidth(gap*i));
  const road=new T.BufferGeometry(),positions=[],uv=[],indices=[];
  function point(row,lane,y=0){
    const v=row.p.clone().addScaledVector(row.r,lane);v.y+=y;return v;
  }
  rows.forEach((row,i)=>{
    positions.push(...point(row,-row.width).toArray(),...point(row,row.width).toArray());
    uv.push(0,i/intervals*Math.round(length/10.8),1,i/intervals*Math.round(length/10.8));
    const b=i*2;if(i) indices.push(b-2,b-1,b,b,b-1,b+1);
  });
  road.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  road.setAttribute('uv',new T.Float32BufferAttribute(uv,2));road.setIndex(indices);
  mesh(road,new T.MeshBasicMaterial({map:asphalt,side:T.DoubleSide}));

  // Shared vertex-colour ribbons for banks, safety barriers and kerbs.
  const verts=[],rgb=[],faces=[],pal=new Map();
  function tint(hex){if(!pal.has(hex))pal.set(hex,new T.Color(hex).toArray());return pal.get(hex);}
  function quad(a,b,c,d,col,col2=col){
    const k=verts.length/3;
    verts.push(...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray());
    rgb.push(...tint(col),...tint(col2),...tint(col),...tint(col2));
    faces.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  for(let i=0;i<intervals;i++){
    const row=rows[i], next=rows[i+1];
    for(const s of [-1,1]){
      const side=(r,x,y)=>point(r,s*(r.width-7.24+x),y);
      const strip=(x,y,z,w,c,v)=>quad(side(row,x,y),side(row,z,w),side(next,x,y),side(next,z,w),c,v);
      const curb=night?(i%4<2?0x57faff:0xff6cef):(i%4<2?ice?0x24cdfe:cloud?0x227afa:0xff3646:0xfffdf6);
      strip(7.2,0,7.32,.08,curb);
      strip(7.32,.08,7.98,.08,curb);
      strip(7.98,.08,8.06,-.04,curb,night?0x61369d:0x945457);
      if(expert){
        const stone=ice?0xc9f2ff:cloud?0xfff8da:0x85444a;
        const trim=ice?0x558de2:cloud?0x406cc6:0x472e46;
        const seam=ice?0x95ffff:cloud?0xffc138:0xff9217;
        strip(8,-.032,9.3,-.032,stone);
        strip(9,0,9,.82,trim,stone);strip(9,.82,9.30,.82,seam);
        strip(9.3,.82,9.3,-.44,stone,trim);
        if(ice){
          strip(9.3,-.04,17,-.04,0xe6f8ff,0xa8b8f4);
          strip(17,-.04,19,-18,0x7fcaff,0x2e579f);
        }else{
          strip(9.3,-.44,9.3,-.72,seam);
          strip(9.3,-.72,8.4,-1.45,stone,trim);
          quad(side(row,8.4,-1.45),raiseFloor(row),side(next,8.4,-1.45),raiseFloor(next),trim);
        }
        continue;
      }
      const grass=[0xa1da37,0xffad35,0x6251ae][level], shade=[0x6db727,0xd36a22,0x332978][level];
      strip(8,-.035,9.18,-.035,grass,shade);
      strip(9.18,-.035,17,-.065,shade,grass);
      strip(17,-.065,21,-.57,grass,night?0x2f3181:fall?0xcf6c3a:0xf8d589);
      strip(21,-.57,26,-13,night?0x272869:fall?0xa04941:0xdbad76,0x514465);
      const rail=night?0x9471ff:fall?0xe59052:0xffffff;
      strip(9,.23,9,.7,night?0x452893:fall?0x893926:0x91a7cf,rail);
      strip(9,.7,9.22,.78,night?s>0?0xff5fe9:0x60faff:fall?0xffce7a:0xffffff);
    }
  }
  // A finish stripe curved to the same surface as the track.
  for(let a=-9;a<9;a++)for(let b=-2;b<2;b++){
    const p=at(.8*b),q=at(.8*(b+1));
    quad(point(p,.8*a,.022),point(p,.8*(a+1),.022),point(q,.8*a,.022),point(q,.8*(a+1),.022),(a+b)%2?0xffffff:0x18204a);
  }
  const strips=new T.BufferGeometry();
  strips.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  strips.setAttribute('color',new T.Float32BufferAttribute(rgb,3));strips.setIndex(faces);
  mesh(strips,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const floor=mesh(new T.PlaneGeometry(1500,1500),new T.MeshBasicMaterial({color:[0x19cfdf,0xbd6841,0x262963,0x469bde,0xff6215,0xe6d2fa][level]}));
  floor.rotation.x=-PI/2;floor.position.y=expert?-37:fall?-10:night?-12:-5.6;

  // Divide static scenery into cells so the renderer can skip turns behind
  // the player. Use one instance batch per shape in each visible cell.
  const batches=new Map(), identity=new T.Quaternion(), up=Vec(0,1,0);
  const geometry={
    box:new T.BoxGeometry(1,1,1),orb:new T.SphereGeometry(1,10,7),small:new T.SphereGeometry(1,6,4),
    pole:new T.CylinderGeometry(1,1,1,10),cone:new T.CylinderGeometry(.08,1,1,10),
    taper:new T.CylinderGeometry(.74,1,1,12),disc:new T.CircleGeometry(1,12),
    window:new T.PlaneGeometry(1,1)
  };
  function stamp(shape,pos,w,h,d,col,yaw=0,unlit=false){
    const id=shape+(unlit?'_lit':'')+':'+Math.floor(pos.x/83)+':'+Math.floor(pos.z/83);
    if(!batches.has(id))batches.set(id,{shape,unlit,matrix:[],color:[]});
    const b=batches.get(id);
    const q=typeof yaw==='number'?(yaw?new T.Quaternion().setFromAxisAngle(up,yaw):identity):yaw;
    b.matrix.push(new T.Matrix4().compose(pos,q,Vec(w,h,d)));b.color.push(new T.Color(col));
  }
  function closeBatches(){
    const lit=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial({side:T.DoubleSide});
    const leaf=new T.MeshLambertMaterial({side:T.DoubleSide});
    for(const b of batches.values()){
      const g=geometry[b.shape],m=b.unlit?bright:b.shape==='frond'?leaf:lit;
      const o=new T.InstancedMesh(g,m,b.matrix.length);resources.add(o);resources.add(g);resources.add(m);
      b.matrix.forEach((v,i)=>{o.setMatrixAt(i,v);o.setColorAt(i,b.color[i]);});
      o.computeBoundingSphere();scene.add(o);
      const radius=scene.fog.far+o.boundingSphere.radius+12;
      nearby.push(p=>o.visible=o.boundingSphere.center.distanceToSquared(p)<radius*radius);
    }
    batches.clear();
  }
  const delta=(p,x,y,z)=>Vec(p.x+x,p.y+y,p.z+z);
  const raise=(p,y)=>delta(p,0,y,0);
  function stem(a,b,r,col,shape='pole'){
    const diff=b.clone().sub(a);
    stamp(shape,a.clone().lerp(b,.5),r,diff.length(),r,col,new T.Quaternion().setFromUnitVectors(up,diff.normalize()));
  }
  function ball(p,w,h,d,col,small=false){stamp(small?'small':'orb',p,w,h,d,col);}
  const rotGround=new T.Quaternion().setFromAxisAngle(Vec(1,0,0),-PI/2);
  function shade(p,r){
    stamp('disc',raise(p,.01),r,r*.74,1,[0x67ae30,0xd27424,0x413483][level],rotGround,true);
  }
  function bush(p,r){
    shade(p,r*1.28);
    for(let i=-1;i<=1;i++){
      const k=i===0?r:r*.64;
      ball(delta(p,i*r*.73,k*.34,0),k,k*.82,k,pick(...(night?[0xde45be,0x943bd1,0x1bcead]:fall?[0xffb408,0xe9441c,0xfa7607]:[0x4ab51b,0x7ccc13,0x35be46])),true);
    }
    if(rand()<.63)for(let i=0;i<4;i++){
      const col=pick(0xffee4e,0xff4678,0xfff7ef);
      ball(delta(p,(rand()-.5)*r*1.4,r*.95,rand()*r*.96),.17,.19,.16,col,true);
    }
  }


  // A single curved frond, reused with different scales and azimuths.
  const frond=new T.BufferGeometry(),fv=[],fi=[];
  for(let i=0;i<=6;i++){
    const u=i/6,w=.24*sin(PI*u)**.6,h=.49*sin(PI*u)-.22*u;
    fv.push(-w,h-.025,u,0,h+.045,u,w,h-.025,u);
    const k=i*3;if(i)fi.push(k-3,k,k-2,k-2,k,k+1,k-2,k+1,k-1,k-1,k+1,k+2);
  }
  frond.setAttribute('position',new T.Float32BufferAttribute(fv,3));frond.setIndex(fi);frond.computeVertexNormals();
  geometry.frond=frond;
  function tree(p,s){
    shade(p,s*1.64);
    const top=delta(p,(rand()-.5)*s*1.25,(fall||night?4.2:5.15)*s,0);
    stem(p,top,.39*s,night?0x392569:0xa95322,'taper');
    if(fall||night){
      const base=night?pick(0xf335b8,0x8241ff,0x2f99fc):pick(0xff7211,0xff4115,0xffa511,0xffb812);
      for(let i=0;i<4;i++){
        const r=s*(i?1.48:2.04);
        ball(delta(top,i?s*1.24*cos(2.1*i):0,i?-.82*s:.53*s,i?s*1.22*sin(2.1*i):0),r,r*1.17,r,base);
      }
    }else{
      for(let k=0;k<9;k++){
        const d=(k%2?2.6:3.4)*s;
        stamp('frond',top,d,s*(k%2?4.8:2.8),d,k%2?0x68c917:0x39af1e,k*tau/9);
      }
      for(let k=0;k<3;k++)ball(delta(top,.4*s*cos(2.1*k),-.22*s,.4*s*sin(2.1*k)),.36*s,.42*s,.36*s,0xb65816,true);
    }
  }
  function tower(p,s,approach){
    stamp('taper',raise(p,5*s),2.4*s,10*s,2.4*s,0xfff3d0);
    if(fall){
      stamp('cone',raise(p,11.3*s),2.58*s,3.1*s,2.58*s,0xce3525);
      const blades=new T.Group();scene.add(blades);blades.position.copy(raise(p,9.6*s));
      blades.rotation.y=Math.atan2(approach.x-p.x,approach.z-p.z);
      const wheel=new T.Group();blades.add(wheel);wheel.position.z=2.44*s;
      const beam=new T.BoxGeometry(.68*s,6*s,.18*s),mat=new T.MeshLambertMaterial({color:0xffebbd});
      for(let k=0;k<4;k++){
        const a=k*PI/2,arm=mesh(beam,mat,wheel);arm.rotation.z=a;
        arm.position.set(-3.3*s*sin(a),3.3*s*cos(a),0);
      }
      mesh(new T.SphereGeometry(.6*s,10,8),new T.MeshLambertMaterial({color:0x935327}),wheel);
      moving.push(t=>wheel.rotation.z=t*.64+.6);
    }else{
      for(let i=0;i<2;i++){
        const radius=(2.47-i*.24)*s;
        stamp('pole',raise(p,(2.4+4*i)*s),radius,1.92*s,radius,0xfa3a3f);
      }
      stamp('pole',raise(p,9.7*s),2.45*s,.48*s,2.45*s,0x225b78);
      stamp('pole',raise(p,11*s),1.52*s,2.3*s,1.52*s,0xffe981,0,true);
      stamp('cone',raise(p,13*s),2.5*s,2*s,2.5*s,0xeb272c);
      ball(raise(p,14*s),.32*s,.38*s,.32*s,0x913942);
    }
  }
  function city(p,s){
    const base=pick(0x463e9e,0x533fa4,0x2e378a),h=s*6,r=2.7+rand()*3.2;
    const neon=pick(0x61eaff,0xff71ee,0xffdc6b);
    stamp('pole',raise(p,h/2-6),r,h+12,r,base);
    for(let i=0;i<=Math.ceil(h/4);i++){
      const y=h-4*i;
      if(i<3||i%2===0)stamp('pole',raise(p,y),r+.24,.45,r+.24,neon,0,true);
      if(y<1.5)break;
      for(let j=0;j<10;j++){
        const a=(j+.5)*tau/10, faceRadius=r*cos(PI/10)+.035;
        const windowColor=(j+2*i)%6===0?0x786fc9:j%2?0xffffae:0xa4efff;
        stamp('window',delta(p,sin(a)*faceRadius,y-2,cos(a)*faceRadius),1.17,1.87,1,windowColor,a,true);
      }
    }
    ball(raise(p,h+.1),r,r*1.18,r,base);
    stamp('cone',raise(p,h+1.55*r),r*.23,1.8*r,r*.23,base);
    stamp('orb',raise(p,h+2.4*r),.62,.62,.62,neon,0,true);
  }
  function cottage(row,side){
    const p=point(row,side*14.8),u=row.f.clone().setY(0).normalize(),v=row.r.clone().multiplyScalar(-side);
    const place=(x,y,z)=>raise(p,y).addScaledVector(u,x).addScaledVector(v,z);
    function block(x,y,z,w,h,d,color,lit=false){
      stamp('box',place(x,y,z),w,h,d,color,row.yaw,lit);
    }
    block(0,1.8,0,4.7,4.7,6.4,0xffcd83);
    block(.18,5.2,-.95,1,3,1,0x8b3c39);
    block(.18,6.7,-.95,1.3,.4,1.3,0xfce2a2);
    for(let i of [-1,1]){
      const roof=new T.Quaternion().setFromAxisAngle(up,row.yaw);
      roof.multiply(new T.Quaternion().setFromAxisAngle(Vec(1,0,0),.62*i));
      stamp('box',place(i*1.96,4.72,0),5.7,.57,5.18,0xb42a27,roof);
      block(i*2.02,2.34,2.4,.99,1.41,.14,0x91463a);
      block(i*2.02,2.34,2.49,.72,1.1,.15,0xfff4a3,true);
      block(i*2.02,2.34,2.58,.095,1.1,.07,0xaf4930);
      block(i*2.02,2.34,2.58,.75,.095,.07,0xaf4930);
      block(i*3,1.97,2.41,.32,4.2,.27,0x853725);
    }
    for(let k=0;k<10;k++)block(0,4.22+k*.196,0,4.68,.21,5.22-.52*k,0xffcd83);
    block(0,1.21,2.41,1.34,2.83,.34,0x91371d);
    ball(place(.37,1.35,2.62),.115,.115,.115,0xffcf2f,true);
  }
  function balloon(p,col){
    const root=new T.Group();scene.add(root);
    const body=new T.SphereGeometry(5.2,24,12);
    body.clearGroups();
    for(let j=0;j<body.index.count;j+=3){
      const u=Math.min(...[0,1,2].map(k=>body.attributes.uv.getX(body.index.getX(j+k))));
      body.addGroup(j,3,Math.round(u*24)%6<3?0:1);
    }
    // Merge contiguous bands and avoid one draw call per triangle.
    const mats=[col,0xffefbc].map(color=>new T.MeshLambertMaterial({color}));
    const byColor=[[],[]];for(const g of body.groups)byColor[g.materialIndex].push(...body.index.array.slice(g.start,g.start+3));
    body.setIndex(byColor.flat());body.clearGroups();body.addGroup(0,byColor[0].length,0);body.addGroup(byColor[0].length,byColor[1].length,1);
    const balloon=mesh(body,mats,root);balloon.scale.y=1.17;resources.delete(mats);mats.forEach(m=>resources.add(m));
    const box=mesh(new T.BoxGeometry(2,1.7,2),new T.MeshLambertMaterial({color:0xb06328}),root);
    box.position.y=-8;
    mesh(new T.CylinderGeometry(1.35,.8,2.6,10),mats[0],root).position.y=-6.2;
    root.position.copy(p);moving.push(t=>{root.position.y=p.y+sin(p.x+t*.9)*1.25;root.rotation.y=t*.14;});
  }

  function raiseFloor(row){return point(row,0,-1.45)}
  if(expert){
    function clear(p,r){
      const minDistance2=(7.24+r)**2;
      return !rows.some(row=>(p.x-row.p.x)**2+(p.z-row.p.z)**2<minDistance2);
    }
    const trim=ice?0x5ba1df:lava?0x8b3b38:0xf8f1db;
    for(let i=0;i<intervals;i+=4){
      const row=rows[i];
      for(const s of [-1,1]){
        const p=point(row,s*(row.width+1.92),.46);
        stamp('box',p,.50,1.26,.47,trim,row.yaw);
        stamp('box',raise(p,.63),.56,.18,.55,ice?0xb0ffff:lava?0xffbe32:0xffbd28,row.yaw,true);
      }
      if(!ice&&i%20===0){
        // Omit piers over, or directly adjacent to, a lower bridge.
        const p=row.p,near=rows.some(q=>q.p.y<p.y-5&&(q.p.x-p.x)**2+(q.p.z-p.z)**2<18*18);
        if(!near){
          const h=p.y+37;
          stamp('taper',raise(p,-h/2),2.65,h,2.65,trim);
          stamp('box',raise(p,-1.99),14,1.57,4.8,trim,row.yaw);
        }
      }
    }
    window.decorateExpertCourse({level,T,scene,at,length,rows,gap,point,delta,raise,stamp,stem,ball,Vec,mesh,texture,gradient,geometry,resources,up,moving,rand,pick,clear});
  }else{
  const villages=fall?[[44,1],[146,-1],[228,1],[312,-1],[450,1],[528,1],[624,-1],[730,-1],[794,1]]:[];
  for(const [d,s] of villages)cottage(at(d),s);
  for(let i=0;i<rows.length-1;i+=4)for(const s of [-1,1]){
    const p=point(rows[i],s*9.15,.45);
    stamp('box',p,.39,1.14,.38,night?0x6961c4:fall?0x9b5027:0xd0e9ff,rows[i].yaw);
    stamp('box',raise(p,.58),.42,.14,.42,night?0x69ffff:fall?0xffbd5b:0xff6366,rows[i].yaw,true);
    if(rand()<.46)bush(point(rows[i],s*(10.5+2.6*rand())),.56+rand()*.84);
    const clearing=villages.some(([d,side])=>s===side&&abs(i*gap-d)<10);
    if(i%12===0&&!clearing&&(!night||rand()>.3)&&(!(!level&&s<0&&i*gap>15&&i*gap<128))){
      tree(point(rows[i],s*(12+3*rand())),.8+rand()*.74);
    }
    if(i%16===0&&!clearing){
      const q=point(rows[i],s*20);
      if(night)city(q,1.75+rand()*4.6);
      else if(fall||s>0)ball(raise(q,-5),7+rand()*6,8+rand()*5,10,fall?0xdb7526:0x83c735);
    }
    if(night&&i%12===0){
      const lamp=point(rows[i],s*9.38);
      stem(lamp,raise(lamp,3),.16,0x342069);
      stamp('orb',raise(lamp,3),.52,.52,.52,0xffeb72,0,true);
      stamp('cone',raise(lamp,3.63),.64,.56,.64,0xb547c6);
    }
  }
  if(!night){
    for(const [d,s] of [[69,-1],[length*.41,1],[length*.78,-1]]){
      const p=point(at(d),s*15.6);
      tower(p,1.3,at(d-22).p);
      balloon(delta(p,10,22+rand()*8,18),pick(0xff463e,0xf45f95,0x27bef2));
    }
    for(let i=0;i<26;i++){
      const d=i/26*length,p=point(at(d),(i%2?1:-1)*(34+rand()*24));
      const r=12+rand()*18;
      if(!fall&&i%3===0)continue;
      ball(raise(p,-r*.42-5),r,r*(.64+rand()*.57),r,fall?pick(0xf38422,0xd7612b):pick(0x46bd67,0x55c587));
    }
  }
  }
  // Arrow signs are attached to the outside of bends, aiming back along the road.
  const arrows=[-1,1].map(s=>texture(256,128,(c,w,h)=>{
    c.fillStyle=night||ice||lava?'#34315b':fall?'#ffe344':'#fcf8ef';c.fillRect(0,0,w,h);
    c.fillStyle=night||ice?'#29f3ff':lava?'#ffce28':cloud?'#2753d6':'#fa3646';
    c.translate(w/2,h/2);c.scale(s,1);
    for(const x of [-80,0,80]){
      c.beginPath();c.moveTo(x-40,-53);c.lineTo(x+1,-53);c.lineTo(x+42,0);
      c.lineTo(x+1,53);c.lineTo(x-40,53);c.lineTo(x,0);c.fill();
    }
  }));
  const signs=arrows.map(map=>new T.MeshBasicMaterial({map}));
  const panel=new T.PlaneGeometry(3.55,1.75);
  for(let d=48;d<length-22;d+=18){
    const r=at(d),turn=at(d+12).f.dot(r.r);
    if(abs(turn)<.115)continue;
    const s=turn>0?1:-1,p=point(r,-s*(halfWidth(d)+2.56));
    const yaw=at(d-9).yaw;
    stamp('box',raise(p,1.97),3.8,1.99,.23,night?0xb56fff:0x293e69,yaw);
    stamp('box',raise(p,.72),.26,1.42,.28,0x5d6380,yaw);
    const sign=mesh(panel,signs[s>0?1:0]);
    sign.rotation.y=yaw+PI;
    sign.position.copy(raise(p,1.97)).addScaledVector(at(d-9).f,-.129);
  }
  const start=at(0),base=night?0x823dd6:0x1157cd;
  for(const s of [-1,1]){
    const p=point(start,s*8.35);
    stamp('box',raise(p,3.62),.96,7.3,1.14,base);
    stamp('box',raise(p,1.28),1.31,2.56,1.58,0xffc522);
    stamp('box',raise(p,2.36),1.36,.25,1.61,0xfff0cd);
    stamp('box',raise(p,7.28),1.14,1.99,1.32,0xffaf0d);
    ball(raise(p,8.38),.68,.68,.68,0xffdf1e);
  }
  const arch=texture(2048,256,(c,w,h)=>{
    c.fillStyle=gradient(c,0,h,['#2d9fff','#0053da','#123ebb']);c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?'#142959':'#fff';c.fillRect(i*64,j*64,64,64);c.fillRect(w-(i+1)*64,j*64,64,64);
    }
    c.font='italic 1000 162px Arial Black, sans-serif';c.textAlign='center';
    c.fillStyle='#152e96';c.fillText('STAR KART',w*.5,201,935);
    c.fillStyle='#fff';c.fillText('STAR KART',w*.5,186,935);
  });
  stamp('box',raise(start.p,7.32),16.6,2.32,.94,base);
  mesh(new T.PlaneGeometry(15.6,1.95),new T.MeshBasicMaterial({map:arch})).position.set(0,7.32,-.49);
  scene.children[scene.children.length-1].rotation.y=PI;
  const nearby=[];
  closeBatches();
  function update(t,playerDistance){
    const p=at(playerDistance).p;
    for(const check of nearby)check(p);
    for(const advance of moving)advance(t,playerDistance);
  }
  function dispose(){for(const r of resources)r.dispose();for(const t of textures)t.dispose();}
  return {scene,length,at,halfWidth,update,dispose};
};
})();


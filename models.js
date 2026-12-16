// The local forward axis of each kart is +Z. Wheel contact is at y=0.
(() => {
  const T=THREE, PI=Math.PI;
  const geom=new Map(), paint=new Map();
  function cached(key,fn){if(!geom.has(key))geom.set(key,fn());return geom.get(key)}
  function mat(c){
    if(c.isMaterial)return c;
    if(!paint.has(c))paint.set(c,new T.MeshPhongMaterial({color:c,shininess:42,specular:0x262330}));
    return paint.get(c);
  }
  function obj(parent,o,x,y,z){o.position.set(x,y,z);parent.add(o);return o}
  const group=(p,x=0,y=0,z=0)=>obj(p,new T.Group(),x,y,z);
  function shape(p,g,c,x,y,z){return obj(p,new T.Mesh(g,mat(c)),x,y,z)}
  function ball(p,c,x,y,z,a,b=a,d=a,n=16){
    const o=shape(p,cached('ball'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.65))),c,x,y,z);
    o.scale.set(a,b,d);return o;
  }
  function bar(p,c,x,y,z,w,h,d,r=.045){
    const g=cached(['box',w,h,d,r].join(),()=>{
      r=Math.min(r,w*.49,h*.49,d*.49);
      const path=new T.Shape(),a=w/2-r,b=h/2-r;
      path.moveTo(-a,-b);path.lineTo(a,-b);path.lineTo(a,b);path.lineTo(-a,b);path.closePath();
      return new T.ExtrudeGeometry(path,{depth:d-2*r,bevelEnabled:true,bevelSegments:3,bevelThickness:r,bevelSize:r}).center();
    });
    return shape(p,g,c,x,y,z);
  }
  function ring(p,c,x,y,z,r,s){
    return shape(p,cached('ring'+r+','+s,()=>new T.TorusGeometry(r,s,8,28)),c,x,y,z);
  }
  function gem(p,c,x,y,z,r,inner=.58,thick=.25,points=5){
    const g=cached(['gem',inner,thick,points].join(),()=>{
      const s=new T.Shape(),a=[];
      for(let i=0;i<points*2;i++){
        let t=i*PI/points,rad=i%2?inner:1;
        a.push(new T.Vector2(Math.sin(t)*rad,Math.cos(t)*rad));
      }
      for(let i=0;i<a.length;i++){
        const v=a[i],pv=a[(i+a.length-1)%a.length],nv=a[(i+1)%a.length];
        let start=v.clone().lerp(pv,.22),end=v.clone().lerp(nv,.22);
        if(i===0)s.moveTo(start.x,start.y);else s.lineTo(start.x,start.y);
        s.quadraticCurveTo(v.x,v.y,end.x,end.y);
      }
      s.closePath();
      return new T.ExtrudeGeometry(s,{depth:thick,curveSegments:5,bevelEnabled:true,bevelSize:.10,bevelThickness:.13,bevelSegments:4}).center();
    });
    const o=shape(p,g,c,x,y,z);o.scale.setScalar(r);return o;
  }
  const dark=0x172039,cream=0xfff8ea,white=0xffffff,gold=0xffb70a;
  const tire=new T.MeshPhongMaterial({color:0x242639,shininess:8,specular:0x10121d});
  const glass=new T.MeshPhongMaterial({color:0x009fef,specular:0xaaffff,shininess:70});
  function ear(p,c,i,cat){
    let a=group(p,i*.57,.58,0);a.rotation.z=-i*.36;a.scale.set(1.06,1.26,1.2);
    if(cat){
      a.scale.set(.9,.83,1.38);a.rotation.z=-i*.56;
      a.position.set(.626*i,.56,-.035);
    }
    let ear=cached('ear',()=>{
      const path=new T.Shape();
      path.moveTo(-.25,0);path.quadraticCurveTo(-.21,.25,-.06,.53);
      path.quadraticCurveTo(.02,.67,.09,.52);path.quadraticCurveTo(.25,.2,.25,0);
      path.lineTo(-.25,0);
      return new T.ExtrudeGeometry(path,{depth:.12,curveSegments:8,bevelThickness:.095,bevelSize:.09,bevelSegments:4}).center();
    });
    shape(a,ear,c,0,0,0);
    shape(a,ear,cat?0xb17f91:0xff9898,0,-.04,.105).scale.set(.67,.69,.55);
  }
  function head(parent,id,c){
    let p=group(parent,0,1.79,-.12);
    if(id===1){
      gem(p,c,0,0,0,1.09,.57,.46);
      ball(p,c,0,-.02,.228,.624,.588,.22,28);
    }else{
      ball(p,c,0,0,0,id===2?.956:.889,id===2?.781:.725,.71,32);
      for(let i of [-1,1]){
        ear(p,c,i,id===2);
        if(!id){
          ball(p,cream,i*.34,-.22,.344,.497,.33,.348,24).rotation.z=.24*i;
          ball(p,cream,i*.74,-.21,.22,.226,.104,.15).rotation.z=i*.35;
          ball(p,cream,i*.69,-.33,.24,.195,.086,.14).rotation.z=i*.2;
        }else{
          ball(p,c,i*.444,-.207,.234,.537,.426,.42,32);
          for(let k=0;k<3;k++){
            ball(p,0xd2dcee,i*.742,-.177-k*.058,.57,.275,.008,.009,8).rotation.z=(.17-k*.17)*i;
          }
        }
      }
      if(!id){
        ball(p,c,.08,.657,.035,.14,.244,.105).rotation.z=-.78;
        ball(p,c,-.095,.663,.12,.115,.19,.11).rotation.z=.46;
      }else{
        ring(p,0x784129,0,.321,0,.845,.065).rotation.x=PI*.5;
        bar(p,0xffa719,0,.319,-.875,.238,.16,.073,.031);
        bar(p,0x663f38,0,.319,-.917,.154,.081,.028,.012);
        let goggles=group(p,0,.586,.408);goggles.rotation.x=-.64;
        bar(goggles,gold,0,0,.113,.52,.082,.06);
        for(let i of [-1,1]){
          ball(goggles,0x08d2ba,.302*i,0,0,.318,.241,.151,24);
          ball(goggles,gold,.302*i,0,.07,.279,.214,.12,24);
          ball(goggles,glass,.302*i,0,.1,.261,.191,.114,24);
          ball(goggles,white,.302*i-.08,.07,.194,.078,.025,.015).rotation.z=.6;
        }
      }
    }
    const eyeParts=[];
    for(let i of [-1,1]){
      let eye=group(p,i*(id===1?.24:.335),.035,id===1?.403:.64);
      eye.rotation.y=i*.35;eyeParts.push(eye);
      if(id!==1)ball(eye,white,0,0,-.045,.187,.208,.08,24);
      ball(eye,0x24162c,0,0,0,.148,.182,.073,24);
      ball(eye,id===2?0xe38a27:0x994019,0,-.046,.039,.128,.126,.039);
      ball(eye,0x140f22,0,.018,.054,.111,.144,.036);
      ball(eye,white,-.044,.076,.087,.044);
      ball(eye,white,.058,-.045,.08,.021);
      if(id!==2)ball(eye,id===1?0xcd760a:0x953715,0,.239,-.049,.087,.026,.028).rotation.z=-.19*i;
      if(id!==2)ball(p,0xff8890,i*(id===1?.422:.545),-.135,id===1?.376:.65,.105,.065,.037).rotation.y=.5*i;
    }
    let z=id===1?.45:.702;
    ball(p,0x55142a,0,-.214,z,.135,.124,.031);
    ball(p,0xff6680,0,-.266,z+.023,.091,.057,.017);
    if(id!==1){
      for(let i of [-1,1])ball(p,id===2?0x93a2bb:cream,.11*i,-.118,.67,.17,.091,.108);
      ball(p,id===2?0x221f30:0x341b25,0,-.08,.768,.077,.053,.042);
    }
    return {face:p,eyeParts};
  }
  let shade;
  function shadow(p,w,d){
    if(!shade){
      let b=document.createElement('canvas');b.width=b.height=96;
      const ctx=b.getContext('2d'),gr=ctx.createRadialGradient(48,48,0,48,48,48);
      gr.addColorStop(0,'rgba(20,13,53,.85)');gr.addColorStop(.6,'rgba(19,19,45,.56)');gr.addColorStop(1,'rgba(5,8,30,0)');
      ctx.fillStyle=gr;ctx.fillRect(0,0,96,96);
      shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(b),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    }
    const m=shape(p,cached('plane',()=>new T.PlaneGeometry()),shade,0,.036,0);
    m.scale.set(w,d,1);m.rotation.x=-PI/2;return m;
  }
  function makeKart(id){
    const color=[0xf72240,0xffae00,0x03d5be][id],fur=[0xff7215,0xffd01a,0x73839f][id],accent=[0x009dec,0xff5c15,0xff4683][id];
    const root=new T.Group(),chassis=group(root),body=group(chassis),wheels=[];
    shadow(root,3.46,4.01);
    bar(body,dark,0,.32,0,1.58,.26,2.52,.12);
    bar(body,color,0,.56,-.09,1.77,.55,2.45,.22);
    ball(body,color,0,.58,.79,.815,.471,.794,28);
    ball(body,white,0,.594,.80,.34,.481,.80,28);
    bar(body,0x94b7d1,0,.354,1.484,1.44,.244,.275,.105);
    bar(body,dark,0,.38,1.619,.855,.151,.066);
    gem(body,gold,0,.83,1.48,.217).rotation.x=-.57;
    bar(body,dark,0,.93,-.542,1.14,.629,.51,.204);
    bar(body,color,0,.86,-.879,1.43,.59,.578,.22);
    bar(body,0x243259,0,.509,-1.221,1.38,.32,.258,.084);
    bar(body,0xd6eeff,0,.345,-1.289,1.6,.132,.24,.062);
    bar(body,color,0,.914,-1.283,1.98,.14,.377,.067);
    bar(body,white,0,.924,-1.285,.33,.14,.39,.045);
    gem(body,gold,0,.602,-1.374,.19);
    const flames=[];
    for(let s of [-1,1]){
      bar(body,color,.973*s,.968,-1.265,.106,.281,.419,.05);
      bar(body,0x781334,.49*s,.64,-1.32,.375,.218,.165,.081);
      bar(body,0xff4d42,.49*s,.676,-1.394,.275,.095,.057);
      ball(body,white,.49*s,.694,-1.428,.09,.022,.014);
      ring(body,0x9eb7c7,.511*s,.321,-1.429,.119,.044);
      ball(body,dark,.511*s,.321,-1.42,.117,.117,.023);
      let jet=group(body,.511*s,.321,-1.45);flames.push(jet);
      ball(jet,new T.MeshBasicMaterial({color:0x28cbff}),0,0,-.417,.112,.118,.56);
      ball(jet,new T.MeshBasicMaterial({color:0xfff588}),0,0,-.26,.128,.128,.365);
      for(let k of [-1,1]){
        const wheel=group(chassis,s*.973,.425,k*.856);
        let rotor=group(wheel);
        wheels.push({wheel,rotor,front:k>0});
        let g=cached('tire',()=>{
          let path=[[-.245,.01],[-.245,.29],[-.24,.341],[-.21,.397],[-.17,.42],[.17,.42],[.21,.397],[.24,.341],[.245,.29],[.245,.01]];
          return new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(y,x)),28);
        });
        shape(rotor,g,tire,0,0,0).rotation.z=PI*.5;
        for(let j of [-1,1])ring(rotor,0x151525,j*.105,0,0,.414,.009).rotation.y=PI*.5;
        let hub=group(rotor,.247*s,0,0);hub.rotation.y=s*PI*.5;
        ring(hub,0xe0eaff,0,0,0,.273,.024);
        ball(hub,color,0,0,.001,.26,.26,.032);
        gem(hub,gold,0,0,.042,.206);
        ball(hub,0xffefa4,0,0,.083,.069,.069,.031);
      }
    }
    let driver=group(body);
    ball(driver,fur,0,1.14,-.152,.48,.51,.399);
    ball(driver,accent,0,1.229,-.115,.557,.171,.444);
    const scarf=group(driver,.22,1.23,-.42);
    ball(scarf,accent,-.16,.006,-.273,.37,.094,.099);
    ball(scarf,accent,.103,.003,-.346,.127,.105,.107);
    ball(scarf,accent,.324,-.065,-.42,.203,.071,.588).rotation.y=-.63;
    ball(scarf,accent,.558,-.108,-.286,.149,.064,.381).rotation.y=-.99;
    ring(body,dark,0,1.093,.49,.362,.054).rotation.x=-.42;
    for(let s of [-1,1]){
      ball(driver,fur,s*.384,1.082,.172,.15,.147,.331).rotation.y=s*.21;
      ball(driver,id===0?white:fur,s*.307,1.134,.468,.168,.165,.158);
    }
    const tail=group(body,-.303,.973,-.894);
    tail.rotation.z=.72;
    if(id!==1){
      ball(tail,fur,0,.347,0,id===2?.119:.193,.43,.176);
      ball(tail,id===2?fur:cream,0,.657,0,id===2?.111:.151,.195,.14);
    }
    let {face,eyeParts}=head(driver,id,fur);
    const shield=ball(root,new T.MeshPhongMaterial({color:0x36efff,transparent:true,opacity:.26,depthWrite:false}),0,1.32,0,1.87,1.8,2.01,24);
    function drive(t,turn=0,slide=0,speed=0,boost=false,protect=false){
      face.rotation.z=.032*Math.sin(3*t+id)-turn*.111;
      face.rotation.y=turn*.28;
      face.position.y=1.825+.024*Math.sin(4*t+id);
      for(let eye of eyeParts)eye.scale.y=Math.min(1,.08+Math.abs((t+.82*id)%3.62-1.7)*13);
      tail.rotation.z=.86+.27*Math.sin(t*5);
      scarf.rotation.z=Math.sin(t*11)*.163;
      body.position.y=.009*Math.sin(t*(6+speed*.56));
      body.rotation.z=-turn*.042;chassis.rotation.y=-turn*.155-slide*.29;
      for(let w of wheels){w.rotor.rotation.x=speed*t*1.61;if(w.front)w.wheel.rotation.y=-turn*.23+slide*.4}
      for(let jet of flames){jet.visible=boost;jet.scale.z=1+.3*Math.sin(t*37)}
      shield.visible=protect;
    }
    drive(0);
    return {root,drive,body};
  }
  window.toys={makeKart,ball,gem,bar,ring,shadow,group};
})();


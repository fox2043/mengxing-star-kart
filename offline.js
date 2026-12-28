(()=>{
  'use strict';
  if(!/^https?:$/.test(location.protocol))return;
  const badge=document.getElementById('offline');
  const installed=matchMedia('(display-mode:standalone)').matches||navigator.standalone;
  const visible=installed||navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches||/iPad|iPhone/.test(navigator.userAgent);
  if(installed)document.getElementById('full').hidden=true;
  function show(text,state){
    badge.textContent=text;badge.dataset.state=state;badge.hidden=!visible;
  }
  const fail=()=>show('暂需联网 · 联网后重新打开','online');
  if(!('serviceWorker' in navigator))return fail();
  const sw=navigator.serviceWorker;
  let latest=0;
  function verify(){
    const worker=sw.controller;
    if(!worker)return;
    const id=++latest;
    const pair=new MessageChannel();
    pair.port1.onmessage=e=>{
      pair.port1.close();
      if(id===latest){
        if(e.data)show('可离线游玩','ready');
        else fail();
      }
    };
    worker.postMessage('check-offline',[pair.port2]);
  }
  show('正在准备离线资源…','loading');
  sw.addEventListener('controllerchange',verify);
  window.addEventListener('pageshow',verify);
  let timer;
  async function register(){
    clearTimeout(timer);
    timer=setTimeout(()=>{if(badge.dataset.state!=='ready')fail()},90000);
    try{
      const reg=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'});
      const worker=reg.installing;
      if(worker)worker.addEventListener('statechange',()=>{
        if(worker.state==='redundant'&&!sw.controller)fail();
      });
      await sw.ready;
      verify();
    }catch{if(sw.controller)verify();else fail()}
  }
  window.addEventListener('online',register);
  register();
})();

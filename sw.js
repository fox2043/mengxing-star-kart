'use strict';
const prefix='fox2043-mengxing-star-kart-';
const version=prefix+'2.0.0';
const files=[
  './','style.css?v=2','assets/three.min.js','models.js','worlds.js?v=2','track.js?v=2',
  'audio.js?v=2','race.js?v=2','game.js?v=2','offline.js?v=2','manifest.webmanifest',
  'assets/british.png','assets/logo.png','assets/portrait.png','assets/tracks.png',
  'assets/summit.png','assets/icon-180.png','assets/icon-192.png','assets/icon-512.png'
];
const scope=self.registration.scope;
const urls=files.map(f=>new URL(f,scope).href);
const page=new URL('index.html',scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  const path=url.origin+url.pathname;
  const key=(path===scope||path===page)?scope:url.href;
  if(!urls.includes(key))return;
  e.respondWith((async()=>{
    const cache=await caches.open(version);
    const hit=await cache.match(key);
    if(hit)return hit;
    const response=await fetch(e.request);
    if(response.ok)await cache.put(key,response.clone()).catch(()=>{});
    return response;
  })());
});
self.addEventListener('message',e=>{
  if(e.data!=='check-offline'||!e.ports[0])return;
  e.waitUntil((async()=>{
    const cache=await caches.open(version);
    const keys=new Set((await cache.keys()).map(r=>r.url));
    e.ports[0].postMessage(urls.every(url=>keys.has(url)));
  })());
});

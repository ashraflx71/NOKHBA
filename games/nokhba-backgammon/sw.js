"use strict";
const CACHE_PREFIX="nokhba-backgammon-",CACHE_NAME=CACHE_PREFIX+"v1";
const APP_SHELL=["./","./index.html","./manifest.json","../../icon-192.png","../../icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(APP_SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==self.location.origin)return;
e.respondWith((async()=>{const c=await caches.open(CACHE_NAME),hit=await c.match(r);if(hit)return hit;try{const res=await fetch(r);if(res.ok&&r.destination!=="document")await c.put(r,res.clone());return res;}catch(_){if(r.mode==="navigate")return(await c.match("./index.html"))||Response.error();return Response.error();}})());});
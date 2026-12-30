"use strict";
const CACHE_PREFIX="nokhba-backgammon-",CACHE_NAME=CACHE_PREFIX+"v1";
const APP_SHELL=["./","./index.html","./manifest.json","../../icon-192.png","../../icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(APP_SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const request=e.request;if(request.method !== "GET")return;const u=new URL(request.url);if(u.origin!==self.location.origin)return;
e.respondWith((async()=>{const c=await caches.open(CACHE_NAME),hit=await c.match(request);if(hit)return hit;try{const res=await fetch(request);if(res.ok&&request.destination!=="document")await c.put(request,res.clone());return res;}catch(_){if(request.mode==="navigate")return(await c.match("./index.html"))||Response.error();return Response.error();}})());});
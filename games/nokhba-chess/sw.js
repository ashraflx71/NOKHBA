"use strict";
const CACHE_PREFIX="nokhba-chess-";
const CACHE_NAME=CACHE_PREFIX+"v2";
const CORE=["./","./index.html","./manifest.json","./chess.js","./ai.js"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const request=event.request;
 if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
 event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
  if(response.ok&&new URL(request.url).pathname.includes("/nokhba-chess/")){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}
  return response;
 })));
});

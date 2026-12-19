var CACHE="arabic-quiz-v7";
var ASSETS=["./","./index.html","./style.css","./app.js","./q-nahw.js","./q-balagha.js","./q-adab.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png","./assets/music/theme.mp3"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(ASSETS); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
// يخدم من الكاش فورًا ويحدّث النسخة في الخلفية (stale-while-revalidate)
self.addEventListener("fetch", function(e){
  if(e.request.method!=="GET"){ return; }
  var req=e.request;
  e.respondWith(caches.match(req).then(function(hit){
    var net=fetch(req).then(function(res){
      if(res && res.status===200 && res.type!=="opaque"){
        var copy=res.clone();
        caches.open(CACHE).then(function(c){ c.put(req,copy); });
      }
      return res;
    }).catch(function(){ return hit || caches.match("./index.html"); });
    return hit || net;
  }));
});

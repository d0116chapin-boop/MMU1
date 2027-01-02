'use strict'
// Generated with a digest for each public asset. User data never enters this cache.
const hashes = {
  "index.html": "f4ffe76478988bd2f60f52bf5c3a49592114f7a311e4109b8880fa7cca06964f",
  "manifest.webmanifest": "8deb2ce06b8e5b480ae6399765a42aa1a0386ff6a4b34457c29ec54f334fef31",
  "icons/mmu-180.png": "e7a79ddccd08ce9a2801c624df1630f87e40ed1d747339c0fea9201608507efb",
  "icons/mmu-192.png": "73ef1273c99938db4f9fc9854c5643a16e7601b115faa3aaa475a072cccaf93e",
  "icons/mmu-512.png": "373ae2a4a958e5a33192e52cbfcdfacc4704fbe1ddaf5ed8f74f45bc4c008dcc"
}
const scope = self.registration.scope
const prefix = 'mmu-shell:' + encodeURIComponent(scope) + ':'
const release = prefix + 'ad9a481d35b832951f313deb'
const assets = new Map(Object.entries(hashes).map(([file, digest])=>[new URL(file,scope).href,digest]))
const home = new URL('index.html',scope).href

async function verified(url) {
  // Some static hosts redirect index.html to the directory. Read its canonical URL.
  const res = await fetch(url===home?scope:url,{cache:'no-store',credentials:'same-origin',redirect:'error'})
  if (!res.ok || res.status!==200) throw Error('Incomplete MMU release')
  const raw = await res.clone().arrayBuffer()
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
  const digest = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  if (digest!==assets.get(url)) throw Error('Mismatched MMU release')
  return res
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const entries=await Promise.all([...assets.keys()].map(async url=>[url,await verified(url)]))
  const cache=await caches.open(release)
  for (const [url,res] of entries) await cache.put(url,res)
})()))
// Browser activates the next build once previous windows close. Never force a reload.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())
    if(name.startsWith(prefix)&&name!==release)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.headers.has('range'))return
  const url=new URL(req.url)
  if(req.mode==='navigate')url.search=''
  url.hash=''
  if(url.href===new URL('inicio.html',scope).href)url.href=home
  const key=url.href===scope?home:url.href
  if(!assets.has(key))return
  event.respondWith((async()=>{
    const cache=await caches.open(release)
    const hit=await cache.match(key,{ignoreVary:true})
    if(hit)return hit
    try{
      const fresh=await verified(key)
      try{await cache.put(key,fresh.clone())}catch{}
      return fresh
    }catch{return fetch(req)}
  })())
})
self.addEventListener('message',event=>{
  if(event.data!=='mmu-check'||!event.ports[0])return
  event.waitUntil((async()=>{
    let ok=false
    try {
      const cache=await caches.open(release)
      for(const url of assets.keys()){
        if(await cache.match(url,{ignoreVary:true}))continue
        await cache.put(url,await verified(url))
      }
      ok=true
    }catch{}
    event.ports[0].postMessage({ready:ok})
  })())
})

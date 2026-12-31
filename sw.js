const hashes={"finds.webp":"ab14300ccfea43ddbe3a761b4b2cb222138f42ccabaae729107142e8cb2ce5d5","game.webmanifest":"85926ce5f684e2b17c2cf1e7624adc6873a0746e30b8e0b0ad1365d5f28cb8cd","icon-180.png":"629e683ba12735c81c6316a89ea4442cfe05f581934b29720e2546be33d3dc1f","icon-192.png":"a8282494a466418efd852c9ff609510dec085e0627bc0d1c5e9efa3503ef990b","icon-512.png":"61ae7f4375c1fc428ab5f9dd6b23be951113f25e54a94d3c74d53f3de6308a6d","index.html":"09b02fd512397717339e0e2f662447bc7948a92d0b981a3abbe6a7f42f6cb341","plants.webp":"0a72352a865a3070e98cc348d60e92cadff5b422e01d3ed22ef54e7bb4f63572","roof.webp":"93ae271e7ebf3754f9e1b2ecf9ee43a76588a1a466a0908a202665d2ec7adf83","room.webp":"9c4c7827cdf4e439e0bb14707fb5181d601efe0bcaa215bcaeeb45be4884d7c7","assets/index-Bkh-rgBI.css":"828347c955e044dfa2732004adf24eb03f6d3d2fda18cc16cbef5f434fff8218","assets/index-C-hRKTJU.js":"e0a24eb14915e51bbb961538cc0992e2f25d489fcd3f9973277c36afcbf4c5e4"},release="fe29848ecb45f4a247415114edbaee0de34307cdabbb3fe0bb5d0264e7570daa";
// The release script injects the asset hashes and release ID.
const prefix = "nila-the-seeker-";
const name = prefix + release;
const root = self.registration.scope;
async function fill() {
  const cache = await caches.open(name);
  const entries = Object.entries(hashes);
  let done = 0;
  await Promise.all(
    entries.map(async ([path, hash]) => {
      const url = new URL(path, root);
      if (!(await cache.match(url))) {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw Error(path);
        const bytes = await res.clone().arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const hex = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        if (hex !== hash) throw Error("Release mismatch " + path);
        await cache.put(url, res);
      }
      done++;
      for (const client of await self.clients.matchAll({
        includeUncontrolled: true,
      })) {
        if (client.url.startsWith(root))
          client.postMessage({ done, total: entries.length });
      }
    }),
  );
}
self.addEventListener("install", (event) => event.waitUntil(fill()));
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "check")
    event.waitUntil(
      fill().then(
        () => event.source.postMessage("ready"),
        () => event.source.postMessage("failed"),
      ),
    );
});
self.addEventListener("fetch", (event) => {
  if (!event.request.url.startsWith(root) || event.request.method !== "GET")
    return;
  const url =
    event.request.mode === "navigate" ? root + "index.html" : event.request.url;
  event.respondWith(
    caches
      .open(name)
      .then(async (cache) => (await cache.match(url)) || fetch(event.request)),
  );
});

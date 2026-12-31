const hashes={"finds.webp":"ab14300ccfea43ddbe3a761b4b2cb222138f42ccabaae729107142e8cb2ce5d5","game.webmanifest":"85926ce5f684e2b17c2cf1e7624adc6873a0746e30b8e0b0ad1365d5f28cb8cd","icon-180.png":"629e683ba12735c81c6316a89ea4442cfe05f581934b29720e2546be33d3dc1f","icon-192.png":"a8282494a466418efd852c9ff609510dec085e0627bc0d1c5e9efa3503ef990b","icon-512.png":"61ae7f4375c1fc428ab5f9dd6b23be951113f25e54a94d3c74d53f3de6308a6d","index.html":"3aed650ec33e3daf9b037f605369645a1f7b58c2d35eb67a209f8c1a34b5dfed","room.webp":"9c4c7827cdf4e439e0bb14707fb5181d601efe0bcaa215bcaeeb45be4884d7c7","assets/index-08mj93b0.js":"6a3bdae826270638f38b15c41700980ef8cec3dd099f0a2f0fed4df91b8a8367","assets/index-cHCGo47T.css":"dcb1b2201740ac90e490d40f07457ff889da7b0f2da669e1d27889cb0ca393c4"},release="b261356fb70d486826ffb7012e05a0c726fa4e463a835600de2db02b1571542a";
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

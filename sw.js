const hashes={"bunks.webp":"67f0f90f43fe5eee0f5c370409ab714a630f581bcf53145938d6eda025dec30a","cargo.webp":"200f49090b12e9d1df13abb12dab627eb5dcef5e46146233cd2ff58f08cff1a7","chart.webp":"679b25db72da0fd3dcfd49bc0f8b4e3617cab996d8a8b5e0e698edfd99d83db9","finds.webp":"ab14300ccfea43ddbe3a761b4b2cb222138f42ccabaae729107142e8cb2ce5d5","game.webmanifest":"85926ce5f684e2b17c2cf1e7624adc6873a0746e30b8e0b0ad1365d5f28cb8cd","icon-180.png":"629e683ba12735c81c6316a89ea4442cfe05f581934b29720e2546be33d3dc1f","icon-192.png":"a8282494a466418efd852c9ff609510dec085e0627bc0d1c5e9efa3503ef990b","icon-512.png":"61ae7f4375c1fc428ab5f9dd6b23be951113f25e54a94d3c74d53f3de6308a6d","index.html":"eff028ed58f8276ade960ad1bfa88850bd86bf4343d0254e91f240716d398d5e","landing.webp":"3efbec8f3cebcd92b38ec9cf099dd5afe1717a7255f6f4db76f3397edaa6b0d0","pier.webp":"bf7959f88671e5290a3e661c44a93b4a54217f210d4319f09df63d9ddd1d915a","plants.webp":"0a72352a865a3070e98cc348d60e92cadff5b422e01d3ed22ef54e7bb4f63572","roof.webp":"93ae271e7ebf3754f9e1b2ecf9ee43a76588a1a466a0908a202665d2ec7adf83","room.webp":"9c4c7827cdf4e439e0bb14707fb5181d601efe0bcaa215bcaeeb45be4884d7c7","souvenirs.webp":"1db544f9a546a1a02882cdf195dfeaef718884963e931fadd4bc68515cfe2873","table.webp":"edfd9aafc29f50f7759a8f206a19055ff7ba400662c5b13b0b9ac817d895673a","assets/index-CiJLPpjI.js":"4c09b294bbdfaf2d569a7fc6f6ff78302884b69f250b86b1d45d26b2b459d946","assets/index-DG9kAnGV.css":"2f292ea8f946d6f548388e3b8843fe9ac2fd04726263877052262c91c6b0e84c"},release="90d713e4c08486795710e038b296331d8babdeb1ebb0aa99b23c9c6574b67e19";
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

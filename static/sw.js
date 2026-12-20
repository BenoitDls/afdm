// Service worker d'afdm.
// - Rend l'application installable (écran d'accueil iPhone, ordinateur).
// - Met en cache les fichiers statiques versionnés de SvelteKit (/_app/immutable/), qui ne changent jamais.
// - Ne met jamais en cache les pages ni les données : elles contiennent des informations bancaires
//   et doivent venir du serveur. La consultation hors ligne viendra dans un jalon ultérieur.
const CACHE = 'afdm-static-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	const cacheable =
		event.request.method === 'GET' &&
		url.origin === self.location.origin &&
		(url.pathname.startsWith('/_app/immutable/') || url.pathname.startsWith('/icons/'));
	if (!cacheable) return;

	event.respondWith(
		caches.open(CACHE).then(async (cache) => {
			const cached = await cache.match(event.request);
			if (cached) return cached;
			const response = await fetch(event.request);
			if (response.ok) cache.put(event.request, response.clone());
			return response;
		})
	);
});

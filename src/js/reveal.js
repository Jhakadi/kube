// Contenu d'une page montré en une fois : il se construit invisible dans le cadre (site.js), et n'apparaît que complet, images
// comprises. D'une page à l'autre, l'ancienne reste à l'écran jusque-là (vite.config.mjs, HOLD).
import { net } from './net.js';
const QUIET = 60;     // ms sans requête ni changement : la page est complète
const LIMIT = 8000;   // serveur muet ou image bloquée : la page est montrée quand même

const body = document.body, game = location.pathname.split('/').pop() === 'play';   // le jeu a son propre écran de chargement
let box = null;   // cadre de la page, une fois en place (siteChrome)
export function pagePlaced(el) {
	box = el;
	// opacity : les images se chargent, les champs prennent le curseur et la page défile comme si elle était visible
	Object.assign(box.style, { opacity: '0', pointerEvents: 'none', minHeight: '100vh' });
}
const t0 = performance.now();
let last = t0;
const seen = new MutationObserver(() => { last = performance.now(); });
seen.observe(body, { childList: true, subtree: true, characterData: true, attributes: true });
const timer = setInterval(async () => {
	const now = performance.now();
	const full = document.querySelector('.mxmaintenance') || box && (game || !net.busy && now - last > QUIET);
	if (!full && now - t0 < LIMIT) return;
	clearInterval(timer); seen.disconnect();
	await Promise.race([images(), new Promise(r => setTimeout(r, Math.max(500, t0 + LIMIT - now)))]);
	if (box) box.style.opacity = box.style.pointerEvents = box.style.minHeight = '';
	window.kubeShown?.();   // la page d'avant s'en va dans la même image
}, 15);

// images à l'écran, fonds de la feuille de style compris (bannière, cadre, boutons)
function images() {
	const wait = [], urls = new Set();
	for (const el of body.querySelectorAll('*')) {
		const r = el.getBoundingClientRect();
		if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight) continue;
		if (el.tagName === 'IMG') wait.push(el.decode());
		for (const part of [null, '::before', '::after'])
			for (const [, u] of getComputedStyle(el, part).backgroundImage.matchAll(/url\("([^"]+)"\)/g)) urls.add(u);
	}
	for (const u of urls) { const i = new Image(); i.src = u; wait.push(i.decode()); }
	return Promise.allSettled(wait);
}

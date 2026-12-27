// Contenu d'une page montré en une fois : il se construit invisible dans le cadre (site.js) et apparaît dès que ses données sont là.
// Le reste de la page se voit et s'utilise déjà.
import { net } from './net.js';
const QUIET = 30;      // ms sans requête ni changement : la page est complète
const LIMIT = 2000;    // une réponse tarde : la page est montrée sans elle
const IMAGES = 150;    // attente des images à l'écran

const game = location.pathname.split('/').pop() === 'play';   // le jeu a son propre écran de chargement
export let shown = false;   // première page montrée
let box = null;             // ce qui est caché, une fois la page en place (siteChrome)
let done = null, t0 = 0, last = 0, timer = 0;
const seen = new MutationObserver(() => { last = performance.now(); });

function watch(root, then) {
	clearInterval(timer); seen.disconnect();
	box = null; done = then;
	t0 = last = performance.now();
	seen.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });
	timer = setInterval(check, 15);
}
async function check() {
	const now = performance.now();
	const full = document.querySelector('.mxmaintenance') || box && (game || !net.busy && now - last > QUIET);
	if (!full && (!box || now - t0 < LIMIT)) return;
	clearInterval(timer); seen.disconnect();
	const mine = done;
	await Promise.race([images(), new Promise(r => setTimeout(r, IMAGES))]);
	if (mine === done) { done = null; mine(); }   // (sinon : une autre page a été demandée)
}
// images de la page à l'écran
function images() {
	const list = [...(box || document.body).querySelectorAll('img')].filter(i => { const r = i.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
	return Promise.allSettled(list.map(i => i.decode()));
}

// première page : tout le cadre est caché
watch(document.body, () => {
	if (box) box.style.opacity = box.style.pointerEvents = box.style.minHeight = '';
	shown = true;
	window.kubeShown?.();   // la page d'avant s'en va dans la même image
});
export function pagePlaced(el) {
	box = el;
	// opacity : les images se chargent, les champs prennent le curseur et la page défile comme si elle était visible
	if (!shown) Object.assign(box.style, { opacity: '0', pointerEvents: 'none', minHeight: '100vh' });
}
// page suivante (nav.js), déjà cachée ; then : la montrer
export const pageNext = (el, then) => watch(el, then);

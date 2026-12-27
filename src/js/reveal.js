// Page montrée en une fois : barre, bannière, menu, cadre et contenu se construisent invisibles, et n'apparaissent ensemble que
// complets, images comprises, sauf ce qui tarde trop (PATIENCE, IMAGES). En attendant, la page d'avant reste à l'écran
// (vite.config.mjs, HOLD), ou le fond seul (page rechargée, navigateur sans « view transitions »).
import { net } from './net.js';
const QUIET = 60;        // ms sans requête ni changement : la page est complète
const PATIENCE = 2000;   // une réponse tarde : page montrée sans elle
const GRACE = 500;       // habillage arrivé tard : temps laissé au contenu
const SILENT = 8000;     // serveur muet
const IMAGES = 400;      // attente des images à l'écran

// copies de pages et habillage gardés dans le navigateur par les versions d'avant, plus utilisés
try { for (const k of Object.keys(localStorage)) if (k.startsWith('kube.page:') || k === 'kube.pages' || k === 'kube.chrome') localStorage.removeItem(k); } catch (e) { }

let placed = 0;   // moment où l'habillage est en place (siteChrome)
export function pagePlaced() { placed = performance.now(); }

const body = document.body, game = location.pathname.split('/').pop() === 'play';   // le jeu a son propre écran de chargement, dans le cadre
// opacity : les images se chargent, les champs prennent le curseur et la page défile comme si elle était visible
body.style.opacity = '0';
body.style.pointerEvents = 'none';
const t0 = performance.now();
let last = t0;
const seen = new MutationObserver(() => { last = performance.now(); });
seen.observe(body, { childList: true, subtree: true, characterData: true, attributes: true });
const timer = setInterval(async () => {
	const now = performance.now();
	const full = document.querySelector('.mxmaintenance') || placed && (game || !net.busy && now - last > QUIET);
	if (!full && now < (placed ? Math.max(t0 + PATIENCE, placed + GRACE) : t0 + SILENT)) return;
	clearInterval(timer); seen.disconnect();
	await Promise.race([images(), new Promise(r => setTimeout(r, IMAGES))]);
	body.style.opacity = body.style.pointerEvents = '';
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

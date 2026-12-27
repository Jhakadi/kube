// Construction du site (npm run build / yarn build) : src/ (pages, JS, CSS) -> public/, avec src/public/ (images, textures...)
// copié tel quel. Le serveur, lui, est copié dans build/ (tools/build-server.mjs, même commande).
// Chaque fichier construit porte l'empreinte de son contenu dans son nom (public/assets/jouer-3f9a1c2b.js) : le serveur peut le
// faire garder un an au navigateur, et une mise à jour change le nom, donc l'adresse.
// Le serveur Node (server/routes/site.mjs) ne sert que public/, les photos des joueurs (uploads/) et le musée (archive/).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const src = path.resolve(import.meta.dirname, 'src');
// une entrée par page : src/<nom>.html -> public/<nom>.html
const pages = Object.fromEntries(fs.readdirSync(src).filter(f => f.endsWith('.html')).map(f => [f.slice(0, -5), path.join(src, f)]));

// D'une page à l'autre, l'ancienne reste affichée (« view transition ») jusqu'à ce que la nouvelle soit complète
// (src/js/reveal.js, kubeShown), un quart de seconde au plus : pendant ce temps, on ne peut pas s'en servir.
// blocking=render : rien n'est dessiné avant l'habillage (src/js/site.js, earlyChrome), sinon on voit le fond seul.
const HOLD = {
	name: 'kube-hold',
	transformIndexHtml: { order: 'post', handler: html => ({ html: html.replace('<script type="module"', '<script type="module" blocking="render"'), tags: [
		{ tag: 'style', injectTo: 'head-prepend', children: `@view-transition { navigation: auto; }
@keyframes kube-hold { from, to { opacity: 1; } }
::view-transition-group(root) { animation: none; }
::view-transition-old(root) { animation: kube-hold .25s; mix-blend-mode: normal; }
::view-transition-new(root) { animation: none; opacity: 0; }` },
		{ tag: 'script', injectTo: 'head-prepend', children: `(() => {
	let hold = null, shown = false;
	const end = () => { hold?.skipTransition(); hold = null; };
	window.kubeShown = () => { shown = true; end(); };
	addEventListener('pagereveal', e => { hold = e.viewTransition; hold?.ready.catch(() => { }); if (shown) end(); });
})();` },
	] }) },
};

// empreinte de la construction : une page restée ouverte pendant une mise à jour se recharge au lieu de mélanger deux versions (src/js/nav.js)
const BUILD = {
	name: 'kube-build',
	transformIndexHtml: { order: 'post', handler: (html, { bundle }) => bundle && [{ tag: 'meta', injectTo: 'head', attrs: { name: 'kube-build',
		content: crypto.createHash('sha256').update(Object.keys(bundle).sort().join()).digest('hex').slice(0, 12) } }] },
};

export default defineConfig({
	plugins: [HOLD, BUILD],
	root: src,
	publicDir: path.join(src, 'public'),
	// adresses relatives : le site marche sous n'importe quel préfixe (/kube/, /, ...), sans reconstruire
	base: './',
	build: {
		outDir: path.resolve(import.meta.dirname, 'public'),
		emptyOutDir: true,
		target: 'es2022',   // await au niveau des modules (pages)
		rollupOptions: { input: pages },
	},
	logLevel: 'warn',
});

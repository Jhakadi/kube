// Construction du site (npm run build / yarn build) : src/ (pages, JS, CSS) -> public/, avec src/public/ (images, textures...)
// copié tel quel. Le serveur, lui, est copié dans build/ (tools/build-server.mjs, même commande).
// Chaque fichier construit porte l'empreinte de son contenu dans son nom (public/assets/jouer-3f9a1c2b.js) : le serveur peut le
// faire garder un an au navigateur, et une mise à jour change le nom, donc l'adresse.
// Le serveur Node (server/routes/site.mjs) ne sert que public/, les photos des joueurs (uploads/) et le musée (archive/).
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const src = path.resolve(import.meta.dirname, 'src');
// une entrée par page : src/<nom>.html -> public/<nom>.html
const pages = Object.fromEntries(fs.readdirSync(src).filter(f => f.endsWith('.html')).map(f => [f.slice(0, -5), path.join(src, f)]));

// adresses propres des pages (server/routes/site.mjs)
const CLEAN = { index: [''], jouer: ['play'], mapage: ['mapage', 'joueur'] };
const addresses = Object.keys(pages).flatMap(n => CLEAN[n] ?? [n]);

// D'une page à l'autre, l'ancienne reste affichée (« view transition ») jusqu'à ce que la nouvelle soit complète (src/js/reveal.js,
// kubeShown), 9 s au plus, puis un court fondu (réglage kube.pageFade). Une page est demandée dès le survol de son lien.
const HOLD = {
	name: 'kube-hold',
	transformIndexHtml: () => [
		{ tag: 'style', injectTo: 'head-prepend', children: `@view-transition { navigation: auto; }
@keyframes kube-hold { from, to { opacity: 1; } }
@keyframes kube-in { from { opacity: 0; } }
::view-transition-group(root) { animation: none; }
::view-transition-old(root) { animation: kube-hold 9s; mix-blend-mode: normal; }
::view-transition-new(root) { animation: none; opacity: 0; mix-blend-mode: normal; }
.kube-in::view-transition-old(root) { animation: none; }
.kube-in::view-transition-new(root) { animation: kube-in .15s ease-out; opacity: 1; }` },
		{ tag: 'script', injectTo: 'head-prepend', children: `(() => {
	let hold = null, shown = false;
	const end = () => {
		const t = hold, list = document.documentElement.classList;
		hold = null;
		if (!t) return;
		let fade = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		try { fade &&= localStorage.getItem('kube.pageFade') !== '0'; } catch (e) { }
		if (!fade) return t.skipTransition();
		list.add('kube-in');
		const over = () => list.remove('kube-in');
		t.finished.then(over, over);
	};
	window.kubeShown = () => { shown = true; end(); };
	addEventListener('pagereveal', e => { hold = e.viewTransition; hold?.ready.catch(() => { }); if (shown) end(); });
})();` },
		{ tag: 'script', attrs: { type: 'speculationrules' }, injectTo: 'head', children: JSON.stringify({
			prefetch: [{ where: { href_matches: addresses.map(pathname => ({ pathname, search: '*' })) }, eagerness: 'moderate' }],
		}) },
	],
};

export default defineConfig({
	plugins: [HOLD],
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

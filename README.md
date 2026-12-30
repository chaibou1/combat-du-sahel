# ⚔️ Combat du Sahel — Maligames

Jeu de combat **2,5D en Three.js** où les grands guerriers du Mali et les Askias
s'affrontent : Soundiata, Fakoli, Nana Triban, Soumaoro, Sonni Ali,
Askia Mohammed, Samory Touré et Momo Traoré, dans 8 arènes légendaires
(Kirina, Gao, Tata de Sikasso, Koumbi Saleh, Tombouctou, Ségou, Niani, Djenné).

> Histoire et légende se mélangent : c'est un jeu, pas un livre d'histoire.

## 🎮 Jouer

Aucune installation, aucun build : c'est du HTML/CSS/JS pur.

```bash
# n'importe quel serveur statique, par exemple :
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Ou active **GitHub Pages** sur ce dépôt (Settings → Pages → branche `main`, dossier `/`)
et le jeu sera en ligne à `https://chaibou1.github.io/combat-du-sahel/`.

### Contrôles

| Action | Tactile | Clavier | Manette |
|---|---|---|---|
| Bouger | ◀ ▶ | ← → | Stick / croix |
| Sauter | ▲ | ↑ ou Espace | A |
| Garde | 🛡 | ↓ | Gâchette / bas |
| Poing | POING | A | X |
| Pied | PIED | S | B |
| Spécial (jauge pleine) | SPÉCIAL | D | Y |
| Pause | ❚❚ | Échap | — |

Manches gagnantes : premier à **2 manches**, minuteur réglable (45/60/99 s),
3 difficultés d'IA, vibrations, sons et tambours 100 % synthétisés (WebAudio),
mode hors-ligne après la première visite (service worker).

### Coups spéciaux

- **Soundiata** — Flèche du Lion de Kirina
- **Fakoli** — Serres de l'Aigle du Komo
- **Nana Triban** — Danse des Lames d'Indigo
- **Soumaoro** — Balafon Maudit
- **Sonni Ali** — Colère du Niger
- **Askia Mohammed** — Sabre de Gao
- **Samory** — Feu du Wassoulou
- **Momo Traoré** — Lance de Sikasso

## 🏗️ Architecture

```
index.html              écrans (splash, menu, sélection, VS, combat, paramètres)
css/style.css           interface téléphone d'abord, HUD de combat
js/main.js              flux du jeu, contrôles tactiles/clavier/manette
js/engine.js            moteur de combat Three.js (2,5D, particules, IA, manches)
js/data.js              personnages, arènes, équilibrage, chargement paresseux
js/audio.js             sons et tambours synthétisés en WebAudio (zéro fichier audio)
assets-data/            sprites et arènes optimisés WebP, un module par personnage/arène
vendor/                 Three.js 0.160.0 (MIT) embarqué : le jeu marche hors-ligne
tools/build_assets.py   pipeline : détourage, découpe des poses, optimisation WebP
sw.js                   cache hors-ligne (PWA)
```

**Optimisations mobile :** assets chargés à la demande (menus légers, sprites du
combat seulement), WebP détouré, pixel ratio plafonné à 2, particules en pool,
aucune dépendance réseau après le premier chargement.

Les visuels voyagent en data-URI dans des modules JS : le dépôt reste 100 % texte
et le jeu fonctionne tel quel sur GitHub Pages, sans étape de build.

## 🛠️ Régénérer les assets

Les planches sources (personnages 8 poses + spécial, arènes, logo) vivent hors du
dépôt. Avec elles dans `../assets/` :

```bash
python3 tools/build_assets.py
```

## 📜 Licence

Code sous licence MIT (voir `LICENSE`). Three.js sous licence MIT
(`vendor/THREE-LICENSE.txt`). Les visuels (personnages, arènes, logo Maligames)
sont la propriété de **Maligames**.

Fait avec ❤️ au Mali par **Maligames**.

## Phases 1 à 7 — fiche technique 2.0 (30 décembre 2026)

1. **Stabilisation** : simulation à pas fixe 60 ticks/s (`js/core/clock.js`), machine à états, input buffer horodaté en ticks, tests de référence (`npm test`).
2. **Combat** : hitbox/hurtbox par volume (`js/combat/hitboxes.js`), frame data en frames (`moves.js`), garde/parade, hitstun/blockstun, pushback, counter-hit, punition de whiff, juggle, combos/cancels à dégâts décroissants.
3. **Animation** : clips keyframés interpolés en continu + transitions (`js/animation/`), **rig articulé 2,5D de Soundiata** : illustration découpée en 10 pièces (tête, torse, bras, avant-bras, jambes, pagne, arc) sur squelette invisible Three.js.
4. **Personnages** : identités de gameplay §6 et combos signatures (`js/combat/characters.js`).
5. **IA** : profils défensif/agressif/technique/punisseur/boss (`js/ai/brain.js`), punition des whiffs, sans lire les entrées futures.
6. **Arènes/VFX** : caméra par module (`js/render/camera.js`), pools VFX existants, audio sur événements.
7. **Optimisation** : pixel ratio adaptatif + gouverneur qualité, mode éco 30 FPS (simulation inchangée), réduction des mouvements de caméra (accessibilité), PWA hors-ligne cache v3 incluant les modules, tests de régression 15/15.

Limites : rig sur Soundiata uniquement (autres combattants en sprites GLSL), pas de test iPhone/Android réel ni profilage FPS.

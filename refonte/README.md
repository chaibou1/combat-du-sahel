# Combat du Sahel — Refonte 3D (tranche verticale)

Refonte progressive suivant l'audit technique du 29 décembre 2026 (étapes 0 à 4 de la feuille de route) :
on conserve l'identité, les données et Three.js ; on remplace les sprites par des combattants GLB
skinnés et on reconstruit le combat autour d'une simulation fixe testable. Le jeu 2,5D existant
n'est pas touché.

## Lancer

```bash
cd refonte
npm run dev          # python3 -m http.server 8765
# ouvrir http://localhost:8765 (paysage sur téléphone)
# mode debug hitboxes : http://localhost:8765/?debug=1
npm test             # tests Node déterministes
npm run validate:assets
```

Aucun build, aucun CDN : Three.js 0.160 et GLTFLoader sont embarqués dans `vendor/`,
les GLB sont des fichiers séparés chargés à la demande (pas de data-URI).

## Contenu de la tranche verticale

- **Soundiata jouable contre Soumaoro IA** à Kirina (arène 3D légère : sol, baobabs, cases en
  banco, bannières, coucher de soleil, ombres simples). Soumaoro est une variante GLB séparée
  générée dans Blender à partir du même rig, recolorée violet/noir.
- Coups : poing, pied, spécial (jauge pleine), garde (arrière ou bouton), saut, accroupi.
  Clavier (← → ↑, A/S/D, F) et boutons tactiles multitouch.
- Manches au meilleur des 3, minuteur 60 s, K.O., écran de victoire, revanche.
- Sons WebAudio synthétisés sur événements : hit, block, whiff, spécial, K.O., cloche.

## Architecture (audit §3)

La simulation ne dépend jamais du rendu. `GameLoop` accumule le temps et exécute des ticks fixes
à 60 Hz (rattrapage plafonné) ; le rendu interpole les positions entre deux ticks.

| Dossier | Rôle |
|---|---|
| `src/core` | `GameLoop` (tick fixe + interpolation), `MatchState` (rounds/timer/KO), `Simulation` (orchestration déterministe), `EventBus` |
| `src/combat` | `Fighter`, `FighterStateMachine`, `MoveDatabase`, `HitboxSystem` (1 touche par instance), `GuardSystem` |
| `src/data` | `characters.js`, `arenas.js`, `moves.js` — coups en **frames** (startup/active/recovery/dégâts/hitstun/blockstun/pushback) |
| `src/input` | `InputBuffer` horodaté en ticks, `InputManager` clavier + tactile |
| `src/physics` | `CombatPhysics` kinematic : gravité, limites d'arène, séparation |
| `src/ai` | `CombatBrain` : distance/états visibles, RNG seedé, ne lit pas les entrées futures |
| `src/animation` | `AnimationController` piloté par l'état de combat |
| `src/render` | `ThreeScene` (Kirina), `FighterView` (GLB), `CameraRig` (milieu + zoom selon écart), `VFXManager` (pool de particules) |
| `src/audio` | `AudioEngine` WebAudio sur événements |

## Budgets mobile appliqués (audit §6)

- DPR plafonné à 1,5 ; une seule lumière directionnelle avec ombres 1024 ; pas de post-processing.
- GLB ~650 Ko par combattant, 1 skin, 4 clips (idle, walk, punch, kick), validés par
  `tools/validate-glb.mjs` (clips requis, skin, poids ≤ 1,5 Mo).
- Particules en pool pré-alloué ; aucun asset en data-URI ; chargement GLB à la demande.
- À mesurer sur appareils réels avant toute promesse FPS (audit §6) : non profilé ici.

## Tests

`npm test` — 11 tests Node verts : timing en frames (startup 10 ne touche pas avant le tick 10),
hit unique par instance, garde/blockstun/chip, counter-hit, KO/manches/victoire, timer,
spécial (jauge), déterminisme (mêmes entrées + IA seedée = même snapshot sur 1 800 ticks),
GameLoop à 30/60/120 FPS de rendu, fenêtre d'InputBuffer, phases de coups.

## Limites honnêtes de cette tranche

- Le modèle 3D est le mannequin stylisé existant (primitives Blender) : pas encore le niveau
  visuel des sprites 2,5D. Clips limités à idle/walk/punch/kick ; garde, hit reaction et K.O.
  sont rendus par inclinaison/chute procédurales, en attendant les clips dédiés (audit §7 :
  dash, crouch, jump, block, hit, knockdown, get-up, win, lose).
- Pas de Vite/package de build pour l'instant (modules ES natifs + importmap) ; le pipeline
  reproductible reste à introduire sans casser la version publiée (étape 1 complète).
- Pas de PWA/service worker dans la refonte ; pas de KTX2/Draco ; textures unies.
- Non testé sur iPhone/Android réels, ni Safari iOS ; vérifié en Chromium headless (capture).

## Reste à faire (étapes 5 à 7 de l'audit)

5. Systèmes avancés : combos/cancel, projections, jongles contrôlés, IA améliorée, matrice d'équilibrage.
6. Conversion contenu : 7 autres combattants et 7 autres arènes en GLB, validation automatique.
7. Polish & release : optimisation mesurée multi-appareils, PWA, tutoriel, paramètres, publication.

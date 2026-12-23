# La tournée de Pompon

Un jeu de Noël en 3D, mignon et sans publicité, à jouer dans le navigateur. Pompon, un petit renne au nez rouge, livre ses cadeaux sur des mini-planètes enneigées pour rallumer les grands sapins.

**[Jouer maintenant](https://la-tournee-de-pompon.vercel.app)**

![Pompon porte deux cadeaux sur la planète Pain d'épices](docs/jeu.jpg)

|                                    |                               |
| ---------------------------------- | ----------------------------- |
| ![Garde-robe](docs/garde-robe.jpg) | ![Fête finale](docs/fete.jpg) |

## Le jeu

- **Six planètes**, dont une secrète à ouvrir avec 12 étoiles
- **Nuit infinie** : livre le plus de cadeaux possible, chaque livraison rallonge la nuit
- **Garde-robe** : huit tenues à débloquer avec les étoiles
- **Bonus** : le chocolat chaud rend rapide et invincible, la clochette endort les boules de neige grognonnes et attire les étoiles
- **Mode tranquille** sans chrono, pour les plus petits
- Clavier, tactile et manette ; installable, et jouable hors ligne après la première visite

| Action  | Clavier         | Téléphone      | Manette            |
| ------- | --------------- | -------------- | ------------------ |
| Avancer | Flèches ou ZQSD | Pouce à gauche | Stick gauche       |
| Sauter  | Espace          | Bouton Saut    | A (ou croix)       |
| Pause   | Échap ou P      | Bouton Pause   | Start (ou Options) |
| Son     | M               | Bouton Son     |                    |

Appuie deux fois sur saut pour un double saut. Retombe sur une boule grognonne pour la faire disparaître.

## Déployer sur Vercel

[![Déployer avec Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FClementabcd%2Fla-tournee-de-pompon)

Ou bien, depuis Vercel : **Add New → Project**, choisis ce dépôt, puis **Deploy**. Tout est déjà réglé dans `vercel.json`, et il n'y a aucune variable d'environnement à remplir.

## Développer

Il faut Node.js 22.12 ou plus récent.

```bash
npm install
npm run dev      # serveur de développement
npm run check    # format, types et tests
npm run build    # version de production dans dist/
npm run preview  # essayer la version de production
```

## Organisation

| Dossier      | Rôle                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| `src/config` | Planètes, couleurs et tenues : c'est ici qu'on ajoute du contenu          |
| `src/core`   | Règles, sauvegarde, commandes et géométrie sur la sphère                  |
| `src/game`   | Déroulement d'une partie : Pompon, cadeaux, boules, bonus, caméra         |
| `src/render` | Modèles 3D, lumières, ciel et particules                                  |
| `src/audio`  | Chants de Noël et bruitages synthétisés                                   |
| `src/ui`     | Menus et affichage en jeu                                                 |
| `tests`      | Tests des règles, de la sauvegarde, des musiques et du placement du décor |

Tous les modèles 3D, la musique et les bruitages sont générés par le code. La progression reste dans le navigateur du joueur : aucune donnée n'est envoyée.

## Crédits

[Three.js](https://threejs.org) (licence MIT) et la police [Grandstander](https://github.com/Etcetera-Type-Co/Grandstander) (SIL Open Font License). Les chants de Noël sont traditionnels et dans le domaine public.

# BINKSY SHAPE

Web studio for parametric logo construction grids, planar Shape Builder sculpting, Google Fonts typographic lockups, and production vector/raster exports.

## Highlights

- **11 Grid Families (36 customizable presets)**: Square & Modular, Isometric & Axonometric, Triangular & Diamond, Hexagonal, Golden Ratio & Fibonacci, Sacred & Modular Circles, Polar & Radial, Monogram & Lettering, Emblems & Shields, Iconic & Pixel, and Free Construction.
- **Real Planar Shape Builder**: Exact segment and circular-arc intersection subdivision (DCEL half-edge graph) with drag-to-merge, `Alt` to subtract, Live Paint Bucket, Live Symmetry (mirror/quad/radial), magnetic construction primitives (circle, 2-point tangent circle, line, rectangle, polygon), and dynamic corner rounding.
- **Linked Lockup & Typography Studio**: Live-synced Brand Name & Baseline using the full Google Fonts catalog, 4 placements, 6 ratio presets (`1:1`, `1:1.618`, `3:2`, `2:1`, `4:3`, `16:9`), and free mouse drag with smart axis snapping.
- **Local Project Manager & Exploration**: Automatic browser persistence, 1-click project duplication, up to 12 pinned variant snapshots per project, sketch underlay import, and `.binksyshape.json` import/export.
- **Production Exports**: Clean SVG (editable text or vectorized outlines via `opentype.js`), transparent or filled PNG (up to 4K), JPEG, and Portfolio Construction Sheet.
- **Editorial Hero & Arcade Audio**: Custom outstretched concrete statue hand paired with a live Three.js 3D symmetrical geometric `S` logo and a toggleable Web Audio retro arcade synth.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

### Lockup · compositions

Dans Lockup → Mise en page, choisir l’orientation puis une miniature.
Original réutilise les ratios historiques. Les cinq autres suggestions tiennent
compte du dessin visible et de la typographie au moment du clic. Le choix
réactive les proportions et remet les décalages à zéro, en conservant
le cadre et le zoom de composition. Annuler restaure la version précédente.
Les ratios restent éditables et sont enregistrés avec la variante.
Les champs X/Y sous le canevas modifient les décalages en unités du cadre.
Alt suspend le magnétisme. Le repère orange signale le dépassement de la
marge de 40 unités, calculée sur la hauteur des capitales.

Interface JSON dans le navigateur, panneau Mise en page ouvert :

- `window.binksyCompositions.list()` renvoie `{preset, aspect, ink, current, options}`.
  Chaque option contient un identifiant et ses ratios. Sans symbole, ink vaut null.
- `window.binksyCompositions.apply({"id":"airy"})` applique à la variante active
  le même changement que la miniature. Champ id obligatoire, chaîne parmi
  classic, balanced, icon, type, compact, airy. Réponse `{"ok":true,"id":"airy"}`
  ou `{"ok":false,"error":"unknown_balance"}`. Relire après le rendu React.

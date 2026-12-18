import type { GridFamilyId, Language } from '@/types/project';

export interface Translations {
  brandTag: string;
  nav: {
    presets: string;
    workflow: string;
    projects: string;
    openStudio: string;
    backHome: string;
  };
  landing: {
    eyebrow: string;
    headlineStart: string;
    headlineAccent: string;
    subtext: string;
    primaryCta: string;
    secondaryCta: string;
    familiesTitle: string;
    familiesSubtitle: string;
    openPreset: string;
    workflowTitle: string;
    workflowSteps: Array<{ title: string; body: string }>;
    featuresTitle: string;
    features: Array<{ title: string; body: string; tag: string }>;
    recentTitle: string;
    recentEmpty: string;
    recentOpen: string;
    recentDuplicate: string;
    footerCopy: string;
  };
  families: Record<GridFamilyId, { label: string; short: string }>;
  studio: {
    modeSymbol: string;
    modeLockup: string;
    projectsBtn: string;
    duplicateBtn: string;
    surpriseBtn: string;
    exportBtn: string;
    undo: string;
    redo: string;
    reset: string;
    clearShapes: string;
    soundOn: string;
    soundOff: string;
    themeLight: string;
    themeDark: string;
    tools: {
      shapeBuilder: string;
      shapeBuilderHint: string;
      livePaint: string;
      livePaintHint: string;
      eraser: string;
      eraserHint: string;
      drawCircle: string;
      drawCircleHint: string;
      drawTangentCircle: string;
      drawTangentCircleHint: string;
      drawLine: string;
      drawLineHint: string;
      drawRect: string;
      drawRectHint: string;
      drawPolygon: string;
      drawPolygonHint: string;
      pan: string;
      panHint: string;
    };
    panels: {
      gridTab: string;
      shapeTab: string;
      refTab: string;
      density: string;
      subdivisions: string;
      angle: string;
      rotation: string;
      scale: string;
      circles: string;
      margin: string;
      proportion: string;
      diagonals: string;
      guideCircles: string;
      centerAxes: string;
      symmetry: string;
      cornerRadius: string;
      fillColor: string;
      showGrid: string;
      showNodes: string;
      portfolioSheet: string;
      microPreview: string;
      primitivesCount: string;
      clearPrimitives: string;
      regionsCount: string;
      shapesCount: string;
      referenceUpload: string;
      referenceReplace: string;
      referenceRemove: string;
      referenceOpacity: string;
      referenceScale: string;
      referenceEmpty: string;
    };
    symmetry: {
      none: string;
      mirrorX: string;
      mirrorY: string;
      quad: string;
      radial4: string;
      radial6: string;
      radial8: string;
    };
    snapshots: {
      title: string;
      pin: string;
      empty: string;
      restore: string;
      delete: string;
      limitReached: string;
    };
    lockup: {
      brandName: string;
      baseline: string;
      showBaseline: string;
      placement: string;
      placements: {
        right: string;
        left: string;
        bottom: string;
        top: string;
      };
      ratioPreset: string;
      showRatioFrame: string;
      symbolScale: string;
      gap: string;
      fontSearch: string;
      allCategories: string;
      weight: string;
      size: string;
      tracking: string;
      uppercase: string;
      color: string;
      canvasBg: string;
      resetPositions: string;
      dragHint: string;
      catalogLoading: string;
      catalogLoaded: string;
      catalogFallback: string;
    };
    projects: {
      title: string;
      subtitle: string;
      newProject: string;
      importJson: string;
      exportJson: string;
      duplicate: string;
      rename: string;
      delete: string;
      open: string;
      active: string;
      updated: string;
      shapes: string;
      confirmDelete: string;
      copySuffix: string;
    };
    exportModal: {
      title: string;
      target: string;
      targets: {
        grid: string;
        symbol: string;
        fullLogo: string;
        portfolio: string;
      };
      format: string;
      svgTextMode: string;
      svgEditable: string;
      svgOutlines: string;
      svgOutlinesNote: string;
      resolution: string;
      background: string;
      bgTransparent: string;
      bgLight: string;
      bgDark: string;
      bgCustom: string;
      download: string;
      copySvg: string;
      copied: string;
      vectorizing: string;
    };
    canvasHint: string;
    emptySymbolHint: string;
    zoomFit: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    brandTag: 'Atelier de grilles & formes vectorielles',
    nav: {
      presets: 'Grilles',
      workflow: 'Méthode',
      projects: 'Projets',
      openStudio: 'Ouvrir l’atelier',
      backHome: 'Accueil',
    },
    landing: {
      eyebrow: 'Studio de construction vectorielle',
      headlineStart: 'Sculpte tes logos sur',
      headlineAccent: 'grille.',
      subtext:
        'Crée des grilles paramétriques, fusionne tes formes au Concepteur de forme et compose ton logo Google Fonts.',
      primaryCta: 'Ouvrir l’atelier',
      secondaryCta: 'Explorer les grilles',
      familiesTitle: 'Onze familles de grilles prêtes à sculpter',
      familiesSubtitle:
        'Clique sur n’importe quelle grille pour ouvrir l’atelier et commencer immédiatement à fusionner tes formes.',
      openPreset: 'Ouvrir dans l’atelier',
      workflowTitle: 'De la trame géométrique au logo livrable',
      workflowSteps: [
        {
          title: 'Choisis ou mixe ta grille',
          body: 'Ajuste densité, cercles, angles, proportions d’emblème ou clique Surprise pour trouver un point de départ inattendu.',
        },
        {
          title: 'Fusionne au Concepteur de forme',
          body: 'Glisse sur les zones fermées pour les unir, maintiens Alt pour soustraire, active la symétrie live et arrondis les sommets.',
        },
        {
          title: 'Compose ton lockup et exporte',
          body: 'Associe nom et baseline avec tout Google Fonts, place à la souris selon ton ratio puis exporte en SVG, PNG 4K ou JPEG.',
        },
      ],
      featuresTitle: 'Pensé pour chercher vite et livrer propre',
      features: [
        {
          title: 'Découpe planaire réelle',
          body: 'Chaque intersection de droites et d’arcs forme une zone fusionnable en contour SVG propre, sans traits internes parasites.',
          tag: 'Concepteur de forme',
        },
        {
          title: 'Projets locaux duplicables',
          body: 'Tes pistes sont sauvegardées dans le navigateur. Duplique un projet ou épingle jusqu’à 12 variantes en un clic.',
          tag: 'Exploration libre',
        },
        {
          title: 'Planche Portfolio & micro-tailles',
          body: 'Contrôle la lisibilité en 16 px, 32 px et 64 px, affiche tes tracés de construction et exporte en vectoriel prêt pour Illustrator.',
          tag: 'Livraison pro',
        },
      ],
      recentTitle: 'Tes projets enregistrés sur ce navigateur',
      recentEmpty: 'Aucun projet sauvegardé pour l’instant. Ouvre l’atelier pour créer ta première piste.',
      recentOpen: 'Reprendre',
      recentDuplicate: 'Dupliquer',
      footerCopy: 'BINKSY SHAPE par Binks Design. Outil web local, sans compte requis.',
    },
    families: {
      square: { label: 'Carrée & Modulaire', short: 'Modulaire' },
      isometric: { label: 'Isométrique & Axo', short: 'Isométrique' },
      triangular: { label: 'Triangulaire & Diamant', short: 'Triangulaire' },
      hexagonal: { label: 'Hexagonale & Alvéole', short: 'Hexagonale' },
      golden: { label: 'Nombre d’Or & Fibonacci', short: 'Nombre d’Or' },
      sacred: { label: 'Cercles & Géométrie sacrée', short: 'Cercles' },
      polar: { label: 'Polaire & Radiale', short: 'Polaire' },
      monogram: { label: 'Monogramme & Lettrage', short: 'Monogramme' },
      emblem: { label: 'Emblèmes & Blasons', short: 'Emblèmes' },
      iconic: { label: 'Grilles Cultes & Pixel', short: 'Cultes' },
      free: { label: 'Construction libre', short: 'Libre' },
    },
    studio: {
      modeSymbol: '1. Symbole',
      modeLockup: '2. Lockup & Typo',
      projectsBtn: 'Projets',
      duplicateBtn: 'Dupliquer',
      surpriseBtn: 'Surprise',
      exportBtn: 'Exporter',
      undo: 'Annuler',
      redo: 'Rétablir',
      reset: 'Réinitialiser',
      clearShapes: 'Vider le symbole',
      soundOn: 'Sons arcade actifs',
      soundOff: 'Sons arcade coupés',
      themeLight: 'Mode clair',
      themeDark: 'Mode sombre',
      tools: {
        shapeBuilder: 'Concepteur de forme (M)',
        shapeBuilderHint: 'Glisse sur plusieurs zones pour fusionner. Maintiens Alt pour retirer.',
        livePaint: 'Pot de peinture (K)',
        livePaintHint: 'Clique sur une zone fermée pour la remplir avec la couleur active.',
        eraser: 'Gomme de zones (E)',
        eraserHint: 'Clique ou glisse pour effacer une zone du symbole.',
        drawCircle: 'Cercle magnétique (C)',
        drawCircleHint: 'Clique le centre puis glisse pour poser un cercle aimanté à la grille.',
        drawTangentCircle: 'Cercle tangent / 2 points (T)',
        drawTangentCircleHint: 'Glisse entre deux nœuds pour créer un cercle inscrit sur leur diamètre.',
        drawLine: 'Droite de construction (L)',
        drawLineHint: 'Glisse d’un nœud à un autre pour découper de nouvelles zones.',
        drawRect: 'Rectangle magnétique (R)',
        drawRectHint: 'Glisse pour ajouter un cadre de construction aimanté.',
        drawPolygon: 'Polygone magnétique (P)',
        drawPolygonHint: 'Glisse depuis le centre pour poser un hexagone de construction.',
        pan: 'Déplacer le canevas (H / Espace)',
        panHint: 'Glisse pour déplacer la vue, molette pour zoomer.',
      },
      panels: {
        gridTab: 'Grille',
        shapeTab: 'Symbole',
        refTab: 'Croquis',
        density: 'Densité',
        subdivisions: 'Subdivisions',
        angle: 'Angle',
        rotation: 'Rotation',
        scale: 'Échelle',
        circles: 'Cercles',
        margin: 'Marge',
        proportion: 'Proportion',
        diagonals: 'Diagonales',
        guideCircles: 'Cercles guides',
        centerAxes: 'Axes centraux',
        symmetry: 'Symétrie temps réel',
        cornerRadius: 'Arrondi des coins',
        fillColor: 'Couleur de remplissage',
        showGrid: 'Afficher la grille',
        showNodes: 'Nœuds magnétiques',
        portfolioSheet: 'Mode Planche Portfolio',
        microPreview: 'Test micro-tailles',
        primitivesCount: 'Formes ajoutées',
        clearPrimitives: 'Effacer ajouts',
        regionsCount: 'zones détectées',
        shapesCount: 'formes actives',
        referenceUpload: 'Importer croquis (PNG/JPG/SVG)',
        referenceReplace: 'Remplacer le croquis',
        referenceRemove: 'Retirer le croquis',
        referenceOpacity: 'Opacité du croquis',
        referenceScale: 'Taille du croquis',
        referenceEmpty: 'Glisse ou importe un croquis pour construire ta grille et ton logo par-dessus.',
      },
      symmetry: {
        none: 'Aucune',
        mirrorX: 'Miroir H',
        mirrorY: 'Miroir V',
        quad: '4 axes',
        radial4: 'Radial 4',
        radial6: 'Radial 6',
        radial8: 'Radial 8',
      },
      snapshots: {
        title: 'Variantes du projet',
        pin: 'Épingler piste',
        empty: 'Épingle tes bonnes pistes ici pour comparer sans risque.',
        restore: 'Charger',
        delete: 'Supprimer',
        limitReached: 'Limite de 12 variantes atteinte pour ce projet.',
      },
      lockup: {
        brandName: 'Nom de marque',
        baseline: 'Baseline',
        showBaseline: 'Afficher la baseline',
        placement: 'Disposition',
        placements: {
          right: 'À droite',
          left: 'À gauche',
          bottom: 'En dessous',
          top: 'Au-dessus',
        },
        ratioPreset: 'Ratio du cadre',
        showRatioFrame: 'Afficher les repères de ratio',
        symbolScale: 'Taille du symbole',
        gap: 'Espacement symbole / texte',
        fontSearch: 'Rechercher dans Google Fonts...',
        allCategories: 'Toutes',
        weight: 'Graisse',
        size: 'Taille',
        tracking: 'Interlettrage',
        uppercase: 'Majuscules',
        color: 'Couleur',
        canvasBg: 'Fond de prévisualisation',
        resetPositions: 'Recentrer automatiquement',
        dragHint: 'Déplace directement le texte ou la baseline à la souris sur le canevas.',
        catalogLoading: 'Chargement du catalogue Google Fonts...',
        catalogLoaded: 'polices Google disponibles',
        catalogFallback: 'Sélection Google Fonts intégrée',
      },
      projects: {
        title: 'Mes projets locaux',
        subtitle: 'Sauvegarde automatique dans ce navigateur. Duplique un projet pour explorer une autre direction.',
        newProject: 'Nouveau projet',
        importJson: 'Importer .json',
        exportJson: 'Exporter .json',
        duplicate: 'Dupliquer',
        rename: 'Renommer',
        delete: 'Supprimer',
        open: 'Ouvrir',
        active: 'Actif',
        updated: 'Modifié',
        shapes: 'formes',
        confirmDelete: 'Supprimer définitivement ce projet ?',
        copySuffix: 'Copie',
      },
      exportModal: {
        title: 'Exporter ta création',
        target: 'Contenu à exporter',
        targets: {
          grid: 'Grille seule',
          symbol: 'Symbole seul',
          fullLogo: 'Logo complet (Lockup)',
          portfolio: 'Planche Portfolio',
        },
        format: 'Format',
        svgTextMode: 'Typographie dans le SVG',
        svgEditable: 'Texte éditable',
        svgOutlines: 'Tracés vectorisés',
        svgOutlinesNote: 'Convertit le nom et la baseline en courbes pures pour Illustrator.',
        resolution: 'Résolution raster',
        background: 'Arrière-plan',
        bgTransparent: 'Transparent',
        bgLight: 'Clair',
        bgDark: 'Sombre',
        bgCustom: 'Personnalisé',
        download: 'Télécharger',
        copySvg: 'Copier le SVG',
        copied: 'SVG copié',
        vectorizing: 'Vectorisation des polices...',
      },
      canvasHint: 'Glisse sur les zones pour fusionner (Alt pour retirer) · Espace pour déplacer · Molette pour zoomer',
      emptySymbolHint: 'Clique ou glisse sur les zones de la grille pour sculpter ton symbole',
      zoomFit: 'Ajuster la vue',
    },
  },
  en: {
    brandTag: 'Vector logo grid & shape studio',
    nav: {
      presets: 'Grids',
      workflow: 'Workflow',
      projects: 'Projects',
      openStudio: 'Open studio',
      backHome: 'Home',
    },
    landing: {
      eyebrow: 'Geometric construction studio',
      headlineStart: 'Sculpt logos on',
      headlineAccent: 'grids.',
      subtext:
        'Build parametric grids, merge forms with a real Shape Builder, and compose Google Fonts lockups.',
      primaryCta: 'Open studio',
      secondaryCta: 'Browse grids',
      familiesTitle: 'Eleven grid families ready to sculpt',
      familiesSubtitle:
        'Pick any grid family to jump straight into the canvas and start merging clean vector forms.',
      openPreset: 'Open in studio',
      workflowTitle: 'From construction grid to production mark',
      workflowSteps: [
        {
          title: 'Pick or remix a grid',
          body: 'Tune density, circles, angles, emblem proportions, or hit Surprise to spark an unexpected starting geometry.',
        },
        {
          title: 'Merge with Shape Builder',
          body: 'Drag across enclosed cells to unite them, hold Alt to subtract, toggle live symmetry, and round sharp corners.',
        },
        {
          title: 'Set the lockup and export',
          body: 'Pair brand name and baseline using the full Google Fonts catalog, drag freely with smart snapping, and export SVG, 4K PNG, or JPEG.',
        },
      ],
      featuresTitle: 'Built for fearless exploration and clean delivery',
      features: [
        {
          title: 'True planar subdivision',
          body: 'Every line and arc intersection generates a mergeable cell that outputs clean unified SVG contours with no internal seam lines.',
          tag: 'Shape Builder',
        },
        {
          title: 'Local duplicable projects',
          body: 'All work saves automatically in your browser. Duplicate a project or pin up to 12 snapshots in one click.',
          tag: 'Rapid iteration',
        },
        {
          title: 'Portfolio sheet & micro checks',
          body: 'Inspect legibility at 16 px, 32 px, and 64 px, display construction geometry, and export Illustrator-ready vectors.',
          tag: 'Studio export',
        },
      ],
      recentTitle: 'Your projects saved in this browser',
      recentEmpty: 'No saved projects yet. Open the studio to create your first logo exploration.',
      recentOpen: 'Resume',
      recentDuplicate: 'Duplicate',
      footerCopy: 'BINKSY SHAPE by Binks Design. Runs locally in your browser, no account needed.',
    },
    families: {
      square: { label: 'Square & Modular', short: 'Modular' },
      isometric: { label: 'Isometric & Axonometric', short: 'Isometric' },
      triangular: { label: 'Triangular & Diamond', short: 'Triangular' },
      hexagonal: { label: 'Hexagonal & Honeycomb', short: 'Hexagonal' },
      golden: { label: 'Golden Ratio & Fibonacci', short: 'Golden Ratio' },
      sacred: { label: 'Modular & Sacred Circles', short: 'Circles' },
      polar: { label: 'Polar & Radial', short: 'Polar' },
      monogram: { label: 'Monogram & Lettering', short: 'Monogram' },
      emblem: { label: 'Emblems & Shields', short: 'Emblems' },
      iconic: { label: 'Iconic & Pixel Grids', short: 'Iconic' },
      free: { label: 'Free Construction', short: 'Freeform' },
    },
    studio: {
      modeSymbol: '1. Symbol',
      modeLockup: '2. Lockup & Type',
      projectsBtn: 'Projects',
      duplicateBtn: 'Duplicate',
      surpriseBtn: 'Surprise',
      exportBtn: 'Export',
      undo: 'Undo',
      redo: 'Redo',
      reset: 'Reset',
      clearShapes: 'Clear symbol',
      soundOn: 'Arcade audio on',
      soundOff: 'Arcade audio muted',
      themeLight: 'Light mode',
      themeDark: 'Dark mode',
      tools: {
        shapeBuilder: 'Shape Builder (M)',
        shapeBuilderHint: 'Drag across cells to merge. Hold Alt to subtract.',
        livePaint: 'Live Paint Bucket (K)',
        livePaintHint: 'Click any enclosed cell to fill with the active color.',
        eraser: 'Region Eraser (E)',
        eraserHint: 'Click or drag to remove cells from your symbol.',
        drawCircle: 'Magnetic Circle (C)',
        drawCircleHint: 'Click center and drag to snap a construction circle to grid nodes.',
        drawTangentCircle: '2-Point / Tangent Circle (T)',
        drawTangentCircleHint: 'Drag between two grid nodes to inscribe a circle across their diameter.',
        drawLine: 'Construction Line (L)',
        drawLineHint: 'Drag from node to node to slice new planar regions.',
        drawRect: 'Magnetic Rectangle (R)',
        drawRectHint: 'Drag to place a snapped construction rectangle.',
        drawPolygon: 'Magnetic Polygon (P)',
        drawPolygonHint: 'Drag from center to place a snapped construction hexagon.',
        pan: 'Pan Canvas (H / Space)',
        panHint: 'Drag to pan, scroll wheel to zoom.',
      },
      panels: {
        gridTab: 'Grid',
        shapeTab: 'Symbol',
        refTab: 'Sketch',
        density: 'Density',
        subdivisions: 'Subdivisions',
        angle: 'Angle',
        rotation: 'Rotation',
        scale: 'Scale',
        circles: 'Circles',
        margin: 'Margin',
        proportion: 'Proportion',
        diagonals: 'Diagonals',
        guideCircles: 'Guide circles',
        centerAxes: 'Center axes',
        symmetry: 'Live symmetry',
        cornerRadius: 'Corner rounding',
        fillColor: 'Fill color',
        showGrid: 'Show grid',
        showNodes: 'Snap nodes',
        portfolioSheet: 'Portfolio Sheet mode',
        microPreview: 'Micro-size test',
        primitivesCount: 'Added shapes',
        clearPrimitives: 'Clear added',
        regionsCount: 'regions detected',
        shapesCount: 'active shapes',
        referenceUpload: 'Upload sketch (PNG/JPG/SVG)',
        referenceReplace: 'Replace sketch',
        referenceRemove: 'Remove sketch',
        referenceOpacity: 'Sketch opacity',
        referenceScale: 'Sketch scale',
        referenceEmpty: 'Drop or import a sketch to build your grid and logo right over it.',
      },
      symmetry: {
        none: 'None',
        mirrorX: 'Mirror H',
        mirrorY: 'Mirror V',
        quad: 'Quad',
        radial4: 'Radial 4',
        radial6: 'Radial 6',
        radial8: 'Radial 8',
      },
      snapshots: {
        title: 'Project snapshots',
        pin: 'Pin variant',
        empty: 'Pin promising directions here so you can compare and switch safely.',
        restore: 'Load',
        delete: 'Delete',
        limitReached: 'Reached the 12-snapshot limit for this project.',
      },
      lockup: {
        brandName: 'Brand name',
        baseline: 'Baseline',
        showBaseline: 'Show baseline',
        placement: 'Placement',
        placements: {
          right: 'Right',
          left: 'Left',
          bottom: 'Bottom',
          top: 'Top',
        },
        ratioPreset: 'Frame ratio',
        showRatioFrame: 'Show ratio guides',
        symbolScale: 'Symbol size',
        gap: 'Symbol / text spacing',
        fontSearch: 'Search Google Fonts...',
        allCategories: 'All',
        weight: 'Weight',
        size: 'Size',
        tracking: 'Tracking',
        uppercase: 'Uppercase',
        color: 'Color',
        canvasBg: 'Preview background',
        resetPositions: 'Reset auto alignment',
        dragHint: 'Drag brand name or baseline directly with your mouse on the canvas.',
        catalogLoading: 'Loading Google Fonts catalog...',
        catalogLoaded: 'Google Fonts available',
        catalogFallback: 'Built-in Google Fonts selection',
      },
      projects: {
        title: 'Local projects',
        subtitle: 'Saved automatically in this browser. Duplicate any project to explore another direction.',
        newProject: 'New project',
        importJson: 'Import .json',
        exportJson: 'Export .json',
        duplicate: 'Duplicate',
        rename: 'Rename',
        delete: 'Delete',
        open: 'Open',
        active: 'Active',
        updated: 'Updated',
        shapes: 'shapes',
        confirmDelete: 'Permanently delete this project?',
        copySuffix: 'Copy',
      },
      exportModal: {
        title: 'Export creation',
        target: 'What to export',
        targets: {
          grid: 'Grid only',
          symbol: 'Symbol only',
          fullLogo: 'Full logo (Lockup)',
          portfolio: 'Portfolio Sheet',
        },
        format: 'Format',
        svgTextMode: 'SVG typography mode',
        svgEditable: 'Editable text',
        svgOutlines: 'Vector outlines',
        svgOutlinesNote: 'Converts brand name and baseline to pure vector paths for Illustrator.',
        resolution: 'Raster resolution',
        background: 'Background',
        bgTransparent: 'Transparent',
        bgLight: 'Light',
        bgDark: 'Dark',
        bgCustom: 'Custom',
        download: 'Download',
        copySvg: 'Copy SVG',
        copied: 'SVG copied',
        vectorizing: 'Vectorizing fonts...',
      },
      canvasHint: 'Drag cells to merge (Alt to subtract) · Space to pan · Scroll to zoom',
      emptySymbolHint: 'Click or drag across grid cells to sculpt your symbol',
      zoomFit: 'Fit view',
    },
  },
};

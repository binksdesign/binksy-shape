import type { GridFamilyId, Language, PerspectivePresetId } from '@/types/project';

export interface Translations {
  brandTag: string;
  nav: {
    openStudio: string;
    createGrid: string;
    backHome: string;
    projects: string;
  };
  landing: {
    tagline: string;
    openStudioTitle: string;
    openStudioSub: string;
    createGridTitle: string;
    createGridSub: string;
    savedProjects: string;
    resumeLabel: string;
    newGridLabel: string;
  };
  families: Record<GridFamilyId, { label: string; short: string }>;
  studio: {
    modeSymbol: string;
    modeLockup: string;
    projectsBtn: string;
    duplicateBtn: string;
    surpriseBtn: string;
    exportBtn: string;
    createGridBtn: string;
    hideGrid: string;
    showGridBtn: string;
    undo: string;
    redo: string;
    reset: string;
    clearShapes: string;
    soundOn: string;
    soundOff: string;
    themeLight: string;
    themeDark: string;
    langSwitch: string;
    zoomIn: string;
    zoomOut: string;
    zoomFit: string;
    tools: {
      shapeBuilder: string;
      shapeBuilderHint: string;
      livePaint: string;
      livePaintHint: string;
      eraser: string;
      eraserHint: string;
      perspective: string;
      perspectiveHint: string;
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
      perspectiveTab: string;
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
      notApplicable: string;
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
      customBuilderTitle: string;
      customBuilderHint: string;
      customSavePlaceholder: string;
      customSaveBtn: string;
      customSavedTitle: string;
      customEmptySaved: string;
      customAddCircle: string;
      customAddSquare: string;
      customAddCross: string;
      customAddDiag: string;
      customAddHex: string;
    };
    perspective: {
      title: string;
      enable: string;
      activeBanner: string;
      presets: Record<PerspectivePresetId, string>;
      tiltX: string;
      tiltY: string;
      skewX: string;
      rotateZ: string;
      depth: string;
      reset: string;
      dragCornersHint: string;
      needShapesHint: string;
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
      assemblyPresetsTitle: string;
      assemblyPresets: {
        horizontal: string;
        stacked: string;
        centered: string;
      };
      assemblyPresetFull: {
        horizontal: string;
        stacked: string;
        centered: string;
      };
      proportionalRatiosTitle: string;
      lockProportions: string;
      iconToTextWidth: string;
      iconToCapHeight: string;
      gapToIconHeight: string;
      resetPresetRatios: string;
      globalScale: string;
      measuredLabel: string;
      resizeCornerHint: string;
      placement: string;
      placements: {
        right: string;
        left: string;
        bottom: string;
        top: string;
      };
      ratioPreset: string;
      showRatioFrame: string;
      snapLabel: string;
      snapOnLabel: string;
      snapOffLabel: string;
      snapOnTooltip: string;
      snapOffTooltip: string;
      selectedSymbol: string;
      selectedBrand: string;
      selectedBaseline: string;
      arrowNudgeHint: string;
      variantStored: string;
      renameVariant: string;
      symbolScale: string;
      gap: string;
      baselineGap: string;
      lineHeight: string;
      multilineHint: string;
      variantsTitle: string;
      addVariant: string;
      generateKit: string;
      variantsEmpty: string;
      exportAllVariants: string;
      fontSearch: string;
      fontSourceGoogle: string;
      fontSourceLocal: string;
      loadComputerFonts: string;
      importFontFile: string;
      computerFontsHint: string;
      computerFontsUnsupported: string;
      computerFontsDenied: string;
      useTypedSystemFont: string;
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
        lockupPack: string;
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
    emptySymbolHint: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    brandTag: 'Grilles vectorielles & Concepteur de forme',
    nav: {
      openStudio: 'Ouvrir l’atelier',
      createGrid: 'Créer une grille',
      backHome: 'Accueil',
      projects: 'Projets',
    },
    landing: {
      tagline: 'Crée des logos géométriques sur grille vectorielle, sculpte chaque forme au clic et exporte en SVG.',
      openStudioTitle: 'Ouvrir l’atelier',
      openStudioSub: 'Explorer 146 grilles et sculpter un symbole',
      createGridTitle: 'Créer une grille',
      createGridSub: 'Partir d’une toile vierge',
      savedProjects: 'Récents',
      resumeLabel: 'Atelier',
      newGridLabel: 'Sur mesure',
    },
    families: {
      square: { label: 'Carrés & Modulaires', short: 'Carrés' },
      circle: { label: 'Cercles & Anneaux', short: 'Cercles' },
      emblem: { label: 'Blasons & Écus', short: 'Blasons' },
      pin: { label: 'Pins & Arches', short: 'Pins' },
      diamond: { label: 'Diamants & Gemmes', short: 'Diamants' },
      triangle: { label: 'Triangles & Chevrons', short: 'Triangles' },
      polygon: { label: 'Polygones & Iso', short: 'Polygones' },
      star: { label: 'Étoiles & Rayons', short: 'Étoiles' },
      golden: { label: 'Nombre d’Or & Icône', short: 'Or / Icône' },
      free: { label: 'Sur mesure & Mes grilles', short: 'Sur mesure' },
    },
    studio: {
      modeSymbol: 'Symbole',
      modeLockup: 'Lockup',
      projectsBtn: 'Projets',
      duplicateBtn: 'Dupliquer',
      surpriseBtn: 'Surprise',
      exportBtn: 'Exporter',
      createGridBtn: 'Créer une grille',
      hideGrid: 'Masquer la grille',
      showGridBtn: 'Afficher la grille',
      undo: 'Annuler',
      redo: 'Rétablir',
      reset: 'Réinitialiser',
      clearShapes: 'Vider le symbole',
      soundOn: 'Sons arcade actifs',
      soundOff: 'Sons arcade coupés',
      themeLight: 'Passer en mode clair',
      themeDark: 'Passer en mode sombre',
      langSwitch: 'Changer de langue (FR/EN)',
      zoomIn: 'Zoom avant',
      zoomOut: 'Zoom arrière',
      zoomFit: 'Recentrer la vue',
      tools: {
        shapeBuilder: 'Concepteur de forme',
        shapeBuilderHint: 'Clic sur case vide = ajouter · Clic sur case remplie = supprimer · Glisser = fusionner (Alt = retirer).',
        livePaint: 'Pot de peinture',
        livePaintHint: 'Clique ou glisse pour colorer case par case sans toucher le reste du bloc.',
        eraser: 'Gomme de zones',
        eraserHint: 'Clique ou glisse pour effacer des zones du symbole.',
        perspective: 'Outil Perspective',
        perspectiveHint: 'Tire les 4 poignées d’angle sur le canevas ou choisis un preset de perspective.',
        drawCircle: 'Cercle magnétique',
        drawCircleHint: 'Clique le centre puis glisse pour poser un cercle aimanté à la grille.',
        drawTangentCircle: 'Cercle 2 points / tangent',
        drawTangentCircleHint: 'Glisse entre deux nœuds pour inscrire un cercle sur leur diamètre.',
        drawLine: 'Droite de construction',
        drawLineHint: 'Glisse d’un nœud à un autre pour découper de nouvelles zones.',
        drawRect: 'Rectangle / Carré magnétique',
        drawRectHint: 'Glisse pour ajouter un rectangle aimanté à ta grille.',
        drawPolygon: 'Polygone magnétique',
        drawPolygonHint: 'Glisse depuis le centre pour poser un hexagone de construction.',
        pan: 'Déplacer le canevas',
        panHint: 'Glisse pour déplacer la vue (ou maintiens Espace), molette pour zoomer.',
      },
      panels: {
        gridTab: 'Grille',
        shapeTab: 'Style',
        perspectiveTab: 'Persp.',
        refTab: 'Calque',
        density: 'Densité',
        subdivisions: 'Subdivisions',
        angle: 'Angle',
        rotation: 'Rotation',
        scale: 'Échelle',
        circles: 'Nb cercles',
        margin: 'Marge',
        proportion: 'Proportion',
        diagonals: 'Diagonales',
        guideCircles: 'Cercles guides',
        centerAxes: 'Axes centraux',
        notApplicable: 'Inactif sur cette grille',
        symmetry: 'Symétrie temps réel',
        cornerRadius: 'Arrondi des coins',
        fillColor: 'Couleur active',
        showGrid: 'Grille visible',
        showNodes: 'Nœuds magnétiques',
        portfolioSheet: 'Planche Portfolio',
        microPreview: 'Test micro-tailles',
        primitivesCount: 'Tracés ajoutés',
        clearPrimitives: 'Tout effacer',
        regionsCount: 'zones',
        shapesCount: 'formes',
        referenceUpload: 'Importer croquis (PNG/JPG/SVG)',
        referenceReplace: 'Remplacer le croquis',
        referenceRemove: 'Retirer le croquis',
        referenceOpacity: 'Opacité du croquis',
        referenceScale: 'Taille du croquis',
        referenceEmpty: 'Importe un croquis ou une référence pour construire ta grille par-dessus.',
        customBuilderTitle: 'Atelier de création de grille',
        customBuilderHint: 'Trace des cercles, droites, rectangles ou ajoute des blocs ci-dessous, puis enregistre ta grille.',
        customSavePlaceholder: 'Nom de ma grille...',
        customSaveBtn: 'Enregistrer',
        customSavedTitle: 'Mes grilles enregistrées',
        customEmptySaved: 'Aucune grille enregistrée pour l’instant.',
        customAddCircle: '+ Cercle',
        customAddSquare: '+ Carré',
        customAddCross: '+ Croix',
        customAddDiag: '+ Diagonales',
        customAddHex: '+ Hexagone',
      },
      perspective: {
        title: 'Projection & Perspective vectorielle',
        enable: 'Activer la perspective',
        activeBanner: 'Perspective active — Cliquer pour ajuster la cage (W)',
        presets: {
          flat: 'Plat',
          isoLeft: 'Iso Gauche',
          isoRight: 'Iso Droite',
          isoTop: 'Iso Dessus',
          wallLeft: 'Mur Gauche',
          wallRight: 'Mur Droit',
          floor: 'Sol / Horizon',
          italic: 'Vitesse',
          custom: 'Libre',
        },
        tiltX: 'Inclinaison X (Profondeur V)',
        tiltY: 'Inclinaison Y (Angle H)',
        skewX: 'Cisaillement / Italique',
        rotateZ: 'Rotation 2D',
        depth: 'Fuite perspective',
        reset: 'Remettre à plat',
        dragCornersHint: 'Active l’outil Perspective (W) pour tirer librement les 4 coins sur le canevas.',
        needShapesHint: 'Sculpte d’abord au moins une zone sur la grille pour voir la perspective.',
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
        title: 'Variantes',
        pin: 'Épingler',
        empty: 'Épingle jusqu’à 12 variantes pour comparer sans risque.',
        restore: 'Charger cette variante',
        delete: 'Supprimer cette variante',
        limitReached: 'Limite de 12 variantes atteinte.',
      },
      lockup: {
        brandName: 'Nom de marque',
        baseline: 'Baseline',
        showBaseline: 'Afficher la baseline',
        assemblyPresetsTitle: 'Presets d’assemblage',
        assemblyPresets: {
          horizontal: 'Horizontale',
          stacked: 'Empilée',
          centered: 'Centrée',
        },
        assemblyPresetFull: {
          horizontal: 'Horizontale',
          stacked: 'Verticale empilée',
          centered: 'Centrée',
        },
        proportionalRatiosTitle: 'Ratios proportionnels',
        lockProportions: 'Proportions verrouillées',
        iconToTextWidth: 'Largeur icône / texte',
        iconToCapHeight: 'Hauteur icône / capitale',
        gapToIconHeight: 'Espace / hauteur icône',
        resetPresetRatios: 'Rétablir le preset',
        globalScale: 'Échelle du lockup',
        measuredLabel: 'Rendu réel',
        resizeCornerHint: 'Coins = redimensionner proportionnellement',
        placement: 'Disposition',
        placements: {
          right: 'Droite',
          left: 'Gauche',
          bottom: 'Dessous',
          top: 'Dessus',
        },
        ratioPreset: 'Ratio du cadre',
        showRatioFrame: 'Repères de ratio',
        snapLabel: 'Magnétisme (aimantation)',
        snapOnLabel: 'Aimanté',
        snapOffLabel: 'Libre',
        snapOnTooltip: 'Magnétisme actif · Cliquer pour désactiver (ou maintenir Alt)',
        snapOffTooltip: 'Magnétisme désactivé · Calage libre au pixel près',
        selectedSymbol: 'Logo',
        selectedBrand: 'Nom',
        selectedBaseline: 'Baseline',
        arrowNudgeHint: 'Flèches 1px · Shift 10px',
        variantStored: 'Stockée',
        renameVariant: 'Renommer la variante',
        symbolScale: 'Taille symbole',
        gap: 'Espacement logo / texte',
        baselineGap: 'Espacement baseline',
        lineHeight: 'Interligne',
        multilineHint: 'Entrée pour passer à la ligne',
        variantsTitle: 'Variantes Lockup',
        addVariant: 'Ajouter',
        generateKit: 'Kit 4 formats',
        variantsEmpty: 'Enregistre plusieurs mises en page (droite, dessous, compact) puis exporte tout en 1 clic.',
        exportAllVariants: 'Exporter le pack (.zip)',
        fontSearch: 'Rechercher une police...',
        fontSourceGoogle: 'Google Fonts',
        fontSourceLocal: 'Mon ordinateur',
        loadComputerFonts: 'Scanner Mac / PC',
        importFontFile: '+ Fichier (.ttf/.otf)',
        computerFontsHint: 'Polices détectées sur cet ordinateur. Scanne Mac/PC ou importe un fichier pour accéder à toutes tes polices.',
        computerFontsUnsupported: 'Scan auto disponible sur Chrome / Edge. Importe un fichier .ttf/.otf ou tape le nom exact de ta police ci-dessus.',
        computerFontsDenied: 'Accès refusé par le navigateur. Autorise les polices locales ou importe un fichier .ttf/.otf.',
        useTypedSystemFont: 'Utiliser cette police système',
        allCategories: 'Toutes',
        weight: 'Graisse',
        size: 'Taille',
        tracking: 'Interlettrage',
        uppercase: 'Majuscules',
        color: 'Couleur texte',
        canvasBg: 'Fond de prévisualisation',
        resetPositions: 'Recentrer auto',
        dragHint: 'Clique le logo, le nom ou la baseline pour déplacer à la souris ou aux flèches.',
        catalogLoading: 'Chargement Google Fonts...',
        catalogLoaded: 'polices Google disponibles',
        catalogFallback: 'Sélection Google Fonts intégrée',
      },
      projects: {
        title: 'Projets locaux',
        subtitle: 'Sauvegarde automatique dans le navigateur. Duplique un projet pour explorer une autre piste.',
        newProject: 'Nouveau',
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
        title: 'Exporter',
        target: 'Cible',
        targets: {
          grid: 'Grille seule',
          symbol: 'Symbole seul',
          fullLogo: 'Lockup actif',
          lockupPack: 'Pack variantes (.zip)',
          portfolio: 'Planche Portfolio',
        },
        format: 'Format',
        svgTextMode: 'Typographie SVG',
        svgEditable: 'Texte éditable',
        svgOutlines: 'Tracés vectorisés',
        svgOutlinesNote: 'Convertit le nom et la baseline en courbes vectorielles pour Illustrator.',
        resolution: 'Résolution',
        background: 'Arrière-plan',
        bgTransparent: 'Transparent',
        bgLight: 'Clair',
        bgDark: 'Sombre',
        bgCustom: 'Perso',
        download: 'Télécharger',
        copySvg: 'Copier le SVG',
        copied: 'SVG copié',
        vectorizing: 'Vectorisation...',
      },
      emptySymbolHint: 'Clique ou glisse sur la grille pour sculpter ton logo',
    },
  },
  en: {
    brandTag: 'Vector logo grids & Shape Builder',
    nav: {
      openStudio: 'Open Studio',
      createGrid: 'Create Grid',
      backHome: 'Home',
      projects: 'Projects',
    },
    landing: {
      tagline: 'Build geometric logos on vector grids, sculpt every shape with one click and export clean SVG.',
      openStudioTitle: 'Open Studio',
      openStudioSub: 'Explore 146 grids and sculpt a clean symbol',
      createGridTitle: 'Create Grid',
      createGridSub: 'Start from a blank canvas',
      savedProjects: 'Recent',
      resumeLabel: 'Studio',
      newGridLabel: 'Custom',
    },
    families: {
      square: { label: 'Squares & Modular', short: 'Squares' },
      circle: { label: 'Circles & Rings', short: 'Circles' },
      emblem: { label: 'Shields & Emblems', short: 'Shields' },
      pin: { label: 'Pins & Arches', short: 'Pins' },
      diamond: { label: 'Diamonds & Gems', short: 'Diamonds' },
      triangle: { label: 'Triangles & Chevrons', short: 'Triangles' },
      polygon: { label: 'Polygons & Iso', short: 'Polygons' },
      star: { label: 'Stars & Rays', short: 'Stars' },
      golden: { label: 'Golden & App Icon', short: 'Golden' },
      free: { label: 'Custom & My Grids', short: 'Custom' },
    },
    studio: {
      modeSymbol: 'Symbol',
      modeLockup: 'Lockup',
      projectsBtn: 'Projects',
      duplicateBtn: 'Duplicate',
      surpriseBtn: 'Surprise',
      exportBtn: 'Export',
      createGridBtn: 'Create Grid',
      hideGrid: 'Hide grid',
      showGridBtn: 'Show grid',
      undo: 'Undo',
      redo: 'Redo',
      reset: 'Reset',
      clearShapes: 'Clear symbol',
      soundOn: 'Arcade sound on',
      soundOff: 'Arcade sound muted',
      themeLight: 'Switch to light mode',
      themeDark: 'Switch to dark mode',
      langSwitch: 'Switch language (FR/EN)',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      zoomFit: 'Reset view',
      tools: {
        shapeBuilder: 'Shape Builder',
        shapeBuilderHint: 'Click empty cell = fill · Click filled cell = delete · Drag = merge (Alt = subtract).',
        livePaint: 'Live Paint Bucket',
        livePaintHint: 'Click or drag to color individual grid cells without recoloring the whole block.',
        eraser: 'Region Eraser',
        eraserHint: 'Click or drag to delete cells from your symbol.',
        perspective: 'Perspective Tool',
        perspectiveHint: 'Drag the 4 corner handles directly on the canvas or apply a perspective preset.',
        drawCircle: 'Magnetic Circle',
        drawCircleHint: 'Click center and drag to snap a construction circle to grid nodes.',
        drawTangentCircle: '2-Point Circle',
        drawTangentCircleHint: 'Drag between two nodes to inscribe a circle across their diameter.',
        drawLine: 'Construction Line',
        drawLineHint: 'Drag from node to node to slice new planar regions.',
        drawRect: 'Magnetic Rectangle',
        drawRectHint: 'Drag to add a snapped construction rectangle.',
        drawPolygon: 'Magnetic Polygon',
        drawPolygonHint: 'Drag from center to place a snapped construction hexagon.',
        pan: 'Pan Canvas',
        panHint: 'Drag to pan (or hold Space), scroll wheel to zoom.',
      },
      panels: {
        gridTab: 'Grid',
        shapeTab: 'Style',
        perspectiveTab: 'Persp.',
        refTab: 'Trace',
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
        notApplicable: 'Not applicable to this grid',
        symmetry: 'Live symmetry',
        cornerRadius: 'Corner rounding',
        fillColor: 'Active color',
        showGrid: 'Grid visible',
        showNodes: 'Snap nodes',
        portfolioSheet: 'Portfolio Sheet',
        microPreview: 'Micro-size test',
        primitivesCount: 'Added shapes',
        clearPrimitives: 'Clear added',
        regionsCount: 'cells',
        shapesCount: 'shapes',
        referenceUpload: 'Import sketch (PNG/JPG/SVG)',
        referenceReplace: 'Replace sketch',
        referenceRemove: 'Remove sketch',
        referenceOpacity: 'Sketch opacity',
        referenceScale: 'Sketch scale',
        referenceEmpty: 'Import a sketch or reference image to trace your grid over it.',
        customBuilderTitle: 'Custom Grid Builder',
        customBuilderHint: 'Draw circles, lines, squares or insert quick blocks below, then save your grid.',
        customSavePlaceholder: 'My custom grid name...',
        customSaveBtn: 'Save grid',
        customSavedTitle: 'My saved grids',
        customEmptySaved: 'No saved custom grids yet.',
        customAddCircle: '+ Circle',
        customAddSquare: '+ Square',
        customAddCross: '+ Cross',
        customAddDiag: '+ Diagonals',
        customAddHex: '+ Hexagon',
      },
      perspective: {
        title: 'Vector Perspective & Projection',
        enable: 'Enable perspective',
        activeBanner: 'Perspective active — Click to adjust cage (W)',
        presets: {
          flat: 'Flat',
          isoLeft: 'Iso Left',
          isoRight: 'Iso Right',
          isoTop: 'Iso Top',
          wallLeft: 'Left Wall',
          wallRight: 'Right Wall',
          floor: 'Horizon',
          italic: 'Slant',
          custom: 'Custom',
        },
        tiltX: 'Tilt X (Vertical pitch)',
        tiltY: 'Tilt Y (Horizontal yaw)',
        skewX: 'Shear / Italic',
        rotateZ: '2D Rotation',
        depth: 'Perspective depth',
        reset: 'Reset to flat',
        dragCornersHint: 'Select Perspective Tool (W) to drag the 4 corner handles directly on canvas.',
        needShapesHint: 'Sculpt at least one shape on the grid first to preview perspective.',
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
        title: 'Variants',
        pin: 'Pin',
        empty: 'Pin up to 12 variants to compare directions safely.',
        restore: 'Load variant',
        delete: 'Delete variant',
        limitReached: '12-variant limit reached.',
      },
      lockup: {
        brandName: 'Brand name',
        baseline: 'Baseline',
        showBaseline: 'Show baseline',
        assemblyPresetsTitle: 'Assembly presets',
        assemblyPresets: {
          horizontal: 'Horizontal',
          stacked: 'Stacked',
          centered: 'Centered',
        },
        assemblyPresetFull: {
          horizontal: 'Horizontal',
          stacked: 'Vertical stacked',
          centered: 'Centered',
        },
        proportionalRatiosTitle: 'Proportional ratios',
        lockProportions: 'Lock proportions',
        iconToTextWidth: 'Icon / text width',
        iconToCapHeight: 'Icon / cap height',
        gapToIconHeight: 'Gap / icon height',
        resetPresetRatios: 'Reset preset',
        globalScale: 'Lockup scale',
        measuredLabel: 'Measured',
        resizeCornerHint: 'Corners = resize proportionally',
        placement: 'Placement',
        placements: {
          right: 'Right',
          left: 'Left',
          bottom: 'Bottom',
          top: 'Top',
        },
        ratioPreset: 'Frame ratio',
        showRatioFrame: 'Ratio guides',
        snapLabel: 'Magnetic snapping',
        snapOnLabel: 'Snap on',
        snapOffLabel: 'Free',
        snapOnTooltip: 'Magnetic snap on · Click to disable (or hold Alt)',
        snapOffTooltip: 'Magnetic snap off · Free pixel-precise alignment',
        selectedSymbol: 'Logo',
        selectedBrand: 'Name',
        selectedBaseline: 'Baseline',
        arrowNudgeHint: 'Arrows 1px · Shift 10px',
        variantStored: 'Saved',
        renameVariant: 'Rename variant',
        symbolScale: 'Symbol size',
        gap: 'Logo / text spacing',
        baselineGap: 'Baseline spacing',
        lineHeight: 'Line height',
        multilineHint: 'Press Enter for a new line',
        variantsTitle: 'Lockup Variants',
        addVariant: 'Add',
        generateKit: '4-format kit',
        variantsEmpty: 'Save multiple lockup layouts (right, stacked, compact) and export all at once.',
        exportAllVariants: 'Export pack (.zip)',
        fontSearch: 'Search fonts...',
        fontSourceGoogle: 'Google Fonts',
        fontSourceLocal: 'My Computer',
        loadComputerFonts: 'Scan Mac / PC',
        importFontFile: '+ File (.ttf/.otf)',
        computerFontsHint: 'System fonts detected on this computer. Scan Mac/PC or import font files for your full library.',
        computerFontsUnsupported: 'Full auto-scan runs in Chrome / Edge. Import a .ttf/.otf file or type any installed font name above.',
        computerFontsDenied: 'Permission denied by browser. Allow local fonts or import a .ttf/.otf file.',
        useTypedSystemFont: 'Use this system font',
        allCategories: 'All',
        weight: 'Weight',
        size: 'Size',
        tracking: 'Tracking',
        uppercase: 'Uppercase',
        color: 'Text color',
        canvasBg: 'Preview background',
        resetPositions: 'Auto align',
        dragHint: 'Click the logo, name, or baseline to drag or nudge with arrow keys.',
        catalogLoading: 'Loading Google Fonts...',
        catalogLoaded: 'Google Fonts ready',
        catalogFallback: 'Built-in Google Fonts list',
      },
      projects: {
        title: 'Local projects',
        subtitle: 'Saved automatically in your browser. Duplicate a project to branch an exploration.',
        newProject: 'New',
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
        title: 'Export',
        target: 'Target',
        targets: {
          grid: 'Grid only',
          symbol: 'Symbol only',
          fullLogo: 'Active lockup',
          lockupPack: 'Variants pack (.zip)',
          portfolio: 'Portfolio Sheet',
        },
        format: 'Format',
        svgTextMode: 'SVG typography',
        svgEditable: 'Editable text',
        svgOutlines: 'Vector outlines',
        svgOutlinesNote: 'Converts brand name and baseline into pure Illustrator vector curves.',
        resolution: 'Resolution',
        background: 'Background',
        bgTransparent: 'Transparent',
        bgLight: 'Light',
        bgDark: 'Dark',
        bgCustom: 'Custom',
        download: 'Download',
        copySvg: 'Copy SVG',
        copied: 'SVG copied',
        vectorizing: 'Vectorizing...',
      },
      emptySymbolHint: 'Click or drag across grid cells to sculpt your logo',
    },
  },
};

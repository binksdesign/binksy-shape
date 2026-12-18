import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  ArrowsClockwise,
  BookmarkSimple,
  CaretDown,
  Check,
  Circle,
  Copy,
  Cube,
  Desktop,
  DotsThree,
  DownloadSimple,
  Eraser,
  Eye,
  EyeSlash,
  FloppyDisk,
  Globe,
  Hand,
  Image as ImageIcon,
  LineSegment,
  MagnifyingGlass,
  Package,
  PaintBucket,
  PencilSimple,
  Plus,
  Polygon,
  Rectangle,
  Shapes,
  Shuffle,
  SidebarSimple,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import type {
  CustomGridPreset,
  ExportTarget,
  GridFamilyId,
  GridParamKey,
  GridParams,
  Language,
  LockupConfig,
  LockupPlacement,
  LockupRatioPreset,
  LockupVariant,
  PerspectiveConfig,
  PrimitiveShape,
  ProjectDocument,
  StudioStage,
  StudioTool,
  SymmetryMode,
  ThemeMode,
} from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import {
  createGridConfig,
  generateGridCurves,
  generateSurpriseGrid,
  getActiveGridParams,
  getPresetsByFamily,
  GRID_FAMILIES,
  primitivesToCurves,
} from '@/engine/grids';
import {
  applyPerspectivePreset,
  createDefaultPerspective,
  isPerspectiveActive,
  PERSPECTIVE_PRESETS,
} from '@/engine/perspective';
import {
  buildPlanarGraph,
  curveToSvgPath,
  mergeFacesSeamless,
  paintFacesPerCell,
} from '@/engine/planarBuilder';
import { buildMiniatureSvg, LOCKUP_RATIO_PRESETS } from '@/engine/exportEngine';
import {
  CURATED_GOOGLE_FONTS,
  detectInstalledSystemFonts,
  ensureGoogleFontLoaded,
  importLocalFontFiles,
  loadGoogleFontsCatalog,
  queryAllLocalComputerFonts,
  registerCustomLocalFamily,
  supportsQueryLocalFonts,
  type FontSource,
  type GoogleFontCategory,
  type GoogleFontEntry,
} from '@/engine/googleFonts';
import { makeId } from '@/storage/projectStore';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { BrandMark } from './BrandMark';
import { CalmSwitch } from './CalmSwitch';
import { Tooltip } from './Tooltip';
import { SymbolCanvas } from './SymbolCanvas';
import { LockupCanvas, type LockupSelectableTarget } from './LockupCanvas';
import { MicroPreview } from './MicroPreview';
import { ProjectsModal } from './ProjectsModal';
import { ExportModal } from './ExportModal';

interface StudioAppProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  projects: ProjectDocument[];
  activeProject: ProjectDocument;
  customGrids: CustomGridPreset[];
  customGridSignal: number;
  onSaveCustomGrid: (name: string, project: ProjectDocument) => void;
  onDeleteCustomGrid: (id: string) => void;
  onUpdateProject: (updated: ProjectDocument) => void;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, presetId?: string) => void;
  onDuplicateProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProject: (project: ProjectDocument) => void;
  onGoHome: () => void;
}

const SWATCH_COLORS = [
  '#141518',
  '#EA581D',
  '#F4F4F2',
  '#2563EB',
  '#0D9488',
  '#DC2626',
  '#D97706',
];

const LOCKUP_BG_PRESETS = ['#FFFFFF', '#F4F4F2', '#141518', '#EA581D', '#E8E6E1'];

const RATIO_KEYS: LockupRatioPreset[] = ['1:1', '1:1.618', '3:2', '2:1', '4:3', '16:9'];
const SYMMETRY_MODES: SymmetryMode[] = ['none', 'mirrorX', 'mirrorY', 'quad', 'radial4', 'radial6', 'radial8'];

function MiniPresetIcon({ presetId }: { presetId: string }) {
  const paths = useMemo(() => {
    const cfg = createGridConfig(presetId);
    return generateGridCurves(cfg).slice(0, 36).map(curveToSvgPath);
  }, [presetId]);

  return (
    <svg viewBox="0 0 1000 1000" className="w-8 h-8 shrink-0" aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="14" />
      ))}
    </svg>
  );
}

function MiniCustomGridIcon({ grid }: { grid: CustomGridPreset }) {
  const paths = useMemo(() => {
    const base = generateGridCurves(grid.baseGrid);
    const prims = primitivesToCurves(grid.primitives);
    return [...base, ...prims].slice(0, 36).map(curveToSvgPath);
  }, [grid]);

  return (
    <svg viewBox="0 0 1000 1000" className="w-7 h-7 shrink-0" aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="14" />
      ))}
    </svg>
  );
}

export function StudioApp({
  language,
  onLanguageChange,
  theme,
  onThemeToggle,
  soundEnabled,
  onSoundToggle,
  projects,
  activeProject,
  customGrids,
  customGridSignal,
  onSaveCustomGrid,
  onDeleteCustomGrid,
  onUpdateProject,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onImportProject,
  onGoHome,
}: StudioAppProps) {
  const t = TRANSLATIONS[language];
  const [stage, setStage] = useState<StudioStage>('symbol');
  const [tool, setTool] = useState<StudioTool>('shapeBuilder');
  const [inspectorTab, setInspectorTab] = useState<'grid' | 'shape' | 'perspective' | 'ref'>('grid');
  const [lockupTab, setLockupTab] = useState<'text' | 'layout'>('text');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [selectedFamily, setSelectedFamily] = useState<GridFamilyId>(activeProject.grid.family);

  // Progressive disclosure popovers — zero permanent clutter on screen!
  const [familyMenuOpen, setFamilyMenuOpen] = useState(false);
  const [drawMenuOpen, setDrawMenuOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [gridSettingsOpen, setGridSettingsOpen] = useState(false);

  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportInitialTarget, setExportInitialTarget] = useState<ExportTarget | null>(null);
  const [customGridName, setCustomGridName] = useState('');

  const [lockupSnapEnabled, setLockupSnapEnabled] = useState(true);
  const [selectedLockupTarget, setSelectedLockupTarget] = useState<LockupSelectableTarget | null>(null);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editingVariantName, setEditingVariantName] = useState('');

  const [undoStack, setUndoStack] = useState<ProjectDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectDocument[]>([]);

  const [fontsCatalog, setFontsCatalog] = useState<GoogleFontEntry[]>(CURATED_GOOGLE_FONTS);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'full' | 'fallback'>('loading');
  const [localFonts, setLocalFonts] = useState<GoogleFontEntry[]>([]);
  const [localScanStatus, setLocalScanStatus] = useState<'idle' | 'loading' | 'loaded' | 'unsupported' | 'denied'>('idle');
  const [fontSource, setFontSource] = useState<FontSource>('google');
  const [fontTarget, setFontTarget] = useState<'brandName' | 'baseline'>('brandName');
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<GoogleFontCategory | 'all'>('all');
  const [fontScrollTop, setFontScrollTop] = useState(0);

  const refUploadInput = useRef<HTMLInputElement>(null);
  const localFontUploadInput = useRef<HTMLInputElement>(null);
  const fontListRef = useRef<HTMLDivElement>(null);

  const FONT_ROW_HEIGHT = 34;
  const FONT_VIEWPORT_HEIGHT = 172;

  useEffect(() => {
    setSelectedFamily(activeProject.grid.family);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedLockupTarget(null);
    setEditingVariantId(null);
  }, [activeProject.id]);

  useEffect(() => {
    setFamilyMenuOpen(false);
    setDrawMenuOpen(false);
    setPrefsOpen(false);
    setVariantsOpen(false);
  }, [stage, inspectorTab]);

  // Auto-store Variant 1 when entering Lockup mode so every adjustment is visibly stored in a variant
  useEffect(() => {
    if (stage !== 'lockup') return;
    const existing = activeProject.lockupVariants ?? [];
    if (existing.length === 0) {
      const placeLabel = t.studio.lockup.placements[activeProject.lockup.placement];
      const first: LockupVariant = {
        id: makeId('lvar'),
        name: `V1 · ${placeLabel}`,
        createdAt: new Date().toISOString(),
        config: JSON.parse(JSON.stringify(activeProject.lockup)),
      };
      onUpdateProject({
        ...activeProject,
        lockupVariants: [first],
        activeLockupVariantId: first.id,
        updatedAt: new Date().toISOString(),
      });
    } else if (
      !activeProject.activeLockupVariantId ||
      !existing.some((v) => v.id === activeProject.activeLockupVariantId)
    ) {
      onUpdateProject({
        ...activeProject,
        activeLockupVariantId: existing[0].id,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [stage, activeProject, onUpdateProject, t.studio.lockup.placements]);

  useEffect(() => {
    if (customGridSignal > 0) {
      setStage('symbol');
      setSelectedFamily('free');
      setInspectorTab('grid');
      setInspectorOpen(true);
      setTool('drawCircle');
    }
  }, [customGridSignal]);

  useEffect(() => {
    let active = true;
    loadGoogleFontsCatalog().then((res) => {
      if (!active) return;
      setFontsCatalog(res.fonts.map((f) => ({ ...f, source: 'google' as const })));
      setCatalogStatus(res.source);
    });
    const detected = detectInstalledSystemFonts();
    if (detected.length > 0) {
      setLocalFonts(detected);
    }
    return () => {
      active = false;
    };
  }, []);

  const graph = useMemo(() => {
    const baseCurves = generateGridCurves(activeProject.grid);
    const primCurves = primitivesToCurves(activeProject.primitives);
    return buildPlanarGraph(baseCurves, primCurves, activeProject.symmetry);
  }, [activeProject.grid, activeProject.primitives, activeProject.symmetry]);

  const activeGridParams = useMemo(
    () => getActiveGridParams(activeProject.grid),
    [activeProject.grid],
  );

  const commitChange = useCallback(
    (updater: (prev: ProjectDocument) => ProjectDocument, recordHistory = true) => {
      if (recordHistory) {
        setUndoStack((prev) => [...prev.slice(-39), activeProject]);
        setRedoStack([]);
      }
      const next = updater(activeProject);
      onUpdateProject({ ...next, updatedAt: new Date().toISOString() });
    },
    [activeProject, onUpdateProject],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-39), activeProject]);
    arcadeSynth.playClick();
    onUpdateProject(previous);
  }, [undoStack, activeProject, onUpdateProject]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), activeProject]);
    arcadeSynth.playClick();
    onUpdateProject(next);
  }, [redoStack, activeProject, onUpdateProject]);

  const handleToggleGrid = useCallback(() => {
    arcadeSynth.playClick();
    commitChange((p) => ({ ...p, showGrid: !p.showGrid }), false);
  }, [commitChange]);

  const handleStartCustomGrid = useCallback(() => {
    arcadeSynth.playGridSwap();
    const blankGrid = createGridConfig('free-blank');
    setStage('symbol');
    setSelectedFamily('free');
    setInspectorTab('grid');
    setInspectorOpen(true);
    setFamilyMenuOpen(false);
    setTool('drawCircle');
    commitChange((prev) => ({
      ...prev,
      grid: blankGrid,
      primitives: [],
      shapes: [],
      showGrid: true,
    }));
  }, [commitChange]);

  const handleUpdatePerspective = useCallback(
    (next: PerspectiveConfig, recordHistory = true) => {
      commitChange((prev) => ({ ...prev, perspective: next }), recordHistory);
    },
    [commitChange],
  );

  const selectTool = useCallback((nextTool: StudioTool) => {
    arcadeSynth.playClick();
    setTool(nextTool);
    setDrawMenuOpen(false);
    if (nextTool === 'perspective') {
      setInspectorTab('perspective');
      setInspectorOpen(true);
    } else if (nextTool === 'livePaint') {
      setInspectorTab('shape');
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectsOpen(false);
        setExportOpen(false);
        setFamilyMenuOpen(false);
        setDrawMenuOpen(false);
        setPrefsOpen(false);
        setVariantsOpen(false);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (stage !== 'symbol') return;
      const k = e.key.toLowerCase();
      if (k === 'm') setTool('shapeBuilder');
      else if (k === 'k') setTool('livePaint');
      else if (k === 'e') setTool('eraser');
      else if (k === 'w') {
        setTool('perspective');
        setInspectorTab('perspective');
        setInspectorOpen(true);
      } else if (k === 'c') setTool('drawCircle');
      else if (k === 't') setTool('drawTangentCircle');
      else if (k === 'l') setTool('drawLine');
      else if (k === 'r') setTool('drawRect');
      else if (k === 'p') setTool('drawPolygon');
      else if (k === 'h') setTool('pan');
      else if (k === 'g') {
        e.preventDefault();
        handleToggleGrid();
      } else if (k === 'n' && !e.metaKey && !e.ctrlKey) {
        handleStartCustomGrid();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleToggleGrid, handleStartCustomGrid, stage]);

  const handleMergeFaces = useCallback(
    (faceKeys: string[]) => {
      if (faceKeys.length === 0) return;
      arcadeSynth.playMerge();

      commitChange((prev) => ({
        ...prev,
        shapes: mergeFacesSeamless(prev.shapes, graph, faceKeys, prev.activeColor, () => makeId('shape')),
      }));
    },
    [commitChange, graph],
  );

  const handleSubtractFaces = useCallback(
    (faceKeys: string[]) => {
      if (faceKeys.length === 0) return;
      const toRemove = new Set(faceKeys);
      arcadeSynth.playSubtract();

      commitChange((prev) => {
        const nextShapes = prev.shapes
          .map((s) => ({
            ...s,
            faceKeys: s.faceKeys.filter((k) => !toRemove.has(k)),
          }))
          .filter((s) => s.faceKeys.length > 0);
        return { ...prev, shapes: nextShapes };
      });
    },
    [commitChange],
  );

  const handlePaintFaces = useCallback(
    (faceKeys: string[]) => {
      if (faceKeys.length === 0) return;
      arcadeSynth.playPaint();
      commitChange((prev) => ({
        ...prev,
        shapes: paintFacesPerCell(prev.shapes, graph, faceKeys, prev.activeColor, () => makeId('shape')),
      }));
    },
    [commitChange, graph],
  );

  const handleAddPrimitive = useCallback(
    (prim: PrimitiveShape) => {
      arcadeSynth.playGridSwap();
      commitChange((prev) => ({
        ...prev,
        primitives: [...prev.primitives, prim],
      }));
    },
    [commitChange],
  );

  const handleQuickAddBlock = (kind: 'circle' | 'square' | 'cross' | 'diag' | 'hex') => {
    arcadeSynth.playGridSwap();
    const existingCount = activeProject.primitives.length;
    const stepR = Math.max(85, 330 - (existingCount % 4) * 65);
    const additions: PrimitiveShape[] = [];
    if (kind === 'circle') {
      additions.push({ id: makeId('prim'), kind: 'circle', cx: 500, cy: 500, r: stepR });
    } else if (kind === 'square') {
      const side = stepR * 1.65;
      additions.push({
        id: makeId('prim'),
        kind: 'rect',
        x: 500 - side / 2,
        y: 500 - side / 2,
        w: side,
        h: side,
      });
    } else if (kind === 'cross') {
      additions.push(
        { id: makeId('prim'), kind: 'line', x1: 110, y1: 500, x2: 890, y2: 500 },
        { id: makeId('prim'), kind: 'line', x1: 500, y1: 110, x2: 500, y2: 890 },
      );
    } else if (kind === 'diag') {
      additions.push(
        { id: makeId('prim'), kind: 'line', x1: 110, y1: 110, x2: 890, y2: 890 },
        { id: makeId('prim'), kind: 'line', x1: 890, y1: 110, x2: 110, y2: 890 },
      );
    } else if (kind === 'hex') {
      additions.push({
        id: makeId('prim'),
        kind: 'polygon',
        cx: 500,
        cy: 500,
        r: stepR,
        sides: 6,
        rotation: -Math.PI / 2,
      });
    }
    commitChange((prev) => ({
      ...prev,
      primitives: [...prev.primitives, ...additions],
    }));
  };

  const handleUpdateGridParam = <K extends keyof GridParams>(key: K, value: GridParams[K]) => {
    commitChange(
      (prev) => ({
        ...prev,
        grid: {
          ...prev.grid,
          params: {
            ...prev.grid.params,
            [key]: value,
          },
        },
      }),
      false,
    );
  };

  const handleSelectPreset = (presetId: string) => {
    arcadeSynth.playGridSwap();
    const nextGrid = createGridConfig(presetId);
    setSelectedFamily(nextGrid.family);
    commitChange((prev) => ({
      ...prev,
      grid: nextGrid,
      shapes: [],
      showGrid: true,
    }));
  };

  const handleLoadCustomGrid = (custom: CustomGridPreset) => {
    arcadeSynth.playGridSwap();
    setSelectedFamily(custom.baseGrid.family);
    commitChange((prev) => ({
      ...prev,
      grid: JSON.parse(JSON.stringify(custom.baseGrid)),
      primitives: JSON.parse(JSON.stringify(custom.primitives)),
      symmetry: custom.symmetry,
      shapes: [],
      showGrid: true,
    }));
  };

  const handleSurprise = () => {
    arcadeSynth.playSurprise();
    const surprise = generateSurpriseGrid(activeProject.grid.presetId);
    setSelectedFamily(surprise.family);
    commitChange((prev) => ({
      ...prev,
      grid: surprise,
      shapes: [],
      showGrid: true,
    }));
  };

  const handlePinSnapshot = () => {
    if (activeProject.snapshots.length >= 12) return;
    arcadeSynth.playDuplicate();
    const previewSvg = buildMiniatureSvg(activeProject, graph);
    commitChange((prev) => ({
      ...prev,
      snapshots: [
        {
          id: makeId('snap'),
          name: `V${prev.snapshots.length + 1}`,
          createdAt: new Date().toISOString(),
          grid: JSON.parse(JSON.stringify(prev.grid)),
          primitives: JSON.parse(JSON.stringify(prev.primitives)),
          shapes: JSON.parse(JSON.stringify(prev.shapes)),
          symmetry: prev.symmetry,
          globalCornerRadius: prev.globalCornerRadius,
          perspective: JSON.parse(JSON.stringify(prev.perspective)),
          previewSvg,
        },
        ...prev.snapshots,
      ].slice(0, 12),
    }));
  };

  const handleRestoreSnapshot = (snapId: string) => {
    const snap = activeProject.snapshots.find((s) => s.id === snapId);
    if (!snap) return;
    arcadeSynth.playGridSwap();
    setSelectedFamily(snap.grid.family);
    commitChange((prev) => ({
      ...prev,
      grid: JSON.parse(JSON.stringify(snap.grid)),
      primitives: JSON.parse(JSON.stringify(snap.primitives)),
      shapes: JSON.parse(JSON.stringify(snap.shapes)),
      symmetry: snap.symmetry,
      globalCornerRadius: snap.globalCornerRadius,
      perspective: snap.perspective
        ? JSON.parse(JSON.stringify(snap.perspective))
        : createDefaultPerspective(),
    }));
  };

  const handleDeleteSnapshot = (snapId: string) => {
    arcadeSynth.playSubtract();
    commitChange((prev) => ({
      ...prev,
      snapshots: prev.snapshots.filter((s) => s.id !== snapId),
    }));
  };

  const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      arcadeSynth.playGridSwap();
      commitChange((prev) => ({
        ...prev,
        reference: {
          dataUrl: String(reader.result || ''),
          name: file.name,
          opacity: 0.35,
          scale: 0.9,
          offsetX: 0,
          offsetY: 0,
          visible: true,
        },
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUpdateLockup = useCallback(
    (patch: Partial<LockupConfig>) => {
      commitChange(
        (prev) => {
          const nextLockup: LockupConfig = { ...prev.lockup, ...patch };
          const activeId = prev.activeLockupVariantId;
          const nextVariants =
            activeId && Array.isArray(prev.lockupVariants)
              ? prev.lockupVariants.map((v) => {
                  if (v.id !== activeId) return v;
                  let nextName = v.name;
                  if (patch.placement && patch.placement !== prev.lockup.placement) {
                    const autoMatch = /^V(\d+)\s*·\s*.+$/.exec(v.name);
                    if (autoMatch) {
                      nextName = `V${autoMatch[1]} · ${t.studio.lockup.placements[nextLockup.placement]}`;
                    }
                  }
                  return {
                    ...v,
                    name: nextName,
                    config: JSON.parse(JSON.stringify(nextLockup)),
                  };
                })
              : prev.lockupVariants;
          return {
            ...prev,
            lockup: nextLockup,
            lockupVariants: nextVariants,
          };
        },
        false,
      );
    },
    [commitChange, t.studio.lockup.placements],
  );

  const lockupVariants = activeProject.lockupVariants ?? [];

  const handleAddLockupVariant = useCallback(() => {
    arcadeSynth.playDuplicate();
    const cur = activeProject.lockup;
    const placeLabel = t.studio.lockup.placements[cur.placement];
    const nextNum = (activeProject.lockupVariants?.length ?? 0) + 1;
    const autoName = `V${nextNum} · ${placeLabel}`;
    const entry: LockupVariant = {
      id: makeId('lvar'),
      name: autoName,
      createdAt: new Date().toISOString(),
      config: JSON.parse(JSON.stringify(cur)),
    };
    setEditingVariantId(null);
    commitChange(
      (prev) => ({
        ...prev,
        lockupVariants: [...(prev.lockupVariants ?? []), entry],
        activeLockupVariantId: entry.id,
      }),
      false,
    );
  }, [activeProject.lockup, activeProject.lockupVariants, commitChange, t.studio.lockup.placements]);

  const handleRenameLockupVariant = useCallback(
    (variantId: string, nextName: string) => {
      const cleaned = nextName.trim();
      setEditingVariantId(null);
      if (!cleaned) return;
      commitChange(
        (prev) => ({
          ...prev,
          lockupVariants: (prev.lockupVariants ?? []).map((v) =>
            v.id === variantId ? { ...v, name: cleaned } : v,
          ),
        }),
        false,
      );
    },
    [commitChange],
  );

  const handleGenerateLockupKit = useCallback(() => {
    arcadeSynth.playMerge();
    const base: LockupConfig = JSON.parse(JSON.stringify(activeProject.lockup));
    const now = new Date().toISOString();
    const presets: Array<{ name: string; patch: Partial<LockupConfig> }> = [
      {
        name: language === 'fr' ? 'Horizontal (Droite)' : 'Horizontal (Right)',
        patch: {
          placement: 'right',
          ratioPreset: '16:9',
          showBaseline: base.showBaseline,
          symbolOffsetX: 0,
          symbolOffsetY: 0,
          textOffsetX: 0,
          textOffsetY: 0,
          baselineOffsetX: 0,
          baselineOffsetY: 0,
        },
      },
      {
        name: language === 'fr' ? 'Empilé (Dessous)' : 'Stacked (Bottom)',
        patch: {
          placement: 'bottom',
          ratioPreset: '1:1',
          showBaseline: base.showBaseline,
          symbolOffsetX: 0,
          symbolOffsetY: 0,
          textOffsetX: 0,
          textOffsetY: 0,
          baselineOffsetX: 0,
          baselineOffsetY: 0,
        },
      },
      {
        name: language === 'fr' ? 'Compact (Sans baseline)' : 'Compact (No baseline)',
        patch: {
          placement: 'right',
          ratioPreset: '3:2',
          showBaseline: false,
          symbolOffsetX: 0,
          symbolOffsetY: 0,
          textOffsetX: 0,
          textOffsetY: 0,
          baselineOffsetX: 0,
          baselineOffsetY: 0,
        },
      },
      {
        name: language === 'fr' ? 'Inversé (Dessus)' : 'Inverted (Top)',
        patch: {
          placement: 'top',
          ratioPreset: '4:3',
          showBaseline: base.showBaseline,
          symbolOffsetX: 0,
          symbolOffsetY: 0,
          textOffsetX: 0,
          textOffsetY: 0,
          baselineOffsetX: 0,
          baselineOffsetY: 0,
        },
      },
    ];

    const created: LockupVariant[] = presets.map((p) => ({
      id: makeId('lvar'),
      name: p.name,
      createdAt: now,
      config: { ...JSON.parse(JSON.stringify(base)), ...p.patch },
    }));

    commitChange(
      (prev) => {
        const existing = prev.lockupVariants ?? [];
        const existingNames = new Set(existing.map((e) => e.name));
        const toAdd = created.filter((c) => !existingNames.has(c.name));
        const nextList = [...existing, ...toAdd];
        const firstActive = toAdd[0] ?? existing[0] ?? created[0];
        return {
          ...prev,
          lockup: JSON.parse(JSON.stringify(firstActive.config)),
          lockupVariants: nextList,
          activeLockupVariantId: firstActive.id,
        };
      },
      false,
    );
  }, [activeProject.lockup, commitChange, language]);

  const handleSelectLockupVariant = useCallback(
    (variantId: string) => {
      const found = lockupVariants.find((v) => v.id === variantId);
      if (!found) return;
      arcadeSynth.playClick();
      commitChange(
        (prev) => ({
          ...prev,
          lockup: JSON.parse(JSON.stringify(found.config)),
          activeLockupVariantId: found.id,
        }),
        false,
      );
    },
    [commitChange, lockupVariants],
  );

  const handleDuplicateLockupVariant = useCallback(
    (variantId: string) => {
      const found = lockupVariants.find((v) => v.id === variantId);
      if (!found) return;
      arcadeSynth.playDuplicate();
      const copy: LockupVariant = {
        id: makeId('lvar'),
        name: `${found.name} (${t.studio.projects.copySuffix})`,
        createdAt: new Date().toISOString(),
        config: JSON.parse(JSON.stringify(found.config)),
      };
      commitChange(
        (prev) => ({
          ...prev,
          lockup: JSON.parse(JSON.stringify(copy.config)),
          lockupVariants: [...(prev.lockupVariants ?? []), copy],
          activeLockupVariantId: copy.id,
        }),
        false,
      );
    },
    [commitChange, lockupVariants, t.studio.projects.copySuffix],
  );

  const handleDeleteLockupVariant = useCallback(
    (variantId: string) => {
      arcadeSynth.playSubtract();
      setEditingVariantId((cur) => (cur === variantId ? null : cur));
      commitChange(
        (prev) => {
          const filtered = (prev.lockupVariants ?? []).filter((v) => v.id !== variantId);
          const wasActive = prev.activeLockupVariantId === variantId;
          const nextActive = wasActive ? (filtered[0] ?? null) : null;
          return {
            ...prev,
            lockup: nextActive ? JSON.parse(JSON.stringify(nextActive.config)) : prev.lockup,
            lockupVariants: filtered,
            activeLockupVariantId: wasActive ? (nextActive?.id ?? null) : prev.activeLockupVariantId,
          };
        },
        false,
      );
    },
    [commitChange],
  );

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    const pool = fontSource === 'local' ? localFonts : fontsCatalog;
    return pool.filter((f) => {
      if (fontCategory !== 'all' && f.category !== fontCategory) return false;
      if (q && !f.family.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [fontsCatalog, localFonts, fontSource, fontSearch, fontCategory]);

  // Reset virtual scroll position cleanly when switching source, category or search query
  useEffect(() => {
    setFontScrollTop(0);
    if (fontListRef.current) {
      fontListRef.current.scrollTop = 0;
    }
  }, [fontSource, fontCategory, fontSearch]);

  const visibleFontStart = Math.max(0, Math.floor(fontScrollTop / FONT_ROW_HEIGHT) - 4);
  const visibleFontEnd = Math.min(
    filteredFonts.length,
    Math.ceil((fontScrollTop + FONT_VIEWPORT_HEIGHT) / FONT_ROW_HEIGHT) + 6,
  );
  const visibleFonts = useMemo(
    () => filteredFonts.slice(visibleFontStart, visibleFontEnd),
    [filteredFonts, visibleFontStart, visibleFontEnd],
  );

  // Gently lazy-load visible Google Fonts so every visible row previews in its real typeface
  useEffect(() => {
    if (stage !== 'lockup' || lockupTab !== 'text' || fontSource !== 'google') return;
    const timer = window.setTimeout(() => {
      for (const f of visibleFonts) {
        if (f.source !== 'local') {
          ensureGoogleFontLoaded(f.family, f.weights);
        }
      }
    }, 140);
    return () => window.clearTimeout(timer);
  }, [stage, lockupTab, fontSource, visibleFonts]);

  const activeTextStyle = activeProject.lockup[fontTarget];
  const updateActiveTextStyle = useCallback(
    (patch: Partial<LockupConfig['brandName']>) => {
      handleUpdateLockup({
        [fontTarget]: {
          ...activeTextStyle,
          ...patch,
        },
      } as Partial<LockupConfig>);
    },
    [activeTextStyle, fontTarget, handleUpdateLockup],
  );

  const selectFontEntry = useCallback(
    (entry: GoogleFontEntry, scrollIndex?: number) => {
      arcadeSynth.playClick();
      if (entry.source !== 'local') {
        ensureGoogleFontLoaded(entry.family, entry.weights);
      }
      const bestWeight = entry.weights.includes(activeTextStyle.fontWeight)
        ? activeTextStyle.fontWeight
        : entry.weights[Math.floor(entry.weights.length / 2)] ?? 400;
      updateActiveTextStyle({ fontFamily: entry.family, fontWeight: bestWeight });

      if (scrollIndex !== undefined && fontListRef.current) {
        const listEl = fontListRef.current;
        const itemTop = scrollIndex * FONT_ROW_HEIGHT;
        const itemBottom = itemTop + FONT_ROW_HEIGHT;
        if (itemTop < listEl.scrollTop) {
          listEl.scrollTop = itemTop;
          setFontScrollTop(itemTop);
        } else if (itemBottom > listEl.scrollTop + FONT_VIEWPORT_HEIGHT) {
          const nextTop = itemBottom - FONT_VIEWPORT_HEIGHT + 8;
          listEl.scrollTop = nextTop;
          setFontScrollTop(nextTop);
        }
      }
    },
    [activeTextStyle.fontWeight, updateActiveTextStyle],
  );

  const handleFontListKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (filteredFonts.length === 0) return;
      e.preventDefault();
      e.stopPropagation();

      const curIdx = filteredFonts.findIndex(
        (f) => f.family.toLowerCase() === activeTextStyle.fontFamily.toLowerCase(),
      );
      const nextIdx =
        e.key === 'ArrowDown'
          ? curIdx < 0
            ? 0
            : Math.min(filteredFonts.length - 1, curIdx + 1)
          : curIdx <= 0
            ? 0
            : curIdx - 1;

      const targetFont = filteredFonts[nextIdx];
      if (targetFont) {
        selectFontEntry(targetFont, nextIdx);
      }
    },
    [activeTextStyle.fontFamily, filteredFonts, selectFontEntry],
  );

  const handleScanComputerFonts = useCallback(async () => {
    arcadeSynth.playClick();
    setLocalScanStatus('loading');
    const res = await queryAllLocalComputerFonts();
    setLocalScanStatus(res.status);
    if (res.fonts.length > 0) {
      setLocalFonts((prev) => {
        const merged = new Map<string, GoogleFontEntry>();
        for (const item of prev) merged.set(item.family.toLowerCase(), item);
        for (const item of res.fonts) merged.set(item.family.toLowerCase(), item);
        return Array.from(merged.values()).sort((a, b) => a.family.localeCompare(b.family));
      });
    }
  }, []);

  const handleUploadLocalFontFiles = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const added = await importLocalFontFiles(files);
      e.target.value = '';
      if (added.length > 0) {
        setLocalFonts((prev) => {
          const merged = new Map<string, GoogleFontEntry>();
          for (const item of prev) merged.set(item.family.toLowerCase(), item);
          for (const item of added) merged.set(item.family.toLowerCase(), item);
          return Array.from(merged.values()).sort((a, b) => a.family.localeCompare(b.family));
        });
        setFontSource('local');
        selectFontEntry(added[0], 0);
      }
    },
    [selectFontEntry],
  );

  const familyPresets = useMemo(
    () => getPresetsByFamily(selectedFamily),
    [selectedFamily],
  );

  const drawSubTools: Array<{
    id: StudioTool;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
  }> = [
    { id: 'drawCircle', label: t.studio.tools.drawCircle, shortcut: 'C', icon: <Circle size={17} weight="regular" /> },
    { id: 'drawTangentCircle', label: t.studio.tools.drawTangentCircle, shortcut: 'T', icon: <ArrowsClockwise size={17} weight="regular" /> },
    { id: 'drawLine', label: t.studio.tools.drawLine, shortcut: 'L', icon: <LineSegment size={17} weight="regular" /> },
    { id: 'drawRect', label: t.studio.tools.drawRect, shortcut: 'R', icon: <Rectangle size={17} weight="regular" /> },
    { id: 'drawPolygon', label: t.studio.tools.drawPolygon, shortcut: 'P', icon: <Polygon size={17} weight="regular" /> },
    { id: 'pan', label: t.studio.tools.pan, shortcut: 'H', icon: <Hand size={17} weight="regular" /> },
  ];

  const activeDrawSub = drawSubTools.find((d) => d.id === tool);
  const perspEnabled = isPerspectiveActive(activeProject.perspective);

  const renderGridSlider = (
    key: GridParamKey,
    label: string,
    min: number,
    max: number,
    step: number,
    formatValue: (v: number) => string,
  ) => {
    const enabled = activeGridParams.has(key);
    const value = activeProject.grid.params[key] as number;
    const inner = (
      <div className={enabled ? '' : 'opacity-30 cursor-not-allowed'}>
        <div className="flex justify-between text-[12px] mb-1.5">
          <span className="text-[var(--ink-muted)]">{label}</span>
          <span className="num-tabular font-medium text-[var(--ink)]">
            {enabled ? formatValue(value) : '—'}
          </span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={!enabled}
          value={value}
          onChange={(e) => handleUpdateGridParam(key, Number(e.target.value) as GridParams[typeof key])}
          className="calm-range"
        />
      </div>
    );
    if (!enabled) {
      return (
        <Tooltip key={key} label={t.studio.panels.notApplicable} placement="left" className="block w-full">
          {inner}
        </Tooltip>
      );
    }
    return <div key={key}>{inner}</div>;
  };

  const anyPopoverOpen = familyMenuOpen || drawMenuOpen || prefsOpen || variantsOpen;

  return (
    <div className="relative h-[100dvh] w-full bg-[var(--bg)] text-[var(--ink)] overflow-hidden select-none">
      {/* Click-away backdrop for floating popovers */}
      {anyPopoverOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20"
          onClick={() => {
            setFamilyMenuOpen(false);
            setDrawMenuOpen(false);
            setPrefsOpen(false);
            setVariantsOpen(false);
          }}
        />
      )}

      {/* FULL-BLEED CALM CANVAS STAGE */}
      <div className="absolute inset-0 flex">
        {stage === 'symbol' ? (
          <SymbolCanvas
            project={activeProject}
            graph={graph}
            tool={tool}
            language={language}
            theme={theme}
            inspectorOpen={inspectorOpen}
            onMergeFaces={handleMergeFaces}
            onSubtractFaces={handleSubtractFaces}
            onPaintFaces={handlePaintFaces}
            onAddPrimitive={handleAddPrimitive}
            onUpdatePerspective={handleUpdatePerspective}
            onSelectPerspectiveTool={() => selectTool('perspective')}
          />
        ) : (
          <LockupCanvas
            project={activeProject}
            graph={graph}
            language={language}
            inspectorOpen={inspectorOpen}
            snapEnabled={lockupSnapEnabled}
            onToggleSnap={() => setLockupSnapEnabled((s) => !s)}
            selectedTarget={selectedLockupTarget}
            onSelectTarget={(next) => {
              setSelectedLockupTarget(next);
              if (next === 'brand') setFontTarget('brandName');
              else if (next === 'baseline') setFontTarget('baseline');
            }}
            onUpdateLockup={handleUpdateLockup}
          />
        )}
      </div>

      {/* FLOATING MINIMAL TOP HEADER (zero border, sits above inspector so popovers never clip) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-40 h-16 px-4 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Home mark + Project pill + subtle Duplicate */}
        <div className="pointer-events-auto flex items-center gap-1.5 min-w-0">
          <Tooltip label={t.nav.backHome} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onGoHome();
              }}
              aria-label={t.nav.backHome}
              className="btn-soft w-9 h-9 rounded-full surface-card flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)] shrink-0"
            >
              <BrandMark className="w-5 h-5" />
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setProjectsOpen(true);
            }}
            className="btn-soft h-9 pl-3.5 pr-3 rounded-full surface-card text-[13px] font-medium text-[var(--ink)] inline-flex items-center gap-1.5 max-w-[175px] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <span className="truncate">{activeProject.name}</span>
            <CaretDown size={13} weight="regular" className="text-[var(--ink-muted)] shrink-0" />
          </button>

          <Tooltip label={t.studio.projects.duplicate} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playDuplicate();
                onDuplicateProject(activeProject.id);
              }}
              aria-label={t.studio.projects.duplicate}
              className="btn-soft hidden sm:flex w-8 h-8 rounded-full items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] cursor-pointer shrink-0"
            >
              <Copy size={15} weight="regular" />
            </button>
          </Tooltip>
        </div>

        {/* Center: Clean 2-Stage Segmented Pill */}
        <div className="pointer-events-auto flex items-center p-1 rounded-full surface-card shrink-0">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setStage('symbol');
            }}
            className={`btn-soft h-8 px-4 rounded-full text-[13px] font-medium cursor-pointer whitespace-nowrap ${
              stage === 'symbol'
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {t.studio.modeSymbol}
          </button>
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setStage('lockup');
            }}
            className={`btn-soft h-8 px-4 rounded-full text-[13px] font-medium cursor-pointer whitespace-nowrap ${
              stage === 'lockup'
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {t.studio.modeLockup}
          </button>
        </div>

        {/* Right: Undo/Redo + Preferences popover + Inspector toggle + Export */}
        <div className="pointer-events-auto flex items-center gap-1 shrink-0">
          <div className="hidden sm:flex items-center">
            <Tooltip label={t.studio.undo} shortcut="⌘Z" placement="bottom">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label={t.studio.undo}
                className="btn-soft w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-25 cursor-pointer"
              >
                <ArrowCounterClockwise size={16} weight="regular" />
              </button>
            </Tooltip>

            <Tooltip label={t.studio.redo} shortcut="⌘⇧Z" placement="bottom">
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label={t.studio.redo}
                className="btn-soft w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-25 cursor-pointer"
              >
                <ArrowClockwise size={16} weight="regular" />
              </button>
            </Tooltip>
          </div>

          {/* Quiet Preferences Popover (Sound / Theme / Language) */}
          <div className="relative">
            <Tooltip label={language === 'fr' ? 'Préférences' : 'Preferences'} placement="bottom">
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  setPrefsOpen((o) => !o);
                }}
                aria-label={language === 'fr' ? 'Préférences' : 'Preferences'}
                className={`btn-soft w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  prefsOpen
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                }`}
              >
                <DotsThree size={20} weight="bold" />
              </button>
            </Tooltip>

            {prefsOpen && (
              <div className="absolute right-0 top-11 z-40 w-[224px] rounded-[22px] surface-float p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[var(--ink)]">
                    {language === 'fr' ? 'Sons arcade' : 'Arcade sound'}
                  </span>
                  <CalmSwitch
                    checked={soundEnabled}
                    onChange={onSoundToggle}
                    ariaLabel={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[var(--ink)]">
                    {language === 'fr' ? 'Mode sombre' : 'Dark mode'}
                  </span>
                  <CalmSwitch
                    checked={theme === 'dark'}
                    onChange={() => {
                      arcadeSynth.playClick();
                      onThemeToggle();
                    }}
                    ariaLabel={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[13px] text-[var(--ink)]">
                    {language === 'fr' ? 'Langue' : 'Language'}
                  </span>
                  <div className="flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)]">
                    {(['fr', 'en'] as const).map((lng) => (
                      <button
                        key={lng}
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          onLanguageChange(lng);
                        }}
                        className={`h-6 px-2.5 rounded-full text-[11px] font-medium uppercase cursor-pointer ${
                          language === lng
                            ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {lng}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <Tooltip
            label={
              inspectorOpen
                ? language === 'fr'
                  ? 'Masquer le panneau'
                  : 'Hide panel'
                : language === 'fr'
                  ? 'Afficher le panneau'
                  : 'Show panel'
            }
            placement="bottom"
          >
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                setInspectorOpen((o) => !o);
              }}
              aria-label={inspectorOpen ? 'Masquer le panneau' : 'Afficher le panneau'}
              className={`btn-soft w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                inspectorOpen
                  ? 'text-[var(--ink)] bg-[var(--surface)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              <SidebarSimple size={16} weight="regular" />
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setExportOpen(true);
            }}
            className="btn-soft ml-1 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[13px] font-medium whitespace-nowrap cursor-pointer hover:opacity-90 shadow-[0_6px_18px_rgba(15,17,23,0.12)]"
          >
            <DownloadSimple size={14} weight="regular" />
            <span>{t.studio.exportBtn}</span>
          </button>
        </div>
      </header>

      {/* FLOATING LEFT VERTICAL TOOL CAPSULE (Symbol mode — inspired by Image 1 & 2) */}
      {stage === 'symbol' && (
        <aside
          aria-label="Outils de dessin"
          className="fixed left-4 sm:left-5 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-1 p-1.5 rounded-full surface-float"
        >
          <Tooltip label={t.studio.tools.shapeBuilder} shortcut="M" placement="right">
            <button
              type="button"
              onClick={() => selectTool('shapeBuilder')}
              aria-label={t.studio.tools.shapeBuilder}
              className={`btn-soft w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                tool === 'shapeBuilder'
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Shapes size={18} weight={tool === 'shapeBuilder' ? 'fill' : 'regular'} />
            </button>
          </Tooltip>

          <Tooltip label={t.studio.tools.livePaint} shortcut="K" placement="right">
            <button
              type="button"
              onClick={() => selectTool('livePaint')}
              aria-label={t.studio.tools.livePaint}
              className={`btn-soft relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                tool === 'livePaint'
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <PaintBucket size={18} weight={tool === 'livePaint' ? 'fill' : 'regular'} />
              <span
                aria-hidden="true"
                className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--surface)]"
                style={{ backgroundColor: activeProject.activeColor }}
              />
            </button>
          </Tooltip>

          <Tooltip label={t.studio.tools.eraser} shortcut="E" placement="right">
            <button
              type="button"
              onClick={() => selectTool('eraser')}
              aria-label={t.studio.tools.eraser}
              className={`btn-soft w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                tool === 'eraser'
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Eraser size={18} weight={tool === 'eraser' ? 'fill' : 'regular'} />
            </button>
          </Tooltip>

          {/* Compact draw shapes popover trigger (keeps the rail serene with 6 icons!) */}
          <div className="relative">
            <Tooltip
              label={
                activeDrawSub
                  ? activeDrawSub.label
                  : language === 'fr'
                    ? 'Tracer des formes'
                    : 'Draw shapes'
              }
              shortcut={activeDrawSub?.shortcut}
              placement="right"
            >
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  setDrawMenuOpen((o) => !o);
                }}
                aria-label={language === 'fr' ? 'Tracer des formes' : 'Draw shapes'}
                className={`btn-soft w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  activeDrawSub || drawMenuOpen
                    ? 'bg-[var(--ink)] text-[var(--surface)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                {activeDrawSub ? activeDrawSub.icon : <Plus size={18} weight="regular" />}
              </button>
            </Tooltip>

            {drawMenuOpen && (
              <div className="absolute left-14 top-1/2 -translate-y-1/2 z-40 flex items-center gap-1 p-1.5 rounded-full surface-float">
                {drawSubTools.map((sub) => {
                  const isAct = tool === sub.id;
                  return (
                    <Tooltip key={sub.id} label={sub.label} shortcut={sub.shortcut} placement="top">
                      <button
                        type="button"
                        onClick={() => selectTool(sub.id)}
                        aria-label={sub.label}
                        className={`btn-soft w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                          isAct
                            ? 'bg-[var(--ink)] text-[var(--surface)]'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                        }`}
                      >
                        {sub.icon}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            )}
          </div>

          <Tooltip label={t.studio.tools.perspective} shortcut="W" placement="right">
            <button
              type="button"
              onClick={() => selectTool('perspective')}
              aria-label={t.studio.tools.perspective}
              className={`btn-soft relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                tool === 'perspective'
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Cube size={18} weight={tool === 'perspective' ? 'fill' : 'regular'} />
              {perspEnabled && tool !== 'perspective' && (
                <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
              )}
            </button>
          </Tooltip>

          <span className="w-5 h-px bg-[var(--hairline)] my-0.5" />

          {/* Hide / Show Grid (G) right inside the calm tool capsule */}
          <Tooltip
            label={activeProject.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
            shortcut="G"
            placement="right"
          >
            <button
              type="button"
              onClick={handleToggleGrid}
              aria-label={activeProject.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
              className={`btn-soft w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                activeProject.showGrid
                  ? 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                  : 'bg-[var(--accent)] text-white'
              }`}
            >
              {activeProject.showGrid ? <Eye size={18} weight="regular" /> : <EyeSlash size={18} weight="regular" />}
            </button>
          </Tooltip>
        </aside>
      )}

      {/* BOTTOM-LEFT QUIET VARIANTES PILL (Symbol snapshots always; Lockup variants when right inspector is collapsed) */}
      {(stage === 'symbol' || !inspectorOpen) && (
      <div className="fixed bottom-5 left-4 sm:left-5 z-40">
        {variantsOpen && (
          <div className="mb-2.5 w-[320px] sm:w-[372px] rounded-[24px] surface-float p-3.5 space-y-3">
            {stage === 'symbol' ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--ink)]">
                    {t.studio.snapshots.title}{' '}
                    <span className="num-tabular text-[var(--ink-muted)] font-normal">
                      {activeProject.snapshots.length}/12
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handlePinSnapshot}
                    disabled={activeProject.snapshots.length >= 12}
                    className="btn-soft h-8 px-3 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35 hover:opacity-90"
                  >
                    <Plus size={13} weight="regular" />
                    <span>{t.studio.snapshots.pin}</span>
                  </button>
                </div>

                {activeProject.snapshots.length === 0 ? (
                  <p className="text-[12px] text-[var(--ink-muted)] py-3 text-center">
                    {t.studio.snapshots.empty}
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-[200px] overflow-y-auto">
                    {activeProject.snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="group relative rounded-[14px] bg-[var(--surface-subtle)] p-1.5 flex flex-col items-center gap-1 hover:bg-[var(--surface-hover)] transition-colors"
                      >
                        <Tooltip label={t.studio.snapshots.restore} placement="top">
                          <button
                            type="button"
                            onClick={() => handleRestoreSnapshot(snap.id)}
                            className="w-full flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <div
                              className="w-full aspect-square rounded-[10px] bg-[var(--surface)] p-1 text-[var(--ink)] overflow-hidden"
                              dangerouslySetInnerHTML={{ __html: snap.previewSvg }}
                            />
                            <span className="num-tabular text-[10.5px] font-medium text-[var(--ink-muted)]">
                              {snap.name}
                            </span>
                          </button>
                        </Tooltip>
                        <Tooltip label={t.studio.snapshots.delete} placement="top">
                          <button
                            type="button"
                            onClick={() => handleDeleteSnapshot(snap.id)}
                            aria-label={t.studio.snapshots.delete}
                            className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 right-1 w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--ink-muted)] hover:text-red-500 flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <Trash size={11} weight="regular" />
                          </button>
                        </Tooltip>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--ink)]">
                    {t.studio.lockup.variantsTitle}{' '}
                    <span className="num-tabular text-[var(--ink-muted)] font-normal">
                      {lockupVariants.length}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleGenerateLockupKit}
                      className="btn-soft h-8 px-2.5 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[11.5px] font-medium text-[var(--ink)] cursor-pointer"
                    >
                      {t.studio.lockup.generateKit}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddLockupVariant}
                      className="btn-soft h-8 px-3 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                    >
                      <Plus size={13} weight="regular" />
                      <span>{t.studio.lockup.addVariant}</span>
                    </button>
                  </div>
                </div>

                {lockupVariants.length === 0 ? (
                  <p className="text-[12px] text-[var(--ink-muted)] py-3 text-center leading-relaxed">
                    {t.studio.lockup.variantsEmpty}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {lockupVariants.map((variant) => {
                      const isActive = activeProject.activeLockupVariantId === variant.id;
                      return (
                        <div
                          key={variant.id}
                          className={`group rounded-[14px] px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                            isActive
                              ? 'bg-[var(--ink)] text-[var(--surface)]'
                              : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectLockupVariant(variant.id)}
                            className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isActive ? 'bg-[var(--accent)]' : 'bg-[var(--ink-muted)]/40'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-medium truncate">{variant.name}</p>
                              <p
                                className={`num-tabular text-[10.5px] ${
                                  isActive ? 'text-[var(--surface)]/70' : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {t.studio.lockup.placements[variant.config.placement]} · {variant.config.ratioPreset}
                                {!variant.config.showBaseline ? (language === 'fr' ? ' · Sans baseline' : ' · No baseline') : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <Tooltip label={t.studio.projects.duplicate} placement="top">
                              <button
                                type="button"
                                onClick={() => handleDuplicateLockupVariant(variant.id)}
                                aria-label={t.studio.projects.duplicate}
                                className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                                  isActive
                                    ? 'text-[var(--surface)]/80 hover:bg-white/15'
                                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                                }`}
                              >
                                <Copy size={12} weight="regular" />
                              </button>
                            </Tooltip>
                            <Tooltip label={t.studio.snapshots.delete} placement="top">
                              <button
                                type="button"
                                onClick={() => handleDeleteLockupVariant(variant.id)}
                                aria-label={t.studio.snapshots.delete}
                                className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                                  isActive
                                    ? 'text-[var(--surface)]/80 hover:text-red-300 hover:bg-white/15'
                                    : 'text-[var(--ink-muted)] hover:text-red-500 hover:bg-[var(--surface)]'
                                }`}
                              >
                                <Trash size={12} weight="regular" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    setVariantsOpen(false);
                    setExportInitialTarget('lockupPack');
                    setExportOpen(true);
                  }}
                  className="btn-soft w-full h-9 rounded-full bg-[var(--accent)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <DownloadSimple size={14} weight="regular" />
                  <span>{t.studio.lockup.exportAllVariants}</span>
                </button>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            arcadeSynth.playClick();
            setVariantsOpen((o) => !o);
          }}
          className={`btn-soft h-9 px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-2 cursor-pointer ${
            variantsOpen
              ? 'bg-[var(--ink)] text-[var(--surface)] shadow-md'
              : 'surface-float text-[var(--ink)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <BookmarkSimple
            size={15}
            weight={(stage === 'symbol' ? activeProject.snapshots.length : lockupVariants.length) > 0 ? 'fill' : 'regular'}
            className={variantsOpen ? '' : 'text-[var(--accent)]'}
          />
          <span>{stage === 'symbol' ? t.studio.snapshots.title : t.studio.lockup.variantsTitle}</span>
          {(stage === 'symbol' ? activeProject.snapshots.length : lockupVariants.length) > 0 && (
            <span
              className={`num-tabular text-[11px] px-1.5 py-0.5 rounded-full leading-none ${
                variantsOpen ? 'bg-white/20' : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {stage === 'symbol' ? activeProject.snapshots.length : lockupVariants.length}
            </span>
          )}
        </button>
      </div>
      )}

      {/* FLOATING RIGHT COLLAPSIBLE INSPECTOR CARD (zero border, generous whitespace) */}
      {inspectorOpen && (
        <aside className="fixed top-[68px] bottom-5 right-4 sm:right-5 z-30 w-[calc(100vw-32px)] max-w-[300px] rounded-[26px] surface-card flex flex-col overflow-hidden">
          {stage === 'symbol' ? (
            <>
              {/* Calm 4-pill tab bar */}
              <div className="p-3 pb-2 shrink-0">
                <div className="p-1 rounded-full bg-[var(--surface-subtle)] grid grid-cols-4 gap-0.5">
                  {(
                    [
                      { id: 'grid', label: t.studio.panels.gridTab },
                      { id: 'shape', label: t.studio.panels.shapeTab },
                      { id: 'perspective', label: t.studio.panels.perspectiveTab },
                      { id: 'ref', label: t.studio.panels.refTab },
                    ] as const
                  ).map((tab) => {
                    const active = inspectorTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          setInspectorTab(tab.id);
                          if (tab.id === 'perspective') setTool('perspective');
                        }}
                        className={`btn-soft relative h-7 rounded-full text-[12px] font-medium cursor-pointer ${
                          active
                            ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {tab.label}
                        {tab.id === 'perspective' && perspEnabled && !active && (
                          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3.5 pb-4 pt-1 space-y-4">
                {/* ================= TAB 1: GRIDS ================= */}
                {inspectorTab === 'grid' && (
                  <>
                    {/* Single calm row: Family Dropdown Pill + Create Grid (+) + Surprise */}
                    <div className="relative flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          setFamilyMenuOpen((o) => !o);
                        }}
                        className="btn-soft flex-1 min-w-0 h-9 px-3.5 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[12.5px] font-medium text-[var(--ink)] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{t.families[selectedFamily].short}</span>
                        <CaretDown
                          size={13}
                          weight="regular"
                          className={`text-[var(--ink-muted)] shrink-0 transition-transform ${familyMenuOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      <Tooltip label={t.studio.createGridBtn} shortcut="N" placement="top">
                        <button
                          type="button"
                          onClick={handleStartCustomGrid}
                          aria-label={t.studio.createGridBtn}
                          className="btn-soft w-9 h-9 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--ink)] hover:text-[var(--surface)] text-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus size={15} weight="regular" />
                        </button>
                      </Tooltip>

                      <Tooltip label={t.studio.surpriseBtn} placement="top">
                        <button
                          type="button"
                          onClick={handleSurprise}
                          aria-label={t.studio.surpriseBtn}
                          className="btn-soft w-9 h-9 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--accent)] hover:text-white text-[var(--ink-muted)] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Shuffle size={15} weight="regular" />
                        </button>
                      </Tooltip>

                      {/* Clean floating family list popover (replaces 4 rows of visual clutter!) */}
                      {familyMenuOpen && (
                        <div className="absolute left-0 right-0 top-11 z-40 rounded-[20px] surface-float p-1.5 grid grid-cols-2 gap-1">
                          {GRID_FAMILIES.map((fam) => {
                            const active = selectedFamily === fam;
                            return (
                              <button
                                key={fam}
                                type="button"
                                onClick={() => {
                                  arcadeSynth.playClick();
                                  setSelectedFamily(fam);
                                  setFamilyMenuOpen(false);
                                }}
                                className={`btn-soft h-8 px-2.5 rounded-[12px] text-[12px] font-medium text-left truncate cursor-pointer ${
                                  active
                                    ? 'bg-[var(--ink)] text-[var(--surface)]'
                                    : 'text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                                }`}
                              >
                                {t.families[fam].short}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Soft rounded borderless preset thumbnails */}
                    <div className="grid grid-cols-2 gap-2">
                      {familyPresets.map((preset) => {
                        const isActive = activeProject.grid.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset.id)}
                            className={`btn-soft p-2.5 rounded-[18px] text-left flex flex-col items-center gap-1.5 cursor-pointer ${
                              isActive
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            <div className={isActive ? 'text-[var(--surface)]' : 'text-[var(--ink)]/75'}>
                              <MiniPresetIcon presetId={preset.id} />
                            </div>
                            <span className="text-[11px] font-medium text-center leading-[1.25] line-clamp-2 w-full">
                              {language === 'fr' ? preset.nameFr : preset.nameEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Grid Builder (only visible when in 'Sur mesure' family) */}
                    {selectedFamily === 'free' && (
                      <div className="rounded-[20px] bg-[var(--surface-subtle)] p-3 space-y-3">
                        <p className="text-[12px] font-medium text-[var(--ink)]">
                          {t.studio.panels.customBuilderTitle}
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'circle', label: t.studio.panels.customAddCircle },
                              { id: 'square', label: t.studio.panels.customAddSquare },
                              { id: 'cross', label: t.studio.panels.customAddCross },
                              { id: 'diag', label: t.studio.panels.customAddDiag },
                              { id: 'hex', label: t.studio.panels.customAddHex },
                            ] as const
                          ).map((blk) => (
                            <button
                              key={blk.id}
                              type="button"
                              onClick={() => handleQuickAddBlock(blk.id)}
                              className="btn-soft h-7 px-2.5 rounded-full bg-[var(--surface)] text-[11.5px] font-medium text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] cursor-pointer"
                            >
                              {blk.label}
                            </button>
                          ))}
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            arcadeSynth.playExport();
                            onSaveCustomGrid(customGridName, activeProject);
                            setCustomGridName('');
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={customGridName}
                            onChange={(e) => setCustomGridName(e.target.value)}
                            placeholder={t.studio.panels.customSavePlaceholder}
                            className="flex-1 min-w-0 h-8 px-3 rounded-full bg-[var(--surface)] text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                          />
                          <Tooltip label={t.studio.panels.customSaveBtn} placement="top">
                            <button
                              type="submit"
                              aria-label={t.studio.panels.customSaveBtn}
                              className="btn-soft w-8 h-8 rounded-full bg-[var(--ink)] text-[var(--surface)] flex items-center justify-center cursor-pointer hover:opacity-90 shrink-0"
                            >
                              <FloppyDisk size={14} weight="regular" />
                            </button>
                          </Tooltip>
                        </form>

                        {customGrids.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                              {t.studio.panels.customSavedTitle}
                            </p>
                            {customGrids.map((cg) => (
                              <div
                                key={cg.id}
                                className="flex items-center justify-between gap-2 p-1.5 rounded-[14px] bg-[var(--surface)]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleLoadCustomGrid(cg)}
                                  className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer hover:opacity-75"
                                >
                                  <MiniCustomGridIcon grid={cg} />
                                  <span className="text-[12px] font-medium truncate">{cg.name}</span>
                                </button>
                                <Tooltip label={t.studio.projects.delete} placement="left">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      arcadeSynth.playSubtract();
                                      onDeleteCustomGrid(cg.id);
                                    }}
                                    aria-label={t.studio.projects.delete}
                                    className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                                  >
                                    <Trash size={12} weight="regular" />
                                  </button>
                                </Tooltip>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Collapsible Grid Settings (keeps the screen calm until you want to tweak parameters!) */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          setGridSettingsOpen((o) => !o);
                        }}
                        className="w-full h-8 px-2 rounded-full flex items-center justify-between text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                      >
                        <span>{language === 'fr' ? 'Réglages de la grille' : 'Grid settings'}</span>
                        <CaretDown
                          size={13}
                          weight="regular"
                          className={`transition-transform ${gridSettingsOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {gridSettingsOpen && (
                        <div className="mt-2.5 px-1 space-y-3">
                          {renderGridSlider('density', t.studio.panels.density, 2, 10, 1, (v) => String(v))}
                          {renderGridSlider('circlesCount', t.studio.panels.circles, 1, 7, 1, (v) => String(v))}
                          {renderGridSlider('angle', t.studio.panels.angle, 15, 75, 5, (v) => `${v}°`)}
                          {renderGridSlider('aspectRatio', t.studio.panels.proportion, 0.62, 1.08, 0.02, (v) => v.toFixed(2))}
                          {renderGridSlider('rotation', t.studio.panels.rotation, 0, 180, 15, (v) => `${v}°`)}
                          {renderGridSlider('scale', t.studio.panels.scale, 0.65, 1.15, 0.05, (v) => `${Math.round(v * 100)}%`)}

                          <div className="pt-1 space-y-2">
                            {(
                              [
                                { key: 'includeDiagonals', label: t.studio.panels.diagonals },
                                { key: 'includeCircles', label: t.studio.panels.guideCircles },
                                { key: 'includeCenterAxes', label: t.studio.panels.centerAxes },
                              ] as const
                            ).map((item) => {
                              const enabled = activeGridParams.has(item.key);
                              const on = activeProject.grid.params[item.key];
                              const row = (
                                <div
                                  className={`flex items-center justify-between gap-2 ${
                                    enabled ? '' : 'opacity-35 cursor-not-allowed'
                                  }`}
                                >
                                  <span className="text-[12px] text-[var(--ink-muted)]">{item.label}</span>
                                  <CalmSwitch
                                    checked={enabled && on}
                                    disabled={!enabled}
                                    ariaLabel={item.label}
                                    onChange={() => {
                                      arcadeSynth.playClick();
                                      handleUpdateGridParam(item.key, !on);
                                    }}
                                  />
                                </div>
                              );
                              return !enabled ? (
                                <Tooltip
                                  key={item.key}
                                  label={t.studio.panels.notApplicable}
                                  placement="left"
                                  className="block w-full"
                                >
                                  {row}
                                </Tooltip>
                              ) : (
                                <div key={item.key}>{row}</div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* ================= TAB 2: STYLE & SYMBOL ================= */}
                {inspectorTab === 'shape' && (
                  <div className="space-y-5 px-0.5">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--ink-muted)] mb-2.5">
                        {t.studio.panels.fillColor}
                      </p>
                      <div className="flex items-center justify-between gap-1.5">
                        {SWATCH_COLORS.map((hex) => {
                          const selected = activeProject.activeColor.toLowerCase() === hex.toLowerCase();
                          return (
                            <Tooltip key={hex} label={hex} placement="top">
                              <button
                                type="button"
                                onClick={() => {
                                  arcadeSynth.playClick();
                                  commitChange((p) => ({ ...p, activeColor: hex }), false);
                                }}
                                aria-label={hex}
                                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ring-1 ring-inset ring-black/10 dark:ring-white/20 ${
                                  selected ? 'scale-110 ring-2 ring-offset-2 ring-offset-[var(--surface)] ring-[var(--ink)]' : 'hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            </Tooltip>
                          );
                        })}
                        <Tooltip label={language === 'fr' ? 'Couleur libre' : 'Custom color'} placement="top">
                          <input
                            type="color"
                            value={activeProject.activeColor}
                            onChange={(e) => commitChange((p) => ({ ...p, activeColor: e.target.value }), false)}
                            aria-label={language === 'fr' ? 'Couleur libre' : 'Custom color'}
                            className="calm-color w-6 h-6 cursor-pointer ring-1 ring-inset ring-black/10 dark:ring-white/20"
                          />
                        </Tooltip>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px] mb-1.5">
                        <span className="text-[var(--ink-muted)]">{t.studio.panels.cornerRadius}</span>
                        <span className="num-tabular font-medium text-[var(--ink)]">
                          {activeProject.globalCornerRadius}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={64}
                        step={2}
                        value={activeProject.globalCornerRadius}
                        onChange={(e) =>
                          commitChange((p) => ({ ...p, globalCornerRadius: Number(e.target.value) }), false)
                        }
                        className="calm-range"
                      />
                    </div>

                    <div>
                      <p className="text-[12px] font-medium text-[var(--ink-muted)] mb-2">
                        {t.studio.panels.symmetry}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {SYMMETRY_MODES.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playGridSwap();
                              commitChange((p) => ({ ...p, symmetry: sym }));
                            }}
                            className={`btn-soft h-7 px-2.5 rounded-full text-[11.5px] font-medium cursor-pointer ${
                              activeProject.symmetry === sym
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {t.studio.symmetry[sym]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[var(--ink)]">{t.studio.panels.showNodes}</span>
                        <CalmSwitch
                          checked={activeProject.showSnapNodes}
                          ariaLabel={t.studio.panels.showNodes}
                          onChange={() => {
                            arcadeSynth.playClick();
                            commitChange((p) => ({ ...p, showSnapNodes: !p.showSnapNodes }), false);
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[var(--ink)]">{t.studio.panels.portfolioSheet}</span>
                        <CalmSwitch
                          checked={activeProject.portfolioMode}
                          ariaLabel={t.studio.panels.portfolioSheet}
                          onChange={() => {
                            arcadeSynth.playClick();
                            commitChange((p) => ({ ...p, portfolioMode: !p.portfolioMode }), false);
                          }}
                        />
                      </div>
                    </div>

                    <MicroPreview
                      project={activeProject}
                      graph={graph}
                      title={t.studio.panels.microPreview}
                    />

                    {(activeProject.shapes.length > 0 || activeProject.primitives.length > 0) && (
                      <div className="pt-1 flex flex-col gap-1.5">
                        {activeProject.primitives.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, primitives: [] }));
                            }}
                            className="btn-soft w-full h-8 rounded-full bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                          >
                            {t.studio.panels.clearPrimitives} ({activeProject.primitives.length})
                          </button>
                        )}
                        {activeProject.shapes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, shapes: [] }));
                            }}
                            className="btn-soft w-full h-8 rounded-full bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                          >
                            {t.studio.clearShapes}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ================= TAB 3: VECTOR PERSPECTIVE ================= */}
                {inspectorTab === 'perspective' && (
                  <div className="space-y-4 px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[var(--ink)]">
                        {language === 'fr' ? 'Perspective' : 'Perspective'}
                      </span>
                      <CalmSwitch
                        checked={activeProject.perspective.enabled}
                        ariaLabel={t.studio.perspective.enable}
                        onChange={() => {
                          arcadeSynth.playClick();
                          handleUpdatePerspective({
                            ...activeProject.perspective,
                            enabled: !activeProject.perspective.enabled,
                          });
                        }}
                      />
                    </div>

                    {activeProject.shapes.length === 0 && (
                      <p className="rounded-[16px] bg-[var(--surface-subtle)] p-3 text-[12px] text-[var(--ink-muted)] leading-relaxed">
                        {t.studio.perspective.needShapesHint}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      {PERSPECTIVE_PRESETS.map((preset) => {
                        const selected =
                          activeProject.perspective.preset === preset.id &&
                          (preset.id === 'flat'
                            ? !activeProject.perspective.enabled
                            : activeProject.perspective.enabled);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playGridSwap();
                              setTool('perspective');
                              handleUpdatePerspective(applyPerspectivePreset(preset.id));
                            }}
                            className={`btn-soft h-8 px-3 rounded-full text-[12px] font-medium text-center cursor-pointer ${
                              selected
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            {t.studio.perspective.presets[preset.id]}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-3 pt-1">
                      {(
                        [
                          { key: 'tiltX', label: language === 'fr' ? 'Inclinaison X' : 'Tilt X', min: -48, max: 48, step: 1, unit: '°' },
                          { key: 'tiltY', label: language === 'fr' ? 'Inclinaison Y' : 'Tilt Y', min: -48, max: 48, step: 1, unit: '°' },
                          { key: 'skewX', label: language === 'fr' ? 'Cisaillement' : 'Shear', min: -35, max: 35, step: 1, unit: '°' },
                          { key: 'rotateZ', label: language === 'fr' ? 'Rotation' : 'Rotation', min: -45, max: 45, step: 1, unit: '°' },
                          { key: 'depth', label: language === 'fr' ? 'Profondeur' : 'Depth', min: 0, max: 100, step: 5, unit: '%' },
                        ] as const
                      ).map((sl) => (
                        <div key={sl.key}>
                          <div className="flex justify-between text-[12px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{sl.label}</span>
                            <span className="num-tabular font-medium text-[var(--ink)]">
                              {activeProject.perspective[sl.key]}
                              {sl.unit}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={sl.min}
                            max={sl.max}
                            step={sl.step}
                            value={activeProject.perspective[sl.key]}
                            onChange={(e) => {
                              setTool('perspective');
                              handleUpdatePerspective(
                                {
                                  ...activeProject.perspective,
                                  enabled: true,
                                  preset: 'custom',
                                  [sl.key]: Number(e.target.value),
                                },
                                false,
                              );
                            }}
                            className="calm-range"
                          />
                        </div>
                      ))}
                    </div>

                    {perspEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdatePerspective(createDefaultPerspective());
                        }}
                        className="btn-soft w-full h-8 rounded-full bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        {t.studio.perspective.reset}
                      </button>
                    )}
                  </div>
                )}

                {/* ================= TAB 4: REFERENCE SKETCH ================= */}
                {inspectorTab === 'ref' && (
                  <div className="space-y-4 px-0.5">
                    <input
                      ref={refUploadInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleReferenceUpload}
                      className="hidden"
                    />

                    {!activeProject.reference ? (
                      <div className="rounded-[20px] bg-[var(--surface-subtle)] p-6 text-center space-y-3">
                        <ImageIcon size={26} weight="regular" className="mx-auto text-[var(--ink-muted)]" />
                        <p className="text-[12px] text-[var(--ink-muted)] leading-relaxed">
                          {t.studio.panels.referenceEmpty}
                        </p>
                        <button
                          type="button"
                          onClick={() => refUploadInput.current?.click()}
                          className="btn-soft h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                        >
                          <UploadSimple size={14} weight="regular" />
                          <span>{language === 'fr' ? 'Importer une image' : 'Import image'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="rounded-[16px] bg-[var(--surface-subtle)] px-3 py-2.5 flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium truncate">{activeProject.reference.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, reference: null }));
                            }}
                            className="text-[11.5px] font-medium text-red-500 hover:opacity-75 shrink-0 cursor-pointer"
                          >
                            {language === 'fr' ? 'Retirer' : 'Remove'}
                          </button>
                        </div>

                        <div>
                          <div className="flex justify-between text-[12px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.panels.referenceOpacity}</span>
                            <span className="num-tabular font-medium">
                              {Math.round(activeProject.reference.opacity * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.05}
                            max={0.95}
                            step={0.05}
                            value={activeProject.reference.opacity}
                            onChange={(e) =>
                              commitChange(
                                (p) =>
                                  p.reference
                                    ? { ...p, reference: { ...p.reference, opacity: Number(e.target.value) } }
                                    : p,
                                false,
                              )
                            }
                            className="calm-range"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[12px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.panels.referenceScale}</span>
                            <span className="num-tabular font-medium">
                              {Math.round(activeProject.reference.scale * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.35}
                            max={1.6}
                            step={0.05}
                            value={activeProject.reference.scale}
                            onChange={(e) =>
                              commitChange(
                                (p) =>
                                  p.reference
                                    ? { ...p, reference: { ...p.reference, scale: Number(e.target.value) } }
                                    : p,
                                false,
                              )
                            }
                            className="calm-range"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => refUploadInput.current?.click()}
                          className="btn-soft w-full h-9 rounded-full bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          {t.studio.panels.referenceReplace}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* ================= MODE 2: LOCKUP & GOOGLE FONTS (Right-sidebar Variants + Clean 2-tab split) ================= */
            <>
              {/* Pinned Lockup Variants Bar right inside the right sidebar */}
              <div className="px-3.5 pt-3.5 pb-2.5 shrink-0 border-b border-[var(--hairline)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-medium text-[var(--ink)] shrink-0">
                      {t.studio.snapshots.title}
                    </span>
                    <span className="num-tabular text-[10.5px] px-1.5 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] leading-none shrink-0">
                      {lockupVariants.length}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[var(--ink-muted)] truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                      {t.studio.lockup.variantStored}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Tooltip label={t.studio.lockup.generateKit} placement="bottom">
                      <button
                        type="button"
                        onClick={handleGenerateLockupKit}
                        className="btn-soft h-6 px-2 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[10.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        Kit 4
                      </button>
                    </Tooltip>

                    <Tooltip label={t.studio.lockup.exportAllVariants} placement="bottom">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          setExportInitialTarget('lockupPack');
                          setExportOpen(true);
                        }}
                        aria-label={t.studio.lockup.exportAllVariants}
                        className="btn-soft w-6 h-6 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--ink-muted)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer"
                      >
                        <Package size={13} weight="regular" />
                      </button>
                    </Tooltip>

                    <Tooltip label={t.studio.lockup.addVariant} placement="bottom">
                      <button
                        type="button"
                        onClick={handleAddLockupVariant}
                        aria-label={t.studio.lockup.addVariant}
                        data-testid="add-lockup-variant-btn"
                        className="btn-soft w-6 h-6 rounded-full bg-[var(--ink)] text-[var(--surface)] hover:opacity-90 flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={13} weight="bold" />
                      </button>
                    </Tooltip>
                  </div>
                </div>

                {/* Stored variant chips: click to switch, double-click/pencil to rename, × to remove */}
                <div className="flex flex-wrap gap-1.5 max-h-[96px] overflow-y-auto pr-0.5">
                  {lockupVariants.map((variant) => {
                    const isActive = activeProject.activeLockupVariantId === variant.id;
                    const isEditing = editingVariantId === variant.id;

                    if (isEditing) {
                      return (
                        <form
                          key={variant.id}
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleRenameLockupVariant(variant.id, editingVariantName);
                          }}
                          className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-[var(--surface-subtle)] ring-1 ring-[var(--ink)]/25"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingVariantName}
                            onChange={(e) => setEditingVariantName(e.target.value)}
                            onBlur={() => handleRenameLockupVariant(variant.id, editingVariantName)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                setEditingVariantId(null);
                              }
                            }}
                            className="w-[108px] bg-transparent text-[11.5px] font-medium text-[var(--ink)] focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="OK"
                            className="w-5 h-5 rounded-full bg-[var(--ink)] text-[var(--surface)] flex items-center justify-center cursor-pointer"
                          >
                            <Check size={10} weight="bold" />
                          </button>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={variant.id}
                        data-variant-id={variant.id}
                        data-variant-active={isActive ? 'true' : 'false'}
                        className={`group inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full text-[11.5px] transition-colors max-w-full ${
                          isActive
                            ? 'bg-[var(--ink)] text-[var(--surface)] font-medium shadow-xs'
                            : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectLockupVariant(variant.id)}
                          onDoubleClick={() => {
                            setEditingVariantId(variant.id);
                            setEditingVariantName(variant.name);
                          }}
                          className="inline-flex items-center gap-1.5 min-w-0 cursor-pointer"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isActive ? 'bg-[var(--accent)]' : 'bg-[var(--ink-muted)]/40'
                            }`}
                          />
                          <span className="truncate max-w-[120px]">{variant.name}</span>
                          <span
                            className={`num-tabular text-[9.5px] shrink-0 ${
                              isActive ? 'text-[var(--surface)]/65' : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            {variant.config.ratioPreset}
                          </span>
                        </button>

                        {isActive && (
                          <Tooltip label={t.studio.lockup.renameVariant} placement="top">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingVariantId(variant.id);
                                setEditingVariantName(variant.name);
                              }}
                              aria-label={t.studio.lockup.renameVariant}
                              className="w-4 h-4 rounded-full flex items-center justify-center text-[var(--surface)]/70 hover:text-[var(--surface)] hover:bg-white/15 cursor-pointer shrink-0"
                            >
                              <PencilSimple size={10} weight="regular" />
                            </button>
                          </Tooltip>
                        )}

                        {lockupVariants.length > 1 && (
                          <Tooltip label={t.studio.snapshots.delete} placement="top">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteLockupVariant(variant.id);
                              }}
                              aria-label={t.studio.snapshots.delete}
                              className={`w-4 h-4 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                                isActive
                                  ? 'text-[var(--surface)]/70 hover:text-red-300 hover:bg-white/15'
                                  : 'opacity-0 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-red-500'
                              }`}
                            >
                              <X size={10} weight="bold" />
                            </button>
                          </Tooltip>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-3 pt-2.5 pb-2 shrink-0">
                <div className="p-1 rounded-full bg-[var(--surface-subtle)] grid grid-cols-2 gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setLockupTab('text');
                    }}
                    className={`btn-soft h-7 rounded-full text-[12px] font-medium cursor-pointer ${
                      lockupTab === 'text'
                        ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {language === 'fr' ? 'Texte & Police' : 'Text & Font'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setLockupTab('layout');
                    }}
                    className={`btn-soft h-7 rounded-full text-[12px] font-medium cursor-pointer ${
                      lockupTab === 'layout'
                        ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {language === 'fr' ? 'Mise en page' : 'Layout'}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3.5 pb-4 pt-1 space-y-4">
                {lockupTab === 'text' ? (
                  <>
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[12px] text-[var(--ink-muted)]">
                            {t.studio.lockup.brandName}
                          </label>
                          <span className="text-[10.5px] text-[var(--ink-muted)]/75">
                            {t.studio.lockup.multilineHint}
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          value={activeProject.lockup.brandName.text}
                          onChange={(e) =>
                            handleUpdateLockup({
                              brandName: { ...activeProject.lockup.brandName, text: e.target.value },
                            })
                          }
                          className="w-full px-3.5 py-2 rounded-[14px] bg-[var(--surface-subtle)] text-[13px] leading-snug text-[var(--ink)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/15"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[12px] text-[var(--ink-muted)]">
                            {t.studio.lockup.baseline}
                          </label>
                          <CalmSwitch
                            checked={activeProject.lockup.showBaseline}
                            ariaLabel={t.studio.lockup.showBaseline}
                            onChange={() =>
                              handleUpdateLockup({ showBaseline: !activeProject.lockup.showBaseline })
                            }
                          />
                        </div>
                        {activeProject.lockup.showBaseline && (
                          <textarea
                            rows={2}
                            value={activeProject.lockup.baseline.text}
                            onChange={(e) =>
                              handleUpdateLockup({
                                baseline: { ...activeProject.lockup.baseline, text: e.target.value },
                              })
                            }
                            className="w-full px-3.5 py-2 rounded-[14px] bg-[var(--surface-subtle)] text-[13px] leading-snug text-[var(--ink)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/15"
                          />
                        )}
                      </div>
                    </div>

                    {/* Unified Font Explorer — clearly separated Google Fonts vs Local Computer (Mac & Windows) */}
                    <div className="space-y-2.5 pt-1">
                      <input
                        ref={localFontUploadInput}
                        type="file"
                        accept=".ttf,.otf,.woff,.woff2"
                        multiple
                        onChange={handleUploadLocalFontFiles}
                        className="hidden"
                      />

                      <div className="p-0.5 rounded-full bg-[var(--surface-subtle)] grid grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setFontTarget('brandName')}
                          className={`h-7 rounded-full text-[11.5px] font-medium cursor-pointer ${
                            fontTarget === 'brandName'
                              ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                              : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {t.studio.lockup.brandName}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFontTarget('baseline')}
                          className={`h-7 rounded-full text-[11.5px] font-medium cursor-pointer ${
                            fontTarget === 'baseline'
                              ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                              : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {t.studio.lockup.baseline}
                        </button>
                      </div>

                      {/* Clear source switch: Google Fonts vs Computer Fonts */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            arcadeSynth.playClick();
                            setFontSource('google');
                          }}
                          className={`btn-soft h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            fontSource === 'google'
                              ? 'bg-[var(--ink)] text-[var(--surface)]'
                              : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Globe size={13} weight="regular" />
                          <span className="truncate">{t.studio.lockup.fontSourceGoogle}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            arcadeSynth.playClick();
                            setFontSource('local');
                          }}
                          className={`btn-soft h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            fontSource === 'local'
                              ? 'bg-[var(--ink)] text-[var(--surface)]'
                              : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Desktop size={13} weight="regular" />
                          <span className="truncate">{t.studio.lockup.fontSourceLocal}</span>
                        </button>
                      </div>

                      {fontSource === 'local' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleScanComputerFonts}
                            disabled={localScanStatus === 'loading'}
                            className="btn-soft flex-1 h-7 px-2.5 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[11px] font-medium text-[var(--ink)] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Desktop size={12} weight="regular" className="text-[var(--accent)]" />
                            <span className="truncate">
                              {localScanStatus === 'loading'
                                ? '...'
                                : t.studio.lockup.loadComputerFonts}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => localFontUploadInput.current?.click()}
                            className="btn-soft h-7 px-2.5 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[11px] font-medium text-[var(--ink)] cursor-pointer shrink-0"
                          >
                            {t.studio.lockup.importFontFile}
                          </button>
                        </div>
                      )}

                      <div className="relative" data-font-list="true">
                        <MagnifyingGlass
                          size={14}
                          weight="regular"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                        />
                        <input
                          type="search"
                          value={fontSearch}
                          onChange={(e) => setFontSearch(e.target.value)}
                          onKeyDown={handleFontListKeyDown}
                          placeholder={t.studio.lockup.fontSearch}
                          className="w-full h-8 pl-8 pr-3 rounded-full bg-[var(--surface-subtle)] text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/15"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {(
                          [
                            { id: 'all', label: t.studio.lockup.allCategories },
                            { id: 'sans-serif', label: 'Sans' },
                            { id: 'serif', label: 'Serif' },
                            { id: 'display', label: 'Display' },
                            { id: 'monospace', label: 'Mono' },
                            { id: 'handwriting', label: 'Script' },
                          ] as const
                        ).map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setFontCategory(cat.id)}
                            className={`h-6 px-2 rounded-full text-[11px] font-medium cursor-pointer ${
                              fontCategory === cat.id
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>

                      <div
                        ref={fontListRef}
                        data-font-list="true"
                        tabIndex={0}
                        onScroll={(e) => setFontScrollTop(e.currentTarget.scrollTop)}
                        onKeyDown={handleFontListKeyDown}
                        aria-label={fontSource === 'local' ? t.studio.lockup.fontSourceLocal : t.studio.lockup.fontSourceGoogle}
                        style={{ height: FONT_VIEWPORT_HEIGHT }}
                        className="overflow-y-auto rounded-[16px] bg-[var(--surface-subtle)] p-1 focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/15"
                      >
                        <div
                          className="relative w-full"
                          style={{ height: Math.max(FONT_ROW_HEIGHT, filteredFonts.length * FONT_ROW_HEIGHT) }}
                        >
                          {visibleFonts.map((f, localIdx) => {
                            const absoluteIdx = visibleFontStart + localIdx;
                            const selected =
                              activeTextStyle.fontFamily.toLowerCase() === f.family.toLowerCase();
                            const isLocal = f.source === 'local';
                            return (
                              <button
                                key={`${f.source ?? 'google'}-${f.family}`}
                                type="button"
                                data-font-family={f.family}
                                style={{
                                  position: 'absolute',
                                  top: absoluteIdx * FONT_ROW_HEIGHT,
                                  left: 0,
                                  right: 0,
                                  height: FONT_ROW_HEIGHT - 2,
                                }}
                                onMouseEnter={() => {
                                  if (!isLocal) ensureGoogleFontLoaded(f.family, f.weights);
                                }}
                                onClick={() => {
                                  selectFontEntry(f, absoluteIdx);
                                  fontListRef.current?.focus({ preventScroll: true });
                                }}
                                className={`px-2.5 rounded-[11px] text-left flex items-center justify-between gap-2 cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--surface)] text-[var(--ink)] font-medium shadow-xs'
                                    : 'text-[var(--ink)] hover:bg-[var(--surface)]/60'
                                }`}
                              >
                                <span style={{ fontFamily: `'${f.family}', sans-serif` }} className="truncate text-[13px]">
                                  {f.family}
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`text-[9.5px] px-1.5 py-0.5 rounded-full leading-none ${
                                      isLocal
                                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                        : 'bg-[var(--surface-hover)]/80 text-[var(--ink-muted)]'
                                    }`}
                                  >
                                    {isLocal ? (language === 'fr' ? 'Ordi' : 'Local') : 'Google'}
                                  </span>
                                  {selected && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {fontSource === 'local' && fontSearch.trim().length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const customEntry = registerCustomLocalFamily(fontSearch.trim());
                              setLocalFonts((prev) =>
                                prev.some((p) => p.family.toLowerCase() === customEntry.family.toLowerCase())
                                  ? prev
                                  : [customEntry, ...prev],
                              );
                              selectFontEntry(customEntry);
                            }}
                            className="mt-1 w-full px-2.5 py-2 rounded-[12px] text-left text-[11.5px] font-medium text-[var(--accent)] hover:bg-[var(--surface)] cursor-pointer"
                          >
                            + {t.studio.lockup.useTypedSystemFont} : « {fontSearch.trim()} »
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-[var(--ink-muted)] leading-snug num-tabular">
                        {fontSource === 'google'
                          ? catalogStatus === 'loading'
                            ? t.studio.lockup.catalogLoading
                            : `${filteredFonts.length} / ${fontsCatalog.length} ${t.studio.lockup.catalogLoaded} · ↑↓`
                          : localScanStatus === 'unsupported' || !supportsQueryLocalFonts()
                            ? `${filteredFonts.length} ${language === 'fr' ? 'détectées' : 'detected'} · ${t.studio.lockup.computerFontsUnsupported}`
                            : localScanStatus === 'denied'
                              ? t.studio.lockup.computerFontsDenied
                              : `${filteredFonts.length} ${language === 'fr' ? 'polices sur cet ordinateur · ↑↓' : 'fonts on this computer · ↑↓'}`}
                      </p>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="flex justify-between text-[11.5px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.lockup.size}</span>
                            <span className="num-tabular">{activeTextStyle.fontSize}</span>
                          </div>
                          <input
                            type="range"
                            min={14}
                            max={180}
                            step={2}
                            value={activeTextStyle.fontSize}
                            onChange={(e) => updateActiveTextStyle({ fontSize: Number(e.target.value) })}
                            className="calm-range"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11.5px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.lockup.tracking}</span>
                            <span className="num-tabular">{activeTextStyle.letterSpacing}</span>
                          </div>
                          <input
                            type="range"
                            min={-8}
                            max={28}
                            step={1}
                            value={activeTextStyle.letterSpacing}
                            onChange={(e) => updateActiveTextStyle({ letterSpacing: Number(e.target.value) })}
                            className="calm-range"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11.5px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.lockup.weight}</span>
                            <span className="num-tabular">{activeTextStyle.fontWeight}</span>
                          </div>
                          <input
                            type="range"
                            min={300}
                            max={900}
                            step={100}
                            value={activeTextStyle.fontWeight}
                            onChange={(e) => updateActiveTextStyle({ fontWeight: Number(e.target.value) })}
                            className="calm-range"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11.5px] mb-1.5">
                            <span className="text-[var(--ink-muted)]">{t.studio.lockup.lineHeight}</span>
                            <span className="num-tabular">
                              {(activeTextStyle.lineHeight ?? (fontTarget === 'brandName' ? 1.06 : 1.25)).toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.85}
                            max={1.8}
                            step={0.05}
                            value={activeTextStyle.lineHeight ?? (fontTarget === 'brandName' ? 1.06 : 1.25)}
                            onChange={(e) => updateActiveTextStyle({ lineHeight: Number(e.target.value) })}
                            className="calm-range"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <Tooltip label={t.studio.lockup.uppercase} placement="top">
                          <button
                            type="button"
                            onClick={() => updateActiveTextStyle({ uppercase: !activeTextStyle.uppercase })}
                            aria-label={t.studio.lockup.uppercase}
                            className={`btn-soft h-7 px-2.5 rounded-full text-[11.5px] font-medium cursor-pointer ${
                              activeTextStyle.uppercase
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                            }`}
                          >
                            AA
                          </button>
                        </Tooltip>
                        <Tooltip label={t.studio.lockup.color} placement="top">
                          <input
                            type="color"
                            value={activeTextStyle.color}
                            onChange={(e) => updateActiveTextStyle({ color: e.target.value })}
                            aria-label={t.studio.lockup.color}
                            className="calm-color w-7 h-7 cursor-pointer shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]"
                          />
                        </Tooltip>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-5 px-0.5">
                    <div>
                      <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.lockup.placement}</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['right', 'left', 'bottom', 'top'] as LockupPlacement[]).map((pl) => (
                          <button
                            key={pl}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playClick();
                              handleUpdateLockup({
                                placement: pl,
                                symbolOffsetX: 0,
                                symbolOffsetY: 0,
                                textOffsetX: 0,
                                textOffsetY: 0,
                                baselineOffsetX: 0,
                                baselineOffsetY: 0,
                              });
                            }}
                            className={`btn-soft h-8 rounded-full text-[12px] font-medium cursor-pointer ${
                              activeProject.lockup.placement === pl
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            {t.studio.lockup.placements[pl]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.lockup.ratioPreset}</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {RATIO_KEYS.map((rk) => (
                          <button
                            key={rk}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playClick();
                              handleUpdateLockup({ ratioPreset: rk });
                            }}
                            className={`btn-soft h-8 rounded-full num-tabular text-[12px] font-medium cursor-pointer ${
                              activeProject.lockup.ratioPreset === rk
                                ? 'bg-[var(--ink)] text-[var(--surface)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            {LOCKUP_RATIO_PRESETS[rk].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[var(--ink)]">{t.studio.lockup.showRatioFrame}</span>
                        <CalmSwitch
                          checked={activeProject.lockup.showRatioFrame}
                          ariaLabel={t.studio.lockup.showRatioFrame}
                          onChange={() =>
                            handleUpdateLockup({ showRatioFrame: !activeProject.lockup.showRatioFrame })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[var(--ink)]">{t.studio.lockup.snapLabel}</span>
                        <CalmSwitch
                          checked={lockupSnapEnabled}
                          ariaLabel={t.studio.lockup.snapLabel}
                          onChange={() => {
                            arcadeSynth.playClick();
                            setLockupSnapEnabled((s) => !s);
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-[12px] mb-1.5">
                          <span className="text-[var(--ink-muted)]">{t.studio.lockup.symbolScale}</span>
                          <span className="num-tabular">{Math.round(activeProject.lockup.symbolScale * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.55}
                          max={1.55}
                          step={0.05}
                          value={activeProject.lockup.symbolScale}
                          onChange={(e) => handleUpdateLockup({ symbolScale: Number(e.target.value) })}
                          className="calm-range"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[12px] mb-1.5">
                          <span className="text-[var(--ink-muted)]">{t.studio.lockup.gap}</span>
                          <span className="num-tabular">{activeProject.lockup.gap}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={180}
                          step={4}
                          value={activeProject.lockup.gap}
                          onChange={(e) => handleUpdateLockup({ gap: Number(e.target.value) })}
                          className="calm-range"
                        />
                      </div>
                      <div className={activeProject.lockup.showBaseline ? '' : 'opacity-30 cursor-not-allowed'}>
                        <div className="flex justify-between text-[12px] mb-1.5">
                          <span className="text-[var(--ink-muted)]">{t.studio.lockup.baselineGap}</span>
                          <span className="num-tabular">
                            {activeProject.lockup.showBaseline ? activeProject.lockup.baselineGap : '—'}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-8}
                          max={120}
                          step={2}
                          disabled={!activeProject.lockup.showBaseline}
                          value={activeProject.lockup.baselineGap}
                          onChange={(e) => handleUpdateLockup({ baselineGap: Number(e.target.value) })}
                          className="calm-range"
                        />
                      </div>
                    </div>

                    <div>
                      <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.lockup.canvasBg}</p>
                      <div className="flex items-center gap-2">
                        {LOCKUP_BG_PRESETS.map((bg) => {
                          const selected = activeProject.lockup.backgroundColor.toLowerCase() === bg.toLowerCase();
                          return (
                            <Tooltip key={bg} label={bg} placement="top">
                              <button
                                type="button"
                                onClick={() => handleUpdateLockup({ backgroundColor: bg })}
                                aria-label={bg}
                                className={`w-6 h-6 rounded-full cursor-pointer shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] ${
                                  selected
                                    ? 'scale-110 ring-2 ring-offset-2 ring-offset-[var(--surface)] ring-[var(--ink)]'
                                    : 'hover:scale-105'
                                }`}
                                style={{ backgroundColor: bg }}
                              />
                            </Tooltip>
                          );
                        })}
                        <Tooltip label={language === 'fr' ? 'Fond libre' : 'Custom background'} placement="top">
                          <input
                            type="color"
                            value={activeProject.lockup.backgroundColor}
                            onChange={(e) => handleUpdateLockup({ backgroundColor: e.target.value })}
                            aria-label={language === 'fr' ? 'Fond libre' : 'Custom background'}
                            className="calm-color w-6 h-6 cursor-pointer shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]"
                          />
                        </Tooltip>
                      </div>
                    </div>

                    {((activeProject.lockup.symbolOffsetX ?? 0) !== 0 ||
                      (activeProject.lockup.symbolOffsetY ?? 0) !== 0 ||
                      activeProject.lockup.textOffsetX !== 0 ||
                      activeProject.lockup.textOffsetY !== 0 ||
                      activeProject.lockup.baselineOffsetX !== 0 ||
                      activeProject.lockup.baselineOffsetY !== 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdateLockup({
                            symbolOffsetX: 0,
                            symbolOffsetY: 0,
                            textOffsetX: 0,
                            textOffsetY: 0,
                            baselineOffsetX: 0,
                            baselineOffsetY: 0,
                          });
                        }}
                        className="btn-soft w-full h-8 rounded-full bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        {t.studio.lockup.resetPositions}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      )}

      {/* Modals */}
      <ProjectsModal
        open={projectsOpen}
        language={language}
        projects={projects}
        activeProjectId={activeProject.id}
        onClose={() => setProjectsOpen(false)}
        onSelect={onSelectProject}
        onCreate={(name) => {
          onCreateProject(name, activeProject.grid.presetId);
          setProjectsOpen(false);
        }}
        onDuplicate={onDuplicateProject}
        onRename={onRenameProject}
        onDelete={onDeleteProject}
        onImport={(imported) => {
          onImportProject(imported);
          setProjectsOpen(false);
        }}
      />

      <ExportModal
        open={exportOpen}
        language={language}
        stage={stage}
        initialTarget={exportInitialTarget}
        project={activeProject}
        graph={graph}
        onClose={() => {
          setExportOpen(false);
          setExportInitialTarget(null);
        }}
      />
    </div>
  );
}

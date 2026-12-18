import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  ArrowsClockwise,
  BookmarkSimple,
  Circle,
  Copy,
  Cube,
  DownloadSimple,
  Eraser,
  Eye,
  EyeSlash,
  FloppyDisk,
  FolderOpen,
  GridFour,
  Hand,
  House,
  Image as ImageIcon,
  LineSegment,
  Moon,
  PaintBucket,
  Plus,
  PlusSquare,
  Polygon,
  Rectangle,
  Shapes,
  Shuffle,
  SpeakerHigh,
  SpeakerSlash,
  Sun,
  TextT,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import type {
  CustomGridPreset,
  GridFamilyId,
  GridParamKey,
  GridParams,
  Language,
  LockupConfig,
  LockupPlacement,
  LockupRatioPreset,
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
import { buildPlanarGraph, curveToSvgPath } from '@/engine/planarBuilder';
import { buildMiniatureSvg, LOCKUP_RATIO_PRESETS } from '@/engine/exportEngine';
import {
  CURATED_GOOGLE_FONTS,
  ensureGoogleFontLoaded,
  loadGoogleFontsCatalog,
  type GoogleFontCategory,
  type GoogleFontEntry,
} from '@/engine/googleFonts';
import { makeId } from '@/storage/projectStore';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { BrandMark } from './BrandMark';
import { Tooltip } from './Tooltip';
import { SymbolCanvas } from './SymbolCanvas';
import { LockupCanvas } from './LockupCanvas';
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
  '#EA581D',
  '#111111',
  '#F4F4F0',
  '#2563EB',
  '#0D9488',
  '#DC2626',
  '#D97706',
  '#52525B',
];

const LOCKUP_BG_PRESETS = ['#F1F1ED', '#FFFFFF', '#111111', '#EA581D', '#E2E2DC'];

const RATIO_KEYS: LockupRatioPreset[] = ['1:1', '1:1.618', '3:2', '2:1', '4:3', '16:9'];
const SYMMETRY_MODES: SymmetryMode[] = ['none', 'mirrorX', 'mirrorY', 'quad', 'radial4', 'radial6', 'radial8'];

function MiniPresetIcon({ presetId }: { presetId: string }) {
  const paths = useMemo(() => {
    const cfg = createGridConfig(presetId);
    return generateGridCurves(cfg).slice(0, 36).map(curveToSvgPath);
  }, [presetId]);

  return (
    <svg viewBox="0 0 1000 1000" className="w-7 h-7 shrink-0" aria-hidden="true">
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
  const [selectedFamily, setSelectedFamily] = useState<GridFamilyId>(activeProject.grid.family);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [customGridName, setCustomGridName] = useState('');

  const [undoStack, setUndoStack] = useState<ProjectDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectDocument[]>([]);

  const [fontsCatalog, setFontsCatalog] = useState<GoogleFontEntry[]>(CURATED_GOOGLE_FONTS);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'full' | 'fallback'>('loading');
  const [fontTarget, setFontTarget] = useState<'brandName' | 'baseline'>('brandName');
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<GoogleFontCategory | 'all'>('all');

  const refUploadInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedFamily(activeProject.grid.family);
    setUndoStack([]);
    setRedoStack([]);
  }, [activeProject.id]);

  // If user entered Studio via "Créer une grille" on LandingPage, jump straight to custom grid tools
  useEffect(() => {
    if (customGridSignal > 0) {
      setStage('symbol');
      setSelectedFamily('free');
      setInspectorTab('grid');
      setTool('drawCircle');
    }
  }, [customGridSignal]);

  useEffect(() => {
    let active = true;
    loadGoogleFontsCatalog().then((res) => {
      if (!active) return;
      setFontsCatalog(res.fonts);
      setCatalogStatus(res.source);
    });
    return () => {
      active = false;
    };
  }, []);

  const graph = useMemo(() => {
    const baseCurves = generateGridCurves(activeProject.grid);
    const primCurves = primitivesToCurves(activeProject.primitives);
    return buildPlanarGraph(baseCurves, primCurves, activeProject.symmetry);
  }, [activeProject.grid, activeProject.primitives, activeProject.symmetry]);

  /** Exact set of grid parameters that genuinely affect the current grid (others are disabled & greyed out) */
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
    if (nextTool === 'perspective') {
      setInspectorTab('perspective');
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (projectsOpen) setProjectsOpen(false);
        if (exportOpen) setExportOpen(false);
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
  }, [handleUndo, handleRedo, handleToggleGrid, handleStartCustomGrid, stage, projectsOpen, exportOpen]);

  const handleMergeFaces = useCallback(
    (faceKeys: string[]) => {
      if (faceKeys.length === 0) return;
      const incoming = new Set(faceKeys);
      arcadeSynth.playMerge();

      commitChange((prev) => {
        const untouched: ProjectDocument['shapes'] = [];
        const mergedKeySet = new Set<string>(incoming);

        for (const s of prev.shapes) {
          const overlaps = s.faceKeys.some((k) => incoming.has(k));
          if (overlaps) {
            for (const k of s.faceKeys) mergedKeySet.add(k);
          } else {
            untouched.push(s);
          }
        }

        untouched.push({
          id: makeId('shape'),
          faceKeys: Array.from(mergedKeySet),
          fill: prev.activeColor,
          opacity: 1,
          cornerRadius: 0,
        });

        return { ...prev, shapes: untouched };
      });
    },
    [commitChange],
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

  const handlePaintFace = useCallback(
    (faceKey: string) => {
      arcadeSynth.playPaint();
      commitChange((prev) => {
        const existingIdx = prev.shapes.findIndex((s) => s.faceKeys.includes(faceKey));
        if (existingIdx >= 0) {
          const next = [...prev.shapes];
          next[existingIdx] = { ...next[existingIdx], fill: prev.activeColor };
          return { ...prev, shapes: next };
        }
        return {
          ...prev,
          shapes: [
            ...prev.shapes,
            {
              id: makeId('shape'),
              faceKeys: [faceKey],
              fill: prev.activeColor,
              opacity: 1,
              cornerRadius: 0,
            },
          ],
        };
      });
    },
    [commitChange],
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
        (prev) => ({
          ...prev,
          lockup: { ...prev.lockup, ...patch },
        }),
        false,
      );
    },
    [commitChange],
  );

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    return fontsCatalog
      .filter((f) => {
        if (fontCategory !== 'all' && f.category !== fontCategory) return false;
        if (q && !f.family.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 60);
  }, [fontsCatalog, fontSearch, fontCategory]);

  const activeTextStyle = activeProject.lockup[fontTarget];
  const updateActiveTextStyle = (patch: Partial<LockupConfig['brandName']>) => {
    handleUpdateLockup({
      [fontTarget]: {
        ...activeTextStyle,
        ...patch,
      },
    } as Partial<LockupConfig>);
  };

  const familyPresets = useMemo(
    () => getPresetsByFamily(selectedFamily),
    [selectedFamily],
  );

  const sculptTools: Array<{
    id: StudioTool;
    label: string;
    shortcut: string;
    hint: string;
    icon: React.ReactNode;
  }> = [
    { id: 'shapeBuilder', label: t.studio.tools.shapeBuilder, shortcut: 'M', hint: t.studio.tools.shapeBuilderHint, icon: <Shapes size={18} weight="bold" /> },
    { id: 'livePaint', label: t.studio.tools.livePaint, shortcut: 'K', hint: t.studio.tools.livePaintHint, icon: <PaintBucket size={18} weight="bold" /> },
    { id: 'eraser', label: t.studio.tools.eraser, shortcut: 'E', hint: t.studio.tools.eraserHint, icon: <Eraser size={18} weight="bold" /> },
    { id: 'perspective', label: t.studio.tools.perspective, shortcut: 'W', hint: t.studio.tools.perspectiveHint, icon: <Cube size={18} weight="bold" /> },
  ];

  const drawTools: Array<{
    id: StudioTool;
    label: string;
    shortcut: string;
    hint: string;
    icon: React.ReactNode;
  }> = [
    { id: 'drawCircle', label: t.studio.tools.drawCircle, shortcut: 'C', hint: t.studio.tools.drawCircleHint, icon: <Circle size={18} weight="bold" /> },
    { id: 'drawTangentCircle', label: t.studio.tools.drawTangentCircle, shortcut: 'T', hint: t.studio.tools.drawTangentCircleHint, icon: <ArrowsClockwise size={18} weight="bold" /> },
    { id: 'drawLine', label: t.studio.tools.drawLine, shortcut: 'L', hint: t.studio.tools.drawLineHint, icon: <LineSegment size={18} weight="bold" /> },
    { id: 'drawRect', label: t.studio.tools.drawRect, shortcut: 'R', hint: t.studio.tools.drawRectHint, icon: <Rectangle size={18} weight="bold" /> },
    { id: 'drawPolygon', label: t.studio.tools.drawPolygon, shortcut: 'P', hint: t.studio.tools.drawPolygonHint, icon: <Polygon size={18} weight="bold" /> },
    { id: 'pan', label: t.studio.tools.pan, shortcut: 'H', hint: t.studio.tools.panHint, icon: <Hand size={18} weight="bold" /> },
  ];

  const allTools = [...sculptTools, ...drawTools];
  const activeToolMeta = allTools.find((b) => b.id === tool) ?? sculptTools[0];
  const perspEnabled = isPerspectiveActive(activeProject.perspective);

  /** Render a parametric slider that automatically greys out & disables when unsupported by the current grid */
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
      <div className={enabled ? '' : 'opacity-35 cursor-not-allowed'}>
        <div className="flex justify-between text-[11px] mb-1">
          <span className="font-medium text-[var(--ink-muted)]">{label}</span>
          <span className="font-mono-tech font-semibold text-[var(--ink)]">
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
          className="binksy-range"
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

  return (
    <div className="h-[100dvh] w-full bg-[var(--bg)] text-[var(--ink)] flex flex-col overflow-hidden">
      {/* TOP EDITORIAL BRUTALIST STUDIO HEADER */}
      <header className="h-[54px] shrink-0 border-b border-[var(--border-strong)] bg-[var(--surface)] px-3 sm:px-4 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <Tooltip label={t.nav.backHome} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onGoHome();
              }}
              aria-label={t.nav.backHome}
              className="btn-tactile w-8 h-8 border border-[var(--border-strong)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] cursor-pointer"
            >
              <House size={15} weight="bold" />
            </button>
          </Tooltip>

          <div className="hidden sm:flex items-center gap-2 pr-1">
            <BrandMark className="w-6 h-6 text-[var(--ink)]" />
            <span className="font-brutal-semi text-sm uppercase tracking-tight whitespace-nowrap">
              BINKSY SHAPE
            </span>
          </div>

          <span className="hidden sm:block h-4 w-px bg-[var(--border-strong)]" />

          {/* Project selector + 1-click Duplicate */}
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setProjectsOpen(true);
            }}
            className="btn-tactile h-8 px-2.5 border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 max-w-[175px] cursor-pointer hover:border-[var(--accent)]"
          >
            <FolderOpen size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
            <span className="truncate">{activeProject.name}</span>
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] shrink-0">
              [{projects.length}]
            </span>
          </button>

          <Tooltip label={t.studio.projects.duplicate} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playDuplicate();
                onDuplicateProject(activeProject.id);
              }}
              aria-label={t.studio.projects.duplicate}
              className="btn-tactile w-8 h-8 border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Copy size={14} weight="bold" />
            </button>
          </Tooltip>
        </div>

        {/* Center 2-Stage Switcher */}
        <div className="flex items-center border border-[var(--border-strong)] bg-[var(--bg)] shrink-0 divide-x divide-[var(--border-strong)]">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setStage('symbol');
            }}
            className={`btn-tactile h-8 px-3.5 text-[11px] font-mono-tech font-semibold uppercase inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              stage === 'symbol'
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <GridFour size={14} weight="bold" />
            <span>{t.studio.modeSymbol}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setStage('lockup');
            }}
            className={`btn-tactile h-8 px-3.5 text-[11px] font-mono-tech font-semibold uppercase inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              stage === 'lockup'
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <TextT size={14} weight="bold" />
            <span>{t.studio.modeLockup}</span>
          </button>
        </div>

        {/* Right utility actions (all icon-only buttons wrapped in crisp Tooltips) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Tooltip label={t.studio.undo} shortcut="⌘Z" placement="bottom">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              aria-label={t.studio.undo}
              className="btn-tactile w-8 h-8 border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] disabled:opacity-30 cursor-pointer hover:border-[var(--border-strong)]"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
            </button>
          </Tooltip>

          <Tooltip label={t.studio.redo} shortcut="⌘⇧Z" placement="bottom">
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label={t.studio.redo}
              className="btn-tactile w-8 h-8 border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] disabled:opacity-30 cursor-pointer hover:border-[var(--border-strong)]"
            >
              <ArrowClockwise size={14} weight="bold" />
            </button>
          </Tooltip>

          {stage === 'symbol' && (
            <Tooltip label={t.studio.createGridBtn} shortcut="N" placement="bottom">
              <button
                type="button"
                onClick={handleStartCustomGrid}
                className="btn-tactile hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] cursor-pointer whitespace-nowrap"
              >
                <Plus size={13} weight="bold" />
                <span>{t.studio.createGridBtn}</span>
              </button>
            </Tooltip>
          )}

          {stage === 'symbol' && (
            <Tooltip label={t.studio.surpriseBtn} placement="bottom">
              <button
                type="button"
                onClick={handleSurprise}
                aria-label={t.studio.surpriseBtn}
                className="btn-tactile w-8 h-8 border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center cursor-pointer hover:bg-[var(--accent)] hover:text-white"
              >
                <Shuffle size={14} weight="bold" />
              </button>
            </Tooltip>
          )}

          <Tooltip label={soundEnabled ? t.studio.soundOn : t.studio.soundOff} placement="bottom">
            <button
              type="button"
              onClick={onSoundToggle}
              aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
              className={`btn-tactile w-8 h-8 border flex items-center justify-center cursor-pointer ${
                soundEnabled
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
              }`}
            >
              {soundEnabled ? <SpeakerHigh size={14} weight="bold" /> : <SpeakerSlash size={14} weight="bold" />}
            </button>
          </Tooltip>

          <Tooltip label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onThemeToggle();
              }}
              aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
              className="btn-tactile w-8 h-8 border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={14} weight="bold" /> : <Moon size={14} weight="bold" />}
            </button>
          </Tooltip>

          <Tooltip label={t.studio.langSwitch} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onLanguageChange(language === 'fr' ? 'en' : 'fr');
              }}
              aria-label={t.studio.langSwitch}
              className="btn-tactile hidden md:flex h-8 px-2 border border-[var(--border)] bg-[var(--bg)] items-center justify-center font-mono-tech text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {language === 'fr' ? 'EN' : 'FR'}
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setExportOpen(true);
            }}
            className="btn-tactile inline-flex items-center gap-1.5 h-8 px-3.5 bg-[var(--accent)] text-white text-[11px] font-mono-tech font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer hover:bg-[var(--accent-hover)]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>{t.studio.exportBtn}</span>
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT ARCHITECTURAL TOOL RAIL (Every icon button has a crisp hover Tooltip!) */}
        {stage === 'symbol' && (
          <aside
            aria-label="Outils de dessin"
            className="shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)] bg-[var(--surface)] p-1.5 flex lg:flex-col items-center gap-1 overflow-x-auto lg:overflow-y-auto"
          >
            {sculptTools.map((btn) => {
              const active = tool === btn.id;
              return (
                <Tooltip key={btn.id} label={btn.label} shortcut={btn.shortcut} placement="right">
                  <button
                    type="button"
                    onClick={() => selectTool(btn.id)}
                    aria-label={btn.label}
                    className={`btn-tactile relative w-9 h-9 flex items-center justify-center shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'bg-[var(--bg)] border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {btn.icon}
                    {btn.id === 'perspective' && perspEnabled && !active && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-[var(--accent)]" />
                    )}
                  </button>
                </Tooltip>
              );
            })}

            <span className="w-px h-5 lg:w-6 lg:h-px bg-[var(--border)] my-0.5 shrink-0" />

            {drawTools.map((btn) => {
              const active = tool === btn.id;
              return (
                <Tooltip key={btn.id} label={btn.label} shortcut={btn.shortcut} placement="right">
                  <button
                    type="button"
                    onClick={() => selectTool(btn.id)}
                    aria-label={btn.label}
                    className={`btn-tactile w-9 h-9 flex items-center justify-center shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--bg)] border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {btn.icon}
                  </button>
                </Tooltip>
              );
            })}

            {/* Bottom tool rail quick actions: Hide/Show Grid (G) & Create Grid (N) */}
            <div className="flex lg:flex-col items-center gap-1 ml-auto lg:ml-0 lg:mt-auto lg:pt-2 lg:border-t lg:border-[var(--border)]">
              <Tooltip
                label={activeProject.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
                shortcut="G"
                placement="right"
              >
                <button
                  type="button"
                  onClick={handleToggleGrid}
                  aria-label={activeProject.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
                  className={`btn-tactile w-9 h-9 flex items-center justify-center shrink-0 cursor-pointer border ${
                    activeProject.showGrid
                      ? 'bg-[var(--bg)] border-[var(--border)] text-[var(--ink)] hover:border-[var(--border-strong)]'
                      : 'bg-[var(--accent)] border-[var(--accent)] text-white'
                  }`}
                >
                  {activeProject.showGrid ? (
                    <Eye size={17} weight="bold" />
                  ) : (
                    <EyeSlash size={17} weight="bold" />
                  )}
                </button>
              </Tooltip>

              <Tooltip label={t.studio.createGridBtn} shortcut="N" placement="right">
                <button
                  type="button"
                  onClick={handleStartCustomGrid}
                  aria-label={t.studio.createGridBtn}
                  className="btn-tactile w-9 h-9 flex items-center justify-center shrink-0 cursor-pointer border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <PlusSquare size={17} weight="bold" />
                </button>
              </Tooltip>
            </div>
          </aside>
        )}

        {/* CENTER STAGE + BOTTOM SNAPSHOTS RAIL */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {stage === 'symbol' && (
            <div className="h-8 shrink-0 px-3.5 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3 text-[11px]">
              <span className="font-mono-tech font-semibold uppercase text-[var(--accent)] whitespace-nowrap">
                {activeToolMeta.label} ({activeToolMeta.shortcut})
              </span>
              <span className="text-[var(--ink-muted)] truncate">{activeToolMeta.hint}</span>
            </div>
          )}

          {stage === 'symbol' ? (
            <SymbolCanvas
              project={activeProject}
              graph={graph}
              tool={tool}
              language={language}
              onMergeFaces={handleMergeFaces}
              onSubtractFaces={handleSubtractFaces}
              onPaintFace={handlePaintFace}
              onAddPrimitive={handleAddPrimitive}
              onToggleGrid={handleToggleGrid}
              onUpdatePerspective={handleUpdatePerspective}
              onSelectPerspectiveTool={() => selectTool('perspective')}
            />
          ) : (
            <LockupCanvas
              project={activeProject}
              graph={graph}
              language={language}
              onUpdateLockup={handleUpdateLockup}
            />
          )}

          {/* BOTTOM VARIANT SNAPSHOTS BAR */}
          <div className="h-[62px] shrink-0 border-t border-[var(--border-strong)] bg-[var(--surface)] px-3 flex items-center gap-3 overflow-x-auto">
            <button
              type="button"
              onClick={handlePinSnapshot}
              disabled={activeProject.snapshots.length >= 12}
              className="btn-tactile shrink-0 h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40 whitespace-nowrap"
            >
              <BookmarkSimple size={14} weight="bold" className="text-[var(--accent)]" />
              <span>{t.studio.snapshots.pin}</span>
              <span className="text-[10px] text-[var(--ink-muted)]">
                {activeProject.snapshots.length}/12
              </span>
            </button>

            <span className="h-5 w-px bg-[var(--border)] shrink-0" />

            {activeProject.snapshots.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] whitespace-nowrap">
                {t.studio.snapshots.empty}
              </p>
            ) : (
              <div className="flex items-center gap-2">
                {activeProject.snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] shrink-0"
                  >
                    <Tooltip label={t.studio.snapshots.restore} placement="top">
                      <button
                        type="button"
                        onClick={() => handleRestoreSnapshot(snap.id)}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <div
                          className="w-8 h-8 bg-[var(--canvas-bg)] border border-[var(--border)] p-0.5 text-[var(--ink)] overflow-hidden"
                          dangerouslySetInnerHTML={{ __html: snap.previewSvg }}
                        />
                        <span className="font-mono-tech text-[11px] font-semibold text-[var(--ink)]">
                          {snap.name}
                        </span>
                      </button>
                    </Tooltip>
                    <Tooltip label={t.studio.snapshots.delete} placement="top">
                      <button
                        type="button"
                        onClick={() => handleDeleteSnapshot(snap.id)}
                        aria-label={t.studio.snapshots.delete}
                        className="p-1 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash size={12} weight="bold" />
                      </button>
                    </Tooltip>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT ARCHITECTURAL INSPECTOR PANEL */}
        <aside className="w-full lg:w-[356px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-strong)] bg-[var(--surface)] flex flex-col max-h-[42dvh] lg:max-h-none overflow-hidden">
          {stage === 'symbol' ? (
            <>
              {/* 4 Sharp Editorial Tabs: Grille | Symbole | Perspective | Croquis */}
              <div className="border-b border-[var(--border-strong)] grid grid-cols-4 divide-x divide-[var(--border)]">
                {(
                  [
                    { id: 'grid', label: t.studio.panels.gridTab },
                    { id: 'shape', label: t.studio.panels.shapeTab },
                    { id: 'perspective', label: language === 'fr' ? 'Persp.' : 'Persp.' },
                    { id: 'ref', label: t.studio.panels.refTab },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setInspectorTab(tab.id);
                      if (tab.id === 'perspective') setTool('perspective');
                    }}
                    className={`btn-tactile relative h-9 text-[11px] font-mono-tech font-semibold uppercase tracking-wide cursor-pointer ${
                      inspectorTab === tab.id
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg)]'
                    }`}
                  >
                    {tab.label}
                    {tab.id === 'perspective' && perspEnabled && (
                      <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[var(--accent)]" />
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* ========================================================== */}
                {/* TAB 1: GRIDS & PARAMETRIC CONTROLS (with disabled states!) */}
                {/* ========================================================== */}
                {inspectorTab === 'grid' && (
                  <>
                    {/* Dedicated prominent "Créer une grille" button + Surprise */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleStartCustomGrid}
                        className="btn-tactile flex-1 h-9 px-3 border border-[var(--border-strong)] bg-[var(--ink)] text-[var(--surface)] text-[11px] font-mono-tech font-semibold uppercase tracking-wide inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white"
                      >
                        <Plus size={14} weight="bold" />
                        <span>{t.studio.createGridBtn}</span>
                      </button>
                      <Tooltip label={t.studio.surpriseBtn} placement="left">
                        <button
                          type="button"
                          onClick={handleSurprise}
                          aria-label={t.studio.surpriseBtn}
                          className="btn-tactile w-9 h-9 border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                        >
                          <Shuffle size={15} weight="bold" />
                        </button>
                      </Tooltip>
                    </div>

                    {/* 11 Coherent Grid Families */}
                    <div className="flex flex-wrap gap-1">
                      {GRID_FAMILIES.map((fam) => (
                        <button
                          key={fam}
                          type="button"
                          onClick={() => {
                            arcadeSynth.playClick();
                            setSelectedFamily(fam);
                          }}
                          className={`btn-tactile px-2 py-1 text-[10px] font-mono-tech font-semibold uppercase border cursor-pointer ${
                            selectedFamily === fam
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {t.families[fam].short}
                        </button>
                      ))}
                    </div>

                    {/* Presets inside selected family */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {familyPresets.map((preset) => {
                        const isActive = activeProject.grid.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset.id)}
                            className={`btn-tactile p-2 border text-left flex items-center gap-2 cursor-pointer ${
                              isActive
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className={isActive ? 'text-[var(--accent)]' : 'text-[var(--ink)]/75'}>
                              <MiniPresetIcon presetId={preset.id} />
                            </div>
                            <span className="text-[11px] font-semibold leading-tight line-clamp-2 text-[var(--ink)]">
                              {language === 'fr' ? preset.nameFr : preset.nameEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* CUSTOM GRID BUILDER TOOLS (shown when in 'free' / Sur mesure family) */}
                    {selectedFamily === 'free' && (
                      <div className="border border-[var(--border-strong)] bg-[var(--bg)] p-3 space-y-3">
                        <div>
                          <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] font-semibold text-[var(--accent)]">
                            {t.studio.panels.customBuilderTitle}
                          </p>
                          <p className="text-[11px] text-[var(--ink-muted)] mt-1 leading-snug">
                            {t.studio.panels.customBuilderHint}
                          </p>
                        </div>

                        {/* Quick-insert geometric construction blocks */}
                        <div className="flex flex-wrap gap-1">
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
                              className="btn-tactile h-7 px-2 border border-[var(--border-strong)] bg-[var(--surface)] text-[10px] font-mono-tech font-semibold uppercase text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                            >
                              {blk.label}
                            </button>
                          ))}
                        </div>

                        {/* Save current grid as reusable custom preset */}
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
                            className="flex-1 min-w-0 h-8 px-2 border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="submit"
                            className="btn-tactile h-8 px-2.5 bg-[var(--accent)] text-white text-[10px] font-mono-tech font-semibold uppercase inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-hover)] shrink-0"
                          >
                            <FloppyDisk size={13} weight="bold" />
                            <span>{t.studio.panels.customSaveBtn}</span>
                          </button>
                        </form>

                        {/* User's saved custom grids */}
                        <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
                          <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            {t.studio.panels.customSavedTitle} ({customGrids.length})
                          </p>
                          {customGrids.length === 0 ? (
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {t.studio.panels.customEmptySaved}
                            </p>
                          ) : (
                            <div className="space-y-1">
                              {customGrids.map((cg) => (
                                <div
                                  key={cg.id}
                                  className="flex items-center justify-between gap-2 p-1.5 border border-[var(--border)] bg-[var(--surface)]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleLoadCustomGrid(cg)}
                                    className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer hover:text-[var(--accent)]"
                                  >
                                    <MiniCustomGridIcon grid={cg} />
                                    <span className="text-xs font-semibold truncate">{cg.name}</span>
                                  </button>
                                  <Tooltip label={t.studio.projects.delete} placement="left">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        arcadeSynth.playSubtract();
                                        onDeleteCustomGrid(cg.id);
                                      }}
                                      aria-label={t.studio.projects.delete}
                                      className="p-1 text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                                    >
                                      <Trash size={13} weight="bold" />
                                    </button>
                                  </Tooltip>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* PARAMETRIC GRID CONTROLS (Greyed out & disabled whenever unsupported!) */}
                    <div className="space-y-3 pt-3 border-t border-[var(--border)]">
                      {renderGridSlider('density', t.studio.panels.density, 2, 10, 1, (v) => String(v))}
                      {renderGridSlider('circlesCount', t.studio.panels.circles, 1, 7, 1, (v) => String(v))}
                      {renderGridSlider('angle', t.studio.panels.angle, 15, 75, 5, (v) => `${v}°`)}
                      {renderGridSlider('aspectRatio', t.studio.panels.proportion, 0.62, 1.08, 0.02, (v) => v.toFixed(2))}
                      {renderGridSlider('rotation', t.studio.panels.rotation, 0, 180, 15, (v) => `${v}°`)}
                      {renderGridSlider('scale', t.studio.panels.scale, 0.65, 1.15, 0.05, (v) => `${Math.round(v * 100)}%`)}

                      {/* Grid boolean toggles (unsupported toggles automatically greyed out & disabled!) */}
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        {(
                          [
                            { key: 'includeDiagonals', label: t.studio.panels.diagonals },
                            { key: 'includeCircles', label: t.studio.panels.guideCircles },
                            { key: 'includeCenterAxes', label: t.studio.panels.centerAxes },
                          ] as const
                        ).map((item) => {
                          const enabled = activeGridParams.has(item.key);
                          const on = activeProject.grid.params[item.key];
                          const btn = (
                            <button
                              type="button"
                              disabled={!enabled}
                              onClick={() => {
                                arcadeSynth.playClick();
                                handleUpdateGridParam(item.key, !on);
                              }}
                              className={`btn-tactile w-full h-8 px-2 text-[11px] font-medium border ${
                                !enabled
                                  ? 'opacity-30 cursor-not-allowed border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] line-through'
                                  : on
                                    ? 'cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                    : 'cursor-pointer border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                          return !enabled ? (
                            <Tooltip
                              key={item.key}
                              label={t.studio.panels.notApplicable}
                              placement="top"
                              className="block w-full"
                            >
                              {btn}
                            </Tooltip>
                          ) : (
                            <div key={item.key}>{btn}</div>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => {
                            arcadeSynth.playClick();
                            commitChange((p) => ({ ...p, showSnapNodes: !p.showSnapNodes }), false);
                          }}
                          className={`btn-tactile h-8 px-2 text-[11px] font-medium border cursor-pointer ${
                            activeProject.showSnapNodes
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {t.studio.panels.showNodes}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* ========================================================== */}
                {/* TAB 2: SYMBOL CONTROLS                                     */}
                {/* ========================================================== */}
                {inspectorTab === 'shape' && (
                  <>
                    <div>
                      <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                        {t.studio.panels.fillColor}
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SWATCH_COLORS.map((hex) => (
                          <Tooltip key={hex} label={hex} placement="top">
                            <button
                              type="button"
                              onClick={() => {
                                arcadeSynth.playClick();
                                commitChange((p) => ({ ...p, activeColor: hex }), false);
                              }}
                              aria-label={hex}
                              className={`w-7 h-7 border cursor-pointer transition-transform ${
                                activeProject.activeColor.toLowerCase() === hex.toLowerCase()
                                  ? 'border-2 border-[var(--accent)] scale-110'
                                  : 'border-[var(--border-strong)]'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          </Tooltip>
                        ))}
                        <Tooltip label={language === 'fr' ? 'Couleur libre' : 'Custom color'} placement="top">
                          <input
                            type="color"
                            value={activeProject.activeColor}
                            onChange={(e) => commitChange((p) => ({ ...p, activeColor: e.target.value }), false)}
                            aria-label={language === 'fr' ? 'Couleur libre' : 'Custom color'}
                            className="w-7 h-7 border border-[var(--border-strong)] cursor-pointer"
                          />
                        </Tooltip>
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                        {t.studio.panels.symmetry}
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {SYMMETRY_MODES.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playGridSwap();
                              commitChange((p) => ({ ...p, symmetry: sym }));
                            }}
                            className={`btn-tactile h-8 px-2 text-[11px] font-semibold border cursor-pointer ${
                              activeProject.symmetry === sym
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {t.studio.symmetry[sym]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.cornerRadius}</span>
                        <span className="font-mono-tech font-semibold">{activeProject.globalCornerRadius} u</span>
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
                        className="binksy-range"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleGrid}
                        className={`btn-tactile h-9 px-2.5 text-[11px] font-mono-tech font-semibold uppercase border cursor-pointer ${
                          activeProject.showGrid
                            ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--surface)]'
                            : 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        }`}
                      >
                        {activeProject.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          commitChange((p) => ({ ...p, portfolioMode: !p.portfolioMode }), false);
                        }}
                        className={`btn-tactile h-9 px-2.5 text-[11px] font-mono-tech font-semibold uppercase border cursor-pointer ${
                          activeProject.portfolioMode
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {t.studio.panels.portfolioSheet}
                      </button>
                    </div>

                    <MicroPreview
                      project={activeProject}
                      graph={graph}
                      title={t.studio.panels.microPreview}
                    />

                    <div className="pt-2 border-t border-[var(--border)] space-y-2">
                      {activeProject.primitives.length > 0 && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--ink-muted)]">
                            {t.studio.panels.primitivesCount}: <strong>{activeProject.primitives.length}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, primitives: [] }));
                            }}
                            className="text-xs font-mono-tech uppercase font-semibold text-red-500 hover:underline cursor-pointer"
                          >
                            {t.studio.panels.clearPrimitives}
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={activeProject.shapes.length === 0}
                        onClick={() => {
                          arcadeSynth.playSubtract();
                          commitChange((p) => ({ ...p, shapes: [] }));
                        }}
                        className="btn-tactile w-full h-9 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase text-[var(--ink-muted)] hover:text-red-600 hover:border-red-600 disabled:opacity-35 cursor-pointer"
                      >
                        {t.studio.clearShapes}
                      </button>
                    </div>
                  </>
                )}

                {/* ========================================================== */}
                {/* TAB 3: VECTOR PERSPECTIVE TOOL (Live 2D Homography!)       */}
                {/* ========================================================== */}
                {inspectorTab === 'perspective' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                        {t.studio.perspective.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdatePerspective({
                            ...activeProject.perspective,
                            enabled: !activeProject.perspective.enabled,
                          });
                        }}
                        className={`btn-tactile h-7 px-2.5 text-[10px] font-mono-tech font-semibold uppercase border cursor-pointer ${
                          activeProject.perspective.enabled
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {activeProject.perspective.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    {activeProject.shapes.length === 0 && (
                      <div className="border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-3 text-xs text-[var(--ink-muted)] leading-relaxed">
                        {t.studio.perspective.needShapesHint}
                      </div>
                    )}

                    {/* 8 One-click Perspective Presets */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {PERSPECTIVE_PRESETS.map((preset) => {
                        const selected =
                          activeProject.perspective.preset === preset.id &&
                          (preset.id === 'flat' ? !perspEnabled : activeProject.perspective.enabled);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playGridSwap();
                              setTool('perspective');
                              handleUpdatePerspective(applyPerspectivePreset(preset.id));
                            }}
                            className={`btn-tactile h-8 px-2.5 text-[11px] font-semibold border text-left flex items-center justify-between cursor-pointer ${
                              selected
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <span>{t.studio.perspective.presets[preset.id]}</span>
                            <Cube size={12} weight="bold" className="opacity-65" />
                          </button>
                        );
                      })}
                    </div>

                    {/* Parametric 3D Perspective Sliders */}
                    <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                      {(
                        [
                          { key: 'tiltX', label: t.studio.perspective.tiltX, min: -48, max: 48, step: 1, unit: '°' },
                          { key: 'tiltY', label: t.studio.perspective.tiltY, min: -48, max: 48, step: 1, unit: '°' },
                          { key: 'skewX', label: t.studio.perspective.skewX, min: -35, max: 35, step: 1, unit: '°' },
                          { key: 'rotateZ', label: t.studio.perspective.rotateZ, min: -45, max: 45, step: 1, unit: '°' },
                          { key: 'depth', label: t.studio.perspective.depth, min: 0, max: 100, step: 5, unit: '%' },
                        ] as const
                      ).map((sl) => (
                        <div key={sl.key}>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="font-medium text-[var(--ink-muted)]">{sl.label}</span>
                            <span className="font-mono-tech font-semibold text-[var(--ink)]">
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
                            className="binksy-range"
                          />
                        </div>
                      ))}
                    </div>

                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed border-l-2 border-[var(--accent)] pl-2.5">
                      {t.studio.perspective.dragCornersHint}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        arcadeSynth.playClick();
                        handleUpdatePerspective(createDefaultPerspective());
                      }}
                      className="btn-tactile w-full h-9 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] cursor-pointer"
                    >
                      {t.studio.perspective.reset}
                    </button>
                  </div>
                )}

                {/* ========================================================== */}
                {/* TAB 4: REFERENCE SKETCH UNDERLAY                           */}
                {/* ========================================================== */}
                {inspectorTab === 'ref' && (
                  <div className="space-y-4">
                    <input
                      ref={refUploadInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleReferenceUpload}
                      className="hidden"
                    />

                    {!activeProject.reference ? (
                      <div className="border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-5 text-center space-y-3">
                        <ImageIcon size={28} weight="duotone" className="mx-auto text-[var(--accent)]" />
                        <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                          {t.studio.panels.referenceEmpty}
                        </p>
                        <button
                          type="button"
                          onClick={() => refUploadInput.current?.click()}
                          className="btn-tactile h-9 px-4 bg-[var(--ink)] text-[var(--surface)] text-[11px] font-mono-tech font-semibold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                        >
                          <UploadSimple size={14} weight="bold" />
                          <span>{t.studio.panels.referenceUpload}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="border border-[var(--border)] bg-[var(--bg)] p-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">{activeProject.reference.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, reference: null }));
                            }}
                            className="text-xs font-mono-tech uppercase font-semibold text-red-500 hover:underline shrink-0 cursor-pointer"
                          >
                            {t.studio.panels.referenceRemove}
                          </button>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[var(--ink-muted)]">{t.studio.panels.referenceOpacity}</span>
                            <span className="font-mono-tech font-semibold">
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
                            className="binksy-range"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[var(--ink-muted)]">{t.studio.panels.referenceScale}</span>
                            <span className="font-mono-tech font-semibold">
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
                            className="binksy-range"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => refUploadInput.current?.click()}
                          className="btn-tactile w-full h-9 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase cursor-pointer hover:bg-[var(--ink)] hover:text-[var(--surface)]"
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
            /* MODE 2: LOCKUP & GOOGLE FONTS INSPECTOR */
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="space-y-3">
                <div>
                  <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-1">
                    {t.studio.lockup.brandName}
                  </label>
                  <input
                    type="text"
                    value={activeProject.lockup.brandName.text}
                    onChange={(e) =>
                      handleUpdateLockup({
                        brandName: { ...activeProject.lockup.brandName, text: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      {t.studio.lockup.baseline}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateLockup({ showBaseline: !activeProject.lockup.showBaseline })
                      }
                      className={`text-[11px] font-mono-tech font-semibold cursor-pointer ${
                        activeProject.lockup.showBaseline ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {activeProject.lockup.showBaseline ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  {activeProject.lockup.showBaseline && (
                    <input
                      type="text"
                      value={activeProject.lockup.baseline.text}
                      onChange={(e) =>
                        handleUpdateLockup({
                          baseline: { ...activeProject.lockup.baseline, text: e.target.value },
                        })
                      }
                      className="w-full h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[var(--border)]">
                <div>
                  <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-1.5">
                    {t.studio.lockup.placement}
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['right', 'left', 'bottom', 'top'] as LockupPlacement[]).map((pl) => (
                      <button
                        key={pl}
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdateLockup({
                            placement: pl,
                            textOffsetX: 0,
                            textOffsetY: 0,
                            baselineOffsetX: 0,
                            baselineOffsetY: 0,
                          });
                        }}
                        className={`btn-tactile h-8 text-[11px] font-semibold border cursor-pointer ${
                          activeProject.lockup.placement === pl
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {t.studio.lockup.placements[pl]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      {t.studio.lockup.ratioPreset}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateLockup({ showRatioFrame: !activeProject.lockup.showRatioFrame })
                      }
                      className={`text-[10px] font-mono-tech uppercase font-semibold cursor-pointer ${
                        activeProject.lockup.showRatioFrame ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {activeProject.lockup.showRatioFrame ? 'Guides ON' : 'Guides OFF'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {RATIO_KEYS.map((rk) => (
                      <button
                        key={rk}
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdateLockup({ ratioPreset: rk });
                        }}
                        className={`btn-tactile h-8 font-mono-tech text-[11px] font-semibold border cursor-pointer ${
                          activeProject.lockup.ratioPreset === rk
                            ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {LOCKUP_RATIO_PRESETS[rk].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--ink-muted)]">{t.studio.lockup.symbolScale}</span>
                      <span className="font-mono-tech">{Math.round(activeProject.lockup.symbolScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.55}
                      step={0.05}
                      value={activeProject.lockup.symbolScale}
                      onChange={(e) => handleUpdateLockup({ symbolScale: Number(e.target.value) })}
                      className="binksy-range"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--ink-muted)]">{t.studio.lockup.gap}</span>
                      <span className="font-mono-tech">{activeProject.lockup.gap}</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={140}
                      step={4}
                      value={activeProject.lockup.gap}
                      onChange={(e) => handleUpdateLockup({ gap: Number(e.target.value) })}
                      className="binksy-range"
                    />
                  </div>
                </div>

                {(activeProject.lockup.textOffsetX !== 0 ||
                  activeProject.lockup.textOffsetY !== 0 ||
                  activeProject.lockup.baselineOffsetX !== 0 ||
                  activeProject.lockup.baselineOffsetY !== 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      handleUpdateLockup({
                        textOffsetX: 0,
                        textOffsetY: 0,
                        baselineOffsetX: 0,
                        baselineOffsetY: 0,
                      });
                    }}
                    className="btn-tactile w-full h-8 border border-[var(--border-strong)] bg-[var(--bg)] text-[11px] font-mono-tech font-semibold uppercase cursor-pointer hover:border-[var(--accent)]"
                  >
                    {t.studio.lockup.resetPositions}
                  </button>
                )}
              </div>

              {/* GOOGLE FONTS EXPLORER */}
              <div className="space-y-3 pt-3 border-t border-[var(--border)]">
                <div className="grid grid-cols-2 border border-[var(--border-strong)] divide-x divide-[var(--border-strong)] bg-[var(--bg)]">
                  <button
                    type="button"
                    onClick={() => setFontTarget('brandName')}
                    className={`h-8 text-[11px] font-mono-tech font-semibold uppercase cursor-pointer ${
                      fontTarget === 'brandName'
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {t.studio.lockup.brandName}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontTarget('baseline')}
                    className={`h-8 text-[11px] font-mono-tech font-semibold uppercase cursor-pointer ${
                      fontTarget === 'baseline'
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {t.studio.lockup.baseline}
                  </button>
                </div>

                <input
                  type="search"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder={t.studio.lockup.fontSearch}
                  className="w-full h-8 px-3 border border-[var(--border-strong)] bg-[var(--bg)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />

                <div className="flex flex-wrap gap-1">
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
                      className={`px-2 py-0.5 text-[10px] font-mono-tech font-semibold uppercase border cursor-pointer ${
                        fontCategory === cat.id
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  {catalogStatus === 'loading'
                    ? t.studio.lockup.catalogLoading
                    : catalogStatus === 'full'
                      ? `${fontsCatalog.length} ${t.studio.lockup.catalogLoaded}`
                      : `${fontsCatalog.length} · ${t.studio.lockup.catalogFallback}`}
                </p>

                <div className="h-[150px] overflow-y-auto border border-[var(--border-strong)] bg-[var(--bg)] divide-y divide-[var(--border)]">
                  {filteredFonts.map((f) => {
                    const selected = activeTextStyle.fontFamily === f.family;
                    return (
                      <button
                        key={f.family}
                        type="button"
                        onMouseEnter={() => ensureGoogleFontLoaded(f.family, f.weights)}
                        onClick={() => {
                          arcadeSynth.playClick();
                          ensureGoogleFontLoaded(f.family, f.weights);
                          const bestWeight = f.weights.includes(activeTextStyle.fontWeight)
                            ? activeTextStyle.fontWeight
                            : f.weights[Math.floor(f.weights.length / 2)] ?? 400;
                          updateActiveTextStyle({ fontFamily: f.family, fontWeight: bestWeight });
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--surface)]'
                        }`}
                      >
                        <span style={{ fontFamily: `'${f.family}', sans-serif` }} className="truncate text-sm">
                          {f.family}
                        </span>
                        <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] shrink-0">
                          {f.category}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--ink-muted)]">{t.studio.lockup.size}</span>
                      <span className="font-mono-tech">{activeTextStyle.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={14}
                      max={180}
                      step={2}
                      value={activeTextStyle.fontSize}
                      onChange={(e) => updateActiveTextStyle({ fontSize: Number(e.target.value) })}
                      className="binksy-range"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--ink-muted)]">{t.studio.lockup.tracking}</span>
                      <span className="font-mono-tech">{activeTextStyle.letterSpacing}</span>
                    </div>
                    <input
                      type="range"
                      min={-8}
                      max={28}
                      step={1}
                      value={activeTextStyle.letterSpacing}
                      onChange={(e) => updateActiveTextStyle({ letterSpacing: Number(e.target.value) })}
                      className="binksy-range"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--ink-muted)]">{t.studio.lockup.weight}</span>
                      <span className="font-mono-tech">{activeTextStyle.fontWeight}</span>
                    </div>
                    <input
                      type="range"
                      min={300}
                      max={900}
                      step={100}
                      value={activeTextStyle.fontWeight}
                      onChange={(e) => updateActiveTextStyle({ fontWeight: Number(e.target.value) })}
                      className="binksy-range"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-3">
                    <Tooltip label={t.studio.lockup.uppercase} placement="top">
                      <button
                        type="button"
                        onClick={() => updateActiveTextStyle({ uppercase: !activeTextStyle.uppercase })}
                        aria-label={t.studio.lockup.uppercase}
                        className={`btn-tactile h-8 px-2.5 text-[11px] font-mono-tech font-semibold border cursor-pointer ${
                          activeTextStyle.uppercase
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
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
                        className="w-8 h-8 border border-[var(--border-strong)] cursor-pointer"
                      />
                    </Tooltip>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)]">
                  <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                    {t.studio.lockup.canvasBg}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {LOCKUP_BG_PRESETS.map((bg) => (
                      <Tooltip key={bg} label={bg} placement="top">
                        <button
                          type="button"
                          onClick={() => handleUpdateLockup({ backgroundColor: bg })}
                          className={`w-7 h-7 border cursor-pointer ${
                            activeProject.lockup.backgroundColor.toLowerCase() === bg.toLowerCase()
                              ? 'border-2 border-[var(--accent)] scale-110'
                              : 'border-[var(--border-strong)]'
                          }`}
                          style={{ backgroundColor: bg }}
                          aria-label={bg}
                        />
                      </Tooltip>
                    ))}
                    <Tooltip label={language === 'fr' ? 'Fond libre' : 'Custom background'} placement="top">
                      <input
                        type="color"
                        value={activeProject.lockup.backgroundColor}
                        onChange={(e) => handleUpdateLockup({ backgroundColor: e.target.value })}
                        aria-label={language === 'fr' ? 'Fond libre' : 'Custom background'}
                        className="w-7 h-7 border border-[var(--border-strong)] cursor-pointer"
                      />
                    </Tooltip>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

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
        project={activeProject}
        graph={graph}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  ArrowsClockwise,
  BookmarkSimple,
  Circle,
  Copy,
  DownloadSimple,
  Eraser,
  FolderOpen,
  GridFour,
  Hand,
  House,
  Image as ImageIcon,
  LineSegment,
  Moon,
  PaintBucket,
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
  GridFamilyId,
  GridParams,
  Language,
  LockupConfig,
  LockupPlacement,
  LockupRatioPreset,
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
  GRID_FAMILIES,
  getPresetsByFamily,
  primitivesToCurves,
} from '@/engine/grids';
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
  '#161618',
  '#F3F3F0',
  '#2563EB',
  '#0D9488',
  '#DC2626',
  '#D97706',
  '#52525B',
];

const LOCKUP_BG_PRESETS = ['#F4F4F2', '#FFFFFF', '#161618', '#EA581D', '#E5E5E0'];

const RATIO_KEYS: LockupRatioPreset[] = ['1:1', '1:1.618', '3:2', '2:1', '4:3', '16:9'];
const SYMMETRY_MODES: SymmetryMode[] = ['none', 'mirrorX', 'mirrorY', 'quad', 'radial4', 'radial6', 'radial8'];

function MiniPresetIcon({ presetId }: { presetId: string }) {
  const paths = useMemo(() => {
    const cfg = createGridConfig(presetId);
    return generateGridCurves(cfg).slice(0, 32).map(curveToSvgPath);
  }, [presetId]);

  return (
    <svg viewBox="0 0 1000 1000" className="w-8 h-8 shrink-0" aria-hidden="true">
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
  const [inspectorTab, setInspectorTab] = useState<'grid' | 'shape' | 'ref'>('grid');
  const [selectedFamily, setSelectedFamily] = useState<GridFamilyId>(activeProject.grid.family);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Undo / Redo stacks scoped to active project
  const [undoStack, setUndoStack] = useState<ProjectDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectDocument[]>([]);

  // Google Fonts catalog state for Mode 2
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

  // Recompute planar subdivision graph whenever grid, primitives, or symmetry change
  const graph = useMemo(() => {
    const baseCurves = generateGridCurves(activeProject.grid);
    const primCurves = primitivesToCurves(activeProject.primitives);
    return buildPlanarGraph(baseCurves, primCurves, activeProject.symmetry);
  }, [activeProject.grid, activeProject.primitives, activeProject.symmetry]);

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

  // Studio keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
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
      else if (k === 'c') setTool('drawCircle');
      else if (k === 't') setTool('drawTangentCircle');
      else if (k === 'l') setTool('drawLine');
      else if (k === 'r') setTool('drawRect');
      else if (k === 'p') setTool('drawPolygon');
      else if (k === 'h') setTool('pan');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, stage]);

  // Shape Builder: merge crossed faces (unifying any existing shapes touched by the stroke!)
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

  // Shape Builder Alt-drag / Eraser: subtract crossed faces from any existing shapes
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

  // Live Paint Bucket: fill a cell or recolor an existing shape containing that cell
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

  const toolButtons: Array<{ id: StudioTool; label: string; hint: string; icon: React.ReactNode }> = [
    { id: 'shapeBuilder', label: t.studio.tools.shapeBuilder, hint: t.studio.tools.shapeBuilderHint, icon: <Shapes size={18} weight="bold" /> },
    { id: 'livePaint', label: t.studio.tools.livePaint, hint: t.studio.tools.livePaintHint, icon: <PaintBucket size={18} weight="bold" /> },
    { id: 'eraser', label: t.studio.tools.eraser, hint: t.studio.tools.eraserHint, icon: <Eraser size={18} weight="bold" /> },
    { id: 'drawCircle', label: t.studio.tools.drawCircle, hint: t.studio.tools.drawCircleHint, icon: <Circle size={18} weight="bold" /> },
    { id: 'drawTangentCircle', label: t.studio.tools.drawTangentCircle, hint: t.studio.tools.drawTangentCircleHint, icon: <ArrowsClockwise size={18} weight="bold" /> },
    { id: 'drawLine', label: t.studio.tools.drawLine, hint: t.studio.tools.drawLineHint, icon: <LineSegment size={18} weight="bold" /> },
    { id: 'drawRect', label: t.studio.tools.drawRect, hint: t.studio.tools.drawRectHint, icon: <Rectangle size={18} weight="bold" /> },
    { id: 'drawPolygon', label: t.studio.tools.drawPolygon, hint: t.studio.tools.drawPolygonHint, icon: <Polygon size={18} weight="bold" /> },
    { id: 'pan', label: t.studio.tools.pan, hint: t.studio.tools.panHint, icon: <Hand size={18} weight="bold" /> },
  ];

  const activeToolMeta = toolButtons.find((b) => b.id === tool) ?? toolButtons[0];

  return (
    <div className="h-[100dvh] w-full bg-[var(--bg)] text-[var(--ink)] flex flex-col overflow-hidden">
      {/* TOP STUDIO HEADER (Toolcraft inspired) */}
      <header className="h-[58px] shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onGoHome();
            }}
            title={t.nav.backHome}
            aria-label={t.nav.backHome}
            className="btn-tactile w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <House size={15} weight="bold" />
          </button>

          <div className="hidden sm:flex items-center gap-2 pr-1">
            <BrandMark className="w-6 h-6" />
            <span className="font-bold text-sm tracking-tight whitespace-nowrap">BINKSY SHAPE</span>
          </div>

          <span className="hidden sm:block h-4 w-px bg-[var(--border-strong)]" />

          {/* Project selector pill + 1-click Duplicate */}
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setProjectsOpen(true);
            }}
            className="btn-tactile h-8 px-3 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 max-w-[170px] cursor-pointer hover:border-[var(--accent)]"
          >
            <FolderOpen size={14} weight="bold" className="text-[var(--accent)] shrink-0" />
            <span className="truncate">{activeProject.name}</span>
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] shrink-0">
              ({projects.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playDuplicate();
              onDuplicateProject(activeProject.id);
            }}
            title={t.studio.projects.duplicate}
            className="btn-tactile hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-full border border-[var(--border)] bg-[var(--bg)] text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
          >
            <Copy size={13} weight="bold" />
            <span>{t.studio.duplicateBtn}</span>
          </button>
        </div>

        {/* Center 2-Stage Switcher: 1. Symbol <-> 2. Lockup & Type */}
        <div className="flex items-center p-1 rounded-full bg-[var(--bg)] border border-[var(--border)] shrink-0">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setStage('symbol');
            }}
            className={`btn-tactile h-7 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
            className={`btn-tactile h-7 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              stage === 'lockup'
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <TextT size={14} weight="bold" />
            <span>{t.studio.modeLockup}</span>
          </button>
        </div>

        {/* Right actions: Undo/Redo, Surprise, Sound, Theme, Lang, Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title={`${t.studio.undo} (⌘Z)`}
            aria-label={t.studio.undo}
            className="btn-tactile w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] disabled:opacity-35 cursor-pointer"
          >
            <ArrowCounterClockwise size={14} weight="bold" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title={`${t.studio.redo} (⌘⇧Z)`}
            aria-label={t.studio.redo}
            className="btn-tactile w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] disabled:opacity-35 cursor-pointer"
          >
            <ArrowClockwise size={14} weight="bold" />
          </button>

          {stage === 'symbol' && (
            <button
              type="button"
              onClick={handleSurprise}
              className="btn-tactile hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer hover:bg-[var(--accent)] hover:text-white whitespace-nowrap"
            >
              <Shuffle size={14} weight="bold" />
              <span>{t.studio.surpriseBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSoundToggle}
            title={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
            aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
            className={`btn-tactile w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
              soundEnabled
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
            }`}
          >
            {soundEnabled ? <SpeakerHigh size={14} weight="bold" /> : <SpeakerSlash size={14} weight="bold" />}
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onThemeToggle();
            }}
            aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
            className="btn-tactile w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--ink)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={14} weight="bold" /> : <Moon size={14} weight="bold" />}
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onLanguageChange(language === 'fr' ? 'en' : 'fr');
            }}
            className="btn-tactile hidden md:flex h-8 px-2.5 rounded-full border border-[var(--border)] bg-[var(--bg)] items-center justify-center font-mono-tech text-[11px] font-semibold text-[var(--ink)] cursor-pointer"
          >
            {language === 'fr' ? 'EN' : 'FR'}
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              setExportOpen(true);
            }}
            className="btn-tactile inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer hover:bg-[var(--accent-hover)]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>{t.studio.exportBtn}</span>
          </button>
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT COMPACT VECTOR TOOLBAR (Symbol Mode only) */}
        {stage === 'symbol' && (
          <aside
            aria-label="Outils de dessin"
            className="shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[var(--surface)] px-2 py-2 flex lg:flex-col items-center gap-1.5 overflow-x-auto lg:overflow-y-auto"
          >
            {toolButtons.map((btn) => {
              const active = tool === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    setTool(btn.id);
                  }}
                  title={`${btn.label} - ${btn.hint}`}
                  aria-label={btn.label}
                  className={`btn-tactile w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow-sm'
                      : 'bg-[var(--bg)] border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {btn.icon}
                </button>
              );
            })}
          </aside>
        )}

        {/* CENTER STAGE + BOTTOM SNAPSHOTS RAIL */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Active tool micro guidance strip */}
          {stage === 'symbol' && (
            <div className="h-8 shrink-0 px-4 border-b border-[var(--border)] bg-[var(--surface)]/80 flex items-center justify-between gap-3 text-[11px]">
              <span className="font-semibold text-[var(--accent)] whitespace-nowrap">
                {activeToolMeta.label}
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
            />
          ) : (
            <LockupCanvas
              project={activeProject}
              graph={graph}
              language={language}
              onUpdateLockup={handleUpdateLockup}
            />
          )}

          {/* BOTTOM VARIANT SNAPSHOTS BAR (up to 12 pinned directions per project) */}
          <div className="h-[68px] shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-3 flex items-center gap-3 overflow-x-auto">
            <button
              type="button"
              onClick={handlePinSnapshot}
              disabled={activeProject.snapshots.length >= 12}
              className="btn-tactile shrink-0 h-10 px-3.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45 whitespace-nowrap"
            >
              <BookmarkSimple size={14} weight="bold" className="text-[var(--accent)]" />
              <span>{t.studio.snapshots.pin}</span>
              <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                {activeProject.snapshots.length}/12
              </span>
            </button>

            <span className="h-6 w-px bg-[var(--border)] shrink-0" />

            {activeProject.snapshots.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] whitespace-nowrap">
                {t.studio.snapshots.empty}
              </p>
            ) : (
              <div className="flex items-center gap-2">
                {activeProject.snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="group relative flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => handleRestoreSnapshot(snap.id)}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <div
                        className="w-9 h-9 rounded-lg bg-[var(--canvas-bg)] border border-[var(--border)] p-0.5 text-[var(--ink)] overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: snap.previewSvg }}
                      />
                      <span className="font-mono-tech text-[11px] font-semibold text-[var(--ink)]">
                        {snap.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSnapshot(snap.id)}
                      title={t.studio.snapshots.delete}
                      className="p-1 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash size={12} weight="bold" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT INSPECTOR PANEL (Toolcraft structured controls) */}
        <aside className="w-full lg:w-[348px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border)] bg-[var(--surface)] flex flex-col max-h-[42dvh] lg:max-h-none overflow-hidden">
          {stage === 'symbol' ? (
            <>
              {/* Inspector tabs */}
              <div className="p-2 border-b border-[var(--border)] grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'grid', label: t.studio.panels.gridTab },
                    { id: 'shape', label: t.studio.panels.shapeTab },
                    { id: 'ref', label: t.studio.panels.refTab },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setInspectorTab(tab.id);
                    }}
                    className={`btn-tactile h-8 rounded-lg text-xs font-semibold cursor-pointer ${
                      inspectorTab === tab.id
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {inspectorTab === 'grid' && (
                  <>
                    {/* Family selector */}
                    <div>
                      <div className="flex flex-wrap gap-1.5">
                        {GRID_FAMILIES.map((fam) => (
                          <button
                            key={fam}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playClick();
                              setSelectedFamily(fam);
                            }}
                            className={`btn-tactile px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              selectedFamily === fam
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {t.families[fam].short}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Presets for selected family */}
                    <div className="grid grid-cols-2 gap-2">
                      {familyPresets.map((preset) => {
                        const isActive = activeProject.grid.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset.id)}
                            className={`btn-tactile p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                              isActive
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className={isActive ? 'text-[var(--accent)]' : 'text-[var(--ink)]/70'}>
                              <MiniPresetIcon presetId={preset.id} />
                            </div>
                            <span className="text-xs font-semibold leading-tight line-clamp-2 text-[var(--ink)]">
                              {language === 'fr' ? preset.nameFr : preset.nameEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Parametric sliders */}
                    <div className="space-y-3.5 pt-2 border-t border-[var(--border)]">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.density}</span>
                          <span className="font-mono-tech font-semibold">{activeProject.grid.params.density}</span>
                        </div>
                        <input
                          type="range"
                          min={2}
                          max={10}
                          step={1}
                          value={activeProject.grid.params.density}
                          onChange={(e) => handleUpdateGridParam('density', Number(e.target.value))}
                          className="binksy-range"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.circles}</span>
                          <span className="font-mono-tech font-semibold">{activeProject.grid.params.circlesCount}</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={7}
                          step={1}
                          value={activeProject.grid.params.circlesCount}
                          onChange={(e) => handleUpdateGridParam('circlesCount', Number(e.target.value))}
                          className="binksy-range"
                        />
                      </div>

                      {(activeProject.grid.family === 'isometric' || activeProject.grid.family === 'triangular') && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.angle}</span>
                            <span className="font-mono-tech font-semibold">{activeProject.grid.params.angle}°</span>
                          </div>
                          <input
                            type="range"
                            min={20}
                            max={70}
                            step={5}
                            value={activeProject.grid.params.angle}
                            onChange={(e) => handleUpdateGridParam('angle', Number(e.target.value))}
                            className="binksy-range"
                          />
                        </div>
                      )}

                      {(activeProject.grid.family === 'emblem' || activeProject.grid.family === 'monogram') && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.proportion}</span>
                            <span className="font-mono-tech font-semibold">
                              {activeProject.grid.params.aspectRatio.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.62}
                            max={1.08}
                            step={0.02}
                            value={activeProject.grid.params.aspectRatio}
                            onChange={(e) => handleUpdateGridParam('aspectRatio', Number(e.target.value))}
                            className="binksy-range"
                          />
                        </div>
                      )}

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.rotation}</span>
                          <span className="font-mono-tech font-semibold">{activeProject.grid.params.rotation}°</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={180}
                          step={15}
                          value={activeProject.grid.params.rotation}
                          onChange={(e) => handleUpdateGridParam('rotation', Number(e.target.value))}
                          className="binksy-range"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-[var(--ink-muted)]">{t.studio.panels.scale}</span>
                          <span className="font-mono-tech font-semibold">
                            {Math.round(activeProject.grid.params.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.65}
                          max={1.15}
                          step={0.05}
                          value={activeProject.grid.params.scale}
                          onChange={(e) => handleUpdateGridParam('scale', Number(e.target.value))}
                          className="binksy-range"
                        />
                      </div>

                      {/* Grid boolean toggles */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {(
                          [
                            { key: 'includeDiagonals', label: t.studio.panels.diagonals },
                            { key: 'includeCircles', label: t.studio.panels.guideCircles },
                            { key: 'includeCenterAxes', label: t.studio.panels.centerAxes },
                          ] as const
                        ).map((item) => {
                          const on = activeProject.grid.params[item.key];
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => {
                                arcadeSynth.playClick();
                                handleUpdateGridParam(item.key, !on);
                              }}
                              className={`btn-tactile h-8 px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                                on
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => {
                            arcadeSynth.playClick();
                            commitChange((p) => ({ ...p, showSnapNodes: !p.showSnapNodes }), false);
                          }}
                          className={`btn-tactile h-8 px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            activeProject.showSnapNodes
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {t.studio.panels.showNodes}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {inspectorTab === 'shape' && (
                  <>
                    {/* Fill color swatches */}
                    <div>
                      <label className="block text-xs font-semibold text-[var(--ink)] mb-2">
                        {t.studio.panels.fillColor}
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {SWATCH_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playClick();
                              commitChange((p) => ({ ...p, activeColor: hex }), false);
                            }}
                            aria-label={hex}
                            className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                              activeProject.activeColor.toLowerCase() === hex.toLowerCase()
                                ? 'border-[var(--accent)] scale-110 ring-2 ring-[var(--accent)]/30'
                                : 'border-[var(--border-strong)]'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={activeProject.activeColor}
                          onChange={(e) => commitChange((p) => ({ ...p, activeColor: e.target.value }), false)}
                          className="w-7 h-7 rounded-full overflow-hidden border border-[var(--border-strong)] cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Live Symmetry */}
                    <div>
                      <label className="block text-xs font-semibold text-[var(--ink)] mb-2">
                        {t.studio.panels.symmetry}
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SYMMETRY_MODES.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => {
                              arcadeSynth.playGridSwap();
                              commitChange((p) => ({ ...p, symmetry: sym }));
                            }}
                            className={`btn-tactile h-8 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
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

                    {/* Dynamic Corner Rounding */}
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-[var(--ink)]">{t.studio.panels.cornerRadius}</span>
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

                    {/* Display toggles */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          commitChange((p) => ({ ...p, showGrid: !p.showGrid }), false);
                        }}
                        className={`btn-tactile h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                          activeProject.showGrid
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {t.studio.panels.showGrid}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          commitChange((p) => ({ ...p, portfolioMode: !p.portfolioMode }), false);
                        }}
                        className={`btn-tactile h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                          activeProject.portfolioMode
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {t.studio.panels.portfolioSheet}
                      </button>
                    </div>

                    {/* Live 16 / 32 / 64 px micro-size preview */}
                    <MicroPreview
                      project={activeProject}
                      graph={graph}
                      title={t.studio.panels.microPreview}
                    />

                    {/* Added primitives & Clear Symbol */}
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
                            className="text-xs font-semibold text-red-500 hover:underline cursor-pointer"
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
                        className="btn-tactile w-full h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink-muted)] hover:text-red-500 hover:border-red-500 disabled:opacity-40 cursor-pointer"
                      >
                        {t.studio.clearShapes}
                      </button>
                    </div>
                  </>
                )}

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
                      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-5 text-center space-y-3">
                        <ImageIcon size={28} weight="duotone" className="mx-auto text-[var(--accent)]" />
                        <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                          {t.studio.panels.referenceEmpty}
                        </p>
                        <button
                          type="button"
                          onClick={() => refUploadInput.current?.click()}
                          className="btn-tactile h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                        >
                          <UploadSimple size={14} weight="bold" />
                          <span>{t.studio.panels.referenceUpload}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">{activeProject.reference.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              arcadeSynth.playSubtract();
                              commitChange((p) => ({ ...p, reference: null }));
                            }}
                            className="text-xs font-semibold text-red-500 hover:underline shrink-0 cursor-pointer"
                          >
                            {t.studio.panels.referenceRemove}
                          </button>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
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
                          <div className="flex justify-between text-xs mb-1">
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
                          className="btn-tactile w-full h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold cursor-pointer hover:border-[var(--ink)]"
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
              {/* Brand name & baseline inputs */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink)] mb-1">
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
                    className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[var(--ink)]">
                      {t.studio.lockup.baseline}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateLockup({ showBaseline: !activeProject.lockup.showBaseline })
                      }
                      className={`text-[11px] font-semibold cursor-pointer ${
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
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  )}
                </div>
              </div>

              {/* Placement & Ratio Presets */}
              <div className="space-y-3 pt-3 border-t border-[var(--border)]">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink)] mb-1.5">
                    {t.studio.lockup.placement}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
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
                        className={`btn-tactile h-8 rounded-lg text-[11px] font-semibold border cursor-pointer ${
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
                    <label className="text-xs font-semibold text-[var(--ink)]">
                      {t.studio.lockup.ratioPreset}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateLockup({ showRatioFrame: !activeProject.lockup.showRatioFrame })
                      }
                      className={`text-[11px] font-mono-tech font-semibold cursor-pointer ${
                        activeProject.lockup.showRatioFrame ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {activeProject.lockup.showRatioFrame ? 'Guides ON' : 'Guides OFF'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {RATIO_KEYS.map((rk) => (
                      <button
                        key={rk}
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          handleUpdateLockup({ ratioPreset: rk });
                        }}
                        className={`btn-tactile h-8 rounded-lg font-mono-tech text-[11px] font-semibold border cursor-pointer ${
                          activeProject.lockup.ratioPreset === rk
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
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
                    className="btn-tactile w-full h-8 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-semibold cursor-pointer hover:border-[var(--accent)]"
                  >
                    {t.studio.lockup.resetPositions}
                  </button>
                )}
              </div>

              {/* GOOGLE FONTS EXPLORER (Target: Brand Name or Baseline) */}
              <div className="space-y-3 pt-3 border-t border-[var(--border)]">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setFontTarget('brandName')}
                    className={`h-7 rounded-md text-xs font-semibold cursor-pointer ${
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
                    className={`h-7 rounded-md text-xs font-semibold cursor-pointer ${
                      fontTarget === 'baseline'
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {t.studio.lockup.baseline}
                  </button>
                </div>

                {/* Search + Category Filter */}
                <input
                  type="search"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder={t.studio.lockup.fontSearch}
                  className="w-full h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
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
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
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

                {/* Scrollable font list */}
                <div className="h-[150px] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)]">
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

                {/* Weight / Size / Tracking / Uppercase / Color */}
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
                  <div className="flex items-center justify-end gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => updateActiveTextStyle({ uppercase: !activeTextStyle.uppercase })}
                      className={`btn-tactile h-8 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        activeTextStyle.uppercase
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      AA
                    </button>
                    <input
                      type="color"
                      value={activeTextStyle.color}
                      onChange={(e) => updateActiveTextStyle({ color: e.target.value })}
                      title={t.studio.lockup.color}
                      className="w-8 h-8 rounded-lg border border-[var(--border-strong)] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Lockup preview canvas background */}
                <div className="pt-2 border-t border-[var(--border)]">
                  <label className="block text-xs font-semibold text-[var(--ink)] mb-2">
                    {t.studio.lockup.canvasBg}
                  </label>
                  <div className="flex items-center gap-2">
                    {LOCKUP_BG_PRESETS.map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => handleUpdateLockup({ backgroundColor: bg })}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          activeProject.lockup.backgroundColor.toLowerCase() === bg.toLowerCase()
                            ? 'border-[var(--accent)] scale-110'
                            : 'border-[var(--border-strong)]'
                        }`}
                        style={{ backgroundColor: bg }}
                        aria-label={bg}
                      />
                    ))}
                    <input
                      type="color"
                      value={activeProject.lockup.backgroundColor}
                      onChange={(e) => handleUpdateLockup({ backgroundColor: e.target.value })}
                      className="w-7 h-7 rounded-full border border-[var(--border-strong)] cursor-pointer"
                    />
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

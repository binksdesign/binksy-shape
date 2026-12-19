import type {
  CustomGridPreset,
  LockupConfig,
  LockupVariant,
  ProjectDocument,
} from '@/types/project';
import { createGridConfig, generateGridCurves, getPresetById } from '@/engine/grids';
import {
  createRatiosForAssemblyPreset,
  inferAssemblyPresetFromLockup,
  LOCKUP_ASSEMBLY_PRESETS,
  resolveLockupRatios,
} from '@/engine/lockupPresets';
import { createDefaultPerspective } from '@/engine/perspective';
import { buildPlanarGraph, hitTestFace } from '@/engine/planarBuilder';

const PROJECTS_STORAGE_KEY = 'binksy-shape:projects:v1';
const ACTIVE_ID_STORAGE_KEY = 'binksy-shape:active-project-id';
const CUSTOM_GRIDS_STORAGE_KEY = 'binksy-shape:custom-grids:v1';

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultLockup(name = 'SOLARIS'): LockupConfig {
  const preset = LOCKUP_ASSEMBLY_PRESETS.horizontal;
  return {
    placement: preset.placement,
    ratioPreset: preset.defaultFrameRatio,
    assemblyPreset: preset.id,
    ratios: createRatiosForAssemblyPreset(preset.id),
    symbolScale: 1,
    gap: 56,
    align: 'start',
    symbolOffsetX: 0,
    symbolOffsetY: 0,
    textOffsetX: 0,
    textOffsetY: 0,
    baselineOffsetX: 0,
    baselineOffsetY: 0,
    baselineGap: 14,
    showBaseline: true,
    showRatioFrame: true,
    backgroundColor: '#FFFFFF',
    brandName: {
      text: name,
      fontFamily: 'Inter',
      fontWeight: 600,
      fontSize: 88,
      letterSpacing: -2,
      lineHeight: 1.06,
      uppercase: true,
      color: '#141518',
    },
    baseline: {
      text: 'DESIGN STUDIO',
      fontFamily: 'Inter',
      fontWeight: 400,
      fontSize: 20,
      letterSpacing: 5,
      lineHeight: 1.25,
      uppercase: true,
      color: '#7F828A',
    },
  };
}

function normalizeLockupConfig(
  fallback: LockupConfig,
  rawLockup?: Partial<LockupConfig> | null,
): LockupConfig {
  if (!rawLockup) return fallback;
  const merged: LockupConfig = {
    ...fallback,
    ...rawLockup,
    brandName: { ...fallback.brandName, ...(rawLockup.brandName ?? {}) },
    baseline: { ...fallback.baseline, ...(rawLockup.baseline ?? {}) },
  };
  const assemblyPreset = inferAssemblyPresetFromLockup(rawLockup);
  const ratios = resolveLockupRatios({ ...rawLockup, assemblyPreset });
  return {
    ...merged,
    assemblyPreset,
    ratios,
  };
}

/** Normalize any persisted/imported ProjectDocument so new fields (perspective, upgraded preset IDs) never crash */
export function normalizeProjectDocument(raw: Partial<ProjectDocument>): ProjectDocument {
  const preset = getPresetById(raw.grid?.presetId || 'sq-pure-4');
  const base = createProjectDocument(
    String(raw.name || 'Projet'),
    preset.id,
    false,
  );
  const mergedParams = {
    ...preset.defaults,
    ...(raw.grid?.params ?? {}),
  };
  return {
    ...base,
    ...raw,
    id: raw.id || base.id,
    grid: {
      family: preset.family,
      presetId: preset.id,
      params: mergedParams,
    },
    primitives: Array.isArray(raw.primitives) ? raw.primitives : [],
    shapes: Array.isArray(raw.shapes) ? raw.shapes : [],
    snapshots: Array.isArray(raw.snapshots) ? raw.snapshots : [],
    perspective: raw.perspective
      ? {
          ...createDefaultPerspective(),
          ...raw.perspective,
          corners:
            Array.isArray(raw.perspective.corners) && raw.perspective.corners.length === 4
              ? raw.perspective.corners
              : createDefaultPerspective().corners,
        }
      : createDefaultPerspective(),
    lockup: normalizeLockupConfig(base.lockup, raw.lockup),
    lockupVariants: Array.isArray(raw.lockupVariants)
      ? raw.lockupVariants.map((v: LockupVariant) => ({
          ...v,
          config: normalizeLockupConfig(base.lockup, v.config),
        }))
      : [],
    activeLockupVariantId: raw.activeLockupVariantId ?? null,
  };
}

/** Create a brand-new blank project on a chosen grid preset */
export function createProjectDocument(
  name: string,
  presetId = 'sq-pure-4',
  withStarterShape = false,
): ProjectDocument {
  const now = new Date().toISOString();
  const grid = createGridConfig(presetId);
  const shapes: ProjectDocument['shapes'] = [];

  if (withStarterShape) {
    const graph = buildPlanarGraph(generateGridCurves(grid));
    const sampleCoords =
      grid.presetId === 'sq-pure-4'
        ? [
            { x: 310, y: 215 },
            { x: 500, y: 215 },
            { x: 690, y: 215 },
            { x: 310, y: 405 },
            { x: 500, y: 500 },
            { x: 690, y: 595 },
            { x: 310, y: 785 },
            { x: 500, y: 785 },
            { x: 690, y: 785 },
          ]
        : [
            { x: 500, y: 390 },
            { x: 500, y: 500 },
            { x: 500, y: 610 },
          ];

    const keys = new Set<string>();
    for (const pt of sampleCoords) {
      const hit = hitTestFace(graph, pt);
      if (hit) keys.add(hit.key);
    }
    if (keys.size > 0) {
      shapes.push({
        id: makeId('shape'),
        faceKeys: Array.from(keys),
        fill: '#EA581D',
        opacity: 1,
        cornerRadius: 0,
      });
    }
  }

  return {
    id: makeId('proj'),
    name,
    createdAt: now,
    updatedAt: now,
    grid,
    primitives: [],
    shapes,
    symmetry: 'none',
    globalCornerRadius: 0,
    perspective: createDefaultPerspective(),
    activeColor: '#EA581D',
    showGrid: true,
    showSnapNodes: true,
    portfolioMode: false,
    reference: null,
    lockup: createDefaultLockup(name.toUpperCase().slice(0, 18) || 'BINKSY'),
    lockupVariants: [],
    activeLockupVariantId: null,
    snapshots: [],
  };
}

export function duplicateProjectDocument(
  source: ProjectDocument,
  copySuffix = 'Copie',
): ProjectDocument {
  const now = new Date().toISOString();
  const clone: ProjectDocument = JSON.parse(JSON.stringify(source));
  clone.id = makeId('proj');
  clone.name = `${source.name} (${copySuffix})`;
  clone.createdAt = now;
  clone.updatedAt = now;
  return clone;
}

export function loadSavedProjects(): ProjectDocument[] {
  if (typeof window === 'undefined') {
    return [createProjectDocument('Carré Modulaire', 'sq-pure-4', true)];
  }
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => normalizeProjectDocument(item));
      }
    }
  } catch {
    // fallback to clean seed
  }
  return [
    createProjectDocument('Carré 4×4', 'sq-pure-4', false),
    createProjectDocument('Blason Facettes', 'pack-shield-01', false),
  ];
}

export function persistProjects(projects: ProjectDocument[]): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    try {
      const lean = projects.map((p) => ({
        ...p,
        snapshots: p.snapshots.slice(0, 6),
      }));
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(lean));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadActiveProjectId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_ID_STORAGE_KEY, id);
  } catch {
    // ignore
  }
}

export function loadCustomGrids(): CustomGridPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_GRIDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as CustomGridPreset[];
    }
  } catch {
    // ignore
  }
  return [];
}

export function persistCustomGrids(grids: CustomGridPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_GRIDS_STORAGE_KEY, JSON.stringify(grids));
  } catch {
    // ignore
  }
}

export function serializeProjectJson(project: ProjectDocument): string {
  return JSON.stringify(
    {
      format: 'binksy-shape-project',
      version: 2,
      project,
    },
    null,
    2,
  );
}

export function parseProjectJson(raw: string): ProjectDocument | null {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.format === 'binksy-shape-project' ? parsed.project : parsed;
    if (!candidate || typeof candidate !== 'object' || !candidate.grid || !Array.isArray(candidate.shapes)) {
      return null;
    }
    const normalized = normalizeProjectDocument(candidate);
    return {
      ...normalized,
      id: makeId('proj'),
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

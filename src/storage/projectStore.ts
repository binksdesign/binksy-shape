import type { LockupConfig, ProjectDocument } from '@/types/project';
import { createGridConfig, generateGridCurves } from '@/engine/grids';
import { buildPlanarGraph, hitTestFace } from '@/engine/planarBuilder';

const PROJECTS_STORAGE_KEY = 'binksy-shape:projects:v1';
const ACTIVE_ID_STORAGE_KEY = 'binksy-shape:active-project-id';

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultLockup(name = 'SOLARIS'): LockupConfig {
  return {
    placement: 'right',
    ratioPreset: '1:1.618',
    symbolScale: 1,
    gap: 56,
    align: 'start',
    textOffsetX: 0,
    textOffsetY: 0,
    baselineOffsetX: 0,
    baselineOffsetY: 0,
    baselineGap: 14,
    showBaseline: true,
    showRatioFrame: true,
    backgroundColor: '#F4F4F2',
    brandName: {
      text: name,
      fontFamily: 'Outfit',
      fontWeight: 700,
      fontSize: 96,
      letterSpacing: -2,
      uppercase: true,
      color: '#161618',
    },
    baseline: {
      text: 'STUDIO ARCHITECTURE',
      fontFamily: 'JetBrains Mono',
      fontWeight: 500,
      fontSize: 22,
      letterSpacing: 6,
      uppercase: true,
      color: '#6E6E73',
    },
  };
}

/** Create a brand-new blank project on a chosen grid preset */
export function createProjectDocument(
  name: string,
  presetId = 'sq-4x4',
  withStarterShape = false,
): ProjectDocument {
  const now = new Date().toISOString();
  const grid = createGridConfig(presetId);
  const shapes: ProjectDocument['shapes'] = [];

  if (withStarterShape) {
    // Seed a crisp geometric starter mark on the preset so first-time users immediately see merged cells
    const graph = buildPlanarGraph(generateGridCurves(grid));
    const sampleCoords =
      presetId === 'sq-4x4'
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
    activeColor: '#EA581D',
    showGrid: true,
    showSnapNodes: true,
    portfolioMode: false,
    reference: null,
    lockup: createDefaultLockup(name.toUpperCase().slice(0, 18) || 'BINKSY'),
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
    return [createProjectDocument('Monogramme S', 'mono-s-curve', true)];
  }
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as ProjectDocument[];
      }
    }
  } catch {
    // fallback to clean seed
  }
  return [
    createProjectDocument('Monogramme S', 'mono-s-curve', false),
    createProjectDocument('Écusson Nord', 'emblem-shield', false),
  ];
}

export function persistProjects(projects: ProjectDocument[]): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    // If quota exceeded due to a large embedded sketch image, strip reference dataUrl only as last resort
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

export function serializeProjectJson(project: ProjectDocument): string {
  return JSON.stringify(
    {
      format: 'binksy-shape-project',
      version: 1,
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
    const now = new Date().toISOString();
    return {
      ...createProjectDocument(String(candidate.name || 'Projet importé'), candidate.grid.presetId || 'sq-4x4'),
      ...candidate,
      id: makeId('proj'),
      updatedAt: now,
    };
  } catch {
    return null;
  }
}

import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  DownloadSimple,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import type { Language, ProjectDocument } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { generateGridCurves, primitivesToCurves } from '@/engine/grids';
import { buildPlanarGraph } from '@/engine/planarBuilder';
import { buildMiniatureSvg, triggerFileDownload } from '@/engine/exportEngine';
import { parseProjectJson, serializeProjectJson } from '@/storage/projectStore';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { Tooltip } from './Tooltip';

interface ProjectsModalProps {
  open: boolean;
  language: Language;
  projects: ProjectDocument[];
  activeProjectId: string;
  onClose: () => void;
  onSelect: (projectId: string) => void;
  onCreate: (name: string) => void;
  onDuplicate: (projectId: string) => void;
  onRename: (projectId: string, name: string) => void;
  onDelete: (projectId: string) => void;
  onImport: (project: ProjectDocument) => void;
}

function ProjectCardThumb({ project }: { project: ProjectDocument }) {
  const svg = useMemo(() => {
    const graph = buildPlanarGraph(
      generateGridCurves(project.grid),
      primitivesToCurves(project.primitives),
      project.symmetry,
    );
    return buildMiniatureSvg(project, graph);
  }, [project]);

  return (
    <div
      className="w-full aspect-square bg-[var(--canvas-bg)] border border-[var(--border)] p-2.5 text-[var(--ink)]"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function ProjectsModal({
  open,
  language,
  projects,
  activeProjectId,
  onClose,
  onSelect,
  onCreate,
  onDuplicate,
  onRename,
  onDelete,
  onImport,
}: ProjectsModalProps) {
  const t = TRANSLATIONS[language];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [newName, setNewName] = useState('');

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    arcadeSynth.playGridSwap();
    onCreate(
      newName.trim() ||
        (language === 'fr' ? `Projet ${projects.length + 1}` : `Project ${projects.length + 1}`),
    );
    setNewName('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseProjectJson(String(reader.result || ''));
      if (parsed) {
        arcadeSynth.playMerge();
        onImport(parsed);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[940px] max-h-[86dvh] border-2 border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-strong)] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-brutal text-lg uppercase tracking-tight">{t.studio.projects.title}</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">{t.studio.projects.subtitle}</p>
          </div>
          <Tooltip label={language === 'fr' ? 'Fermer' : 'Close'} shortcut="Esc" placement="left">
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'fr' ? 'Fermer' : 'Close'}
              className="btn-tactile w-9 h-9 border border-[var(--border-strong)] flex items-center justify-center hover:bg-[var(--ink)] hover:text-[var(--surface)] cursor-pointer"
            >
              <X size={16} weight="bold" />
            </button>
          </Tooltip>
        </div>

        {/* Create new project & Import JSON bar */}
        <div className="px-6 py-3.5 border-b border-[var(--border)] bg-[var(--bg)] flex flex-wrap items-center gap-3">
          <form onSubmit={handleCreate} className="flex-1 min-w-[220px] flex items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={language === 'fr' ? 'Nom du nouveau projet...' : 'New project name...'}
              className="flex-1 h-9 px-3 border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="btn-tactile h-9 px-4 bg-[var(--accent)] text-white text-xs font-mono-tech font-semibold uppercase inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--accent-hover)]"
            >
              <Plus size={14} weight="bold" />
              <span>{t.studio.projects.newProject}</span>
            </button>
          </form>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.binksyshape.json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-tactile h-9 px-4 border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-mono-tech font-semibold uppercase text-[var(--ink)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--ink)] hover:text-[var(--surface)]"
          >
            <UploadSimple size={14} weight="bold" />
            <span>{t.studio.projects.importJson}</span>
          </button>
        </div>

        {/* Projects grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => {
            const isActive = proj.id === activeProjectId;
            const isEditing = editingId === proj.id;
            return (
              <div
                key={proj.id}
                className={`border p-4 flex flex-col justify-between transition-colors ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                <div>
                  <div className="relative">
                    <ProjectCardThumb project={proj} />
                    {isActive && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 bg-[var(--accent)] text-white font-mono-tech text-[10px] font-semibold uppercase">
                        {t.studio.projects.active}
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draftName}
                          autoFocus
                          onChange={(e) => setDraftName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && draftName.trim()) {
                              onRename(proj.id, draftName.trim());
                              setEditingId(null);
                            }
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="flex-1 h-8 px-2 border border-[var(--accent)] bg-[var(--surface)] text-xs text-[var(--ink)] focus:outline-none"
                        />
                        <Tooltip label={language === 'fr' ? 'Valider' : 'Save'} placement="top">
                          <button
                            type="button"
                            onClick={() => {
                              if (draftName.trim()) onRename(proj.id, draftName.trim());
                              setEditingId(null);
                            }}
                            aria-label={language === 'fr' ? 'Valider' : 'Save'}
                            className="w-8 h-8 bg-[var(--accent)] text-white flex items-center justify-center cursor-pointer"
                          >
                            <Check size={14} weight="bold" />
                          </button>
                        </Tooltip>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-[var(--ink)] truncate">{proj.name}</h3>
                        <Tooltip label={t.studio.projects.rename} placement="top">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(proj.id);
                              setDraftName(proj.name);
                            }}
                            aria-label={t.studio.projects.rename}
                            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <PencilSimple size={14} weight="bold" />
                          </button>
                        </Tooltip>
                      </div>
                    )}
                    <p className="text-[11px] font-mono-tech text-[var(--ink-muted)] mt-0.5">
                      {proj.grid.presetId} · {proj.shapes.length} {t.studio.projects.shapes}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onSelect(proj.id);
                      onClose();
                    }}
                    className="btn-tactile flex-1 h-8 px-3 bg-[var(--ink)] text-[var(--surface)] text-xs font-mono-tech font-semibold uppercase cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                  >
                    {t.studio.projects.open}
                  </button>
                  <Tooltip label={t.studio.projects.duplicate} placement="top">
                    <button
                      type="button"
                      onClick={() => {
                        arcadeSynth.playDuplicate();
                        onDuplicate(proj.id);
                      }}
                      aria-label={t.studio.projects.duplicate}
                      className="btn-tactile w-8 h-8 border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink)] cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Copy size={14} weight="bold" />
                    </button>
                  </Tooltip>
                  <Tooltip label={t.studio.projects.exportJson} placement="top">
                    <button
                      type="button"
                      onClick={() => {
                        arcadeSynth.playExport();
                        const json = serializeProjectJson(proj);
                        const slug = proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'binksy-shape';
                        triggerFileDownload(new Blob([json], { type: 'application/json' }), `${slug}.binksyshape.json`);
                      }}
                      aria-label={t.studio.projects.exportJson}
                      className="btn-tactile w-8 h-8 border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <DownloadSimple size={14} weight="bold" />
                    </button>
                  </Tooltip>
                  {projects.length > 1 && (
                    <Tooltip label={t.studio.projects.delete} placement="top">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playSubtract();
                          onDelete(proj.id);
                        }}
                        aria-label={t.studio.projects.delete}
                        className="btn-tactile w-8 h-8 border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink-muted)] hover:text-red-600 hover:border-red-600 cursor-pointer"
                      >
                        <Trash size={14} weight="bold" />
                      </button>
                    </Tooltip>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

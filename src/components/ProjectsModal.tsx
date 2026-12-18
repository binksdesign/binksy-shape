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
import { generateGridCurves } from '@/engine/grids';
import { buildPlanarGraph } from '@/engine/planarBuilder';
import { buildMiniatureSvg, triggerFileDownload } from '@/engine/exportEngine';
import { parseProjectJson, serializeProjectJson } from '@/storage/projectStore';
import { arcadeSynth } from '@/audio/arcadeSynth';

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
    const graph = buildPlanarGraph(generateGridCurves(project.grid));
    return buildMiniatureSvg(project, graph);
  }, [project]);

  return (
    <div
      className="w-full aspect-square rounded-xl bg-[var(--canvas-bg)] border border-[var(--border)] p-2.5 text-[var(--ink)]"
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
    onCreate(newName.trim() || (language === 'fr' ? `Projet ${projects.length + 1}` : `Project ${projects.length + 1}`));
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
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] max-h-[86dvh] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{t.studio.projects.title}</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">{t.studio.projects.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center hover:border-[var(--ink)] cursor-pointer"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Create new project & Import JSON bar */}
        <div className="px-6 py-3.5 border-b border-[var(--border)] bg-[var(--bg)] flex flex-wrap items-center gap-3">
          <form onSubmit={handleCreate} className="flex-1 min-w-[220px] flex items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={language === 'fr' ? 'Nom du nouveau projet...' : 'New project name...'}
              className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="btn-tactile h-9 px-4 rounded-full bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--accent-hover)]"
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
            className="btn-tactile h-9 px-4 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--ink)]"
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
                className={`rounded-2xl border p-4 flex flex-col justify-between transition-colors ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                <div>
                  <div className="relative">
                    <ProjectCardThumb project={proj} />
                    {isActive && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[var(--accent)] text-white font-mono-tech text-[10px] font-semibold">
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
                          className="flex-1 h-8 px-2 rounded-lg border border-[var(--accent)] bg-[var(--surface)] text-sm text-[var(--ink)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (draftName.trim()) onRename(proj.id, draftName.trim());
                            setEditingId(null);
                          }}
                          className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Check size={14} weight="bold" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-[var(--ink)] truncate">{proj.name}</h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(proj.id);
                            setDraftName(proj.name);
                          }}
                          title={t.studio.projects.rename}
                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <PencilSimple size={14} weight="bold" />
                        </button>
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
                    className="btn-tactile flex-1 h-8 px-3 rounded-full bg-[var(--ink)] text-[var(--surface)] text-xs font-semibold cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                  >
                    {t.studio.projects.open}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playDuplicate();
                      onDuplicate(proj.id);
                    }}
                    title={t.studio.projects.duplicate}
                    className="btn-tactile h-8 px-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Copy size={13} weight="bold" />
                    <span>{t.studio.projects.duplicate}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playExport();
                      const json = serializeProjectJson(proj);
                      const slug = proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'binksy-shape';
                      triggerFileDownload(new Blob([json], { type: 'application/json' }), `${slug}.binksyshape.json`);
                    }}
                    title={t.studio.projects.exportJson}
                    className="btn-tactile w-8 h-8 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <DownloadSimple size={14} weight="bold" />
                  </button>
                  {projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        arcadeSynth.playSubtract();
                        onDelete(proj.id);
                      }}
                      title={t.studio.projects.delete}
                      className="btn-tactile w-8 h-8 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink-muted)] hover:text-red-600 hover:border-red-500 cursor-pointer"
                    >
                      <Trash size={14} weight="bold" />
                    </button>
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

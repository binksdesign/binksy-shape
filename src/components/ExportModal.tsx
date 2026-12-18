import { useEffect, useState } from 'react';
import { Check, Copy, DownloadSimple, X } from '@phosphor-icons/react';
import type {
  ExportFormat,
  ExportOptions,
  ExportTarget,
  Language,
  ProjectDocument,
  StudioStage,
} from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { generateExportSvg, rasterizeSvg, triggerFileDownload } from '@/engine/exportEngine';
import type { PlanarGraph } from '@/engine/planarBuilder';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { Tooltip } from './Tooltip';

interface ExportModalProps {
  open: boolean;
  language: Language;
  stage: StudioStage;
  project: ProjectDocument;
  graph: PlanarGraph;
  onClose: () => void;
}

export function ExportModal({
  open,
  language,
  stage,
  project,
  graph,
  onClose,
}: ExportModalProps) {
  const t = TRANSLATIONS[language];
  const [options, setOptions] = useState<ExportOptions>({
    target: stage === 'lockup' ? 'fullLogo' : project.shapes.length > 0 ? 'symbol' : 'grid',
    format: 'svg',
    svgTextMode: 'editable',
    scale: 2,
    background: 'transparent',
    customBackground: '#F1F1ED',
    includeGridInSymbol: false,
    gridStrokeColor: '#8E8E93',
    jpegQuality: 0.94,
  });

  const [previewSvg, setPreviewSvg] = useState('');
  const [previewDims, setPreviewDims] = useState({ width: 1000, height: 1000 });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setOptions((prev) => ({
      ...prev,
      target: stage === 'lockup' ? 'fullLogo' : project.shapes.length > 0 ? 'symbol' : 'grid',
    }));
  }, [open, stage, project.shapes.length]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    generateExportSvg(project, graph, { ...options, svgTextMode: 'editable' }).then((res) => {
      if (cancelled) return;
      setPreviewSvg(res.svg);
      setPreviewDims({ width: res.width, height: res.height });
    });
    return () => {
      cancelled = true;
    };
  }, [open, project, graph, options]);

  if (!open) return null;

  const slug =
    `${project.name}-${options.target}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'binksy-shape';

  const handleDownload = async () => {
    setBusy(true);
    try {
      const res = await generateExportSvg(project, graph, options);
      if (options.format === 'svg') {
        const blob = new Blob([res.svg], { type: 'image/svg+xml;charset=utf-8' });
        triggerFileDownload(blob, `${slug}.svg`);
      } else {
        const bgFallback =
          options.background === 'dark'
            ? '#111111'
            : options.background === 'custom'
              ? options.customBackground
              : '#F1F1ED';
        const blob = await rasterizeSvg(
          res.svg,
          res.width,
          res.height,
          options.format,
          options.scale,
          options.jpegQuality,
          bgFallback,
        );
        triggerFileDownload(
          blob,
          `${slug}-${options.scale}x.${options.format === 'jpeg' ? 'jpg' : 'png'}`,
        );
      }
      arcadeSynth.playExport();
    } finally {
      setBusy(false);
    }
  };

  const handleCopySvg = async () => {
    setBusy(true);
    try {
      const res = await generateExportSvg(project, graph, { ...options, format: 'svg' });
      await navigator.clipboard.writeText(res.svg);
      arcadeSynth.playExport();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } finally {
      setBusy(false);
    }
  };

  const targets: ExportTarget[] = ['grid', 'symbol', 'fullLogo', 'portfolio'];
  const formats: ExportFormat[] = ['svg', 'png', 'jpeg'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[900px] max-h-[88dvh] border-2 border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-strong)] flex items-center justify-between">
          <h2 className="font-brutal text-lg uppercase tracking-tight">{t.studio.exportModal.title}</h2>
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

        <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
          {/* Live Preview */}
          <div className="md:col-span-7 p-6 bg-[var(--bg)] border-b md:border-b-0 md:border-r border-[var(--border-strong)] flex flex-col items-center justify-center">
            <div
              className="w-full aspect-[4/3] border border-[var(--border-strong)] overflow-hidden flex items-center justify-center p-4"
              style={{
                backgroundImage:
                  options.background === 'transparent'
                    ? 'linear-gradient(45deg, var(--surface-subtle) 25%, transparent 25%), linear-gradient(-45deg, var(--surface-subtle) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--surface-subtle) 75%), linear-gradient(-45deg, transparent 75%, var(--surface-subtle) 75%)'
                    : undefined,
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              {previewSvg && (
                <div
                  className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              )}
            </div>
            <p className="mt-3 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              {Math.round(previewDims.width * (options.format === 'svg' ? 1 : options.scale))} ×{' '}
              {Math.round(previewDims.height * (options.format === 'svg' ? 1 : options.scale))} PX ·{' '}
              {options.format.toUpperCase()}
            </p>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 p-6 space-y-5">
            <div>
              <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                {t.studio.exportModal.target}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {targets.map((tgt) => (
                  <button
                    key={tgt}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setOptions((o) => ({ ...o, target: tgt }));
                    }}
                    className={`btn-tactile h-9 px-2.5 text-xs font-semibold border cursor-pointer ${
                      options.target === tgt
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {t.studio.exportModal.targets[tgt]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                {t.studio.exportModal.format}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {formats.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setOptions((o) => ({
                        ...o,
                        format: fmt,
                        background: fmt === 'jpeg' && o.background === 'transparent' ? 'light' : o.background,
                      }));
                    }}
                    className={`btn-tactile h-9 text-xs font-mono-tech font-semibold uppercase border cursor-pointer ${
                      options.format === fmt
                        ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--surface)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {options.format === 'svg' && options.target === 'fullLogo' && (
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                  {t.studio.exportModal.svgTextMode}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, svgTextMode: 'editable' }))}
                    className={`btn-tactile h-9 px-2.5 text-xs font-semibold border cursor-pointer ${
                      options.svgTextMode === 'editable'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                    }`}
                  >
                    {t.studio.exportModal.svgEditable}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, svgTextMode: 'outlines' }))}
                    className={`btn-tactile h-9 px-2.5 text-xs font-semibold border cursor-pointer ${
                      options.svgTextMode === 'outlines'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                    }`}
                  >
                    {t.studio.exportModal.svgOutlines}
                  </button>
                </div>
                {options.svgTextMode === 'outlines' && (
                  <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                    {t.studio.exportModal.svgOutlinesNote}
                  </p>
                )}
              </div>
            )}

            {options.format !== 'svg' && (
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                  {t.studio.exportModal.resolution}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 4] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, scale: sc }))}
                      className={`btn-tactile h-9 text-xs font-mono-tech font-semibold border cursor-pointer ${
                        options.scale === sc
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                      }`}
                    >
                      {sc}x {sc === 4 ? '(4K)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2">
                {t.studio.exportModal.background}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'transparent', label: t.studio.exportModal.bgTransparent, disabled: options.format === 'jpeg' },
                    { id: 'light', label: t.studio.exportModal.bgLight, disabled: false },
                    { id: 'dark', label: t.studio.exportModal.bgDark, disabled: false },
                    { id: 'custom', label: t.studio.exportModal.bgCustom, disabled: false },
                  ] as const
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={bg.disabled}
                    onClick={() => setOptions((o) => ({ ...o, background: bg.id }))}
                    className={`btn-tactile h-9 px-2.5 text-xs font-semibold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      options.background === bg.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              {options.background === 'custom' && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="color"
                    value={options.customBackground}
                    onChange={(e) => setOptions((o) => ({ ...o, customBackground: e.target.value }))}
                    className="w-9 h-8 cursor-pointer border border-[var(--border-strong)]"
                  />
                  <input
                    type="text"
                    value={options.customBackground}
                    onChange={(e) => setOptions((o) => ({ ...o, customBackground: e.target.value }))}
                    className="flex-1 h-8 px-2.5 border border-[var(--border-strong)] bg-[var(--bg)] font-mono-tech text-xs"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                className="btn-tactile w-full h-11 bg-[var(--accent)] text-white text-xs font-mono-tech font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                <DownloadSimple size={16} weight="bold" />
                <span>{busy ? t.studio.exportModal.vectorizing : t.studio.exportModal.download}</span>
              </button>

              {options.format === 'svg' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCopySvg}
                  className="btn-tactile w-full h-10 border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-mono-tech font-semibold uppercase tracking-wider text-[var(--ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--ink)] hover:text-[var(--surface)]"
                >
                  {copied ? (
                    <Check size={15} weight="bold" className="text-[var(--accent)]" />
                  ) : (
                    <Copy size={15} weight="bold" />
                  )}
                  <span>{copied ? t.studio.exportModal.copied : t.studio.exportModal.copySvg}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

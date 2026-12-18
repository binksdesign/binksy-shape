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
    customBackground: '#FFFFFF',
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
            ? '#141518'
            : options.background === 'custom'
              ? options.customBackground
              : '#FFFFFF';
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
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[860px] max-h-[86dvh] rounded-[28px] surface-modal text-[var(--ink)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <h2 className="text-[20px] font-medium tracking-[-0.025em]">{t.studio.exportModal.title}</h2>
          <Tooltip label={language === 'fr' ? 'Fermer' : 'Close'} shortcut="Esc" placement="left">
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'fr' ? 'Fermer' : 'Close'}
              className="btn-soft w-9 h-9 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X size={16} weight="regular" />
            </button>
          </Tooltip>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 px-6 pb-6 overflow-y-auto">
          {/* Live Preview */}
          <div className="md:col-span-7 flex flex-col items-center justify-center">
            <div
              className="w-full aspect-[4/3] rounded-[22px] overflow-hidden flex items-center justify-center p-5"
              style={{
                backgroundColor: options.background === 'transparent' ? 'var(--surface-subtle)' : undefined,
                backgroundImage:
                  options.background === 'transparent'
                    ? 'linear-gradient(45deg, var(--surface-hover) 25%, transparent 25%), linear-gradient(-45deg, var(--surface-hover) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--surface-hover) 75%), linear-gradient(-45deg, transparent 75%, var(--surface-hover) 75%)'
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
            <p className="mt-3 num-tabular text-[12px] text-[var(--ink-muted)]">
              {Math.round(previewDims.width * (options.format === 'svg' ? 1 : options.scale))} ×{' '}
              {Math.round(previewDims.height * (options.format === 'svg' ? 1 : options.scale))} px ·{' '}
              {options.format.toUpperCase()}
            </p>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-4">
            <div>
              <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.target}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {targets.map((tgt) => (
                  <button
                    key={tgt}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      setOptions((o) => ({ ...o, target: tgt }));
                    }}
                    className={`btn-soft h-9 px-3 rounded-full text-[12.5px] font-medium cursor-pointer ${
                      options.target === tgt
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    {t.studio.exportModal.targets[tgt]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.format}</p>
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
                    className={`btn-soft h-9 rounded-full text-[12.5px] font-medium uppercase cursor-pointer ${
                      options.format === fmt
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {options.format === 'svg' && options.target === 'fullLogo' && (
              <div>
                <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.svgTextMode}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, svgTextMode: 'editable' }))}
                    className={`btn-soft h-9 px-3 rounded-full text-[12px] font-medium cursor-pointer ${
                      options.svgTextMode === 'editable'
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {t.studio.exportModal.svgEditable}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, svgTextMode: 'outlines' }))}
                    className={`btn-soft h-9 px-3 rounded-full text-[12px] font-medium cursor-pointer ${
                      options.svgTextMode === 'outlines'
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {t.studio.exportModal.svgOutlines}
                  </button>
                </div>
                {options.svgTextMode === 'outlines' && (
                  <p className="mt-1.5 text-[11.5px] text-[var(--ink-muted)]">
                    {t.studio.exportModal.svgOutlinesNote}
                  </p>
                )}
              </div>
            )}

            {options.format !== 'svg' && (
              <div>
                <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.resolution}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 4] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, scale: sc }))}
                      className={`btn-soft h-9 rounded-full num-tabular text-[12px] font-medium cursor-pointer ${
                        options.scale === sc
                          ? 'bg-[var(--ink)] text-[var(--surface)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                      }`}
                    >
                      {sc}× {sc === 4 ? '4K' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.background}</p>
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
                    className={`btn-soft h-9 px-3 rounded-full text-[12px] font-medium cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                      options.background === bg.id
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              {options.background === 'custom' && (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={options.customBackground}
                    onChange={(e) => setOptions((o) => ({ ...o, customBackground: e.target.value }))}
                    className="calm-color w-8 h-8 cursor-pointer shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]"
                  />
                  <input
                    type="text"
                    value={options.customBackground}
                    onChange={(e) => setOptions((o) => ({ ...o, customBackground: e.target.value }))}
                    className="flex-1 h-8 px-3 rounded-full bg-[var(--surface-subtle)] num-tabular text-[12px] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                className="btn-soft w-full h-11 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-50"
              >
                <DownloadSimple size={16} weight="regular" />
                <span>{busy ? t.studio.exportModal.vectorizing : t.studio.exportModal.download}</span>
              </button>

              {options.format === 'svg' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCopySvg}
                  className="btn-soft w-full h-10 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[13px] font-medium text-[var(--ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <Check size={15} weight="regular" className="text-[var(--accent)]" />
                  ) : (
                    <Copy size={15} weight="regular" />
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

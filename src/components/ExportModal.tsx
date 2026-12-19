import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, DownloadSimple, Package, X } from '@phosphor-icons/react';
import type {
  ExportFormat,
  ExportOptions,
  ExportTarget,
  Language,
  ProjectDocument,
  StudioStage,
} from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import {
  buildLockupPackZip,
  generateExportSvg,
  rasterizeSvg,
  resolveExportPackVariants,
  triggerFileDownload,
} from '@/engine/exportEngine';
import type { PlanarGraph } from '@/engine/planarBuilder';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { Tooltip } from './Tooltip';

interface ExportModalProps {
  open: boolean;
  language: Language;
  stage: StudioStage;
  initialTarget?: ExportTarget | null;
  project: ProjectDocument;
  graph: PlanarGraph;
  onClose: () => void;
}

interface PackPreviewItem {
  id: string;
  name: string;
  ratio: string;
  svg: string;
}

export function ExportModal({
  open,
  language,
  stage,
  initialTarget = null,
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
  const [packPreviews, setPackPreviews] = useState<PackPreviewItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const packVariants = useMemo(() => resolveExportPackVariants(project), [project]);
  const packFileCount = packVariants.length + (project.shapes.length > 0 ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    setOptions((prev) => ({
      ...prev,
      target:
        initialTarget ??
        (stage === 'lockup' ? 'fullLogo' : project.shapes.length > 0 ? 'symbol' : 'grid'),
    }));
  }, [open, stage, initialTarget, project.shapes.length]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    if (options.target === 'lockupPack') {
      Promise.all(
        packVariants.map(async (v) => {
          const res = await generateExportSvg(
            project,
            graph,
            { ...options, target: 'fullLogo', svgTextMode: 'editable' },
            v.config,
          );
          return {
            id: v.id,
            name: v.name,
            ratio: v.config.ratioPreset,
            svg: res.svg,
          };
        }),
      ).then((items) => {
        if (!cancelled) setPackPreviews(items);
      });
    } else {
      generateExportSvg(project, graph, { ...options, svgTextMode: 'editable' }).then((res) => {
        if (cancelled) return;
        setPreviewSvg(res.svg);
        setPreviewDims({ width: res.width, height: res.height });
      });
    }

    return () => {
      cancelled = true;
    };
  }, [open, project, graph, options, packVariants]);

  if (!open) return null;

  const baseSlug =
    project.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'binksy-shape';

  const slug = `${baseSlug}-${options.target}`;

  const handleDownload = async () => {
    setBusy(true);
    try {
      if (options.target === 'lockupPack') {
        const { blob } = await buildLockupPackZip(project, graph, options);
        triggerFileDownload(blob, `${baseSlug}-pack-lockups-${options.format}.zip`);
        arcadeSynth.playExport();
        return;
      }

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

  const singleTargets: ExportTarget[] = ['grid', 'symbol', 'fullLogo', 'portfolio'];
  const formats: ExportFormat[] = ['svg', 'png', 'jpeg'];

  return (
    <div
      data-modal-dialog="export"
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[880px] max-h-[88dvh] rounded-[28px] surface-modal text-[var(--ink)] flex flex-col overflow-hidden"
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
              {options.target === 'lockupPack' ? (
                <div className="w-full h-full grid grid-cols-2 gap-3 overflow-y-auto p-1">
                  {packPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[16px] bg-[var(--surface)]/95 p-2.5 flex flex-col justify-between shadow-xs min-h-[110px]"
                    >
                      <div
                        className="flex-1 flex items-center justify-center overflow-hidden [&>svg]:max-w-full [&>svg]:max-h-[82px] [&>svg]:w-auto [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{ __html: item.svg }}
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="font-medium text-[var(--ink)] truncate">{item.name}</span>
                        <span className="num-tabular text-[var(--ink-muted)] shrink-0">{item.ratio}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                previewSvg && (
                  <div
                    className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                    dangerouslySetInnerHTML={{ __html: previewSvg }}
                  />
                )
              )}
            </div>
            <p className="mt-3 num-tabular text-[12px] text-[var(--ink-muted)]">
              {options.target === 'lockupPack'
                ? language === 'fr'
                  ? `Archive ZIP · ${packFileCount} fichiers (${options.format.toUpperCase()})`
                  : `ZIP Archive · ${packFileCount} files (${options.format.toUpperCase()})`
                : `${Math.round(previewDims.width * (options.format === 'svg' ? 1 : options.scale))} × ${Math.round(previewDims.height * (options.format === 'svg' ? 1 : options.scale))} px · ${options.format.toUpperCase()}`}
            </p>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-4">
            <div>
              <p className="text-[12px] text-[var(--ink-muted)] mb-2">{t.studio.exportModal.target}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {singleTargets.map((tgt) => (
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
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  setOptions((o) => ({ ...o, target: 'lockupPack' }));
                }}
                className={`mt-1.5 btn-soft w-full h-9 px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center justify-between cursor-pointer ${
                  options.target === 'lockupPack'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Package size={15} weight="regular" />
                  <span>{t.studio.exportModal.targets.lockupPack}</span>
                </span>
                <span
                  className={`num-tabular text-[11px] px-1.5 py-0.5 rounded-full leading-none ${
                    options.target === 'lockupPack'
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                  }`}
                >
                  {packFileCount}
                </span>
              </button>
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

            {options.format === 'svg' &&
              (options.target === 'fullLogo' || options.target === 'lockupPack') && (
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
                <span>
                  {busy
                    ? t.studio.exportModal.vectorizing
                    : options.target === 'lockupPack'
                      ? `${t.studio.exportModal.download} (.zip)`
                      : t.studio.exportModal.download}
                </span>
              </button>

              {options.format === 'svg' && options.target !== 'lockupPack' && (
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

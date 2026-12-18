import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Copy,
  Cube,
  FolderOpen,
  GridFour,
  Moon,
  Polygon,
  SlidersHorizontal,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  Sun,
} from '@phosphor-icons/react';
import type { GridFamilyId, Language, ProjectDocument, ThemeMode } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { createGridConfig, generateGridCurves, GRID_FAMILIES, getPresetsByFamily } from '@/engine/grids';
import { buildPlanarGraph, curveToSvgPath } from '@/engine/planarBuilder';
import { buildMiniatureSvg } from '@/engine/exportEngine';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { BrandMark } from './BrandMark';
import { HeroConcreteScene } from './HeroConcreteScene';

interface LandingPageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  projects: ProjectDocument[];
  onOpenStudio: (presetId?: string) => void;
  onOpenProject: (projectId: string) => void;
  onDuplicateProject: (projectId: string) => void;
}

function GridPresetPreviewSvg({ presetId }: { presetId: string }) {
  const paths = useMemo(() => {
    const cfg = createGridConfig(presetId);
    return generateGridCurves(cfg).map((c) => curveToSvgPath(c));
  }, [presetId]);

  return (
    <svg viewBox="0 0 1000 1000" className="w-full h-full" aria-hidden="true">
      {paths.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/** Real live geometric emblem preview built from our actual engine (not a fake div screenshot!) */
function LiveBlueprintShowcase() {
  const [showBlueprint, setShowBlueprint] = useState(true);
  const [activeDemo, setActiveDemo] = useState<'emblem-shield' | 'mono-s-curve' | 'sacred-seed'>('emblem-shield');

  const demoData = useMemo(() => {
    const cfg = createGridConfig(activeDemo);
    const curves = generateGridCurves(cfg);
    const graph = buildPlanarGraph(curves);
    // Highlight a balanced symmetric cluster of faces directly from the real planar engine
    const selectedFaces = graph.faces
      .filter((f) => {
        const dx = Math.abs(f.interiorPoint.x - 500);
        const dy = Math.abs(f.interiorPoint.y - 500);
        if (activeDemo === 'emblem-shield') {
          return dx < 210 && dy < 260 && f.area < 45000 && (f.interiorPoint.y < 510 || dx < 120);
        }
        if (activeDemo === 'mono-s-curve') {
          return dx < 240 && dy < 320 && f.area > 3500 && f.area < 26000;
        }
        return dx < 240 && dy < 240 && f.area < 18000;
      })
      .slice(0, activeDemo === 'sacred-seed' ? 10 : 7);

    return {
      gridPaths: curves.map(curveToSvgPath),
      facePaths: selectedFaces.map((f) => f.svgPath),
      nodes: graph.snapNodes.slice(0, 64),
    };
  }, [activeDemo]);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'emblem-shield', label: 'Écusson' },
              { id: 'mono-s-curve', label: 'Monogramme S' },
              { id: 'sacred-seed', label: 'Graine de Vie' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                arcadeSynth.playGridSwap();
                setActiveDemo(item.id);
              }}
              className={`btn-tactile px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                activeDemo === item.id
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            arcadeSynth.playClick();
            setShowBlueprint((v) => !v);
          }}
          className="btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono-tech border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
        >
          <GridFour size={14} weight="bold" />
          {showBlueprint ? 'Blueprint ON' : 'Blueprint OFF'}
        </button>
      </div>

      <div className="mt-4 aspect-[4/3] w-full rounded-xl bg-[var(--canvas-bg)] border border-[var(--border)] flex items-center justify-center p-4">
        <svg viewBox="0 0 1000 1000" className="w-full h-full max-h-[340px]">
          {showBlueprint &&
            demoData.gridPaths.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="var(--grid-stroke)"
                strokeWidth="2.5"
              />
            ))}
          {demoData.facePaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={i % 2 === 0 ? '#EA581D' : 'var(--ink)'}
              fillOpacity={showBlueprint ? 0.88 : 1}
              fillRule="evenodd"
            />
          ))}
          {showBlueprint &&
            demoData.nodes.map((n, i) => (
              <circle
                key={i}
                cx={n.x}
                cy={n.y}
                r="4.2"
                fill="var(--canvas-bg)"
                stroke="#EA581D"
                strokeWidth="1.8"
              />
            ))}
        </svg>
      </div>
    </div>
  );
}

function ProjectThumbnail({ project }: { project: ProjectDocument }) {
  const svg = useMemo(() => {
    const curves = generateGridCurves(project.grid);
    const graph = buildPlanarGraph(curves);
    return buildMiniatureSvg(project, graph);
  }, [project]);

  return (
    <div
      className="w-full aspect-square rounded-xl bg-[var(--canvas-bg)] border border-[var(--border)] p-3 text-[var(--ink)] overflow-hidden"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function LandingPage({
  language,
  onLanguageChange,
  theme,
  onThemeToggle,
  soundEnabled,
  onSoundToggle,
  projects,
  onOpenStudio,
  onOpenProject,
  onDuplicateProject,
}: LandingPageProps) {
  const t = TRANSLATIONS[language];
  const reduceMotion = useReducedMotion();
  const [selectedFamily, setSelectedFamily] = useState<GridFamilyId>('emblem');

  const familyPresets = useMemo(
    () => getPresetsByFamily(selectedFamily),
    [selectedFamily],
  );

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      {/* Single-line header capped at 68px */}
      <header className="sticky top-0 z-40 h-[68px] border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-[var(--ink)] no-underline shrink-0"
          >
            <BrandMark className="w-7 h-7" />
            <span className="font-bold tracking-tight text-base whitespace-nowrap">
              BINKSY SHAPE
            </span>
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm text-[var(--ink-muted)]"
          >
            <a href="#presets" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
              {t.nav.presets}
            </a>
            <span className="h-3.5 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <a href="#workflow" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
              {t.nav.workflow}
            </a>
            <span className="h-3.5 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <a href="#projects" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
              {t.nav.projects}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onSoundToggle}
              aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
              title={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
              className={`btn-tactile hidden sm:flex w-9 h-9 rounded-full border items-center justify-center cursor-pointer ${
                soundEnabled
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink-muted)]'
              }`}
            >
              {soundEnabled ? <SpeakerHigh size={16} weight="bold" /> : <SpeakerSlash size={16} weight="bold" />}
            </button>

            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onThemeToggle();
              }}
              aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
              title={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
              className="btn-tactile w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] flex items-center justify-center cursor-pointer hover:border-[var(--ink)]"
            >
              {theme === 'dark' ? <Sun size={15} weight="bold" /> : <Moon size={15} weight="bold" />}
            </button>

            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onLanguageChange(language === 'fr' ? 'en' : 'fr');
              }}
              className="btn-tactile hidden sm:flex h-9 px-3 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-mono-tech font-medium text-[var(--ink)] items-center justify-center cursor-pointer hover:border-[var(--ink)]"
            >
              {language === 'fr' ? 'EN' : 'FR'}
            </button>

            <button
              type="button"
              onClick={() => {
                arcadeSynth.playMerge();
                onOpenStudio();
              }}
              className="btn-tactile inline-flex items-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-3.5 sm:px-5 rounded-full bg-[var(--ink)] text-[var(--surface)] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer hover:bg-[var(--accent)] hover:text-white"
            >
              <span>{t.nav.openStudio}</span>
              <ArrowRight size={14} weight="bold" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* HERO: Editorial manifesto + Concrete Statue Hand + Three.js 3D Symmetrical Logo S */}
        <section className="relative overflow-hidden pt-10 sm:pt-12 pb-12 px-4 sm:px-6 min-h-[calc(100dvh-68px)] flex flex-col justify-between">
          <div className="max-w-[1160px] mx-auto w-full text-center flex flex-col items-center">
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[var(--ink-muted)] mb-3"
            >
              {t.landing.eyebrow}
            </motion.p>

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06 }}
              className="text-4xl sm:text-6xl lg:text-[68px] font-extrabold tracking-tight leading-[1.03] text-[var(--ink)] max-w-[16ch]"
            >
              {t.landing.headlineStart}{' '}
              <span className="text-[var(--accent)]">{t.landing.headlineAccent}</span>
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12 }}
              className="mt-4 text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-[52ch]"
            >
              {t.landing.subtext}
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18 }}
              className="mt-6 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playMerge();
                  onOpenStudio();
                }}
                className="btn-tactile inline-flex items-center gap-2.5 h-12 px-7 rounded-full bg-[var(--accent)] text-white text-sm sm:text-base font-semibold whitespace-nowrap cursor-pointer hover:bg-[var(--accent-hover)] shadow-[0_10px_28px_rgba(234,88,29,0.28)]"
              >
                <span>{t.landing.primaryCta}</span>
                <ArrowRight size={17} weight="bold" />
              </button>

              <a
                href="#presets"
                onClick={() => arcadeSynth.playClick()}
                className="btn-tactile inline-flex items-center gap-2 h-12 px-6 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] text-sm sm:text-base font-semibold whitespace-nowrap hover:border-[var(--ink)]"
              >
                <span>{t.landing.secondaryCta}</span>
              </a>
            </motion.div>
          </div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 sm:mt-6 w-full"
          >
            <HeroConcreteScene dark={theme === 'dark'} />
          </motion.div>
        </section>

        {/* SECTION 2: Interactive 11-family Grid Preset Explorer (no eyebrow!) */}
        <section id="presets" className="py-16 sm:py-24 px-4 sm:px-6 border-t border-[var(--border)]">
          <div className="max-w-[1360px] mx-auto">
            <div className="max-w-[60ch]">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                {t.landing.familiesTitle}
              </h2>
              <p className="mt-3 text-base text-[var(--ink-muted)] leading-relaxed">
                {t.landing.familiesSubtitle}
              </p>
            </div>

            {/* Family filter pills */}
            <div className="mt-8 flex flex-wrap gap-2">
              {GRID_FAMILIES.map((familyId) => {
                const active = selectedFamily === familyId;
                return (
                  <button
                    key={familyId}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playGridSwap();
                      setSelectedFamily(familyId);
                    }}
                    className={`btn-tactile px-4 py-2 rounded-full text-sm font-medium cursor-pointer border whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {t.families[familyId].label}
                  </button>
                );
              })}
            </div>

            {/* Interactive SVG grid preset cards */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {familyPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    arcadeSynth.playMerge();
                    onOpenStudio(preset.id);
                  }}
                  className="btn-tactile group text-left rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--accent)] transition-colors cursor-pointer flex flex-col"
                >
                  <div className="aspect-square w-full rounded-xl bg-[var(--canvas-bg)] border border-[var(--border)] p-4 text-[var(--ink)]/75 group-hover:text-[var(--accent)] transition-colors">
                    <GridPresetPreviewSvg presetId={preset.id} />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[var(--ink)]">
                      {language === 'fr' ? preset.nameFr : preset.nameEn}
                    </h3>
                    <ArrowRight
                      size={16}
                      weight="bold"
                      className="text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-0.5 transition-all shrink-0"
                    />
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--ink-muted)] leading-snug">
                    {language === 'fr' ? preset.descriptionFr : preset.descriptionEn}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: Asymmetric Split Workflow with real interactive engine showcase */}
        <section id="workflow" className="py-16 sm:py-24 px-4 sm:px-6 border-t border-[var(--border)]">
          <div className="max-w-[1360px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <LiveBlueprintShowcase />
            </div>

            <div className="lg:col-span-6">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                {t.landing.workflowTitle}
              </h2>

              <div className="mt-8 space-y-6">
                {t.landing.workflowSteps.map((step, idx) => (
                  <div
                    key={step.title}
                    className="flex items-start gap-4 pb-6 border-b border-[var(--border)] last:border-b-0 last:pb-0"
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      {idx === 0 && <SlidersHorizontal size={19} weight="bold" />}
                      {idx === 1 && <Polygon size={19} weight="bold" />}
                      {idx === 2 && <Sparkle size={19} weight="bold" />}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[var(--ink)]">{step.title}</h3>
                      <p className="mt-1 text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
                        {step.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Asymmetric 3-cell Bento (exact 3 items = 3 cells, real visual diversity!) */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 border-t border-[var(--border)]">
          <div className="max-w-[1360px] mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight max-w-[24ch]">
              {t.landing.featuresTitle}
            </h2>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Cell 1: High-contrast obsidian card spanning 7 columns */}
              <div className="md:col-span-7 rounded-2xl p-7 sm:p-8 bg-[#161618] text-[#F3F3F0] border border-[#2C2C33] flex flex-col justify-between min-h-[240px]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#EA581D]">
                    {t.landing.features[0].tag}
                  </span>
                  <Polygon size={22} weight="duotone" className="text-[#EA581D]" />
                </div>
                <div className="mt-8">
                  <h3 className="text-2xl font-bold tracking-tight">
                    {t.landing.features[0].title}
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[#A8A8B2] max-w-[50ch] leading-relaxed">
                    {t.landing.features[0].body}
                  </p>
                </div>
              </div>

              {/* Cell 2: Brand Orange Binks accent card spanning 5 columns */}
              <div className="md:col-span-5 rounded-2xl p-7 sm:p-8 bg-[var(--accent)] text-white flex flex-col justify-between min-h-[240px]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-white/85">
                    {t.landing.features[1].tag}
                  </span>
                  <Copy size={22} weight="duotone" className="text-white" />
                </div>
                <div className="mt-8">
                  <h3 className="text-2xl font-bold tracking-tight">
                    {t.landing.features[1].title}
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-white/90 leading-relaxed">
                    {t.landing.features[1].body}
                  </p>
                </div>
              </div>

              {/* Cell 3: Full-width architectural light/surface blueprint strip spanning 12 columns */}
              <div className="md:col-span-12 rounded-2xl p-7 sm:p-8 bg-[var(--surface)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-[58ch]">
                  <span className="font-mono-tech text-xs text-[var(--accent)]">
                    {t.landing.features[2].tag}
                  </span>
                  <h3 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink)]">
                    {t.landing.features[2].title}
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
                    {t.landing.features[2].body}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--canvas-bg)] font-mono-tech text-xs text-[var(--ink-muted)]">
                    <Cube size={16} weight="bold" className="text-[var(--accent)]" />
                    <span>16 / 32 / 64 px</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playMerge();
                      onOpenStudio();
                    }}
                    className="btn-tactile inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--surface)] text-sm font-semibold whitespace-nowrap cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                  >
                    <span>{t.landing.primaryCta}</span>
                    <ArrowRight size={15} weight="bold" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: Recent Local Browser Projects with 1-click Duplicate */}
        <section id="projects" className="py-16 sm:py-24 px-4 sm:px-6 border-t border-[var(--border)]">
          <div className="max-w-[1360px] mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                {t.landing.recentTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onOpenStudio();
                }}
                className="btn-tactile inline-flex items-center gap-2 h-10 px-5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-semibold text-[var(--ink)] whitespace-nowrap cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <FolderOpen size={16} weight="bold" />
                <span>{t.studio.projects.newProject}</span>
              </button>
            </div>

            {projects.length === 0 ? (
              <p className="mt-6 text-[var(--ink-muted)]">{t.landing.recentEmpty}</p>
            ) : (
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {projects.slice(0, 4).map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between"
                  >
                    <div>
                      <ProjectThumbnail project={proj} />
                      <h3 className="mt-3 font-bold text-base text-[var(--ink)] truncate">
                        {proj.name}
                      </h3>
                      <p className="text-xs font-mono-tech text-[var(--ink-muted)] mt-0.5">
                        {proj.grid.presetId} · {proj.shapes.length} {t.studio.projects.shapes}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playClick();
                          onOpenProject(proj.id);
                        }}
                        className="btn-tactile flex-1 h-9 rounded-full bg-[var(--ink)] text-[var(--surface)] text-xs font-semibold cursor-pointer hover:bg-[var(--accent)] hover:text-white"
                      >
                        {t.landing.recentOpen}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          arcadeSynth.playDuplicate();
                          onDuplicateProject(proj.id);
                        }}
                        title={t.landing.recentDuplicate}
                        className="btn-tactile h-9 px-3 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <Copy size={13} weight="bold" />
                        <span>{t.landing.recentDuplicate}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-8 px-4 sm:px-6">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5 text-[var(--ink)]">
            <BrandMark className="w-5 h-5" />
            <span className="font-semibold">BINKSY SHAPE</span>
          </div>
          <p className="text-center sm:text-right">{t.landing.footerCopy}</p>
        </div>
      </footer>
    </div>
  );
}

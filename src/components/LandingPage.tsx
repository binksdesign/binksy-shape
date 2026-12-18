import {
  ArrowUpRight,
  FolderOpen,
  Moon,
  Plus,
  SpeakerHigh,
  SpeakerSlash,
  Sun,
} from '@phosphor-icons/react';
import type { Language, ProjectDocument, ThemeMode } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { BrandMark } from './BrandMark';
import { Tooltip } from './Tooltip';

interface LandingPageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  projects: ProjectDocument[];
  onOpenStudio: () => void;
  onCreateCustomGrid: () => void;
  onOpenProject: (projectId: string) => void;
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
  onCreateCustomGrid,
  onOpenProject,
}: LandingPageProps) {
  const t = TRANSLATIONS[language];

  return (
    <main className="h-[100dvh] w-full overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-[var(--surface)] text-[var(--ink)] select-none">
      {/* LEFT MONUMENTAL EDITORIAL BRUTALIST PANEL (Inspired by mockup.vision radical split) */}
      <section className="relative lg:col-span-6 xl:col-span-6 bg-[#111111] text-[#F4F4F0] flex flex-col justify-between p-6 sm:p-10 lg:p-14 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)] overflow-hidden">
        {/* Ultra-clean architectural hairline crosshairs (subtle, zero clutter) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '88px 88px',
          }}
        />

        {/* Top index bar */}
        <header className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-7 h-7 text-[#F4F4F0]" />
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#9A9AA2]">
              BINKS DESIGN / STUDIO
            </span>
          </div>
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9A9AA2]">
            50 GRIDS
          </span>
        </header>

        {/* Monumental Archivo Black Extended Headline */}
        <div className="relative z-10 my-auto py-4 sm:py-8">
          <h1 className="font-brutal text-[clamp(2.9rem,7.2vw,6.8rem)] leading-[0.88] uppercase tracking-[-0.04em] text-[#F4F4F0]">
            BINKSY
            <br />
            SHAPE<span className="text-[#EA581D]">.</span>
          </h1>
          <p className="mt-5 sm:mt-7 max-w-md text-sm sm:text-base font-normal text-[#B0B0B8] leading-relaxed">
            {t.landing.tagline}
          </p>
        </div>

        {/* Bottom-left minimal utility dock (all icon-only buttons have crisp tooltips) */}
        <footer className="relative z-10 flex items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2">
            <Tooltip
              label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
              placement="top"
            >
              <button
                type="button"
                onClick={onSoundToggle}
                aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
                className={`btn-tactile w-9 h-9 border flex items-center justify-center cursor-pointer ${
                  soundEnabled
                    ? 'border-[#EA581D] bg-[#EA581D]/15 text-[#EA581D]'
                    : 'border-[#2E2E34] bg-[#18181B] text-[#8E8E96] hover:text-[#F4F4F0] hover:border-[#52525B]'
                }`}
              >
                {soundEnabled ? (
                  <SpeakerHigh size={16} weight="bold" />
                ) : (
                  <SpeakerSlash size={16} weight="bold" />
                )}
              </button>
            </Tooltip>

            <Tooltip
              label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
              placement="top"
            >
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onThemeToggle();
                }}
                aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
                className="btn-tactile w-9 h-9 border border-[#2E2E34] bg-[#18181B] text-[#D4D4D8] hover:text-[#F4F4F0] hover:border-[#F4F4F0] flex items-center justify-center cursor-pointer"
              >
                {theme === 'dark' ? <Sun size={16} weight="bold" /> : <Moon size={16} weight="bold" />}
              </button>
            </Tooltip>

            <Tooltip label={t.studio.langSwitch} placement="top">
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onLanguageChange(language === 'fr' ? 'en' : 'fr');
                }}
                aria-label={t.studio.langSwitch}
                className="btn-tactile h-9 px-3 border border-[#2E2E34] bg-[#18181B] font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#D4D4D8] hover:text-[#F4F4F0] hover:border-[#F4F4F0] cursor-pointer"
              >
                {language === 'fr' ? 'EN' : 'FR'}
              </button>
            </Tooltip>
          </div>

          <span className="hidden sm:inline font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#686870]">
            SVG · PNG 4K · JPEG
          </span>
        </footer>
      </section>

      {/* RIGHT STARK ACTION PANEL (Zero scroll, monumental clickable zones) */}
      <section className="lg:col-span-6 xl:col-span-6 bg-[var(--surface)] text-[var(--ink)] flex flex-col min-h-0">
        {/* ACTION 01 — OPEN STUDIO */}
        <button
          type="button"
          onClick={() => {
            arcadeSynth.playMerge();
            onOpenStudio();
          }}
          className="group flex-1 w-full text-left px-6 sm:px-10 lg:px-14 py-6 sm:py-10 border-b border-[var(--border-strong)] flex flex-col justify-between cursor-pointer transition-colors duration-150 hover:bg-[#EA581D] hover:text-white focus:outline-none focus-visible:bg-[#EA581D] focus-visible:text-white"
        >
          <div className="flex items-center justify-between w-full">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--ink-muted)] group-hover:text-white/80">
              01 / {t.landing.resumeLabel}
            </span>
            <ArrowUpRight
              size={28}
              weight="bold"
              className="text-[var(--ink)] group-hover:text-white transition-transform duration-150 group-hover:translate-x-1 group-hover:-translate-y-1"
            />
          </div>

          <div>
            <span className="block font-brutal text-[clamp(2rem,4.4vw,4.2rem)] leading-[0.94] uppercase tracking-[-0.03em]">
              {t.landing.openStudioTitle}
            </span>
            <span className="mt-3 block text-xs sm:text-sm text-[var(--ink-muted)] group-hover:text-white/85 max-w-md">
              {t.landing.openStudioSub}
            </span>
          </div>
        </button>

        {/* ACTION 02 — CREATE CUSTOM GRID */}
        <button
          type="button"
          onClick={() => {
            arcadeSynth.playGridSwap();
            onCreateCustomGrid();
          }}
          className="group flex-1 w-full text-left px-6 sm:px-10 lg:px-14 py-6 sm:py-10 border-b border-[var(--border-strong)] flex flex-col justify-between cursor-pointer transition-colors duration-150 hover:bg-[var(--ink)] hover:text-[var(--surface)] focus:outline-none focus-visible:bg-[var(--ink)] focus-visible:text-[var(--surface)]"
        >
          <div className="flex items-center justify-between w-full">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--ink-muted)] group-hover:text-[var(--surface)]/70">
              02 / {t.landing.newGridLabel}
            </span>
            <Plus
              size={28}
              weight="bold"
              className="text-[var(--ink)] group-hover:text-[#EA581D] transition-transform duration-150 group-hover:rotate-90"
            />
          </div>

          <div>
            <span className="block font-brutal text-[clamp(2rem,4.4vw,4.2rem)] leading-[0.94] uppercase tracking-[-0.03em]">
              {t.landing.createGridTitle}
            </span>
            <span className="mt-3 block text-xs sm:text-sm text-[var(--ink-muted)] group-hover:text-[var(--surface)]/75 max-w-md">
              {t.landing.createGridSub}
            </span>
          </div>
        </button>

        {/* COMPACT LOCAL PROJECTS BAR (Fits cleanly in the viewport, zero scroll) */}
        <div className="shrink-0 px-6 sm:px-10 lg:px-14 py-4 bg-[var(--bg)] flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-2 shrink-0">
            <FolderOpen size={15} weight="bold" className="text-[#EA581D]" />
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              {t.landing.savedProjects} ({projects.length})
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {projects.slice(0, 4).map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onOpenProject(proj.id);
                }}
                className="btn-tactile shrink-0 h-8 px-3 border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] hover:border-[#EA581D] hover:text-[#EA581D] cursor-pointer whitespace-nowrap"
              >
                {proj.name}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

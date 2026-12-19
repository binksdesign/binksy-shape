import { ArrowRight, Moon, SpeakerHigh, SpeakerSlash, Sun } from '@phosphor-icons/react';
import type { Language, ProjectDocument, ThemeMode } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { GRID_PRESETS } from '@/engine/grids';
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
  onOpenProject: (id: string) => void;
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
  const isFr = language === 'fr';
  const gridCount = GRID_PRESETS.length;
  const recentProjects = projects.slice(0, 2);

  return (
    <main className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-[#ffffff] dark:bg-[#0d0e11] text-[var(--ink)] flex items-center justify-center">
      {/* Swiss editorial 3-column poster composition matching Reference.jpg proportions */}
      <div className="w-full max-w-[1360px] mx-auto px-6 sm:px-10 lg:px-14 py-8 sm:py-10 lg:py-0 lg:h-[min(84dvh,760px)]">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(320px,36.5%)_1fr] gap-y-8 lg:gap-y-0 lg:gap-x-10 h-full items-stretch">
          {/* ================= LEFT COLUMN ================= */}
          <div className="relative z-20 flex flex-col justify-between min-h-[260px] lg:min-h-0">
            {/* Top-left: crisp compact brand mark aligned with top edge of photo */}
            <div className="flex items-center justify-between lg:justify-start">
              <button
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onOpenStudio();
                }}
                aria-label="Binksy Shape"
                className="inline-flex items-center gap-2.5 cursor-pointer group focus:outline-none"
              >
                <BrandMark className="w-8 h-8 transition-transform duration-200 group-hover:scale-105" />
              </button>

              {/* Mobile utility controls */}
              <div className="flex lg:hidden items-center gap-3 text-[12px] font-medium">
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    onSoundToggle();
                  }}
                  aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {soundEnabled ? <SpeakerHigh size={15} /> : <SpeakerSlash size={15} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    onThemeToggle();
                  }}
                  aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    onLanguageChange(isFr ? 'en' : 'fr');
                  }}
                  className="text-[var(--ink)] hover:opacity-65 cursor-pointer"
                >
                  {isFr ? 'EN' : 'FR'}
                </button>
              </div>
            </div>

            {/* Middle-left: authoritative tight-tracked Swiss grotesque display headline */}
            <div className="my-8 lg:my-0 lg:-mt-4 relative z-20 select-none">
              <h1 className="text-[clamp(3.2rem,5.7vw,5.4rem)] font-semibold tracking-[-0.048em] leading-[0.91] text-[var(--ink)]">
                <span className="block">Binksy</span>
                <span className="block">Shape</span>
                <span className="block">Studio</span>
              </h1>
            </div>

            {/* Bottom-left: crisp lead label + concise plain description aligned with bottom edge of photo */}
            <div className="max-w-[265px]">
              <p className="text-[18px] sm:text-[20px] font-medium tracking-[-0.025em] text-[var(--ink)] mb-2">
                {isFr ? 'Grilles logo' : 'Logo grids'}
              </p>
              <p className="text-[12px] leading-[1.5] text-[var(--ink)]/78 font-normal">
                {t.landing.tagline}
              </p>
            </div>
          </div>

          {/* ================= CENTER COLUMN: FULL-HEIGHT PORTRAIT PHOTO ================= */}
          <div className="relative z-10 h-full">
            <div
              onClick={() => {
                arcadeSynth.playMerge();
                onOpenStudio();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  arcadeSynth.playMerge();
                  onOpenStudio();
                }
              }}
              aria-label={t.landing.openStudioTitle}
              className="group relative w-full aspect-[3/4] lg:aspect-auto lg:h-full overflow-hidden bg-[#1a0a06] cursor-pointer"
            >
              <img
                src="/hero-hoodie.jpg"
                alt="Binksy Shape"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.025]"
              />
            </div>
          </div>

          {/* ================= RIGHT COLUMN ================= */}
          <div className="flex flex-col justify-between gap-10 lg:gap-0 lg:pl-2">
            {/* Top-right: vertical stacked minimal nav + far-right utility controls */}
            <div className="flex items-start justify-between gap-4">
              <nav aria-label="Navigation" className="flex flex-col items-start gap-[3px] text-[12.5px] font-medium leading-[1.35]">
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playMerge();
                    onOpenStudio();
                  }}
                  className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer text-left"
                >
                  {t.landing.openStudioTitle}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playGridSwap();
                    onCreateCustomGrid();
                  }}
                  className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer text-left"
                >
                  {t.landing.createGridTitle}
                </button>
                {recentProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onOpenProject(proj.id);
                    }}
                    className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer text-left truncate max-w-[175px]"
                  >
                    {proj.name}
                  </button>
                ))}
              </nav>

              {/* Desktop top-far-right minimal controls */}
              <div className="hidden lg:flex items-center gap-3 text-[12px] font-medium">
                <Tooltip label={soundEnabled ? t.studio.soundOn : t.studio.soundOff} placement="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onSoundToggle();
                    }}
                    aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
                    className="text-[var(--ink)]/70 hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {soundEnabled ? <SpeakerHigh size={15} weight="regular" /> : <SpeakerSlash size={15} weight="regular" />}
                  </button>
                </Tooltip>

                <Tooltip label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark} placement="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onThemeToggle();
                    }}
                    aria-label={theme === 'dark' ? t.studio.themeLight : t.studio.themeDark}
                    className="text-[var(--ink)]/70 hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun size={15} weight="regular" /> : <Moon size={15} weight="regular" />}
                  </button>
                </Tooltip>

                <Tooltip label={t.studio.langSwitch} placement="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onLanguageChange(isFr ? 'en' : 'fr');
                    }}
                    aria-label={t.studio.langSwitch}
                    className="text-[var(--ink)] hover:opacity-60 transition-opacity cursor-pointer"
                  >
                    {isFr ? 'EN' : 'FR'}
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Middle-right: iconic horizontal-dash metric (matching "8m — 20m") */}
            <div className="flex items-center gap-3.5 text-[clamp(1.85rem,2.7vw,2.65rem)] font-medium tracking-[-0.03em] leading-none text-[var(--ink)] lg:mt-20">
              <span className="num-tabular">{gridCount}</span>
              <span
                aria-hidden="true"
                className="inline-block w-10 sm:w-12 h-[2px] bg-[var(--ink)] shrink-0"
              />
              <span>SVG</span>
            </div>

            {/* Bottom-right: compact metadata + iconic circular arrow button aligned with photo bottom */}
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="text-[11.5px] leading-[1.4] font-medium text-[var(--ink)]">
                  <p>{isFr ? 'Concepteur de forme' : 'Shape Builder'}</p>
                  <p>{isFr ? 'Lockup & Perspective' : 'Lockup & Perspective'}</p>
                </div>
                <p className="num-tabular text-[10.5px] tracking-[0.02em] text-[var(--ink-subtle)]">
                  SVG · PNG · JPEG
                </p>
              </div>

              <Tooltip label={t.landing.openStudioTitle} placement="top">
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playMerge();
                    onOpenStudio();
                  }}
                  aria-label={t.landing.openStudioTitle}
                  className="btn-soft w-14 h-14 rounded-full border border-[var(--ink)]/60 text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] hover:border-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <ArrowRight size={20} weight="regular" />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

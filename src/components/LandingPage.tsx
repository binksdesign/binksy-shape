import {
  ArrowRight,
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
    <main className="h-[100dvh] w-full overflow-hidden bg-[var(--bg)] text-[var(--ink)] flex flex-col justify-between px-6 sm:px-10 py-6 select-none">
      {/* Ultra-quiet top bar */}
      <header className="w-full max-w-[1180px] mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-6 h-6 text-[var(--ink)]" />
          <span className="text-[14px] font-medium tracking-[-0.015em] text-[var(--ink)]">
            Binksy Shape
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip label={soundEnabled ? t.studio.soundOn : t.studio.soundOff} placement="bottom">
            <button
              type="button"
              onClick={onSoundToggle}
              aria-label={soundEnabled ? t.studio.soundOn : t.studio.soundOff}
              className={`btn-soft w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                soundEnabled
                  ? 'text-[var(--ink)] hover:bg-[var(--surface)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              {soundEnabled ? <SpeakerHigh size={17} weight="regular" /> : <SpeakerSlash size={17} weight="regular" />}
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
              className="btn-soft w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={17} weight="regular" /> : <Moon size={17} weight="regular" />}
            </button>
          </Tooltip>

          <Tooltip label={t.studio.langSwitch} placement="bottom">
            <button
              type="button"
              onClick={() => {
                arcadeSynth.playClick();
                onLanguageChange(language === 'fr' ? 'en' : 'fr');
              }}
              aria-label={t.studio.langSwitch}
              className="btn-soft h-9 px-3 rounded-full text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] cursor-pointer"
            >
              {language === 'fr' ? 'EN' : 'FR'}
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Serene open center focus — pure whitespace, light Inter typography, two soft pills */}
      <section className="w-full max-w-[600px] mx-auto flex flex-col items-center text-center px-2">
        {/* Whisper-soft living geometric emblem */}
        <div
          aria-hidden="true"
          className="mb-8 w-16 h-16 rounded-[22px] surface-card flex items-center justify-center"
        >
          <svg viewBox="0 0 64 64" className="w-9 h-9 text-[var(--ink)]" fill="none">
            <circle cx="32" cy="32" r="22" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.2" />
            <circle cx="32" cy="32" r="11" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.2" />
            <line x1="10" y1="32" x2="54" y2="32" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.2" />
            <line x1="32" y1="10" x2="32" y2="54" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.2" />
            <path d="M 32 10 A 22 22 0 0 1 54 32 L 43 32 A 11 11 0 0 0 32 21 Z" fill="#EA581D" />
            <path d="M 32 54 A 22 22 0 0 1 10 32 L 21 32 A 11 11 0 0 0 32 43 Z" fill="currentColor" />
          </svg>
        </div>

        <h1 className="text-[clamp(2.5rem,5.4vw,4.4rem)] font-light tracking-[-0.04em] leading-[1.06] text-[var(--ink)]">
          Binksy Shape
        </h1>

        <p className="mt-4 max-w-[440px] text-balance text-[15px] sm:text-[16px] font-normal leading-relaxed text-[var(--ink-muted)]">
          {t.landing.tagline}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playMerge();
              onOpenStudio();
            }}
            className="btn-soft h-12 px-7 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[14px] font-medium inline-flex items-center gap-2.5 shadow-[0_10px_28px_rgba(15,17,23,0.14)] hover:opacity-90 cursor-pointer"
          >
            <span>{t.landing.openStudioTitle}</span>
            <ArrowRight size={16} weight="regular" />
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playGridSwap();
              onCreateCustomGrid();
            }}
            className="btn-soft h-12 px-6 rounded-full surface-card text-[var(--ink)] text-[14px] font-medium inline-flex items-center gap-2 hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <Plus size={15} weight="regular" />
            <span>{t.landing.createGridTitle}</span>
          </button>
        </div>
      </section>

      {/* Quiet bottom row: recent local projects as borderless pills */}
      <footer className="w-full max-w-[1180px] mx-auto flex items-center justify-center min-h-[40px]">
        {projects.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1">
            <span className="text-[12px] text-[var(--ink-muted)] pr-1 shrink-0">
              {t.landing.savedProjects}
            </span>
            {projects.slice(0, 4).map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  onOpenProject(proj.id);
                }}
                className="btn-soft shrink-0 h-8 px-3.5 rounded-full bg-[var(--surface)]/80 hover:bg-[var(--surface)] text-[12.5px] font-medium text-[var(--ink)] shadow-[0_2px_10px_rgba(15,17,23,0.03)] cursor-pointer whitespace-nowrap"
              >
                {proj.name}
              </button>
            ))}
          </div>
        )}
      </footer>
    </main>
  );
}

import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeSlash,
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

type ShowcaseId = 'symbol' | 'emblem' | 'iso' | 'lockup';

function ShowcaseArtwork({
  active,
  showGrid,
}: {
  active: ShowcaseId;
  showGrid: boolean;
}) {
  const gridOpacity = showGrid ? 1 : 0;

  if (active === 'symbol') {
    // Authentic construction grid of the official Binksy Shape S mark:
    // Mapped with translate(192, 72) from 256x256 -> balanced above the bottom switcher pill
    return (
      <svg viewBox="0 0 640 420" className="w-full h-full" fill="none" aria-hidden="true">
        <g transform="translate(192 72)">
          {/* Delicate mathematical construction geometry */}
          <g
            style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}
            stroke="var(--ink)"
            strokeOpacity="0.14"
            strokeWidth="1.15"
          >
            {/* Horizontal bounding & inner tangents */}
            <line x1="-88" y1="21" x2="344" y2="21" />
            <line x1="-88" y1="67" x2="344" y2="67" />
            <line x1="-88" y1="105" x2="344" y2="105" />
            <line x1="-88" y1="151" x2="344" y2="151" />
            <line x1="-88" y1="189" x2="344" y2="189" />
            <line x1="-88" y1="235" x2="344" y2="235" />

            {/* Vertical tangent & center axes */}
            <line x1="37" y1="-26" x2="37" y2="266" strokeDasharray="4 5" />
            <line x1="102" y1="-26" x2="102" y2="266" />
            <line x1="154" y1="-26" x2="154" y2="266" />
            <line x1="219" y1="-26" x2="219" y2="266" strokeDasharray="4 5" />

            {/* Tangent circles defining both loops (R=65, r=19) */}
            <circle cx="102" cy="86" r="65" />
            <circle cx="102" cy="86" r="19" />
            <circle cx="154" cy="170" r="65" />
            <circle cx="154" cy="170" r="19" />

            {/* Four strictly parallel 60° cutting rays */}
            <line x1="240" y1="-17" x2="165" y2="113" stroke="#EA581D" strokeOpacity="0.32" strokeDasharray="5 5" />
            <line x1="156" y1="59" x2="76.5" y2="197" stroke="#EA581D" strokeOpacity="0.38" />
            <line x1="179.5" y1="59" x2="100" y2="197" stroke="#EA581D" strokeOpacity="0.38" />
            <line x1="91" y1="143" x2="20" y2="266" stroke="#EA581D" strokeOpacity="0.32" strokeDasharray="5 5" />
          </g>

          {/* The sculpted Binksy Shape geometric S */}
          <path
            fill="#EA581D"
            d="M 218 21 L 191.5 67 L 102 67 A 19 19 0 0 0 102 105 L 129.5 105 L 103 151 L 102 151 A 65 65 0 0 1 102 21 Z"
          />
          <path
            fill="var(--ink)"
            d="M 38 235 L 64.5 189 L 154 189 A 19 19 0 0 0 154 151 L 126.5 151 L 153 105 L 154 105 A 65 65 0 0 1 154 235 Z"
          />

          {/* Quiet magnetic snap nodes */}
          <g style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}>
            {[
              [102, 21],
              [218, 21],
              [102, 86],
              [129.5, 105],
              [103, 151],
              [153, 105],
              [126.5, 151],
              [154, 170],
              [38, 235],
              [154, 235],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r="3.4"
                fill="var(--surface)"
                stroke="#EA581D"
                strokeWidth="1.6"
              />
            ))}
          </g>
        </g>
      </svg>
    );
  }

  if (active === 'emblem') {
    // Faceted architectural shield emblem on symmetrical circle + chevron grid
    return (
      <svg viewBox="0 0 640 420" className="w-full h-full" fill="none" aria-hidden="true">
        <g
          style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}
          stroke="var(--ink)"
          strokeOpacity="0.14"
          strokeWidth="1.15"
        >
          <line x1="320" y1="36" x2="320" y2="384" stroke="#EA581D" strokeOpacity="0.34" strokeDasharray="5 5" />
          <line x1="150" y1="112" x2="490" y2="112" />
          <line x1="150" y1="210" x2="490" y2="210" />
          <line x1="150" y1="316" x2="490" y2="316" />
          <line x1="224" y1="48" x2="224" y2="372" />
          <line x1="416" y1="48" x2="416" y2="372" />
          <circle cx="320" cy="210" r="126" />
          <circle cx="320" cy="210" r="64" strokeDasharray="4 5" />
          <line x1="184" y1="74" x2="456" y2="346" />
          <line x1="456" y1="74" x2="184" y2="346" />
        </g>

        {/* Sculpted architectural shield */}
        <path
          d="M 224 112 L 320 76 L 416 112 L 416 218 C 416 278 370 318 320 344 C 270 318 224 278 224 218 Z M 264 140 L 264 214 C 264 252 292 280 320 296 C 348 280 376 252 376 214 L 376 140 L 320 118 Z"
          fill="var(--ink)"
          fillRule="evenodd"
        />
        <path
          d="M 320 144 L 354 196 L 320 248 L 286 196 Z"
          fill="#EA581D"
        />

        <g style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}>
          {[
            [320, 76],
            [224, 112],
            [416, 112],
            [224, 218],
            [416, 218],
            [320, 344],
            [320, 144],
            [320, 248],
          ].map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r="3.4"
              fill="var(--surface)"
              stroke="#EA581D"
              strokeWidth="1.6"
            />
          ))}
        </g>
      </svg>
    );
  }

  if (active === 'iso') {
    // Crisp isometric 30° ribbon cube built on true isometric grid
    const cx = 320;
    const cy = 210;
    const dx = 98;
    const dy = 56.5;
    return (
      <svg viewBox="0 0 640 420" className="w-full h-full" fill="none" aria-hidden="true">
        <g
          style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}
          stroke="var(--ink)"
          strokeOpacity="0.14"
          strokeWidth="1.15"
        >
          {[-2, -1, 0, 1, 2].map((k) => (
            <g key={k}>
              <line x1={cx + k * 49} y1="48" x2={cx + k * 49} y2="372" />
              <line
                x1={cx - 196}
                y1={cy + k * 56.5 + 113}
                x2={cx + 196}
                y2={cy + k * 56.5 - 113}
              />
              <line
                x1={cx - 196}
                y1={cy + k * 56.5 - 113}
                x2={cx + 196}
                y2={cy + k * 56.5 + 113}
              />
            </g>
          ))}
        </g>

        {/* Top orange diamond face */}
        <polygon
          points={`${cx},${cy - dy * 2} ${cx + dx},${cy - dy} ${cx},${cy} ${cx - dx},${cy - dy}`}
          fill="#EA581D"
        />
        {/* Left ink face with clean isometric cutout */}
        <path
          d={`M ${cx - dx} ${cy - dy + 14} L ${cx - 12} ${cy + 7} L ${cx - 12} ${cy + dy * 2} L ${cx - dx} ${cy + dy} Z`}
          fill="var(--ink)"
        />
        {/* Right subtle facet */}
        <path
          d={`M ${cx + dx} ${cy - dy + 14} L ${cx + 12} ${cy + 7} L ${cx + 12} ${cy + dy * 2} L ${cx + dx} ${cy + dy} Z`}
          fill="var(--ink)"
          fillOpacity="0.22"
        />

        <g style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}>
          {[
            [cx, cy - dy * 2],
            [cx + dx, cy - dy],
            [cx - dx, cy - dy],
            [cx, cy],
            [cx - dx, cy + dy],
            [cx + dx, cy + dy],
            [cx, cy + dy * 2],
          ].map(([px, py], idx) => (
            <circle
              key={idx}
              cx={px}
              cy={py}
              r="3.4"
              fill="var(--surface)"
              stroke="#EA581D"
              strokeWidth="1.6"
            />
          ))}
        </g>
      </svg>
    );
  }

  // 'lockup' — Mode 2 horizontal ratio lockup preview with our official S mark + bold BINKSY SHAPE typography
  return (
    <svg viewBox="0 0 640 420" className="w-full h-full" fill="none" aria-hidden="true">
      <g
        style={{ opacity: gridOpacity, transition: 'opacity 280ms ease' }}
        stroke="#EA581D"
        strokeOpacity="0.24"
        strokeWidth="1.15"
      >
        <rect x="64" y="68" width="512" height="284" rx="18" strokeDasharray="6 6" />
        <line x1="64" y1="210" x2="576" y2="210" strokeOpacity="0.16" />
        <line x1="230" y1="68" x2="230" y2="352" strokeOpacity="0.18" strokeDasharray="4 5" />
        <line x1="258" y1="68" x2="258" y2="352" strokeOpacity="0.18" strokeDasharray="4 5" />
        <text
          x="80"
          y="94"
          fill="#EA581D"
          fillOpacity="0.7"
          stroke="none"
          fontFamily="Inter, sans-serif"
          fontWeight="500"
          fontSize="11"
        >
          16 : 9 · LOCKUP
        </text>
      </g>

      {/* Official Binksy Shape mark scaled cleanly */}
      <g transform="translate(116 154) scale(0.44)">
        <path
          fill="#EA581D"
          d="M 218 21 L 191.5 67 L 102 67 A 19 19 0 0 0 102 105 L 129.5 105 L 103 151 L 102 151 A 65 65 0 0 1 102 21 Z"
        />
        <path
          fill="var(--ink)"
          d="M 38 235 L 64.5 189 L 154 189 A 19 19 0 0 0 154 151 L 126.5 151 L 153 105 L 154 105 A 65 65 0 0 1 154 235 Z"
        />
      </g>

      {/* Bold wordmark + quiet baseline */}
      <text
        x="258"
        y="214"
        fill="var(--ink)"
        fontFamily="Inter, sans-serif"
        fontWeight="800"
        fontSize="48"
        letterSpacing="-1.6"
      >
        BINKSY
      </text>
      <text
        x="260"
        y="244"
        fill="var(--ink-muted)"
        fontFamily="Inter, sans-serif"
        fontWeight="500"
        fontSize="13"
        letterSpacing="4.2"
      >
        SHAPE STUDIO
      </text>
    </svg>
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
  onCreateCustomGrid,
  onOpenProject,
}: LandingPageProps) {
  const t = TRANSLATIONS[language];
  const [showcase, setShowcase] = useState<ShowcaseId>('symbol');
  const [showGrid, setShowGrid] = useState(true);

  const showcaseTabs: Array<{ id: ShowcaseId; label: string; caption: string }> =
    language === 'fr'
      ? [
          { id: 'symbol', label: 'Symbole', caption: 'Cercles tangents · 60°' },
          { id: 'emblem', label: 'Blason', caption: 'Symétrie miroir' },
          { id: 'iso', label: 'Iso', caption: 'Trame 30°' },
          { id: 'lockup', label: 'Lockup', caption: 'Ratio 16 : 9' },
        ]
      : [
          { id: 'symbol', label: 'Symbol', caption: 'Tangent circles · 60°' },
          { id: 'emblem', label: 'Shield', caption: 'Mirror symmetry' },
          { id: 'iso', label: 'Iso', caption: '30° Isometric' },
          { id: 'lockup', label: 'Lockup', caption: '16 : 9 Ratio' },
        ];

  const activeCaption = showcaseTabs.find((item) => item.id === showcase)?.caption ?? '';

  return (
    <main className="min-h-[100dvh] lg:h-[100dvh] w-full lg:overflow-hidden bg-[var(--bg)] text-[var(--ink)] flex flex-col justify-between px-6 sm:px-10 py-6 select-none">
      {/* Ultra-quiet top bar */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-7 h-7 text-[var(--ink)]" />
          <span className="text-[15.5px] font-bold tracking-[-0.03em] text-[var(--ink)]">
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

      {/* Balanced single-screen hero: bold Binksy Shape title + floating interactive studio artboard */}
      <section className="w-full max-w-[1160px] mx-auto my-auto py-8 lg:py-0 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Confident brand lockup + quiet actions */}
        <div className="lg:col-span-5 flex flex-col items-start text-left">
          <h1 className="text-[clamp(2.85rem,5.1vw,4.55rem)] font-extrabold tracking-[-0.045em] leading-[0.98] text-[var(--ink)]">
            Binksy Shape
          </h1>

          <p className="mt-5 max-w-[400px] text-balance text-[15.5px] sm:text-[16.5px] font-normal leading-relaxed text-[var(--ink-muted)]">
            {t.landing.tagline}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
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

          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[var(--ink-muted)]">
            <span>{language === 'fr' ? '50 grilles vectorielles' : '50 vector grids'}</span>
            <span className="w-1 h-1 rounded-full bg-[var(--ink-subtle)]" />
            <span>{language === 'fr' ? 'Concepteur de forme' : 'Shape Builder'}</span>
            <span className="w-1 h-1 rounded-full bg-[var(--ink-subtle)]" />
            <span>{language === 'fr' ? 'Pack Lockups & SVG' : 'Lockup Pack & SVG'}</span>
          </div>
        </div>

        {/* Right: Serene borderless floating artboard showing live vector grids */}
        <div className="lg:col-span-7 w-full">
          <div className="relative w-full aspect-[16/10.5] max-h-[500px] rounded-[32px] surface-float overflow-hidden flex flex-col justify-between p-4 sm:p-5">
            {/* Top whisper row inside artboard */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--ink-muted)] pl-1">
                {activeCaption}
              </span>

              <Tooltip
                label={showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
                placement="left"
              >
                <button
                  type="button"
                  onClick={() => {
                    arcadeSynth.playClick();
                    setShowGrid((g) => !g);
                  }}
                  aria-label={showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
                  className={`btn-soft h-8 px-3 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    showGrid
                      ? 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      : 'bg-[var(--accent)] text-white'
                  }`}
                >
                  {showGrid ? <Eye size={14} weight="regular" /> : <EyeSlash size={14} weight="regular" />}
                  <span>{language === 'fr' ? 'Grille' : 'Grid'}</span>
                </button>
              </Tooltip>
            </div>

            {/* Interactive SVG stage */}
            <div
              onClick={() => {
                arcadeSynth.playClick();
                setShowGrid((g) => !g);
              }}
              className="absolute inset-0 flex items-center justify-center p-6 sm:p-8 cursor-pointer"
            >
              <ShowcaseArtwork active={showcase} showGrid={showGrid} />
            </div>

            {/* Bottom whisper segmented switcher */}
            <div className="relative z-10 flex items-center justify-center">
              <div className="p-1 rounded-full bg-[var(--surface-subtle)]/90 backdrop-blur-sm inline-flex items-center gap-0.5">
                {showcaseTabs.map((tab) => {
                  const isActive = showcase === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        arcadeSynth.playGridSwap();
                        setShowcase(tab.id);
                      }}
                      className={`btn-soft h-7 px-3.5 rounded-full text-[12px] font-medium cursor-pointer ${
                        isActive
                          ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[0_2px_8px_rgba(15,17,23,0.08)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet bottom row: recent local projects as borderless pills */}
      <footer className="w-full max-w-[1160px] mx-auto flex items-center justify-center lg:justify-start min-h-[40px]">
        {projects.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1">
            <span className="text-[12px] text-[var(--ink-muted)] pr-1 shrink-0">
              {t.landing.savedProjects}
            </span>
            {projects.slice(0, 5).map((proj) => (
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

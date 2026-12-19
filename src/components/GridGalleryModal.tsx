import { useEffect, useMemo, useRef } from 'react';
import {
  MagnifyingGlass,
  Shuffle,
  SlidersHorizontal,
  Star,
  X,
} from '@phosphor-icons/react';
import type { GridFamilyId, Language } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import {
  getPresetThumbnailPath,
  getSubSeriesForFamily,
  GRID_FAMILIES,
  GRID_PRESETS,
  SUB_SERIES_LABELS,
  type GridComplexity,
  type GridPreset,
} from '@/engine/grids';
import { arcadeSynth } from '@/audio/arcadeSynth';

export type GridSortMode = 'series' | 'simpleFirst' | 'denseFirst' | 'parametricFirst';
export type GridComplexityFilter = 'all' | GridComplexity | 'parametric';

interface GridGalleryModalProps {
  open: boolean;
  language: Language;
  activePresetId: string;
  selectedFamily: GridFamilyId | 'all';
  selectedSubSeries: string;
  complexityFilter: GridComplexityFilter;
  sortMode: GridSortMode;
  searchQuery: string;
  favoritesOnly: boolean;
  favoriteIds: Set<string>;
  filteredPresets: GridPreset[];
  onFamilyChange: (family: GridFamilyId | 'all') => void;
  onSubSeriesChange: (sub: string) => void;
  onComplexityChange: (c: GridComplexityFilter) => void;
  onSortChange: (sort: GridSortMode) => void;
  onSearchChange: (q: string) => void;
  onToggleFavoritesOnly: () => void;
  onToggleFavorite: (presetId: string) => void;
  onSelectPreset: (presetId: string) => void;
  onOpenGridSettings?: (presetId: string) => void;
  onSurprise: () => void;
  onClose: () => void;
}

export function GridGalleryModal({
  open,
  language,
  activePresetId,
  selectedFamily,
  selectedSubSeries,
  complexityFilter,
  sortMode,
  searchQuery,
  favoritesOnly,
  favoriteIds,
  filteredPresets,
  onFamilyChange,
  onSubSeriesChange,
  onComplexityChange,
  onSortChange,
  onSearchChange,
  onToggleFavoritesOnly,
  onToggleFavorite,
  onSelectPreset,
  onOpenGridSettings,
  onSurprise,
  onClose,
}: GridGalleryModalProps) {
  const t = TRANSLATIONS[language];
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  const familyCounts = useMemo(() => {
    const map: Record<string, number> = { all: GRID_PRESETS.length };
    for (const fam of GRID_FAMILIES) map[fam] = 0;
    for (const p of GRID_PRESETS) map[p.family] = (map[p.family] ?? 0) + 1;
    return map;
  }, []);

  const subSeriesList = useMemo(
    () => (selectedFamily === 'all' ? [] : getSubSeriesForFamily(selectedFamily)),
    [selectedFamily],
  );

  if (!open) return null;

  const isFr = language === 'fr';

  return (
    <div
      data-modal-dialog="grid-gallery"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/35 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1060px] h-[min(84dvh,780px)] rounded-[28px] surface-modal flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {isFr ? 'Explorer les grilles' : 'Browse grids'}
            </h2>
            <span className="num-tabular text-[12px] text-[var(--ink-muted)]">
              {filteredPresets.length} / {GRID_PRESETS.length}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-[440px]">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isFr ? 'Rechercher (blason, anneaux, 45°, iso, or…)' : 'Search (shield, rings, 45°, iso, golden…)'}
                className="w-full h-9 pl-8.5 pr-8 rounded-full bg-[var(--surface-subtle)] text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-subtle)] outline-none focus:ring-2 focus:ring-[var(--ink)]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={isFr ? 'Effacer la recherche' : 'Clear search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onSurprise();
                onClose();
              }}
              className="btn-soft h-9 px-3.5 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--accent)] hover:text-white text-[12px] font-medium text-[var(--ink)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Shuffle size={14} />
              <span>{t.studio.surpriseBtn}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isFr ? 'Fermer' : 'Close'}
              className="btn-soft w-9 h-9 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Family pills row */}
        <div className="px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onFamilyChange('all');
              onSubSeriesChange('all');
            }}
            className={`btn-soft h-8 px-3.5 rounded-full text-[12px] font-medium shrink-0 cursor-pointer ${
              selectedFamily === 'all' && !favoritesOnly
                ? 'bg-[var(--ink)] text-[var(--surface)]'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {isFr ? 'Toutes' : 'All'}{' '}
            <span className="num-tabular opacity-65 ml-0.5">{familyCounts.all}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onToggleFavoritesOnly();
            }}
            className={`btn-soft h-8 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
              favoritesOnly
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Star size={12} weight={favoritesOnly ? 'fill' : 'regular'} />
            <span>{isFr ? 'Favoris' : 'Favorites'}</span>
            {favoriteIds.size > 0 && (
              <span className="num-tabular opacity-80">{favoriteIds.size}</span>
            )}
          </button>

          <span className="w-px h-4 bg-[var(--hairline)] mx-1 shrink-0" />

          {GRID_FAMILIES.map((fam) => {
            const active = selectedFamily === fam && !favoritesOnly;
            return (
              <button
                key={fam}
                type="button"
                onClick={() => {
                  arcadeSynth.playClick();
                  if (favoritesOnly) onToggleFavoritesOnly();
                  onFamilyChange(fam);
                  onSubSeriesChange('all');
                }}
                className={`btn-soft h-8 px-3 rounded-full text-[12px] font-medium shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--surface)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {t.families[fam].short}{' '}
                <span className="num-tabular opacity-60 ml-0.5">{familyCounts[fam] ?? 0}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-series + Complexity + Sort bar */}
        <div className="px-6 pb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {subSeriesList.length > 1 && !favoritesOnly ? (
              <>
                <button
                  type="button"
                  onClick={() => onSubSeriesChange('all')}
                  className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium cursor-pointer transition-colors ${
                    selectedSubSeries === 'all'
                      ? 'bg-[var(--ink)]/12 text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {isFr ? 'Toutes les séries' : 'All series'}
                </button>
                {subSeriesList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onSubSeriesChange(s.id);
                    }}
                    className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium cursor-pointer transition-colors ${
                      selectedSubSeries === s.id
                        ? 'bg-[var(--ink)]/12 text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {isFr ? s.labelFr : s.labelEn}
                  </button>
                ))}
              </>
            ) : (
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'all', fr: 'Toute densité', en: 'Any density' },
                    { id: 'simple', fr: 'Simple', en: 'Simple' },
                    { id: 'medium', fr: 'Moyen', en: 'Medium' },
                    { id: 'dense', fr: 'Dense', en: 'Dense' },
                    { id: 'parametric', fr: 'Modulables', en: 'Parametric' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      arcadeSynth.playClick();
                      onComplexityChange(item.id);
                    }}
                    className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium cursor-pointer transition-colors ${
                      complexityFilter === item.id
                        ? 'bg-[var(--ink)]/12 text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {isFr ? item.fr : item.en}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {subSeriesList.length > 1 && !favoritesOnly && (
              <div className="flex items-center gap-1">
                {(['all', 'simple', 'medium', 'dense'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onComplexityChange(lvl)}
                    className={`h-7 px-2 rounded-full text-[11px] font-medium cursor-pointer ${
                      complexityFilter === lvl
                        ? 'bg-[var(--ink)]/12 text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {lvl === 'all'
                      ? isFr ? 'Tout' : 'All'
                      : lvl === 'simple'
                        ? isFr ? 'Simple' : 'Simple'
                        : lvl === 'medium'
                          ? isFr ? 'Moyen' : 'Medium'
                          : isFr ? 'Dense' : 'Dense'}
                  </button>
                ))}
              </div>
            )}

            <select
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value as GridSortMode)}
              aria-label={isFr ? 'Trier les grilles' : 'Sort grids'}
              className="h-7 px-2.5 rounded-full bg-[var(--surface-subtle)] text-[11.5px] font-medium text-[var(--ink)] outline-none cursor-pointer"
            >
              <option value="series">{isFr ? 'Tri : Par famille' : 'Sort: By family'}</option>
              <option value="simpleFirst">{isFr ? 'Tri : Simple → Dense' : 'Sort: Simple → Dense'}</option>
              <option value="denseFirst">{isFr ? 'Tri : Dense → Simple' : 'Sort: Dense → Simple'}</option>
              <option value="parametricFirst">{isFr ? 'Tri : Modulables d’abord' : 'Sort: Parametric first'}</option>
            </select>
          </div>
        </div>

        {/* Grid cards wall */}
        <div className="flex-1 overflow-y-auto p-5">
          {filteredPresets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <p className="text-[13.5px] text-[var(--ink-muted)]">
                {favoritesOnly
                  ? isFr
                    ? 'Aucune grille en favori pour le moment. Clique sur l’étoile d’une grille pour l’épingler.'
                    : 'No favorite grids yet. Click the star on any grid to pin it here.'
                  : isFr
                    ? 'Aucune grille ne correspond à ces filtres.'
                    : 'No grids match these filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onFamilyChange('all');
                  onSubSeriesChange('all');
                  onComplexityChange('all');
                  if (favoritesOnly) onToggleFavoritesOnly();
                }}
                className="btn-soft h-8 px-4 rounded-full bg-[var(--ink)] text-[var(--surface)] text-[12px] font-medium cursor-pointer"
              >
                {isFr ? 'Réinitialiser les filtres' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredPresets.map((preset) => {
                const isActive = activePresetId === preset.id;
                const isFav = favoriteIds.has(preset.id);
                const subMeta = SUB_SERIES_LABELS[preset.subSeries];
                const dPath = getPresetThumbnailPath(preset.id);
                return (
                  <div
                    key={preset.id}
                    className={`group relative rounded-[20px] p-3 transition-colors flex flex-col items-center gap-2 ${
                      isActive
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        arcadeSynth.playClick();
                        onToggleFavorite(preset.id);
                      }}
                      aria-label={isFav ? (isFr ? 'Retirer des favoris' : 'Remove favorite') : (isFr ? 'Ajouter aux favoris' : 'Add favorite')}
                      className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center transition-opacity cursor-pointer ${
                        isFav
                          ? 'opacity-100 text-[var(--accent)]'
                          : isActive
                            ? 'opacity-0 group-hover:opacity-80 text-[var(--surface)]/70 hover:text-[var(--surface)]'
                            : 'opacity-0 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Star size={13} weight={isFav ? 'fill' : 'regular'} />
                    </button>

                    {onOpenGridSettings && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          arcadeSynth.playClick();
                          onOpenGridSettings(preset.id);
                          onClose();
                        }}
                        title={isFr ? 'Réglages de la grille' : 'Grid settings'}
                        aria-label={isFr ? 'Réglages de la grille' : 'Grid settings'}
                        className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          isActive
                            ? 'opacity-90 bg-white/15 text-[var(--surface)] hover:bg-white/25'
                            : preset.isParametric
                              ? 'opacity-75 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                              : 'opacity-0 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                        }`}
                      >
                        <SlidersHorizontal size={12} weight="regular" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectPreset(preset.id);
                        onClose();
                      }}
                      className="w-full flex flex-col items-center gap-2 cursor-pointer text-center pt-1"
                    >
                      <svg
                        viewBox="0 0 1000 1000"
                        className={`w-[88px] h-[88px] shrink-0 ${
                          isActive ? 'text-[var(--surface)]' : 'text-[var(--ink)]/80'
                        }`}
                        aria-hidden="true"
                      >
                        <path
                          d={dPath}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={preset.curveCount > 60 ? 6 : 9}
                        />
                      </svg>
                      <div className="w-full">
                        <p className="text-[12px] font-medium leading-tight truncate">
                          {isFr ? preset.nameFr : preset.nameEn}
                        </p>
                        <p
                          className={`text-[10.5px] mt-0.5 truncate ${
                            isActive ? 'text-[var(--surface)]/65' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {subMeta ? (isFr ? subMeta.fr : subMeta.en) : t.families[preset.family].short}
                          {' · '}
                          <span className="num-tabular">{preset.curveCount}</span>
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

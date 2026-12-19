import { useEffect, useMemo, useState } from 'react';
import type { ProjectDocument, LockupConfig } from '@/types/project';
import { balances, compositionRatios, sampleInk, type Artwork, type Balance } from '@/engine/compositions';
import { computeLockupLayout } from '@/engine/exportEngine';
import { inferAssemblyPresetFromLockup, resolveLockupRatios } from '@/engine/lockupPresets';

export function CompositionPicker({project, art, fr, update}: {
  project: ProjectDocument; art: Artwork; fr: boolean; update: (patch: Partial<LockupConfig>) => void;
}) {
  const config = project.lockup;
  const preset = inferAssemblyPresetFromLockup(config);
  const {bbox, paths} = art;
  const aspect = bbox.width / bbox.height || 1;
  const ink = useMemo(() => sampleInk(art), [art]);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const loaded = () => refresh(v => v + 1);
    document.fonts.addEventListener('loadingdone', loaded);
    return () => document.fonts.removeEventListener('loadingdone', loaded);
  }, []);
  const options = useMemo(() => (Object.keys(balances) as Balance[]).map(id => {
    const ratios = compositionRatios(config, preset, id, aspect, ink);
    const patch = { ratios, symbolOffsetX: 0, symbolOffsetY: 0, textOffsetX: 0, textOffsetY: 0,
      baselineOffsetX: 0, baselineOffsetY: 0 };
    const layout = computeLockupLayout(project, {...config, ...patch}, bbox);
    return { id, patch, layout };
  }), [project, config, preset, aspect, ink, bbox, revision]);
  const current = resolveLockupRatios(config);
  const apply = (id: Balance) => update(options.find(o => o.id === id)!.patch);
  useEffect(() => {
    const api = {
      list: () => ({preset, aspect, ink, current, options: options.map(({id,patch}) => ({id, ratios: patch.ratios}))}),
      apply: (input: {id: Balance}) => {
        if (!options.some(o => o.id === input?.id)) return {ok:false, error:'unknown_balance'};
        apply(input.id);
        return {ok:true, id:input.id};
      }
    };
    Object.assign(window, {binksyCompositions: api});
    return () => { Reflect.deleteProperty(window, 'binksyCompositions'); };
  }, [options, update]);
  return <div className="grid grid-cols-3 gap-1.5 mt-2">
    {options.map(({id, patch, layout:l}) => {
      const r = patch.ratios;
      const active = current.enabled && current.priority === r.priority &&
        current.iconToCapHeight === r.iconToCapHeight && current.gapToIconHeight === r.gapToIconHeight &&
        current.iconToTextWidth === r.iconToTextWidth;
      const b = l.lockupBounds;
      const label = balances[id][fr ? 0 : 1];
      const scale = Math.min(l.symbolWidth/bbox.width, l.symbolHeight/bbox.height);
      return <button key={id} type="button" aria-pressed={active} data-balance={id}
        onClick={() => apply(id)} title={label + ' · ' + l.measuredRatios.iconToCapHeight + '× · ' + Math.round(r.gapToIconHeight*100) + '%'}
        className={'rounded-xl border p-1 text-[11px] cursor-pointer hover:border-[var(--ink-muted)] ' +
          (active ? 'border-[#EA581D] font-semibold' : 'border-[var(--hairline)]')}>
        <svg aria-hidden="true" className="w-full h-11 rounded-lg mb-1" style={{background:config.backgroundColor}}
          viewBox={[b.x-b.width*.08,b.y-b.height*.1,b.width*1.16,b.height*1.2].join(' ')}>
          {paths.length ? <g transform={`translate(${l.symbolX+(l.symbolWidth-bbox.width*scale)/2} ${l.symbolY+(l.symbolHeight-bbox.height*scale)/2}) scale(${scale}) translate(${-bbox.minX} ${-bbox.minY})`}>
            {paths.map(p => <path key={p.id} d={p.d} fill={p.fill} fillOpacity={p.opacity} fillRule="evenodd"/>)}
          </g> : <rect x={l.symbolX} y={l.symbolY} width={l.symbolWidth} height={l.symbolHeight} fill="#EA581D"/>}
          {[config.brandName,config.baseline].map((s,i) =>
            (i ? l.baselineLines : l.nameLines).map((line,j) =>
              <text key={i+'-'+j} x={i ? l.baselineX : l.textAnchorX}
                y={(i ? l.baselineY : l.nameY)+j*(i ? l.baselineLineHeight : l.nameLineHeight)}
                textAnchor={l.svgTextAnchor} fontFamily={`'${s.fontFamily}', sans-serif`} fontWeight={s.fontWeight}
                fontSize={i ? l.effectiveBaselineFontSize : l.effectiveNameFontSize}
                letterSpacing={i ? l.effectiveBaselineLetterSpacing : l.effectiveNameLetterSpacing}
                fill={s.color}>{line}</text>))}
        </svg>{label}
      </button>;
    })}
  </div>;
}

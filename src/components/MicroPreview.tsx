import { useMemo } from 'react';
import type { ProjectDocument } from '@/types/project';
import { buildSymbolPaths, computeSymbolBBox } from '@/engine/exportEngine';
import type { PlanarGraph } from '@/engine/planarBuilder';

interface MicroPreviewProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  title: string;
}

export function MicroPreview({ project, graph, title }: MicroPreviewProps) {
  const { paths, viewBox } = useMemo(() => {
    const p = buildSymbolPaths(project, graph);
    const bbox = computeSymbolBBox(project, graph);
    const pad = Math.round(Math.max(bbox.width, bbox.height) * 0.14);
    return {
      paths: p,
      viewBox: `${bbox.minX - pad} ${bbox.minY - pad} ${bbox.width + pad * 2} ${bbox.height + pad * 2}`,
    };
  }, [project, graph]);

  const sizes = [16, 32, 64] as const;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
      <p className="text-xs font-semibold text-[var(--ink)] mb-2.5">{title}</p>
      <div className="grid grid-cols-2 gap-2">
        {/* Light contrast preview */}
        <div className="rounded-lg bg-[#F5F5F3] border border-[#DFDFDB] p-2.5 flex items-end justify-around gap-1">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path key={p.id} d={p.d} fill={p.fill} fillOpacity={p.opacity} fillRule="evenodd" />
                ))}
              </svg>
              <span className="font-mono-tech text-[9px] text-[#5A5A61]">{sz}</span>
            </div>
          ))}
        </div>

        {/* Dark contrast preview */}
        <div className="rounded-lg bg-[#161618] border border-[#2C2C33] p-2.5 flex items-end justify-around gap-1">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    fill={p.fill.toLowerCase() === '#161618' ? '#F3F3F0' : p.fill}
                    fillOpacity={p.opacity}
                    fillRule="evenodd"
                  />
                ))}
              </svg>
              <span className="font-mono-tech text-[9px] text-[#A1A1AA]">{sz}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

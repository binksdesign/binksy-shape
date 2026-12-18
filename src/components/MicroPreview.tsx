import { useMemo } from 'react';
import type { ProjectDocument } from '@/types/project';
import { buildSymbolGeometry } from '@/engine/exportEngine';
import type { PlanarGraph } from '@/engine/planarBuilder';

interface MicroPreviewProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  title: string;
}

export function MicroPreview({ project, graph, title }: MicroPreviewProps) {
  const { paths, viewBox } = useMemo(() => {
    const geom = buildSymbolGeometry(project, graph, true);
    const pad = Math.round(Math.max(geom.bbox.width, geom.bbox.height) * 0.14);
    return {
      paths: geom.paths,
      viewBox: `${geom.bbox.minX - pad} ${geom.bbox.minY - pad} ${geom.bbox.width + pad * 2} ${geom.bbox.height + pad * 2}`,
    };
  }, [project, graph]);

  const sizes = [16, 32, 64] as const;

  return (
    <div className="border border-[var(--border)] bg-[var(--bg)] p-3">
      <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] mb-2.5">
        {title}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#FFFFFF] border border-[#D4D4CE] p-2.5 flex items-end justify-around gap-1">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path key={p.id} d={p.d} fill={p.fill} fillOpacity={p.opacity} fillRule="evenodd" />
                ))}
              </svg>
              <span className="font-mono-tech text-[9px] text-[#5A5A5F]">{sz}</span>
            </div>
          ))}
        </div>

        <div className="bg-[#111111] border border-[#2A2A30] p-2.5 flex items-end justify-around gap-1">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    fill={
                      p.fill.toLowerCase() === '#161618' || p.fill.toLowerCase() === '#111111'
                        ? '#F4F4F0'
                        : p.fill
                    }
                    fillOpacity={p.opacity}
                    fillRule="evenodd"
                  />
                ))}
              </svg>
              <span className="font-mono-tech text-[9px] text-[#9898A1]">{sz}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

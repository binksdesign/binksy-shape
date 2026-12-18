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

  const sizes = [16, 28, 44] as const;

  return (
    <div className="space-y-2">
      <p className="text-[12px] font-medium text-[var(--ink-muted)]">{title}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[16px] bg-[#FFFFFF] p-3 flex items-end justify-around gap-1 shadow-[inset_0_0_0_1px_rgba(20,21,24,0.05)]">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1.5">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path key={p.id} d={p.d} fill={p.fill} fillOpacity={p.opacity} fillRule="evenodd" />
                ))}
              </svg>
              <span className="num-tabular text-[10px] text-[#84868E]">{sz}</span>
            </div>
          ))}
        </div>

        <div className="rounded-[16px] bg-[#141518] p-3 flex items-end justify-around gap-1">
          {sizes.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-1.5">
              <svg viewBox={viewBox} width={sz} height={sz}>
                {paths.map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    fill={
                      p.fill.toLowerCase() === '#161618' ||
                      p.fill.toLowerCase() === '#111111' ||
                      p.fill.toLowerCase() === '#141518'
                        ? '#F4F4F6'
                        : p.fill
                    }
                    fillOpacity={p.opacity}
                    fillRule="evenodd"
                  />
                ))}
              </svg>
              <span className="num-tabular text-[10px] text-[#8B8E97]">{sz}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

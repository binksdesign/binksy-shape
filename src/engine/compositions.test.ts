import { it, expect } from 'vitest';
import { createProjectDocument, serializeProjectJson, parseProjectJson } from '@/storage/projectStore';
import { compositionRatios, snapAxis, balances, type Balance } from './compositions';
import { buildAssemblyPresetPatch, LOCKUP_ASSEMBLY_PRESET_ORDER } from './lockupPresets';
import { computeLockupLayout } from './exportEngine';

it('fits six balances across orientations, aspect ratios and ink weights', () => {
  const p = createProjectDocument('Atelier', 'sq-pure-4', true);
  for (const preset of LOCKUP_ASSEMBLY_PRESET_ORDER) {
    Object.assign(p.lockup, buildAssemblyPresetPatch(preset));
    for (const aspect of [0.33,1,3]) {
      const box = {minX:0,minY:0,maxX:100*aspect,maxY:100,width:100*aspect,height:100};
      for (const density of [0.2,0.78,1]) {
        const ink = {density, detail: density < 0.3 ? 10 : 2, round:density===0.78};
        const sizes = new Map<string, number>();
        for (const id of Object.keys(balances) as Balance[]) {
          p.lockup.ratios = compositionRatios(p.lockup,preset,id,aspect,ink);
          const layout = computeLockupLayout(p,undefined,box);
          sizes.set(id,layout.measuredRatios.iconToCapHeight);
          expect(layout.symbolWidth/layout.symbolHeight).toBeCloseTo(aspect,3);
          expect(layout.lockupBounds.x).toBeGreaterThan(40);
          expect(layout.lockupBounds.y).toBeGreaterThan(40);
          expect(layout.visualGap).toBeGreaterThan(0);
          expect(parseProjectJson(serializeProjectJson(p))?.lockup.ratios).toEqual(p.lockup.ratios);
        }
        expect(sizes.get('icon')!).toBeGreaterThan(sizes.get('type')!);
      }
    }
  }
});

it('measures spacing after moving a mark and snaps to edges within tolerance', () => {
  const p = createProjectDocument('Studio','sq-pure-4',true);
  const a = computeLockupLayout(p);
  p.lockup.symbolOffsetX = 12;
  expect(computeLockupLayout(p).visualGap).toBeCloseTo(a.visualGap-12);
  expect(snapAxis(19,0,100,60,800,[[120,160,200]],4)).toEqual({offset:20,guide:120});
  expect(snapAxis(19,0,100,60,800,[[120,160,200]],0.5).guide).toBeNull();
  expect(snapAxis(-58,0,100,60,800,[],4).offset).toBe(-60);
});

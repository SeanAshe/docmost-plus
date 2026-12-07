import { describe, expect, it } from 'vitest';
import { computeTreeLayout } from './layout';
import {
  edgeIntersectsRect,
  findElementsInMarquee,
  normalizeRect,
  rectsIntersect,
  segmentIntersectsRect,
} from './selection-geometry';
import type { TreeDiagramData } from './types';

describe('selection-geometry', () => {
  it('normalizes drag rects and tests AABB & segment intersections accurately', () => {
    expect(normalizeRect(100, 80, 20, 10)).toEqual({
      x: 20,
      y: 10,
      width: 80,
      height: 70,
    });

    expect(
      rectsIntersect(
        { x: 0, y: 0, width: 20, height: 20 },
        { x: 15, y: 15, width: 20, height: 20 },
      ),
    ).toBe(true);
    expect(
      rectsIntersect(
        { x: 0, y: 0, width: 20, height: 20 },
        { x: 25, y: 0, width: 20, height: 20 },
      ),
    ).toBe(false);

    // Diagonal segment crossing box
    expect(
      segmentIntersectsRect(
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 40, y: 40, width: 20, height: 20 },
      ),
    ).toBe(true);
    // Segment missing box
    expect(
      segmentIntersectsRect(
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 40, y: 40, width: 20, height: 20 },
      ),
    ).toBe(false);
  });

  it('distinguishes L-shaped edge hit vs empty interior corner and selects nodes + edges in marquee', () => {
    // L-shaped edge going down from (10, 0) to (10, 100) then right to (100, 100)
    const lEdge = { path: 'M 10 0 L 10 100 L 100 100' };
    // Empty top-right interior corner should NOT hit
    expect(
      edgeIntersectsRect(lEdge, { x: 40, y: 10, width: 40, height: 40 }),
    ).toBe(false);
    // Box crossing the vertical arm SHOULD hit
    expect(
      edgeIntersectsRect(lEdge, { x: 0, y: 40, width: 20, height: 20 }),
    ).toBe(true);

    const data: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '根',
        layout: 'horizontal',
        children: [
          { id: 'c1', label: '左子节点' },
          { id: 'c2', label: '右子节点' },
        ],
      },
    };
    const layout = computeTreeLayout(data);

    // Full canvas marquee captures all 3 nodes and both edges
    const full = findElementsInMarquee(layout, {
      x: 0,
      y: 0,
      width: layout.width,
      height: layout.height,
    });
    expect(full.nodeIds).toEqual(['root', 'c1', 'c2']);
    expect(full.edgeIds).toEqual(['c1', 'c2']);

    // Marquee only around the gap between root and children captures edges without nodes
    const rootNode = layout.nodes.find((n) => n.id === 'root')!;
    const c1Node = layout.nodes.find((n) => n.id === 'c1')!;
    const gapY = rootNode.y + rootNode.height + 4;
    const gapH = c1Node.y - gapY - 4;
    const edgesOnly = findElementsInMarquee(layout, {
      x: 0,
      y: gapY,
      width: layout.width,
      height: gapH,
    });
    expect(edgesOnly.nodeIds).toEqual([]);
    expect(edgesOnly.edgeIds).toEqual(['c1', 'c2']);
  });
});

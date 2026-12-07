import { describe, expect, it } from 'vitest';
import { computeTreeLayout, estimateLineWidth, measureNodeBox } from './layout';
import { createDefaultTree, SAMPLE_ORG_TREE } from './sample-data';
import type { LayoutNode, TreeDiagramData } from './types';

function assertNoOverlaps(nodes: LayoutNode[]) {
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      const separated =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(
        separated,
        `Nodes "${a.id}" (${a.label}) and "${b.id}" (${b.label}) overlap`,
      ).toBe(true);
    }
  }
}

function assertInsideCanvas(
  nodes: LayoutNode[],
  width: number,
  height: number,
) {
  for (const node of nodes) {
    expect(node.x).toBeGreaterThanOrEqual(0);
    expect(node.y).toBeGreaterThanOrEqual(0);
    expect(node.x + node.width).toBeLessThanOrEqual(width);
    expect(node.y + node.height).toBeLessThanOrEqual(height);
  }
}

describe('computeTreeLayout', () => {
  it('createDefaultTree returns a clean single root node with empty children', () => {
    const def = createDefaultTree();
    expect(def.version).toBe(1);
    expect(def.root.id).toBe('root');
    expect(def.root.label).toBe('中心主题');
    expect(def.root.layout).toBe('horizontal');
    expect(def.root.children).toEqual([]);

    const layout = computeTreeLayout(def);
    expect(layout.nodes).toHaveLength(1);
    expect(layout.edges).toHaveLength(0);
    assertInsideCanvas(layout.nodes, layout.width, layout.height);
  });

  it('lays out horizontal org-chart children left-to-right below parent with no overlaps', () => {
    const data: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '总公司',
        layout: 'horizontal',
        children: [
          { id: 'c1', label: '研发部' },
          { id: 'c2', label: '产品设计部' },
          { id: 'c3', label: '市场部' },
        ],
      },
    };

    const result = computeTreeLayout(data);
    expect(result.nodes).toHaveLength(4);
    expect(result.edges).toHaveLength(3);
    assertNoOverlaps(result.nodes);
    assertInsideCanvas(result.nodes, result.width, result.height);

    const byId = new Map(result.nodes.map((n) => [n.id, n]));
    const root = byId.get('root')!;
    const c1 = byId.get('c1')!;
    const c2 = byId.get('c2')!;
    const c3 = byId.get('c3')!;

    expect(c1.y).toBeGreaterThan(root.y + root.height);
    expect(c1.y).toBe(c2.y);
    expect(c2.y).toBe(c3.y);
    expect(c1.x + c1.width).toBeLessThan(c2.x);
    expect(c2.x + c2.width).toBeLessThan(c3.x);
  });

  it('lays out vertical children indented top-to-bottom below parent with no overlaps', () => {
    const data: TreeDiagramData = {
      version: 1,
      root: {
        id: 'dept',
        label: '礼部',
        layout: 'vertical',
        children: [
          { id: 'v1', label: '宣教司' },
          {
            id: 'v2',
            label: '外务司',
            layout: 'vertical',
            children: [
              { id: 'v2-1', label: '领事局' },
              { id: 'v2-2', label: '播务局' },
            ],
          },
          { id: 'v3', label: '监天司' },
        ],
      },
    };

    const result = computeTreeLayout(data);
    expect(result.nodes).toHaveLength(6);
    expect(result.edges).toHaveLength(5);
    assertNoOverlaps(result.nodes);
    assertInsideCanvas(result.nodes, result.width, result.height);

    const byId = new Map(result.nodes.map((n) => [n.id, n]));
    const dept = byId.get('dept')!;
    const v1 = byId.get('v1')!;
    const v2 = byId.get('v2')!;
    const v22 = byId.get('v2-2')!;
    const v3 = byId.get('v3')!;

    expect(v1.x).toBeGreaterThan(dept.x);
    expect(v1.x).toBe(v2.x);
    expect(v2.x).toBe(v3.x);
    expect(v22.x).toBeGreaterThan(v2.x);
    expect(v3.y).toBeGreaterThan(v22.y + v22.height);
  });

  it('lays out inline chain horizontally and handles multi-child inline branches without overlaps', () => {
    const chain: TreeDiagramData = {
      version: 1,
      root: {
        id: 'zhou',
        label: '州（长史）',
        layout: 'inline',
        children: [
          {
            id: 'jun',
            label: '郡',
            layout: 'inline',
            children: [{ id: 'xian', label: '县' }],
          },
        ],
      },
    };

    const chainResult = computeTreeLayout(chain);
    assertNoOverlaps(chainResult.nodes);
    const [zhou, jun, xian] = chainResult.nodes;
    expect(zhou.y).toBe(jun.y);
    expect(jun.y).toBe(xian.y);
    expect(zhou.x + zhou.width).toBeLessThan(jun.x);
    expect(jun.x + jun.width).toBeLessThan(xian.x);

    const branched: TreeDiagramData = {
      version: 1,
      root: {
        id: 'hub',
        label: '入口',
        layout: 'inline',
        children: [
          { id: 'b1', label: '分支 A' },
          { id: 'b2', label: '分支 B' },
          { id: 'b3', label: '分支 C' },
        ],
      },
    };
    const branchResult = computeTreeLayout(branched);
    assertNoOverlaps(branchResult.nodes);
    assertInsideCanvas(
      branchResult.nodes,
      branchResult.width,
      branchResult.height,
    );
    const byId = new Map(branchResult.nodes.map((n) => [n.id, n]));
    const hub = byId.get('hub')!;
    expect(byId.get('b1')!.x).toBeGreaterThan(hub.x + hub.width);
    expect(byId.get('b2')!.y).toBeGreaterThan(
      byId.get('b1')!.y + byId.get('b1')!.height,
    );
  });

  it('scales node boxes dynamically across S/M/L/XL font sizes and stroke widths without overlaps across all 3 edge styles', () => {
    const boxS = measureNodeBox('测试标题', { fontSize: 'S' });
    const boxM = measureNodeBox('测试标题', { fontSize: 'M' });
    const boxL = measureNodeBox('测试标题', { fontSize: 'L' });
    const boxXL = measureNodeBox('测试标题', { fontSize: 'XL' });
    const boxThick = measureNodeBox('测试标题', {
      fontSize: 'XL',
      strokeWidth: 4,
      roughness: 2,
    });

    expect(boxM.width).toBeGreaterThan(boxS.width);
    expect(boxL.width).toBeGreaterThan(boxM.width);
    expect(boxXL.width).toBeGreaterThan(boxL.width);
    expect(boxXL.height).toBeGreaterThan(boxL.height);
    expect(boxThick.width).toBeGreaterThan(boxXL.width);

    const styledTree: TreeDiagramData = {
      version: 1,
      root: {
        id: 'r',
        label: '超大根节点 XL',
        layout: 'horizontal',
        style: {
          fontSize: 'XL',
          strokeWidth: 4,
          edgeStyle: 'curved',
          arrowhead: 'triangle',
        },
        children: [
          {
            id: 'c1',
            label: '直角连线 L',
            layout: 'vertical',
            style: { fontSize: 'L', edgeStyle: 'sharp', arrowhead: 'dot' },
            children: [
              { id: 'c1-1', label: '小号 S', style: { fontSize: 'S' } },
              {
                id: 'c1-2',
                label: '代码节点 code()',
                style: { fontFamily: 'code', fontSize: 'M' },
              },
            ],
          },
          {
            id: 'c2',
            label: '手写折线',
            layout: 'inline',
            style: {
              fontFamily: 'hand-drawn',
              fontSize: 'L',
              edgeStyle: 'elbow',
              arrowhead: 'none',
            },
            children: [
              { id: 'c2-1', label: '链式子项 1', style: { fontSize: 'XL' } },
              { id: 'c2-2', label: '链式子项 2', style: { fontSize: 'S' } },
            ],
          },
        ],
      },
    };

    const result = computeTreeLayout(styledTree);
    assertNoOverlaps(result.nodes);
    assertInsideCanvas(result.nodes, result.width, result.height);

    const curvedEdge = result.edges.find((e) => e.fromId === 'r')!;
    const sharpEdge = result.edges.find((e) => e.fromId === 'c1')!;
    const elbowEdge = result.edges.find((e) => e.fromId === 'c2')!;

    expect(curvedEdge.path).toContain(' C ');
    expect(curvedEdge.arrowhead).toBe('triangle');
    expect(sharpEdge.path).not.toContain(' Q ');
    expect(sharpEdge.path).not.toContain(' C ');
    expect(sharpEdge.arrowhead).toBe('dot');
    expect(elbowEdge.path).toContain(' Q ');
    expect(elbowEdge.arrowhead).toBe('none');
  });

  it('lays out rich SAMPLE_ORG_TREE with zero overlaps across all 3 mixed layouts', () => {
    const orgLayout = computeTreeLayout(SAMPLE_ORG_TREE);
    expect(orgLayout.nodes.length).toBeGreaterThan(40);
    expect(orgLayout.edges.length).toBe(orgLayout.nodes.length - 1);
    assertNoOverlaps(orgLayout.nodes);
    assertInsideCanvas(orgLayout.nodes, orgLayout.width, orgLayout.height);

    // Layout should be 100% deterministic
    const orgLayout2 = computeTreeLayout(SAMPLE_ORG_TREE);
    expect(orgLayout2).toEqual(orgLayout);
  });

  it('estimates CJK wider than ASCII and supports multi-line labels', () => {
    expect(estimateLineWidth('组织架构')).toBeGreaterThan(
      estimateLineWidth('abcd'),
    );
    const single = measureNodeBox('单行节点');
    const multi = measureNodeBox('第一行\n第二行');
    expect(multi.height).toBeGreaterThan(single.height);
    expect(multi.lines).toEqual(['第一行', '第二行']);
  });
});

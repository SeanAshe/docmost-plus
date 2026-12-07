import { describe, expect, it } from 'vitest';
import { createDefaultTree, SAMPLE_ORG_TREE } from './sample-data';
import {
  loadTreeFromBlob,
  MINDMAP_METADATA_ATTR,
  parseTreeFromSvg,
  renderTreeToSvg,
} from './svg-codec';
import type { TreeDiagramData } from './types';

describe('svg-codec', () => {
  it('renders standalone SVG with explicit numeric width, height, viewBox, marker, and embedded metadata', () => {
    const tree = createDefaultTree();
    const svg = renderTreeToSvg(tree);

    expect(svg).toMatch(/^<svg\s+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toMatch(/\bwidth="\d+"/);
    expect(svg).toMatch(/\bheight="\d+"/);
    expect(svg).toMatch(/\bviewBox="0 0 \d+ \d+"/);
    expect(svg).toContain('<marker id="mm-mk-arrow-');
    expect(svg).toContain(`<metadata ${MINDMAP_METADATA_ATTR}="1">`);
  });

  it('emits patterns (hachure/cross-hatch), dasharrays, opacity, deterministic rough paths, and all arrowheads, and round-trips full NodeStyle losslessly', async () => {
    const styledTree: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '手绘风格根',
        layout: 'horizontal',
        style: {
          strokeColor: '#e03131',
          backgroundColor: '#ffc9c9',
          fillStyle: 'hachure',
          strokeWidth: 4,
          strokeStyle: 'dashed',
          roughness: 1,
          roundness: 'round',
          fontFamily: 'hand-drawn',
          fontSize: 'XL',
          textAlign: 'left',
          textColor: '#1971c2',
          opacity: 80,
          edgeStyle: 'curved',
          arrowhead: 'triangle',
          edgeColor: '#2f9e44',
        },
        children: [
          {
            id: 'c1',
            label: '草图网格',
            layout: 'vertical',
            style: {
              strokeColor: '#1971c2',
              backgroundColor: '#a5d8ff',
              fillStyle: 'cross-hatch',
              strokeWidth: 2,
              strokeStyle: 'dotted',
              roughness: 2,
              roundness: 'sharp',
              fontFamily: 'code',
              fontSize: 'L',
              textAlign: 'right',
              opacity: 90,
              edgeStyle: 'sharp',
              arrowhead: 'dot',
              edgeColor: '#f08c00',
            },
            children: [
              {
                id: 'c1-1',
                label: '透明无箭头',
                layout: 'inline',
                style: {
                  backgroundColor: 'transparent',
                  arrowhead: 'none',
                  fontSize: 'S',
                },
                children: [{ id: 'c1-1-1', label: '叶子' }],
              },
            ],
          },
        ],
      },
    };

    const svg1 = renderTreeToSvg(styledTree);
    const svg2 = renderTreeToSvg(styledTree);
    // Seeded roughness paths must be 100% deterministic
    expect(svg1).toBe(svg2);

    // Patterns for hachure & cross-hatch
    expect(svg1).toContain('<pattern id="mm-pat-hachure-_ffc9c9"');
    expect(svg1).toContain('<pattern id="mm-pat-cross-hatch-_a5d8ff"');
    expect(svg1).toContain('fill="url(#mm-pat-hachure-_ffc9c9)"');
    expect(svg1).toContain('fill="url(#mm-pat-cross-hatch-_a5d8ff)"');

    // Dasharrays, opacity, text alignment, text color, font sizes
    expect(svg1).toContain('stroke-dasharray="8 5"');
    expect(svg1).toContain('stroke-dasharray="2 5"');
    expect(svg1).toContain('opacity="0.8"');
    expect(svg1).toContain('text-anchor="start"');
    expect(svg1).toContain('text-anchor="end"');
    expect(svg1).toContain('fill="#1971c2"');
    expect(svg1).toContain('font-size="24"');
    expect(svg1).toContain('font-size="12"');

    // Arrowhead markers: triangle & dot emitted; 'none' edge omits marker-end
    expect(svg1).toContain('<marker id="mm-mk-triangle-_2f9e44"');
    expect(svg1).toContain('<marker id="mm-mk-dot-_f08c00"');
    expect(svg1).toContain('orient="auto-start-reverse"');
    expect(svg1).toContain('marker-end="url(#mm-mk-triangle-_2f9e44)"');
    expect(svg1).toContain('marker-end="url(#mm-mk-dot-_f08c00)"');

    // Lossless round-trip via parseTreeFromSvg & loadTreeFromBlob
    expect(parseTreeFromSvg(svg1)).toEqual(styledTree);
    const blob = new Blob([svg1], { type: 'image/svg+xml;charset=utf-8' });
    expect(await loadTreeFromBlob(blob)).toEqual(styledTree);
  });

  it('renders independent incomingEdgeStyle with startArrowhead & endArrowhead and round-trips losslessly', async () => {
    const edgeStyledTree: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '中心主题',
        layout: 'horizontal',
        children: [
          {
            id: 'child-1',
            label: '双向箭头',
            incomingEdgeStyle: {
              color: '#e03131',
              strokeWidth: 2,
              strokeStyle: 'dashed',
              roughness: 1,
              routing: 'curved',
              startArrowhead: 'dot',
              endArrowhead: 'triangle',
              opacity: 85,
            },
          },
          {
            id: 'child-2',
            label: '无箭头连线',
            incomingEdgeStyle: {
              color: '#2f9e44',
              startArrowhead: 'none',
              endArrowhead: 'none',
              routing: 'sharp',
            },
          },
        ],
      },
    };

    const svg = renderTreeToSvg(edgeStyledTree);
    expect(svg).toContain('marker-start="url(#mm-mk-dot-_e03131)"');
    expect(svg).toContain('marker-end="url(#mm-mk-triangle-_e03131)"');
    expect(svg).toContain('opacity="0.85"');
    expect(svg).toContain('data-edge-id="child-1"');
    expect(svg).toContain('data-edge-id="child-2"');

    const parsed = parseTreeFromSvg(svg);
    expect(parsed).toEqual(edgeStyledTree);
    const loaded = await loadTreeFromBlob(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    );
    expect(loaded).toEqual(edgeStyledTree);
  });

  it('losslessly round-trips CJK text and XML special characters (<>&"\')', () => {
    const specialTree: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '架构 <Core> & "Plugin" \'v1\'',
        layout: 'horizontal',
        children: [
          {
            id: 'cjk-1',
            label: '州（长史） -> 郡 & 县',
            layout: 'vertical',
            children: [
              { id: 'cjk-2', label: 'A < B && C > D' },
              { id: 'cjk-3', label: '包含 "引号" 与 \'单引号\' 的节点' },
            ],
          },
          {
            id: 'inline-1',
            label: '阶段一',
            layout: 'inline',
            children: [{ id: 'inline-2', label: '阶段二 🚀' }],
          },
        ],
      },
    };

    const svg = renderTreeToSvg(specialTree);
    expect(svg).toContain('&lt;Core&gt; &amp; &quot;Plugin&quot; &apos;v1&apos;');
    expect(svg).not.toContain('<Core>');

    const parsed = parseTreeFromSvg(svg);
    expect(parsed).toEqual(specialTree);
  });

  it('remains backward-compatible with unstyled SAMPLE_ORG_TREE SVGs', async () => {
    const svg = renderTreeToSvg(SAMPLE_ORG_TREE);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const loaded = await loadTreeFromBlob(blob);
    expect(loaded).toEqual(SAMPLE_ORG_TREE);
  });

  it('returns null safely for non-mindmap or corrupted SVGs', () => {
    expect(parseTreeFromSvg('')).toBeNull();
    expect(parseTreeFromSvg('<svg><rect /></svg>')).toBeNull();
    expect(
      parseTreeFromSvg(
        '<svg><metadata data-mindmap-source="1">!!!not-base64!!!</metadata></svg>',
      ),
    ).toBeNull();
    expect(
      parseTreeFromSvg(
        `<svg><metadata data-mindmap-source="1">${btoa('{"version":99}')}</metadata></svg>`,
      ),
    ).toBeNull();
  });
});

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
    expect(svg).toContain('<marker id="mindmap-arrow"');
    expect(svg).toContain(`<metadata ${MINDMAP_METADATA_ATTR}="1">`);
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
    // XML special characters must be escaped inside <text>
    expect(svg).toContain('&lt;Core&gt; &amp; &quot;Plugin&quot; &apos;v1&apos;');
    expect(svg).not.toContain('<Core>');

    const parsed = parseTreeFromSvg(svg);
    expect(parsed).toEqual(specialTree);
  });

  it('round-trips SAMPLE_ORG_TREE through Blob via loadTreeFromBlob', async () => {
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

import { describe, expect, it } from 'vitest';
import {
  buildEmbeddedFontCssForTree,
  collectHandDrawnText,
  EXCALIFONT_SUBSETS,
  getExcalidrawFontAssetUrl,
  matchFontSubsetsForText,
  parseUnicodeRange,
  XIAOLAI_SUBSETS,
} from './excalidraw-fonts';
import { renderTreeToSvg } from './svg-codec';
import type { TreeDiagramData } from './types';

describe('excalidraw-fonts', () => {
  it('loads exact Excalifont (7) and Xiaolai (209) unicode-range manifests with Vite asset URLs', () => {
    expect(EXCALIFONT_SUBSETS).toHaveLength(7);
    expect(XIAOLAI_SUBSETS).toHaveLength(209);
    expect(getExcalidrawFontAssetUrl(EXCALIFONT_SUBSETS[0].file)).toBeTruthy();
    expect(getExcalidrawFontAssetUrl(XIAOLAI_SUBSETS[0].file)).toBeTruthy();
  });

  it('parses unicode ranges and matches minimal Excalifont / Xiaolai subsets', () => {
    const parsed = parseUnicodeRange('U+20-7e,U+20ac,U+4e00-4e0f');
    expect(parsed).toEqual([
      [0x20, 0x7e],
      [0x20ac, 0x20ac],
      [0x4e00, 0x4e0f],
    ]);

    // Pure Latin only pulls Excalifont, zero Xiaolai
    const latin = matchFontSubsetsForText('MindTree Hello 123!');
    expect(latin.length).toBeGreaterThan(0);
    expect(latin.every((e) => e.family === 'Excalifont')).toBe(true);

    // Pure Chinese pulls only the minimal Xiaolai chunks (far fewer than all 209)
    const cjk = matchFontSubsetsForText('中心主题');
    expect(cjk.length).toBeGreaterThan(0);
    expect(cjk.length).toBeLessThanOrEqual(4);
    expect(cjk.every((e) => e.family === 'Xiaolai')).toBe(true);

    // Mixed Latin + Chinese pulls both Excalifont and Xiaolai
    const mixed = matchFontSubsetsForText('MindTree 思维导图');
    expect(mixed.some((e) => e.family === 'Excalifont')).toBe(true);
    expect(mixed.some((e) => e.family === 'Xiaolai')).toBe(true);
  });

  it('collects only hand-drawn node text and embeds @font-face CSS into SVG <defs>', async () => {
    const data: TreeDiagramData = {
      version: 1,
      root: {
        id: 'root',
        label: '普通字体节点',
        style: { fontFamily: 'normal' },
        children: [
          {
            id: 'h1',
            label: 'Excalifont 手绘',
            style: { fontFamily: 'hand-drawn' },
          },
          {
            id: 'c1',
            label: 'code()',
            style: { fontFamily: 'code' },
          },
        ],
      },
    };

    expect(collectHandDrawnText(data)).toBe('Excalifont 手绘');

    const css = await buildEmbeddedFontCssForTree(
      data,
      async (entry) => `data:font/woff2;base64,MOCK_${entry.family}`,
    );
    expect(css).toContain('font-family:"Excalifont"');
    expect(css).toContain('font-family:"Xiaolai"');
    expect(css).toContain('data:font/woff2;base64,MOCK_Excalifont');
    expect(css).toContain('data:font/woff2;base64,MOCK_Xiaolai');

    const svg = renderTreeToSvg(data, { embeddedFontCss: css });
    expect(svg).toContain('<style><![CDATA[');
    expect(svg).toContain('font-family:"Excalifont"');
    expect(svg).toContain('font-family:"Xiaolai"');
    expect(svg).toContain('&apos;Excalifont&apos;, &apos;Xiaolai&apos;');
  });
});

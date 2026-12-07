import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  countNodes,
  createDefaultTree,
  createSampleOrgTree,
  IconMindmap,
  loadTreeFromBlob,
  TreeEditorCanvas,
  validateTreeDiagramData,
} from '../src';
import type { MindmapEditorHandle, TreeDiagramData } from '../src';

type PresetKey = 'org' | 'default';
type RightPanelMode = 'none' | 'svg' | 'json';

interface SvgPreviewState {
  svg: string;
  objectUrl: string;
  width: number;
  height: number;
  bytes: number;
}

function parseSvgDimensions(svg: string): { width: number; height: number } {
  const wMatch = /\bwidth="([\d.]+)"/.exec(svg);
  const hMatch = /\bheight="([\d.]+)"/.exec(svg);
  return {
    width: wMatch ? Number(wMatch[1]) : 0,
    height: hMatch ? Number(hMatch[1]) : 0,
  };
}

export function App() {
  const editorRef = useRef<MindmapEditorHandle | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [preset, setPreset] = useState<PresetKey>('org');
  const [initialData] = useState<TreeDiagramData>(() => createSampleOrgTree());
  const [rightPanel, setRightPanel] = useState<RightPanelMode>('none');
  const [svgPreview, setSvgPreview] = useState<SvgPreviewState | null>(null);
  const [jsonText, setJsonText] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [changeCount, setChangeCount] = useState(0);

  const isDark = theme === 'dark';

  const showToast = useCallback(
    (kind: 'success' | 'error', message: string) => {
      setToast({ kind, message });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Clean up object URL when svgPreview changes or unmounts.
  useEffect(() => {
    return () => {
      if (svgPreview?.objectUrl) {
        URL.revokeObjectURL(svgPreview.objectUrl);
      }
    };
  }, [svgPreview]);

  const refreshSvgPreview = useCallback(async () => {
    if (!editorRef.current) return;
    const svg = await editorRef.current.exportSvg();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const { width, height } = parseSvgDimensions(svg);
    setSvgPreview({
      svg,
      objectUrl,
      width,
      height,
      bytes: blob.size,
    });
  }, []);

  const refreshJsonInspector = useCallback(() => {
    if (!editorRef.current) return;
    const current = editorRef.current.getData();
    setJsonText(JSON.stringify(current, null, 2));
    setJsonError(null);
  }, []);

  // Keep open right panel synchronized when user edits the tree.
  useEffect(() => {
    if (rightPanel === 'svg') {
      void refreshSvgPreview();
    } else if (rightPanel === 'json') {
      refreshJsonInspector();
    }
  }, [rightPanel, changeCount, refreshSvgPreview, refreshJsonInspector]);

  const handleSwitchPreset = (nextPreset: PresetKey) => {
    setPreset(nextPreset);
    const nextData =
      nextPreset === 'org' ? createSampleOrgTree() : createDefaultTree();
    editorRef.current?.setData(nextData);
    setChangeCount((c) => c + 1);
    showToast(
      'success',
      nextPreset === 'org'
        ? '已切换至组织架构示例树（含水平 / 垂直 / 链式三种布局）'
        : '已切换至默认起点模板',
    );
  };

  const handleTogglePanel = (mode: 'svg' | 'json') => {
    setRightPanel((prev) => (prev === mode ? 'none' : mode));
  };

  const handleRoundTripReload = async () => {
    if (!editorRef.current) return;
    try {
      const svg = await editorRef.current.exportSvg();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const parsed = await loadTreeFromBlob(blob);
      if (!parsed) {
        showToast('error', 'Round-Trip 失败：未能从导出的 SVG 中解析出树数据');
        return;
      }
      editorRef.current.setData(parsed);
      setChangeCount((c) => c + 1);
      const kb = (blob.size / 1024).toFixed(1);
      showToast(
        'success',
        `Round-Trip 成功：已从 ${kb} KB SVG 无损还原 ${countNodes(parsed.root)} 个节点`,
      );
    } catch (err) {
      showToast(
        'error',
        `Round-Trip 异常：${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  const handleDownloadSvg = async () => {
    if (!editorRef.current) return;
    const svg = await editorRef.current.exportSvg();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'diagram.mindmap.svg';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('success', '已下载 diagram.mindmap.svg');
  };

  const handleApplyJson = () => {
    try {
      const parsed: unknown = JSON.parse(jsonText);
      const valid = validateTreeDiagramData(parsed);
      if (!valid) {
        setJsonError(
          'JSON 结构无效：需要 { version: 1, root: { id, label, layout?, children? } }',
        );
        return;
      }
      setJsonError(null);
      editorRef.current?.setData(valid);
      setChangeCount((c) => c + 1);
      showToast(
        'success',
        `已应用 JSON（共 ${countNodes(valid.root)} 个节点）`,
      );
    } catch (err) {
      setJsonError(
        `JSON 解析错误：${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  const ui = isDark
    ? {
        bg: '#0d1117',
        headerBg: '#161b22',
        panelBg: '#161b22',
        border: '#30363d',
        text: '#f0f6fc',
        muted: '#8b949e',
        btnBg: '#21262d',
        btnBorder: '#30363d',
        activeBg: '#1f3354',
        activeBorder: '#388bfd',
        activeText: '#79c0ff',
        codeBg: '#0d1117',
      }
    : {
        bg: '#f8fafc',
        headerBg: '#ffffff',
        panelBg: '#ffffff',
        border: '#e2e8f0',
        text: '#0f172a',
        muted: '#64748b',
        btnBg: '#ffffff',
        btnBorder: '#cbd5e1',
        activeBg: '#eff6ff',
        activeBorder: '#93c5fd',
        activeText: '#1d4ed8',
        codeBg: '#f8fafc',
      };

  const headerBtn = (active = false): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 30,
    padding: '0 10px',
    borderRadius: 6,
    fontSize: 12.5,
    fontWeight: active ? 600 : 500,
    border: `1px solid ${active ? ui.activeBorder : ui.btnBorder}`,
    background: active ? ui.activeBg : ui.btnBg,
    color: active ? ui.activeText : ui.text,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        background: ui.bg,
        color: ui.text,
        overflow: 'hidden',
      }}
    >
      {/* Top Playground Workbench Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '8px 14px',
          background: ui.headerBg,
          borderBottom: `1px solid ${ui.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: 7,
              background: ui.activeBg,
              color: ui.activeText,
              border: `1px solid ${ui.activeBorder}`,
            }}
          >
            <IconMindmap size={17} />
          </span>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.2 }}>
              Docmost Mindmap Plugin
            </div>
            <div style={{ fontSize: 11, color: ui.muted }}>
              独立实时预览工作台 · 树状图 / 组织架构图
            </div>
          </div>

          <div
            style={{
              width: 1,
              height: 20,
              background: ui.border,
              margin: '0 4px',
            }}
          />

          {/* Preset Switcher */}
          <button
            type="button"
            onClick={() => handleSwitchPreset('org')}
            style={headerBtn(preset === 'org')}
          >
            组织架构示例
          </button>
          <button
            type="button"
            onClick={() => handleSwitchPreset('default')}
            style={headerBtn(preset === 'default')}
          >
            默认起点
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <button
            type="button"
            onClick={() => handleTogglePanel('svg')}
            style={headerBtn(rightPanel === 'svg')}
          >
            SVG 预览 (&lt;img&gt;)
          </button>
          <button
            type="button"
            onClick={() => void handleRoundTripReload()}
            style={headerBtn()}
            title="导出为 SVG Blob 再通过 loadTreeFromBlob 解析回画布，验证 Docmost 存取无损"
          >
            从 SVG 回载 (Round-Trip)
          </button>
          <button
            type="button"
            onClick={() => handleTogglePanel('json')}
            style={headerBtn(rightPanel === 'json')}
          >
            JSON 检查/应用
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadSvg()}
            style={headerBtn()}
          >
            下载 .mindmap.svg
          </button>
          <button
            type="button"
            onClick={() =>
              setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
            }
            style={headerBtn()}
          >
            {isDark ? '浅色主题' : '深色主题'}
          </button>
        </div>
      </header>

      {/* Main Split Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          minHeight: 0,
          position: 'relative',
        }}
      >
        <div style={{ flex: 1, minWidth: 0, height: '100%' }}>
          <TreeEditorCanvas
            ref={editorRef}
            initialData={initialData}
            theme={theme}
            onChange={() => setChangeCount((c) => c + 1)}
          />
        </div>

        {/* Docmost SVG <img> Preview Side Panel */}
        {rightPanel === 'svg' && (
          <aside
            aria-label="Docmost SVG 预览面板"
            style={{
              width: 440,
              maxWidth: '48vw',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: ui.panelBg,
              borderLeft: `1px solid ${ui.border}`,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderBottom: `1px solid ${ui.border}`,
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  Docmost SVG 预览 (&lt;img&gt;)
                </div>
                <div style={{ fontSize: 11.5, color: ui.muted }}>
                  {svgPreview
                    ? `${svgPreview.width} × ${svgPreview.height} px · ${(svgPreview.bytes / 1024).toFixed(1)} KB`
                    : '正在生成...'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => void refreshSvgPreview()}
                  style={headerBtn()}
                >
                  刷新
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanel('none')}
                  style={headerBtn()}
                >
                  关闭
                </button>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                overflow: 'auto',
                padding: 16,
                background: isDark ? '#0b0f14' : '#f1f5f9',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  background: '#ffffff',
                  border: `1px solid ${ui.border}`,
                  borderRadius: 8,
                  padding: 12,
                  boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                  overflow: 'auto',
                }}
              >
                {svgPreview && (
                  <img
                    src={svgPreview.objectUrl}
                    alt="导出的树状图 SVG 预览"
                    style={{
                      display: 'block',
                      maxWidth: '100%',
                      height: 'auto',
                    }}
                  />
                )}
              </div>

              <div style={{ fontSize: 11.5, color: ui.muted, lineHeight: 1.5 }}>
                上方为 Docmost 文档内实际渲染的{' '}
                <code>&lt;img src=&quot;...mindmap.svg&quot; /&gt;</code>{' '}
                效果，包含显式 <code>width/height/viewBox</code> 与内嵌{' '}
                <code>&lt;metadata data-mindmap-source=&quot;1&quot;&gt;</code>
                ，可随时无损还原编辑。
              </div>
            </div>
          </aside>
        )}

        {/* JSON Inspector / Apply Drawer */}
        {rightPanel === 'json' && (
          <aside
            aria-label="JSON 检查与编辑面板"
            style={{
              width: 420,
              maxWidth: '46vw',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: ui.panelBg,
              borderLeft: `1px solid ${ui.border}`,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderBottom: `1px solid ${ui.border}`,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                TreeDiagramData JSON
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={handleApplyJson}
                  style={headerBtn(true)}
                >
                  应用 JSON
                </button>
                <button
                  type="button"
                  onClick={refreshJsonInspector}
                  style={headerBtn()}
                >
                  重置
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanel('none')}
                  style={headerBtn()}
                >
                  关闭
                </button>
              </div>
            </div>

            {jsonError && (
              <div
                style={{
                  padding: '8px 12px',
                  fontSize: 12,
                  color: '#dc2626',
                  background: isDark ? '#2d1215' : '#fef2f2',
                  borderBottom: `1px solid ${ui.border}`,
                }}
              >
                {jsonError}
              </div>
            )}

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              aria-label="树状图 JSON 数据"
              style={{
                flex: 1,
                width: '100%',
                border: 'none',
                resize: 'none',
                outline: 'none',
                padding: 12,
                fontSize: 12,
                lineHeight: 1.5,
                fontFamily:
                  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
                background: ui.codeBg,
                color: ui.text,
              }}
            />
          </aside>
        )}

        {/* Toast Banner */}
        {toast && (
          <div
            role="status"
            style={{
              position: 'absolute',
              bottom: 42,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '8px 14px',
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 500,
              color: '#ffffff',
              background: toast.kind === 'success' ? '#16a34a' : '#dc2626',
              boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
              zIndex: 30,
              pointerEvents: 'none',
            }}
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}

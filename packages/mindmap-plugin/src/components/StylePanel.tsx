import React, { useEffect, useState } from 'react';
import { DEFAULT_EDGE_STYLE } from '../style-utils';
import type {
  ArrowheadStyle,
  EdgeRouting,
  EdgeStyle,
  FillStyle,
  FontFamilyKey,
  FontSizeKey,
  NodeStyle,
  ResolvedEdgeStyle,
  ResolvedNodeStyle,
  Roughness,
  Roundness,
  StrokeStyle,
  StrokeWidth,
  TextAlign,
} from '../types';

export interface SelectedNodeItem {
  id: string;
  label: string;
  isRoot: boolean;
  resolvedStyle: ResolvedNodeStyle;
  rawStyle?: NodeStyle;
}

export interface SelectedEdgeItem {
  targetId: string;
  resolvedStyle: ResolvedEdgeStyle;
  rawStyle?: EdgeStyle;
}

export interface StylePanelProps {
  theme: 'light' | 'dark';
  selectedNodes: SelectedNodeItem[];
  selectedEdges: SelectedEdgeItem[];
  totalEdgeCount: number;
  hasCopiedNodeStyle: boolean;
  hasCopiedEdgeStyle: boolean;
  onUpdateNodesStyle: (patch: Partial<NodeStyle>) => void;
  onResetNodesStyle: () => void;
  onCopyNodeStyle: () => void;
  onPasteNodeStyle: () => void;
  onApplyToDescendants: () => void;
  onApplyToSiblings: () => void;
  onDuplicateNode: () => void;
  onDeleteNodes: () => void;
  onUpdateEdgesStyle: (patch: Partial<EdgeStyle>) => void;
  onResetEdgesStyle: () => void;
  onCopyEdgeStyle: () => void;
  onPasteEdgeStyle: () => void;
  onApplyEdgeStyleToAll: () => void;
  onSelectAllNodes: () => void;
  onSelectAllEdges: () => void;
  onClose?: () => void;
}

const STROKE_SWATCHES = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00'];
const BG_SWATCHES = [
  'transparent',
  '#ffffff',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#ffec99',
  '#eebefa',
];
const TEXT_SWATCHES = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00'];
const EDGE_SWATCHES = ['#475569', '#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00'];

const FONT_SIZES: FontSizeKey[] = ['S', 'M', 'L', 'XL'];

const CHECKERBOARD_BG =
  'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)';

function sharedValue<T, V>(items: T[], getter: (item: T) => V): V | undefined {
  if (items.length === 0) return undefined;
  const first = getter(items[0]);
  for (let i = 1; i < items.length; i += 1) {
    if (getter(items[i]) !== first) return undefined;
  }
  return first;
}

function toHexInputVal(color: string | undefined, fallback: string): string {
  if (!color || !color.startsWith('#')) return fallback;
  if (color.length === 7) return color;
  if (color.length === 4) {
    return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
  }
  return fallback;
}

export function StylePanel({
  theme,
  selectedNodes,
  selectedEdges,
  totalEdgeCount,
  hasCopiedNodeStyle,
  hasCopiedEdgeStyle,
  onUpdateNodesStyle,
  onResetNodesStyle,
  onCopyNodeStyle,
  onPasteNodeStyle,
  onApplyToDescendants,
  onApplyToSiblings,
  onDuplicateNode,
  onDeleteNodes,
  onUpdateEdgesStyle,
  onResetEdgesStyle,
  onCopyEdgeStyle,
  onPasteEdgeStyle,
  onApplyEdgeStyleToAll,
  onSelectAllNodes,
  onSelectAllEdges,
  onClose,
}: StylePanelProps) {
  const [activeTab, setActiveTab] = useState<'nodes' | 'edges'>('nodes');

  const hasNodes = selectedNodes.length > 0;
  const hasEdges = selectedEdges.length > 0;

  // Automatically align active tab when only nodes or only edges are selected
  useEffect(() => {
    if (hasNodes && !hasEdges) {
      setActiveTab('nodes');
    } else if (hasEdges && !hasNodes) {
      setActiveTab('edges');
    }
  }, [hasNodes, hasEdges]);

  const effectiveTab: 'nodes' | 'edges' =
    hasNodes && hasEdges ? activeTab : hasEdges ? 'edges' : 'nodes';

  const isDark = theme === 'dark';

  const ui = isDark
    ? {
        bg: 'rgba(22, 27, 34, 0.96)',
        border: '#30363d',
        text: '#f0f6fc',
        muted: '#8b949e',
        btnBg: '#21262d',
        btnBorder: '#30363d',
        activeBg: '#2b3957',
        activeBorder: '#58a6ff',
        activeText: '#79c0ff',
        dangerText: '#f85149',
        swatchRing: '#58a6ff',
        shadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
      }
    : {
        bg: 'rgba(255, 255, 255, 0.97)',
        border: '#e2e8f0',
        text: '#1e293b',
        muted: '#64748b',
        btnBg: '#f8fafc',
        btnBorder: '#e2e8f0',
        activeBg: '#e0e7ff',
        activeBorder: '#6366f1',
        activeText: '#4338ca',
        dangerText: '#dc2626',
        swatchRing: '#6366f1',
        shadow: '0 4px 20px rgba(15, 23, 42, 0.08)',
      };

  const sectionLabelStyle: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    color: ui.muted,
    marginBottom: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    userSelect: 'none',
  };

  const iconBtnStyle = (
    active = false,
    disabled = false,
    danger = false,
  ): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 30,
    minWidth: 32,
    padding: '0 7px',
    borderRadius: 6,
    fontSize: 11.5,
    fontWeight: active ? 600 : 500,
    border: `1px solid ${active ? ui.activeBorder : ui.btnBorder}`,
    background: active ? ui.activeBg : ui.btnBg,
    color: disabled
      ? ui.muted
      : active
        ? ui.activeText
        : danger
          ? ui.dangerText
          : ui.text,
    opacity: disabled ? 0.45 : 1,
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'background 100ms ease, border-color 100ms ease',
    flexShrink: 0,
  });

  const swatchStyle = (
    color: string,
    selected: boolean,
  ): React.CSSProperties => ({
    width: 22,
    height: 22,
    borderRadius: 5,
    padding: 0,
    cursor: 'pointer',
    border: selected
      ? `2px solid ${ui.swatchRing}`
      : `1px solid ${isDark ? '#484f58' : '#cbd5e1'}`,
    boxShadow: selected ? `0 0 0 1px ${ui.bg}` : 'none',
    backgroundColor: color === 'transparent' ? '#ffffff' : color,
    backgroundImage: color === 'transparent' ? CHECKERBOARD_BG : undefined,
    backgroundSize: color === 'transparent' ? '8px 8px' : undefined,
    backgroundPosition:
      color === 'transparent' ? '0 0, 0 4px, 4px -4px, -4px 0' : undefined,
    flexShrink: 0,
  });

  const colorInputWrapStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 24,
    padding: '0 5px',
    borderRadius: 5,
    border: `1px solid ${ui.btnBorder}`,
    background: ui.btnBg,
  };

  // Shared / mixed values for selected nodes
  const nodeStrokeColor = sharedValue(selectedNodes, (n) =>
    n.resolvedStyle.strokeColor.toLowerCase(),
  );
  const nodeBgColor = sharedValue(selectedNodes, (n) =>
    n.resolvedStyle.backgroundColor.toLowerCase(),
  );
  const nodeFillStyle = sharedValue(selectedNodes, (n) => n.resolvedStyle.fillStyle);
  const nodeStrokeWidth = sharedValue(selectedNodes, (n) => n.resolvedStyle.strokeWidth);
  const nodeStrokeStyle = sharedValue(selectedNodes, (n) => n.resolvedStyle.strokeStyle);
  const nodeRoughness = sharedValue(selectedNodes, (n) => n.resolvedStyle.roughness);
  const nodeRoundness = sharedValue(selectedNodes, (n) => n.resolvedStyle.roundness);
  const nodeFontFamily = sharedValue(selectedNodes, (n) => n.resolvedStyle.fontFamily);
  const nodeFontSize = sharedValue(selectedNodes, (n) => n.resolvedStyle.fontSize);
  const nodeTextAlign = sharedValue(selectedNodes, (n) => n.resolvedStyle.textAlign);
  const nodeHasCustomTextColor = sharedValue(
    selectedNodes,
    (n) => n.resolvedStyle.hasCustomTextColor,
  );
  const nodeTextColor = sharedValue(selectedNodes, (n) =>
    n.resolvedStyle.textColor.toLowerCase(),
  );
  const nodeOpacity = sharedValue(selectedNodes, (n) => n.resolvedStyle.opacity);

  const isSingleNode = selectedNodes.length === 1;
  const singleNode = isSingleNode ? selectedNodes[0] : null;
  const canDeleteSelectedNodes = selectedNodes.some((n) => !n.isRoot);

  // Shared / mixed values for selected edges
  const edgeColor = sharedValue(selectedEdges, (e) =>
    e.resolvedStyle.color.toLowerCase(),
  );
  const edgeHasCustomColor = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.hasCustomColor,
  );
  const edgeStrokeWidth = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.strokeWidth,
  );
  const edgeStrokeStyle = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.strokeStyle,
  );
  const edgeRoughness = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.roughness,
  );
  const edgeRouting = sharedValue(selectedEdges, (e) => e.resolvedStyle.routing);
  const edgeStartArrow = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.startArrowhead,
  );
  const edgeEndArrow = sharedValue(
    selectedEdges,
    (e) => e.resolvedStyle.endArrowhead,
  );
  const edgeOpacity = sharedValue(selectedEdges, (e) => e.resolvedStyle.opacity);

  const headerTitle = (() => {
    if (!hasNodes && !hasEdges) return '样式面板';
    if (hasNodes && hasEdges) {
      return `已选 ${selectedNodes.length} 节点 · ${selectedEdges.length} 连线`;
    }
    if (hasNodes) {
      return selectedNodes.length === 1
        ? `样式 · ${selectedNodes[0].label}`
        : `已选 ${selectedNodes.length} 个节点`;
    }
    return selectedEdges.length === 1
      ? '箭头连线样式'
      : `已选 ${selectedEdges.length} 条连线`;
  })();

  return (
    <aside
      aria-label="节点与连线样式面板"
      data-testid="mindmap-style-panel"
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: 10,
        left: 10,
        bottom: 10,
        width: 236,
        background: ui.bg,
        border: `1px solid ${ui.border}`,
        borderRadius: 10,
        boxShadow: ui.shadow,
        backdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 15,
        overflow: 'hidden',
      }}
    >
      {/* Panel Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          borderBottom: `1px solid ${ui.border}`,
          flexShrink: 0,
          gap: 6,
        }}
      >
        <div
          style={{
            minWidth: 0,
            fontSize: 12,
            fontWeight: 600,
            color: ui.text,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={headerTitle}
        >
          {headerTitle}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="收起样式面板"
            style={{
              border: 'none',
              background: 'transparent',
              color: ui.muted,
              cursor: 'pointer',
              fontSize: 14,
              lineHeight: 1,
              padding: '2px 4px',
              borderRadius: 4,
              flexShrink: 0,
            }}
          >
            ×
          </button>
        )}
      </div>

      {/* Dual Pill Switcher when marquee captures BOTH nodes and edges */}
      {hasNodes && hasEdges && (
        <div
          style={{
            display: 'flex',
            gap: 5,
            padding: '7px 10px',
            borderBottom: `1px solid ${ui.border}`,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('nodes')}
            aria-pressed={effectiveTab === 'nodes'}
            style={{ ...iconBtnStyle(effectiveTab === 'nodes'), flex: 1, height: 26 }}
          >
            节点 ({selectedNodes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('edges')}
            aria-pressed={effectiveTab === 'edges'}
            style={{ ...iconBtnStyle(effectiveTab === 'edges'), flex: 1, height: 26 }}
          >
            连线 ({selectedEdges.length})
          </button>
        </div>
      )}

      {/* Scrollable Inspector Body */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '10px 10px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Empty Selection State */}
        {!hasNodes && !hasEdges && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              fontSize: 12,
              color: ui.muted,
              lineHeight: 1.5,
            }}
          >
            <div>
              点击任意节点或箭头连线，或在「框选」模式下拖拽矩形框选多个元素进行批量样式编辑。
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                onClick={onSelectAllNodes}
                style={{ ...iconBtnStyle(), width: '100%' }}
              >
                选中全部节点 (Ctrl+A)
              </button>
              <button
                type="button"
                onClick={onSelectAllEdges}
                disabled={totalEdgeCount === 0}
                style={{
                  ...iconBtnStyle(false, totalEdgeCount === 0),
                  width: '100%',
                }}
              >
                选中全部连线 ({totalEdgeCount})
              </button>
            </div>
          </div>
        )}

        {/* ================= NODE STYLE INSPECTOR ================= */}
        {hasNodes && effectiveTab === 'nodes' && (
          <>
            {/* 1. 描边 (Stroke) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>描边</span>
                <span style={{ fontFamily: 'monospace', fontSize: 10.5 }}>
                  {nodeStrokeColor ?? '混合'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {STROKE_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`描边颜色 ${c}`}
                    title={c}
                    onClick={() => onUpdateNodesStyle({ strokeColor: c })}
                    style={swatchStyle(c, nodeStrokeColor === c.toLowerCase())}
                  />
                ))}
                <div style={{ width: 1, height: 18, background: ui.border }} />
                <label style={colorInputWrapStyle} title="自定义描边颜色">
                  <input
                    type="color"
                    aria-label="自定义描边颜色"
                    value={toHexInputVal(nodeStrokeColor, '#1e1e1e')}
                    onChange={(e) =>
                      onUpdateNodesStyle({ strokeColor: e.target.value })
                    }
                    style={{
                      width: 18,
                      height: 18,
                      border: 'none',
                      padding: 0,
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </label>
              </div>
            </div>

            {/* 2. 背景 (Background) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>背景</span>
                <span style={{ fontFamily: 'monospace', fontSize: 10.5 }}>
                  {nodeBgColor === undefined
                    ? '混合'
                    : nodeBgColor === 'transparent'
                      ? '透明'
                      : nodeBgColor}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`背景颜色 ${c}`}
                    title={c === 'transparent' ? '透明背景' : c}
                    onClick={() => onUpdateNodesStyle({ backgroundColor: c })}
                    style={swatchStyle(c, nodeBgColor === c.toLowerCase())}
                  />
                ))}
                <label style={colorInputWrapStyle} title="自定义背景颜色">
                  <input
                    type="color"
                    aria-label="自定义背景颜色"
                    value={toHexInputVal(nodeBgColor, '#ffffff')}
                    onChange={(e) =>
                      onUpdateNodesStyle({ backgroundColor: e.target.value })
                    }
                    style={{
                      width: 18,
                      height: 18,
                      border: 'none',
                      padding: 0,
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </label>
              </div>
            </div>

            {/* 3. 填充 (Fill) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>填充</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'hachure', label: '斜线' },
                    { value: 'cross-hatch', label: '网格' },
                    { value: 'solid', label: '纯色' },
                  ] as Array<{ value: FillStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`填充样式：${item.label}`}
                    aria-pressed={nodeFillStyle === item.value}
                    onClick={() => onUpdateNodesStyle({ fillStyle: item.value })}
                    style={{
                      ...iconBtnStyle(nodeFillStyle === item.value),
                      flex: 1,
                    }}
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    >
                      <rect
                        x="2"
                        y="2"
                        width="12"
                        height="12"
                        rx="2"
                        fill={item.value === 'solid' ? 'currentColor' : 'none'}
                        fillOpacity={item.value === 'solid' ? 0.28 : 0}
                      />
                      {item.value === 'hachure' && (
                        <>
                          <path d="M4 12 L12 4" />
                          <path d="M2.5 8.5 L8.5 2.5" />
                          <path d="M7.5 13.5 L13.5 7.5" />
                        </>
                      )}
                      {item.value === 'cross-hatch' && (
                        <>
                          <path d="M3.5 12.5 L12.5 3.5" />
                          <path d="M3.5 3.5 L12.5 12.5" />
                        </>
                      )}
                    </svg>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. 描边宽度 (Stroke Width) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>描边宽度</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 1, label: '细', sw: 1.4 },
                    { value: 2, label: '粗', sw: 2.5 },
                    { value: 4, label: '特粗', sw: 4 },
                  ] as Array<{ value: StrokeWidth; label: string; sw: number }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`描边宽度：${item.label}`}
                    aria-pressed={nodeStrokeWidth === item.value}
                    onClick={() =>
                      onUpdateNodesStyle({ strokeWidth: item.value })
                    }
                    style={{
                      ...iconBtnStyle(nodeStrokeWidth === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="18" height="12" viewBox="0 0 18 12">
                      <line
                        x1="2"
                        y1="6"
                        x2="16"
                        y2="6"
                        stroke="currentColor"
                        strokeWidth={item.sw}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* 5. 边框样式 (Stroke Style) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>边框样式</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'solid', label: '实线', dash: undefined },
                    { value: 'dashed', label: '虚线', dash: '4 3' },
                    { value: 'dotted', label: '点线', dash: '1.5 3' },
                  ] as Array<{ value: StrokeStyle; label: string; dash?: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`边框样式：${item.label}`}
                    aria-pressed={nodeStrokeStyle === item.value}
                    onClick={() =>
                      onUpdateNodesStyle({ strokeStyle: item.value })
                    }
                    style={{
                      ...iconBtnStyle(nodeStrokeStyle === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="20" height="12" viewBox="0 0 20 12">
                      <line
                        x1="2"
                        y1="6"
                        x2="18"
                        y2="6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={item.dash}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* 6. 线条风格 (Sloppiness / Roughness) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>线条风格</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 0, label: '精致', d: 'M 2 7 L 18 7' },
                    { value: 1, label: '手绘', d: 'M 2 7 Q 7 4.5 10 7 T 18 7' },
                    { value: 2, label: '草图', d: 'M 2 8 Q 6 3 10 8 T 18 5.5' },
                  ] as Array<{ value: Roughness; label: string; d: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`线条风格：${item.label}`}
                    aria-pressed={nodeRoughness === item.value}
                    onClick={() => onUpdateNodesStyle({ roughness: item.value })}
                    style={{
                      ...iconBtnStyle(nodeRoughness === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="16" height="14" viewBox="0 0 20 14" fill="none">
                      <path
                        d={item.d}
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 7. 边角 (Roundness) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>边角</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'sharp', label: '直角', rx: 0 },
                    { value: 'round', label: '圆角', rx: 4 },
                  ] as Array<{ value: Roundness; label: string; rx: number }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`边角：${item.label}`}
                    aria-pressed={nodeRoundness === item.value}
                    onClick={() => onUpdateNodesStyle({ roundness: item.value })}
                    style={{
                      ...iconBtnStyle(nodeRoundness === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                      <rect
                        x="2.5"
                        y="2.5"
                        width="11"
                        height="11"
                        rx={item.rx}
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 8. 字体 (Font Family — authentic Excalifont + Xiaolai!) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>字体</span>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                {(
                  [
                    { value: 'normal', label: '常规' },
                    { value: 'hand-drawn', label: 'Excalifont' },
                    { value: 'code', label: '代码' },
                  ] as Array<{ value: FontFamilyKey; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={nodeFontFamily === item.value}
                    onClick={() =>
                      onUpdateNodesStyle({ fontFamily: item.value })
                    }
                    style={{
                      ...iconBtnStyle(nodeFontFamily === item.value),
                      flex: item.value === 'hand-drawn' ? 1.35 : 1,
                      padding: '0 4px',
                      fontFamily:
                        item.value === 'code'
                          ? 'monospace'
                          : item.value === 'hand-drawn'
                            ? "'Excalifont', 'Xiaolai', cursive"
                            : undefined,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 9. 字号 (Font Size) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>字号</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {FONT_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-pressed={nodeFontSize === sz}
                    onClick={() => onUpdateNodesStyle({ fontSize: sz })}
                    style={{ ...iconBtnStyle(nodeFontSize === sz), flex: 1 }}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* 10. 文本对齐 (Text Align) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>文本对齐</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'left', label: '左对齐' },
                    { value: 'center', label: '居中' },
                    { value: 'right', label: '右对齐' },
                  ] as Array<{ value: TextAlign; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={item.label}
                    aria-label={`文本${item.label}`}
                    aria-pressed={nodeTextAlign === item.value}
                    onClick={() => onUpdateNodesStyle({ textAlign: item.value })}
                    style={{
                      ...iconBtnStyle(nodeTextAlign === item.value),
                      flex: 1,
                    }}
                  >
                    <svg
                      width="16"
                      height="14"
                      viewBox="0 0 16 14"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    >
                      {item.value === 'left' && (
                        <>
                          <line x1="2" y1="3" x2="14" y2="3" />
                          <line x1="2" y1="7" x2="10" y2="7" />
                          <line x1="2" y1="11" x2="13" y2="11" />
                        </>
                      )}
                      {item.value === 'center' && (
                        <>
                          <line x1="2" y1="3" x2="14" y2="3" />
                          <line x1="4" y1="7" x2="12" y2="7" />
                          <line x1="3" y1="11" x2="13" y2="11" />
                        </>
                      )}
                      {item.value === 'right' && (
                        <>
                          <line x1="2" y1="3" x2="14" y2="3" />
                          <line x1="6" y1="7" x2="14" y2="7" />
                          <line x1="3" y1="11" x2="14" y2="11" />
                        </>
                      )}
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* 11. 文字颜色 (Text Color) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>文字颜色</span>
                <button
                  type="button"
                  onClick={() => onUpdateNodesStyle({ textColor: undefined })}
                  style={{
                    fontSize: 10.5,
                    padding: '1px 6px',
                    borderRadius: 4,
                    border: `1px solid ${nodeHasCustomTextColor === false ? ui.activeBorder : ui.btnBorder}`,
                    background:
                      nodeHasCustomTextColor === false
                        ? ui.activeBg
                        : 'transparent',
                    color:
                      nodeHasCustomTextColor === false
                        ? ui.activeText
                        : ui.muted,
                    cursor: 'pointer',
                  }}
                >
                  跟随描边
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {TEXT_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`文字颜色 ${c}`}
                    title={c}
                    onClick={() => onUpdateNodesStyle({ textColor: c })}
                    style={swatchStyle(
                      c,
                      nodeHasCustomTextColor === true &&
                        nodeTextColor === c.toLowerCase(),
                    )}
                  />
                ))}
                <label style={colorInputWrapStyle} title="自定义文字颜色">
                  <input
                    type="color"
                    aria-label="自定义文字颜色"
                    value={toHexInputVal(nodeTextColor, '#1e1e1e')}
                    onChange={(e) =>
                      onUpdateNodesStyle({ textColor: e.target.value })
                    }
                    style={{
                      width: 18,
                      height: 18,
                      border: 'none',
                      padding: 0,
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </label>
              </div>
            </div>

            {/* 12. 不透明度 (Opacity) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>不透明度</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {nodeOpacity !== undefined ? `${nodeOpacity}%` : '混合'}
                </span>
              </div>
              <input
                type="range"
                aria-label="节点不透明度"
                min={0}
                max={100}
                step={5}
                value={nodeOpacity ?? 100}
                onChange={(e) =>
                  onUpdateNodesStyle({ opacity: Number(e.target.value) })
                }
                style={{
                  width: '100%',
                  cursor: 'pointer',
                  accentColor: ui.activeBorder,
                }}
              />
            </div>

            {/* 13. 节点操作 (Actions) */}
            <div style={{ borderTop: `1px solid ${ui.border}`, paddingTop: 10 }}>
              <div style={sectionLabelStyle}>
                <span>操作</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  onClick={onCopyNodeStyle}
                  disabled={!isSingleNode}
                  title="复制节点样式 (Alt+C)"
                  style={iconBtnStyle(false, !isSingleNode)}
                >
                  复制样式
                </button>
                <button
                  type="button"
                  onClick={onPasteNodeStyle}
                  disabled={!hasCopiedNodeStyle}
                  title="粘贴样式到选中节点 (Alt+V)"
                  style={iconBtnStyle(false, !hasCopiedNodeStyle)}
                >
                  粘贴样式
                </button>
                <button
                  type="button"
                  onClick={onApplyToDescendants}
                  disabled={!isSingleNode}
                  title="将当前节点样式应用到所有后代节点"
                  style={iconBtnStyle(false, !isSingleNode)}
                >
                  应用到子树
                </button>
                <button
                  type="button"
                  onClick={onApplyToSiblings}
                  disabled={!singleNode || singleNode.isRoot}
                  title="将当前节点样式应用到同级兄弟节点"
                  style={iconBtnStyle(false, !singleNode || singleNode.isRoot)}
                >
                  应用到同级
                </button>
                <button
                  type="button"
                  onClick={onDuplicateNode}
                  disabled={!singleNode || singleNode.isRoot}
                  title="复制节点及其子树作为同级"
                  style={iconBtnStyle(false, !singleNode || singleNode.isRoot)}
                >
                  复制节点
                </button>
                <button
                  type="button"
                  onClick={onResetNodesStyle}
                  title="恢复默认节点样式"
                  style={iconBtnStyle()}
                >
                  重置样式
                </button>
                <button
                  type="button"
                  onClick={onSelectAllEdges}
                  disabled={totalEdgeCount === 0}
                  title="快速选中全部箭头连线以批量修改"
                  style={{
                    ...iconBtnStyle(false, totalEdgeCount === 0),
                    gridColumn: '1 / -1',
                  }}
                >
                  选中全部连线 ({totalEdgeCount})
                </button>
                <button
                  type="button"
                  onClick={onDeleteNodes}
                  disabled={!canDeleteSelectedNodes}
                  title="删除选中节点 (Delete)"
                  style={{
                    ...iconBtnStyle(false, !canDeleteSelectedNodes, true),
                    gridColumn: '1 / -1',
                  }}
                >
                  {selectedNodes.length > 1
                    ? `删除所选 (${selectedNodes.filter((n) => !n.isRoot).length})`
                    : '删除节点'}
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= EDGE / ARROW STYLE INSPECTOR ================= */}
        {hasEdges && effectiveTab === 'edges' && (
          <>
            {/* 1. 连线颜色 */}
            <div>
              <div style={sectionLabelStyle}>
                <span>连线颜色</span>
                <button
                  type="button"
                  onClick={() => onUpdateEdgesStyle({ color: undefined })}
                  style={{
                    fontSize: 10.5,
                    padding: '1px 6px',
                    borderRadius: 4,
                    border: `1px solid ${edgeHasCustomColor === false ? ui.activeBorder : ui.btnBorder}`,
                    background:
                      edgeHasCustomColor === false
                        ? ui.activeBg
                        : 'transparent',
                    color:
                      edgeHasCustomColor === false ? ui.activeText : ui.muted,
                    cursor: 'pointer',
                  }}
                >
                  默认色
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {EDGE_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`连线颜色 ${c}`}
                    title={c}
                    onClick={() => onUpdateEdgesStyle({ color: c })}
                    style={swatchStyle(
                      c,
                      edgeColor === c.toLowerCase() &&
                        (edgeHasCustomColor === true ||
                          c === DEFAULT_EDGE_STYLE.color),
                    )}
                  />
                ))}
                <label style={colorInputWrapStyle} title="自定义连线颜色">
                  <input
                    type="color"
                    aria-label="自定义连线颜色"
                    value={toHexInputVal(edgeColor, DEFAULT_EDGE_STYLE.color)}
                    onChange={(e) =>
                      onUpdateEdgesStyle({ color: e.target.value })
                    }
                    style={{
                      width: 18,
                      height: 18,
                      border: 'none',
                      padding: 0,
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </label>
              </div>
            </div>

            {/* 2. 描边宽度 */}
            <div>
              <div style={sectionLabelStyle}>
                <span>描边宽度</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 1, label: '细', sw: 1.4 },
                    { value: 2, label: '粗', sw: 2.5 },
                    { value: 4, label: '特粗', sw: 4 },
                  ] as Array<{ value: StrokeWidth; label: string; sw: number }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`连线宽度：${item.label}`}
                    aria-pressed={edgeStrokeWidth === item.value}
                    onClick={() =>
                      onUpdateEdgesStyle({ strokeWidth: item.value })
                    }
                    style={{
                      ...iconBtnStyle(edgeStrokeWidth === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="18" height="12" viewBox="0 0 18 12">
                      <line
                        x1="2"
                        y1="6"
                        x2="16"
                        y2="6"
                        stroke="currentColor"
                        strokeWidth={item.sw}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. 边框样式 */}
            <div>
              <div style={sectionLabelStyle}>
                <span>线条样式</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'solid', label: '实线', dash: undefined },
                    { value: 'dashed', label: '虚线', dash: '4 3' },
                    { value: 'dotted', label: '点线', dash: '1.5 3' },
                  ] as Array<{ value: StrokeStyle; label: string; dash?: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    title={`线条样式：${item.label}`}
                    aria-pressed={edgeStrokeStyle === item.value}
                    onClick={() =>
                      onUpdateEdgesStyle({ strokeStyle: item.value })
                    }
                    style={{
                      ...iconBtnStyle(edgeStrokeStyle === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="20" height="12" viewBox="0 0 20 12">
                      <line
                        x1="2"
                        y1="6"
                        x2="18"
                        y2="6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={item.dash}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. 线条风格 (Roughness) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>线条风格</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 0, label: '精致', d: 'M 2 7 L 18 7' },
                    { value: 1, label: '手绘', d: 'M 2 7 Q 7 4.5 10 7 T 18 7' },
                    { value: 2, label: '草图', d: 'M 2 8 Q 6 3 10 8 T 18 5.5' },
                  ] as Array<{ value: Roughness; label: string; d: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={edgeRoughness === item.value}
                    onClick={() => onUpdateEdgesStyle({ roughness: item.value })}
                    style={{
                      ...iconBtnStyle(edgeRoughness === item.value),
                      flex: 1,
                    }}
                  >
                    <svg width="16" height="14" viewBox="0 0 20 14" fill="none">
                      <path
                        d={item.d}
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 5. 连线类型 (Routing) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>连线类型</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { value: 'elbow', label: '折线' },
                    { value: 'sharp', label: '直角' },
                    { value: 'curved', label: '曲线' },
                  ] as Array<{ value: EdgeRouting; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={edgeRouting === item.value}
                    onClick={() => onUpdateEdgesStyle({ routing: item.value })}
                    style={{
                      ...iconBtnStyle(edgeRouting === item.value),
                      flex: 1,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 6. 起点箭头 (Start Arrowhead) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>起点箭头</span>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                {(
                  [
                    { value: 'none', label: '无' },
                    { value: 'arrow', label: '箭头' },
                    { value: 'triangle', label: '实心' },
                    { value: 'dot', label: '圆点' },
                  ] as Array<{ value: ArrowheadStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-label={`起点箭头 ${item.label}`}
                    aria-pressed={edgeStartArrow === item.value}
                    onClick={() =>
                      onUpdateEdgesStyle({ startArrowhead: item.value })
                    }
                    style={{
                      ...iconBtnStyle(edgeStartArrow === item.value),
                      flex: 1,
                      padding: '0 4px',
                      fontSize: 11,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 7. 终点箭头 (End Arrowhead) */}
            <div>
              <div style={sectionLabelStyle}>
                <span>终点箭头</span>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                {(
                  [
                    { value: 'arrow', label: '箭头' },
                    { value: 'triangle', label: '实心' },
                    { value: 'dot', label: '圆点' },
                    { value: 'none', label: '无' },
                  ] as Array<{ value: ArrowheadStyle; label: string }>
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-label={`终点箭头 ${item.label}`}
                    aria-pressed={edgeEndArrow === item.value}
                    onClick={() =>
                      onUpdateEdgesStyle({ endArrowhead: item.value })
                    }
                    style={{
                      ...iconBtnStyle(edgeEndArrow === item.value),
                      flex: 1,
                      padding: '0 4px',
                      fontSize: 11,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 8. 连线不透明度 */}
            <div>
              <div style={sectionLabelStyle}>
                <span>不透明度</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {edgeOpacity !== undefined ? `${edgeOpacity}%` : '混合'}
                </span>
              </div>
              <input
                type="range"
                aria-label="连线不透明度"
                min={0}
                max={100}
                step={5}
                value={edgeOpacity ?? 100}
                onChange={(e) =>
                  onUpdateEdgesStyle({ opacity: Number(e.target.value) })
                }
                style={{
                  width: '100%',
                  cursor: 'pointer',
                  accentColor: ui.activeBorder,
                }}
              />
            </div>

            {/* 9. 连线操作 */}
            <div style={{ borderTop: `1px solid ${ui.border}`, paddingTop: 10 }}>
              <div style={sectionLabelStyle}>
                <span>连线操作</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  onClick={onCopyEdgeStyle}
                  disabled={selectedEdges.length !== 1}
                  title="复制连线样式"
                  style={iconBtnStyle(false, selectedEdges.length !== 1)}
                >
                  复制连线样式
                </button>
                <button
                  type="button"
                  onClick={onPasteEdgeStyle}
                  disabled={!hasCopiedEdgeStyle}
                  title="粘贴连线样式到所选连线"
                  style={iconBtnStyle(false, !hasCopiedEdgeStyle)}
                >
                  粘贴连线样式
                </button>
                <button
                  type="button"
                  onClick={onApplyEdgeStyleToAll}
                  disabled={selectedEdges.length !== 1}
                  title="将当前连线样式应用到全图所有连线"
                  style={{
                    ...iconBtnStyle(false, selectedEdges.length !== 1),
                    gridColumn: '1 / -1',
                  }}
                >
                  应用到全部连线
                </button>
                <button
                  type="button"
                  onClick={onSelectAllEdges}
                  disabled={totalEdgeCount === 0}
                  style={iconBtnStyle(false, totalEdgeCount === 0)}
                >
                  选中全部连线
                </button>
                <button
                  type="button"
                  onClick={onResetEdgesStyle}
                  title="重置所选连线为默认样式"
                  style={iconBtnStyle()}
                >
                  重置连线样式
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { computeTreeLayout, LAYOUT_METRICS } from '../layout';
import { createDefaultTree, createSampleOrgTree } from '../sample-data';
import { renderTreeToSvg } from '../svg-codec';
import {
  addChildNode,
  addSiblingNode,
  cloneDiagramData,
  countNodes,
  deleteNode,
  findNode,
  updateNodeLabel,
  updateNodeLayout,
} from '../tree-ops';
import type {
  BranchLayout,
  LayoutNode,
  MindmapEditorHandle,
  MindmapEditorProps,
  TreeDiagramData,
} from '../types';

const MAX_HISTORY = 50;
const MIN_SCALE = 0.25;
const MAX_SCALE = 2.5;
const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";

interface Viewport {
  x: number;
  y: number;
  scale: number;
}

interface ThemeColors {
  canvasBg: string;
  dotColor: string;
  toolbarBg: string;
  toolbarBorder: string;
  text: string;
  mutedText: string;
  buttonBg: string;
  buttonHoverBg: string;
  buttonBorder: string;
  activeBg: string;
  activeText: string;
  activeBorder: string;
  dangerText: string;
  nodeFill: string;
  nodeStroke: string;
  nodeHoverFill: string;
  edgeStroke: string;
  selectedStroke: string;
  selectedGlow: string;
  statusBg: string;
  inputBg: string;
}

const LIGHT_THEME: ThemeColors = {
  canvasBg: '#f8fafc',
  dotColor: '#cbd5e1',
  toolbarBg: '#ffffff',
  toolbarBorder: '#e2e8f0',
  text: '#1f2328',
  mutedText: '#64748b',
  buttonBg: '#ffffff',
  buttonHoverBg: '#f1f5f9',
  buttonBorder: '#d8dee4',
  activeBg: '#eff6ff',
  activeText: '#1d4ed8',
  activeBorder: '#93c5fd',
  dangerText: '#dc2626',
  nodeFill: '#ffffff',
  nodeStroke: '#1f2328',
  nodeHoverFill: '#f8fafc',
  edgeStroke: '#24292f',
  selectedStroke: '#2563eb',
  selectedGlow: 'rgba(37, 99, 235, 0.2)',
  statusBg: '#ffffff',
  inputBg: '#ffffff',
};

const DARK_THEME: ThemeColors = {
  canvasBg: '#0d1117',
  dotColor: '#30363d',
  toolbarBg: '#161b22',
  toolbarBorder: '#30363d',
  text: '#f0f6fc',
  mutedText: '#8b949e',
  buttonBg: '#21262d',
  buttonHoverBg: '#30363d',
  buttonBorder: '#30363d',
  activeBg: '#1f3354',
  activeText: '#79c0ff',
  activeBorder: '#388bfd',
  dangerText: '#f85149',
  nodeFill: '#161b22',
  nodeStroke: '#c9d1d9',
  nodeHoverFill: '#1f242c',
  edgeStroke: '#9da7b3',
  selectedStroke: '#58a6ff',
  selectedGlow: 'rgba(88, 166, 255, 0.25)',
  statusBg: '#161b22',
  inputBg: '#0d1117',
};

const LAYOUT_OPTIONS: Array<{
  value: BranchLayout;
  label: string;
  title: string;
}> = [
  {
    value: 'horizontal',
    label: '水平展开',
    title: '子节点在下方水平排列（组织架构图）',
  },
  {
    value: 'vertical',
    label: '垂直列表',
    title: '子节点从左侧竖线向下缩进排列',
  },
  {
    value: 'inline',
    label: '横向链式',
    title: '子节点向右水平延展（A → B → C）',
  },
];

function clampScale(scale: number): number {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(scale * 100) / 100));
}

export const TreeEditorCanvas = forwardRef<
  MindmapEditorHandle,
  MindmapEditorProps
>(function TreeEditorCanvas(
  {
    initialData,
    theme = 'light',
    onChange,
    readOnly = false,
    className,
    style,
  },
  ref,
) {
  const colors = theme === 'dark' ? DARK_THEME : LIGHT_THEME;
  const markerUid = useId().replace(/:/g, '');
  const arrowMarkerId = `mm-arrow-${markerUid}`;
  const dotPatternId = `mm-dots-${markerUid}`;

  const [data, setDataState] = useState<TreeDiagramData>(() =>
    initialData ? cloneDiagramData(initialData) : createDefaultTree(),
  );
  const [past, setPast] = useState<TreeDiagramData[]>([]);
  const [future, setFuture] = useState<TreeDiagramData[]>([]);
  const [selectedId, setSelectedId] = useState<string>(() => data.root.id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
  const [isPanning, setIsPanning] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasAreaRef = useRef<HTMLDivElement | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);
  const composingRef = useRef(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const lastInitialDataRef = useRef<TreeDiagramData | null | undefined>(
    initialData,
  );
  const dataRef = useRef(data);
  dataRef.current = data;
  const pastRef = useRef(past);
  pastRef.current = past;
  const futureRef = useRef(future);
  futureRef.current = future;
  const editingStateRef = useRef<{ id: string | null; draft: string }>({
    id: editingId,
    draft: editDraft,
  });
  editingStateRef.current = { id: editingId, draft: editDraft };

  const layoutResult = useMemo(() => computeTreeLayout(data), [data]);
  const layoutRef = useRef(layoutResult);
  layoutRef.current = layoutResult;

  const nodeMap = useMemo(() => {
    const map = new Map<string, LayoutNode>();
    for (const node of layoutResult.nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [layoutResult.nodes]);

  const selectedTreeNode = useMemo(
    () => findNode(data.root, selectedId) ?? data.root,
    [data.root, selectedId],
  );
  const selectedLayout: BranchLayout = selectedTreeNode.layout ?? 'horizontal';
  const isRootSelected = selectedTreeNode.id === data.root.id;
  const totalNodes = useMemo(() => countNodes(data.root), [data.root]);

  const fitToView = useCallback(() => {
    const area = canvasAreaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const { width, height } = layoutRef.current;
    const pad = 24;
    const availW = Math.max(100, rect.width - pad * 2);
    const availH = Math.max(100, rect.height - pad * 2);
    const scale = clampScale(Math.min(1, availW / width, availH / height));
    const x = Math.round((rect.width - width * scale) / 2);
    const y = Math.round((rect.height - height * scale) / 2);
    setViewport({ x, y, scale });
  }, []);

  // Sync external initialData prop changes (e.g. async blob load in Docmost modal).
  useEffect(() => {
    if (initialData !== lastInitialDataRef.current) {
      lastInitialDataRef.current = initialData;
      const next = initialData
        ? cloneDiagramData(initialData)
        : createDefaultTree();
      setDataState(next);
      setPast([]);
      setFuture([]);
      setSelectedId(next.root.id);
      setEditingId(null);
      requestAnimationFrame(() => fitToView());
    }
  }, [initialData, fitToView]);

  // Fit on initial mount once container has non-zero dimensions.
  const hasInitialFitRef = useRef(false);
  useEffect(() => {
    const area = canvasAreaRef.current;
    if (!area) return;
    const attemptFit = () => {
      if (hasInitialFitRef.current) return;
      const rect = area.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hasInitialFitRef.current = true;
        fitToView();
      }
    };
    attemptFit();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(attemptFit);
      observer.observe(area);
      return () => observer.disconnect();
    }
    return undefined;
  }, [fitToView]);

  // Auto-focus inline editor input when opening edit mode.
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const applyMutation = useCallback(
    (nextData: TreeDiagramData, nextSelectedId?: string) => {
      const prevData = dataRef.current;
      const nextPast = [...pastRef.current, prevData];
      const trimmedPast =
        nextPast.length > MAX_HISTORY
          ? nextPast.slice(nextPast.length - MAX_HISTORY)
          : nextPast;
      pastRef.current = trimmedPast;
      futureRef.current = [];
      dataRef.current = nextData;
      setPast(trimmedPast);
      setFuture([]);
      setDataState(nextData);
      if (nextSelectedId !== undefined) {
        setSelectedId(nextSelectedId);
      }
      onChange?.();
    },
    [onChange],
  );

  const commitInlineEdit = useCallback(
    (refocusCanvas = true) => {
      const { id, draft } = editingStateRef.current;
      if (!id) return;
      editingStateRef.current = { id: null, draft: '' };
      setEditingId(null);
      const currentNode = findNode(dataRef.current.root, id);
      const trimmed = draft.trim();
      const nextLabel = trimmed.length > 0 ? trimmed : currentNode?.label ?? '节点';
      if (currentNode && currentNode.label !== nextLabel) {
        const nextRoot = updateNodeLabel(dataRef.current.root, id, nextLabel);
        applyMutation({ version: 1, root: nextRoot }, id);
      }
      if (refocusCanvas) {
        requestAnimationFrame(() => containerRef.current?.focus());
      }
    },
    [applyMutation],
  );

  const cancelInlineEdit = useCallback(() => {
    editingStateRef.current = { id: null, draft: '' };
    setEditingId(null);
    requestAnimationFrame(() => containerRef.current?.focus());
  }, []);

  const startInlineEdit = useCallback(
    (nodeId: string, overrideDraft?: string) => {
      if (readOnly) return;
      const node = findNode(dataRef.current.root, nodeId);
      if (!node) return;
      setSelectedId(nodeId);
      setEditDraft(overrideDraft ?? node.label);
      setEditingId(nodeId);
    },
    [readOnly],
  );

  const handleAddChild = useCallback(() => {
    if (readOnly) return;
    if (editingStateRef.current.id) {
      commitInlineEdit(false);
    }
    const targetId =
      findNode(dataRef.current.root, selectedId)?.id ?? dataRef.current.root.id;
    const { root: nextRoot, newNodeId } = addChildNode(
      dataRef.current.root,
      targetId,
      '新节点',
    );
    applyMutation({ version: 1, root: nextRoot }, newNodeId);
    setEditDraft('新节点');
    setEditingId(newNodeId);
  }, [readOnly, selectedId, applyMutation, commitInlineEdit]);

  const handleAddSibling = useCallback(() => {
    if (readOnly) return;
    if (editingStateRef.current.id) {
      commitInlineEdit(false);
    }
    const targetId =
      findNode(dataRef.current.root, selectedId)?.id ?? dataRef.current.root.id;
    if (targetId === dataRef.current.root.id) {
      // On root, fall back to adding a child so Enter always feels responsive.
      const { root: nextRoot, newNodeId } = addChildNode(
        dataRef.current.root,
        targetId,
        '新节点',
      );
      applyMutation({ version: 1, root: nextRoot }, newNodeId);
      setEditDraft('新节点');
      setEditingId(newNodeId);
      return;
    }
    const result = addSiblingNode(dataRef.current.root, targetId, '新节点');
    if (!result) return;
    applyMutation({ version: 1, root: result.root }, result.newNodeId);
    setEditDraft('新节点');
    setEditingId(result.newNodeId);
  }, [readOnly, selectedId, applyMutation, commitInlineEdit]);

  const handleDeleteSelected = useCallback(() => {
    if (readOnly) return;
    if (editingStateRef.current.id) return;
    const result = deleteNode(dataRef.current.root, selectedId);
    if (!result) return;
    applyMutation({ version: 1, root: result.root }, result.nextSelectedId);
  }, [readOnly, selectedId, applyMutation]);

  const handleChangeLayout = useCallback(
    (layout: BranchLayout) => {
      if (readOnly) return;
      const target = findNode(dataRef.current.root, selectedId);
      if (!target || (target.layout ?? 'horizontal') === layout) return;
      const nextRoot = updateNodeLayout(dataRef.current.root, target.id, layout);
      applyMutation({ version: 1, root: nextRoot }, target.id);
    },
    [readOnly, selectedId, applyMutation],
  );

  const handleUndo = useCallback(() => {
    if (readOnly) return;
    const prevPast = pastRef.current;
    if (prevPast.length === 0) return;
    const previous = prevPast[prevPast.length - 1];
    const current = dataRef.current;
    const nextPast = prevPast.slice(0, -1);
    const nextFuture = [current, ...futureRef.current];
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    dataRef.current = previous;
    editingStateRef.current = { id: null, draft: '' };
    setPast(nextPast);
    setFuture(nextFuture);
    setDataState(previous);
    setEditingId(null);
    if (!findNode(previous.root, selectedId)) {
      setSelectedId(previous.root.id);
    }
    onChange?.();
  }, [readOnly, selectedId, onChange]);

  const handleRedo = useCallback(() => {
    if (readOnly) return;
    const prevFuture = futureRef.current;
    if (prevFuture.length === 0) return;
    const [next, ...rest] = prevFuture;
    const current = dataRef.current;
    const nextPast = [...pastRef.current, current];
    pastRef.current = nextPast;
    futureRef.current = rest;
    dataRef.current = next;
    editingStateRef.current = { id: null, draft: '' };
    setFuture(rest);
    setPast(nextPast);
    setDataState(next);
    setEditingId(null);
    if (!findNode(next.root, selectedId)) {
      setSelectedId(next.root.id);
    }
    onChange?.();
  }, [readOnly, selectedId, onChange]);

  const handleLoadSample = useCallback(() => {
    if (readOnly) return;
    const sample = createSampleOrgTree();
    setEditingId(null);
    applyMutation(sample, sample.root.id);
    requestAnimationFrame(() => fitToView());
  }, [readOnly, applyMutation, fitToView]);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const area = canvasAreaRef.current;
    setViewport((prev) => {
      const nextScale = clampScale(prev.scale * factor);
      if (nextScale === prev.scale || !area) return prev;
      const rect = area.getBoundingClientRect();
      const pivotX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const pivotY = clientY !== undefined ? clientY - rect.top : rect.height / 2;
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: Math.round(pivotX - (pivotX - prev.x) * ratio),
        y: Math.round(pivotY - (pivotY - prev.y) * ratio),
      };
    });
  }, []);

  // Expose imperative handle for Docmost modal & playground.
  useImperativeHandle(
    ref,
    () => ({
      exportSvg: async () => {
        let current = dataRef.current;
        const { id, draft } = editingStateRef.current;
        if (id && draft.trim().length > 0) {
          current = {
            version: 1,
            root: updateNodeLabel(current.root, id, draft.trim()),
          };
        }
        return renderTreeToSvg(current, { theme: 'light' });
      },
      getData: () => cloneDiagramData(dataRef.current),
      setData: (nextData: TreeDiagramData) => {
        const cloned = cloneDiagramData(nextData);
        editingStateRef.current = { id: null, draft: '' };
        pastRef.current = [];
        futureRef.current = [];
        dataRef.current = cloned;
        setEditingId(null);
        setPast([]);
        setFuture([]);
        setDataState(cloned);
        setSelectedId(cloned.root.id);
        requestAnimationFrame(() => fitToView());
      },
      fitToView,
    }),
    [fitToView],
  );

  // Canvas keyboard shortcuts.
  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (readOnly) return;
      if (editingId) return; // Inline input handles its own keys.
      if (e.nativeEvent.isComposing) return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        handleAddChild();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddSibling();
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        startInlineEdit(selectedId);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
      if (e.altKey && e.key === '1') {
        e.preventDefault();
        handleChangeLayout('horizontal');
      } else if (e.altKey && e.key === '2') {
        e.preventDefault();
        handleChangeLayout('vertical');
      } else if (e.altKey && e.key === '3') {
        e.preventDefault();
        handleChangeLayout('inline');
      }
    },
    [
      readOnly,
      editingId,
      selectedId,
      handleUndo,
      handleRedo,
      handleAddChild,
      handleAddSibling,
      startInlineEdit,
      handleDeleteSelected,
      handleChangeLayout,
    ],
  );

  // Panning handlers.
  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.button !== 1) return;
      // Ignore clicks originating from a node or inline input.
      const target = e.target as HTMLElement | SVGElement | null;
      if (target?.closest('[data-mm-node="1"]') || target?.tagName === 'INPUT') {
        return;
      }
      if (editingId) {
        commitInlineEdit(true);
      }
      containerRef.current?.focus();
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        originX: viewport.x,
        originY: viewport.y,
      };
      setIsPanning(true);
    },
    [editingId, commitInlineEdit, viewport.x, viewport.y],
  );

  useEffect(() => {
    if (!isPanning) return;
    const handleMove = (e: MouseEvent) => {
      const start = panStartRef.current;
      if (!start) return;
      setViewport((prev) => ({
        ...prev,
        x: Math.round(start.originX + (e.clientX - start.clientX)),
        y: Math.round(start.originY + (e.clientY - start.clientY)),
      }));
    };
    const handleUp = () => {
      panStartRef.current = null;
      setIsPanning(false);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [isPanning]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      zoomAt(factor, e.clientX, e.clientY);
    },
    [zoomAt],
  );

  const editingNode = editingId ? nodeMap.get(editingId) ?? null : null;

  const btnStyle = (
    active = false,
    disabled = false,
    danger = false,
  ): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 28,
    padding: '0 9px',
    fontSize: 12,
    fontWeight: active ? 600 : 500,
    fontFamily: FONT_FAMILY,
    borderRadius: 6,
    border: `1px solid ${active ? colors.activeBorder : colors.buttonBorder}`,
    background: active ? colors.activeBg : colors.buttonBg,
    color: disabled
      ? colors.mutedText
      : active
        ? colors.activeText
        : danger
          ? colors.dangerText
          : colors.text,
    opacity: disabled ? 0.48 : 1,
    cursor: disabled ? 'not-allowed' : 'pointer',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    transition: 'background 120ms ease, border-color 120ms ease',
  });

  const dividerStyle: React.CSSProperties = {
    width: 1,
    height: 18,
    background: colors.toolbarBorder,
    margin: '0 2px',
    flexShrink: 0,
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      className={className}
      data-testid="mindmap-editor-canvas"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 360,
        background: colors.canvasBg,
        color: colors.text,
        fontFamily: FONT_FAMILY,
        outline: 'none',
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Top Editor Toolbar */}
      <div
        role="toolbar"
        aria-label="树状图工具栏"
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          padding: '8px 12px',
          background: colors.toolbarBg,
          borderBottom: `1px solid ${colors.toolbarBorder}`,
          zIndex: 2,
          flexShrink: 0,
        }}
      >
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={handleAddChild}
              title="添加子节点 (Tab)"
              style={btnStyle()}
            >
              + 子节点
            </button>
            <button
              type="button"
              onClick={handleAddSibling}
              title={
                isRootSelected
                  ? '为根节点添加子节点 (Enter)'
                  : '添加同级节点 (Enter)'
              }
              style={btnStyle()}
            >
              + 同级
            </button>
            <button
              type="button"
              onClick={() => startInlineEdit(selectedId)}
              title="编辑选中节点文字 (F2 / 双击)"
              style={btnStyle()}
            >
              编辑
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={isRootSelected}
              title="删除选中节点 (Delete)"
              style={btnStyle(false, isRootSelected, true)}
            >
              删除
            </button>

            <div style={dividerStyle} />

            {/* Branch Layout Switcher */}
            <span
              style={{
                fontSize: 12,
                color: colors.mutedText,
                marginRight: 2,
                userSelect: 'none',
              }}
            >
              子分支:
            </span>
            {LAYOUT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleChangeLayout(opt.value)}
                title={opt.title}
                aria-pressed={selectedLayout === opt.value}
                style={btnStyle(selectedLayout === opt.value)}
              >
                {opt.label}
              </button>
            ))}

            <div style={dividerStyle} />

            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              title="撤销 (Ctrl+Z)"
              style={btnStyle(false, past.length === 0)}
            >
              撤销
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title="重做 (Ctrl+Y / Ctrl+Shift+Z)"
              style={btnStyle(false, future.length === 0)}
            >
              重做
            </button>

            <div style={dividerStyle} />

            <button
              type="button"
              onClick={handleLoadSample}
              title="加载示例组织架构树（展示全部三种布局）"
              style={btnStyle()}
            >
              示例树
            </button>
          </>
        )}

        {/* Right-aligned Zoom Controls */}
        <div
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <button
            type="button"
            onClick={() => zoomAt(1 / 1.15)}
            title="缩小"
            style={btnStyle()}
          >
            −
          </button>
          <span
            style={{
              minWidth: 42,
              textAlign: 'center',
              fontSize: 12,
              color: colors.mutedText,
              fontVariantNumeric: 'tabular-nums',
              userSelect: 'none',
            }}
          >
            {Math.round(viewport.scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomAt(1.15)}
            title="放大"
            style={btnStyle()}
          >
            +
          </button>
          <button
            type="button"
            onClick={fitToView}
            title="适应画布"
            style={btnStyle()}
          >
            适应画布
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas Area */}
      <div
        ref={canvasAreaRef}
        onMouseDown={handleCanvasMouseDown}
        onWheel={handleWheel}
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          cursor: isPanning ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
      >
        <svg
          width="100%"
          height="100%"
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          <defs>
            <pattern
              id={dotPatternId}
              width={20 * viewport.scale}
              height={20 * viewport.scale}
              patternUnits="userSpaceOnUse"
              x={viewport.x % (20 * viewport.scale)}
              y={viewport.y % (20 * viewport.scale)}
            >
              <circle
                cx={1.5}
                cy={1.5}
                r={1}
                fill={colors.dotColor}
                opacity={0.75}
              />
            </pattern>
            <marker
              id={arrowMarkerId}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path
                d="M 1 1.2 L 7 4 L 1 6.8"
                fill="none"
                stroke={colors.edgeStroke}
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </marker>
          </defs>

          {/* Subtle dot grid background */}
          <rect width="100%" height="100%" fill={`url(#${dotPatternId})`} />

          {/* Pan & Zoom Transformed Tree Group */}
          <g
            transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.scale})`}
          >
            {/* Connectors */}
            <g>
              {layoutResult.edges.map((edge) => (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={colors.edgeStroke}
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={`url(#${arrowMarkerId})`}
                />
              ))}
            </g>

            {/* Nodes */}
            <g>
              {layoutResult.nodes.map((node) => {
                const isSelected = node.id === selectedId;
                const isHovered = node.id === hoveredId;
                const isEditing = node.id === editingId;
                const cx = node.x + node.width / 2;
                const totalTextH =
                  node.lines.length * LAYOUT_METRICS.lineHeight;
                const firstLineY =
                  node.y +
                  (node.height - totalTextH) / 2 +
                  LAYOUT_METRICS.lineHeight * 0.74;

                return (
                  <g
                    key={node.id}
                    data-mm-node="1"
                    data-node-id={node.id}
                    style={{ cursor: readOnly ? 'default' : 'pointer' }}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() =>
                      setHoveredId((prev) => (prev === node.id ? null : prev))
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (editingId && editingId !== node.id) {
                        commitInlineEdit(false);
                      }
                      setSelectedId(node.id);
                      containerRef.current?.focus();
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startInlineEdit(node.id);
                    }}
                  >
                    {isSelected && (
                      <rect
                        x={node.x - 3}
                        y={node.y - 3}
                        width={node.width + 6}
                        height={node.height + 6}
                        rx={LAYOUT_METRICS.nodeRadius + 2.5}
                        ry={LAYOUT_METRICS.nodeRadius + 2.5}
                        fill="none"
                        stroke={colors.selectedGlow}
                        strokeWidth={4}
                      />
                    )}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.width}
                      height={node.height}
                      rx={LAYOUT_METRICS.nodeRadius}
                      ry={LAYOUT_METRICS.nodeRadius}
                      fill={isHovered ? colors.nodeHoverFill : colors.nodeFill}
                      stroke={
                        isSelected ? colors.selectedStroke : colors.nodeStroke
                      }
                      strokeWidth={isSelected ? 1.85 : 1.35}
                    />
                    {!isEditing && (
                      <text
                        x={cx}
                        y={firstLineY}
                        textAnchor="middle"
                        fontFamily={FONT_FAMILY}
                        fontSize={LAYOUT_METRICS.fontSize}
                        fontWeight={node.depth === 0 ? 500 : 400}
                        fill={colors.text}
                        style={{ pointerEvents: 'none', userSelect: 'none' }}
                      >
                        {node.lines.length === 1
                          ? node.lines[0]
                          : node.lines.map((line, idx) => (
                              <tspan
                                key={idx}
                                x={cx}
                                dy={idx === 0 ? 0 : LAYOUT_METRICS.lineHeight}
                              >
                                {line}
                              </tspan>
                            ))}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Native HTML Inline Input Overlay (IME-friendly for CJK) */}
        {editingNode && !readOnly && (
          <input
            ref={editInputRef}
            type="text"
            aria-label="编辑节点文字"
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (composingRef.current || e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                commitInlineEdit(true);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancelInlineEdit();
              }
            }}
            onBlur={() => commitInlineEdit(false)}
            style={{
              position: 'absolute',
              left: viewport.x + editingNode.x * viewport.scale - 2,
              top: viewport.y + editingNode.y * viewport.scale - 2,
              width: Math.max(120, editingNode.width * viewport.scale + 24),
              height: Math.max(28, editingNode.height * viewport.scale + 4),
              padding: '0 8px',
              fontSize: Math.max(
                12,
                Math.round(LAYOUT_METRICS.fontSize * viewport.scale),
              ),
              fontFamily: FONT_FAMILY,
              textAlign: 'center',
              color: colors.text,
              background: colors.inputBg,
              border: `2px solid ${colors.selectedStroke}`,
              borderRadius: LAYOUT_METRICS.nodeRadius,
              boxShadow: `0 4px 12px ${colors.selectedGlow}`,
              outline: 'none',
              zIndex: 10,
            }}
          />
        )}
      </div>

      {/* Bottom Status & Shortcuts Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '5px 12px',
          fontSize: 11.5,
          color: colors.mutedText,
          background: colors.statusBg,
          borderTop: `1px solid ${colors.toolbarBorder}`,
          flexShrink: 0,
          userSelect: 'none',
        }}
      >
        <span>
          当前节点:{' '}
          <strong style={{ color: colors.text, fontWeight: 600 }}>
            {selectedTreeNode.label}
          </strong>
          {' · '}
          子分支布局:{' '}
          {LAYOUT_OPTIONS.find((o) => o.value === selectedLayout)?.label}
          {' · '}共 {totalNodes} 个节点
        </span>
        {!readOnly && (
          <span>
            Tab 添加子节点 · Enter 添加同级 · 双击/F2 编辑 · Del 删除 · 拖拽平移
            · 滚轮缩放
          </span>
        )}
      </div>
    </div>
  );
});

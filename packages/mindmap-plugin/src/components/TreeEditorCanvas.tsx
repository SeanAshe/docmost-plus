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
import { registerExcalidrawFonts } from '../excalidraw-fonts';
import { computeTreeLayout } from '../layout';
import { createDefaultTree } from '../sample-data';
import { findElementsInMarquee, normalizeRect } from '../selection-geometry';
import type { SelectionRect } from '../selection-geometry';
import {
  buildRoughEdgePath,
  buildRoughRectFillPath,
  buildRoughRectStrokes,
  cleanEdgeStyle,
  cleanNodeStyle,
  computeTextAnchorAndX,
  getArrowMarkerId,
  getCornerRadius,
  getFillPatternId,
  getFontFamilyStack,
  getRenderStrokeWidth,
  getStrokeDasharray,
  resolveNodeStyle,
} from '../style-utils';
import { renderTreeToSvgWithFonts } from '../svg-codec';
import {
  addChildNode,
  addSiblingNode,
  applyEdgeStyleToAll,
  applyStyleToDescendants,
  applyStyleToSiblings,
  cloneDiagramData,
  collectAllEdgeIds,
  collectAllNodeIds,
  countNodes,
  deleteNodes,
  duplicateNode,
  findNode,
  resetEdgeStyle,
  resetNodesStyle,
  updateEdgeStyle,
  updateNodeLabel,
  updateNodesLayout,
  updateNodesStyle,
} from '../tree-ops';
import type {
  ArrowheadStyle,
  BranchLayout,
  EdgeStyle,
  FillStyle,
  LayoutEdge,
  LayoutNode,
  MindmapEditorHandle,
  MindmapEditorProps,
  NodeStyle,
  TreeDiagramData,
} from '../types';
import { StylePanel } from './StylePanel';
import type { SelectedEdgeItem, SelectedNodeItem } from './StylePanel';

const MAX_HISTORY = 50;
const MIN_SCALE = 0.25;
const MAX_SCALE = 2.5;
const UI_FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";

type InteractionMode = 'select' | 'pan';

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
  text: '#1e1e1e',
  mutedText: '#64748b',
  buttonBg: '#ffffff',
  buttonBorder: '#d8dee4',
  activeBg: '#eff6ff',
  activeText: '#1d4ed8',
  activeBorder: '#93c5fd',
  dangerText: '#dc2626',
  nodeFill: '#ffffff',
  nodeStroke: '#1e1e1e',
  nodeHoverFill: '#f8fafc',
  edgeStroke: '#475569',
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
  const uid = useId().replace(/:/g, '');
  const idPrefix = `mmc-${uid}`;
  const dotPatternId = `mm-dots-${uid}`;

  // Register Excalifont + Xiaolai @font-face rules lazily via unicode-range on mount
  useEffect(() => {
    registerExcalidrawFonts();
  }, []);

  const [data, setDataState] = useState<TreeDiagramData>(() =>
    initialData ? cloneDiagramData(initialData) : createDefaultTree(),
  );
  const [past, setPast] = useState<TreeDiagramData[]>([]);
  const [future, setFuture] = useState<TreeDiagramData[]>([]);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>(() => [
    data.root.id,
  ]);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<string[]>([]);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
  const [interactionMode, setInteractionMode] = useState<InteractionMode>(
    () => (readOnly ? 'pan' : 'select'),
  );
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marqueeScreenRect, setMarqueeScreenRect] =
    useState<SelectionRect | null>(null);
  const [showStylePanel, setShowStylePanel] = useState<boolean>(() => !readOnly);
  const [copiedNodeStyle, setCopiedNodeStyle] = useState<NodeStyle | null>(null);
  const [copiedEdgeStyle, setCopiedEdgeStyle] = useState<EdgeStyle | null>(null);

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
  const marqueeDragRef = useRef<{
    startLocalX: number;
    startLocalY: number;
    additive: boolean;
    baseNodeIds: string[];
    baseEdgeIds: string[];
    moved: boolean;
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
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const showStylePanelRef = useRef(showStylePanel);
  showStylePanelRef.current = showStylePanel;
  const selectedNodeIdsRef = useRef(selectedNodeIds);
  selectedNodeIdsRef.current = selectedNodeIds;
  const selectedEdgeIdsRef = useRef(selectedEdgeIds);
  selectedEdgeIdsRef.current = selectedEdgeIds;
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

  const edgeByTargetMap = useMemo(() => {
    const map = new Map<string, LayoutEdge>();
    for (const edge of layoutResult.edges) {
      map.set(edge.toId, edge);
    }
    return map;
  }, [layoutResult.edges]);

  const selectedNodeIdSet = useMemo(
    () => new Set(selectedNodeIds),
    [selectedNodeIds],
  );
  const selectedEdgeIdSet = useMemo(
    () => new Set(selectedEdgeIds),
    [selectedEdgeIds],
  );

  const selectedNodeItems: SelectedNodeItem[] = useMemo(() => {
    const items: SelectedNodeItem[] = [];
    for (const id of selectedNodeIds) {
      const treeNode = findNode(data.root, id);
      if (treeNode) {
        items.push({
          id: treeNode.id,
          label: treeNode.label,
          isRoot: treeNode.id === data.root.id,
          resolvedStyle: resolveNodeStyle(treeNode.style),
          rawStyle: treeNode.style,
        });
      }
    }
    return items;
  }, [data.root, selectedNodeIds]);

  const selectedEdgeItems: SelectedEdgeItem[] = useMemo(() => {
    const items: SelectedEdgeItem[] = [];
    for (const targetId of selectedEdgeIds) {
      const edge = edgeByTargetMap.get(targetId);
      if (edge) {
        items.push({
          targetId,
          resolvedStyle: edge.style,
          rawStyle: edge.rawStyle,
        });
      }
    }
    return items;
  }, [selectedEdgeIds, edgeByTargetMap]);

  const primarySelectedNode = useMemo(() => {
    if (selectedNodeIds.length > 0) {
      const found = findNode(data.root, selectedNodeIds[0]);
      if (found) return found;
    }
    return null;
  }, [data.root, selectedNodeIds]);

  const sharedSelectedLayout: BranchLayout | undefined = useMemo(() => {
    if (selectedNodeItems.length === 0) return undefined;
    const first =
      findNode(data.root, selectedNodeItems[0].id)?.layout ?? 'horizontal';
    for (let i = 1; i < selectedNodeItems.length; i += 1) {
      const l =
        findNode(data.root, selectedNodeItems[i].id)?.layout ?? 'horizontal';
      if (l !== first) return undefined;
    }
    return first;
  }, [data.root, selectedNodeItems]);

  const canDeleteSelectedNodes = useMemo(
    () => selectedNodeItems.some((n) => !n.isRoot),
    [selectedNodeItems],
  );

  const totalNodes = useMemo(() => countNodes(data.root), [data.root]);

  // Deduplicated SVG <defs> for arrowheads (both start & end!) and fill patterns
  const { markerDefs, patternDefs } = useMemo(() => {
    const markers = new Map<
      string,
      { arrowhead: Exclude<ArrowheadStyle, 'none'>; color: string }
    >();
    const patterns = new Map<
      string,
      { fillStyle: Exclude<FillStyle, 'solid'>; color: string }
    >();

    for (const edge of layoutResult.edges) {
      const edgeColor = edge.style.hasCustomColor
        ? edge.style.color
        : colors.edgeStroke;
      if (edge.style.startArrowhead !== 'none') {
        const mkId = getArrowMarkerId(
          idPrefix,
          edge.style.startArrowhead,
          edgeColor,
        );
        if (!markers.has(mkId)) {
          markers.set(mkId, {
            arrowhead: edge.style.startArrowhead,
            color: edgeColor,
          });
        }
      }
      if (edge.style.endArrowhead !== 'none') {
        const mkId = getArrowMarkerId(
          idPrefix,
          edge.style.endArrowhead,
          edgeColor,
        );
        if (!markers.has(mkId)) {
          markers.set(mkId, {
            arrowhead: edge.style.endArrowhead,
            color: edgeColor,
          });
        }
      }
    }

    for (const node of layoutResult.nodes) {
      const s = node.style;
      const bg = s.hasCustomBackgroundColor
        ? s.backgroundColor
        : colors.nodeFill;
      if (bg !== 'transparent' && s.fillStyle !== 'solid') {
        const patId = getFillPatternId(idPrefix, s.fillStyle, bg);
        if (!patterns.has(patId)) {
          patterns.set(patId, { fillStyle: s.fillStyle, color: bg });
        }
      }
    }

    return { markerDefs: markers, patternDefs: patterns };
  }, [
    layoutResult.edges,
    layoutResult.nodes,
    colors.edgeStroke,
    colors.nodeFill,
    idPrefix,
  ]);

  const fitToView = useCallback(() => {
    const area = canvasAreaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const { width, height } = layoutRef.current;
    const panelInset =
      showStylePanelRef.current && !readOnly && rect.width > 560 ? 256 : 24;
    const rightPad = 24;
    const vertPad = 24;
    const availW = Math.max(120, rect.width - panelInset - rightPad);
    const availH = Math.max(100, rect.height - vertPad * 2);
    const scale = clampScale(Math.min(1, availW / width, availH / height));
    const x = Math.round(panelInset + (availW - width * scale) / 2);
    const y = Math.round(vertPad + (availH - height * scale) / 2);
    setViewport({ x, y, scale });
  }, [readOnly]);

  // Sync external initialData prop changes
  useEffect(() => {
    if (initialData !== lastInitialDataRef.current) {
      lastInitialDataRef.current = initialData;
      const next = initialData
        ? cloneDiagramData(initialData)
        : createDefaultTree();
      dataRef.current = next;
      pastRef.current = [];
      futureRef.current = [];
      setDataState(next);
      setPast([]);
      setFuture([]);
      setSelectedNodeIds([next.root.id]);
      setSelectedEdgeIds([]);
      setEditingId(null);
      requestAnimationFrame(() => fitToView());
    }
  }, [initialData, fitToView]);

  // Fit on initial mount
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

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  // Track Space key for temporary hand-pan in Select mode
  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    const handleWindowBlur = () => setSpacePressed(false);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, []);

  const applyMutation = useCallback(
    (
      nextData: TreeDiagramData,
      nextNodeIds?: string[],
      nextEdgeIds?: string[],
    ) => {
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
      if (nextNodeIds !== undefined) {
        setSelectedNodeIds(nextNodeIds);
      }
      if (nextEdgeIds !== undefined) {
        setSelectedEdgeIds(nextEdgeIds);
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
      const nextLabel =
        trimmed.length > 0 ? trimmed : currentNode?.label ?? '节点';
      if (currentNode && currentNode.label !== nextLabel) {
        const nextRoot = updateNodeLabel(dataRef.current.root, id, nextLabel);
        applyMutation({ version: 1, root: nextRoot }, [id], []);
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
      setSelectedNodeIds([nodeId]);
      setSelectedEdgeIds([]);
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
    const firstSelected = selectedNodeIdsRef.current[0];
    const targetId =
      (firstSelected && findNode(dataRef.current.root, firstSelected)?.id) ||
      dataRef.current.root.id;
    const { root: nextRoot, newNodeId } = addChildNode(
      dataRef.current.root,
      targetId,
      '新节点',
    );
    applyMutation({ version: 1, root: nextRoot }, [newNodeId], []);
    setEditDraft('新节点');
    setEditingId(newNodeId);
  }, [readOnly, applyMutation, commitInlineEdit]);

  const handleAddSibling = useCallback(() => {
    if (readOnly) return;
    if (editingStateRef.current.id) {
      commitInlineEdit(false);
    }
    const firstSelected = selectedNodeIdsRef.current[0];
    const targetId =
      (firstSelected && findNode(dataRef.current.root, firstSelected)?.id) ||
      dataRef.current.root.id;
    if (targetId === dataRef.current.root.id) {
      const { root: nextRoot, newNodeId } = addChildNode(
        dataRef.current.root,
        targetId,
        '新节点',
      );
      applyMutation({ version: 1, root: nextRoot }, [newNodeId], []);
      setEditDraft('新节点');
      setEditingId(newNodeId);
      return;
    }
    const result = addSiblingNode(dataRef.current.root, targetId, '新节点');
    if (!result) return;
    applyMutation({ version: 1, root: result.root }, [result.newNodeId], []);
    setEditDraft('新节点');
    setEditingId(result.newNodeId);
  }, [readOnly, applyMutation, commitInlineEdit]);

  const handleDeleteSelectedNodes = useCallback(() => {
    if (readOnly) return;
    if (editingStateRef.current.id) return;
    const result = deleteNodes(dataRef.current, selectedNodeIdsRef.current);
    if (!result) return;
    applyMutation(result.data, result.nextSelectedIds, []);
  }, [readOnly, applyMutation]);

  const handleChangeLayout = useCallback(
    (layout: BranchLayout) => {
      if (readOnly) return;
      const targets =
        selectedNodeIdsRef.current.length > 0
          ? selectedNodeIdsRef.current
          : [dataRef.current.root.id];
      const nextData = updateNodesLayout(dataRef.current, targets, layout);
      if (nextData !== dataRef.current) {
        applyMutation(nextData);
      }
    },
    [readOnly, applyMutation],
  );

  // Batch Node Style handlers
  const handleUpdateNodesStyle = useCallback(
    (patch: Partial<NodeStyle>) => {
      if (readOnly) return;
      const ids = selectedNodeIdsRef.current;
      if (ids.length === 0) return;
      const nextData = updateNodesStyle(dataRef.current, ids, patch);
      if (nextData !== dataRef.current) {
        applyMutation(nextData);
      }
    },
    [readOnly, applyMutation],
  );

  const handleResetNodesStyle = useCallback(() => {
    if (readOnly) return;
    const ids = selectedNodeIdsRef.current;
    if (ids.length === 0) return;
    const nextData = resetNodesStyle(dataRef.current, ids);
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, applyMutation]);

  const handleCopyNodeStyle = useCallback(() => {
    const firstId = selectedNodeIdsRef.current[0];
    if (!firstId) return;
    const target = findNode(dataRef.current.root, firstId);
    if (!target) return;
    const cleaned = cleanNodeStyle(target.style);
    setCopiedNodeStyle(cleaned ? { ...cleaned } : {});
  }, []);

  const handlePasteNodeStyle = useCallback(() => {
    if (readOnly || copiedNodeStyle === null) return;
    const ids = selectedNodeIdsRef.current;
    if (ids.length === 0) return;
    const resetFirst = resetNodesStyle(dataRef.current, ids);
    const nextData =
      Object.keys(copiedNodeStyle).length === 0
        ? resetFirst
        : updateNodesStyle(resetFirst, ids, copiedNodeStyle);
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, copiedNodeStyle, applyMutation]);

  const handleApplyToDescendants = useCallback(() => {
    if (readOnly) return;
    const firstId = selectedNodeIdsRef.current[0];
    if (!firstId) return;
    const target = findNode(dataRef.current.root, firstId);
    if (!target) return;
    const nextData = applyStyleToDescendants(
      dataRef.current,
      target.id,
      target.style ?? {},
    );
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, applyMutation]);

  const handleApplyToSiblings = useCallback(() => {
    if (readOnly) return;
    const firstId = selectedNodeIdsRef.current[0];
    if (!firstId || firstId === dataRef.current.root.id) return;
    const target = findNode(dataRef.current.root, firstId);
    if (!target) return;
    const nextData = applyStyleToSiblings(
      dataRef.current,
      target.id,
      target.style ?? {},
    );
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, applyMutation]);

  const handleDuplicateSelected = useCallback(() => {
    if (readOnly) return;
    const firstId = selectedNodeIdsRef.current[0];
    if (!firstId) return;
    const res = duplicateNode(dataRef.current, firstId);
    if (!res) return;
    applyMutation(res.data, [res.newNodeId], []);
  }, [readOnly, applyMutation]);

  // Batch Edge / Arrow Style handlers
  const handleUpdateEdgesStyle = useCallback(
    (patch: Partial<EdgeStyle>) => {
      if (readOnly) return;
      const edgeIds = selectedEdgeIdsRef.current;
      if (edgeIds.length === 0) return;
      const nextData = updateEdgeStyle(dataRef.current, edgeIds, patch);
      if (nextData !== dataRef.current) {
        applyMutation(nextData);
      }
    },
    [readOnly, applyMutation],
  );

  const handleResetEdgesStyle = useCallback(() => {
    if (readOnly) return;
    const edgeIds = selectedEdgeIdsRef.current;
    if (edgeIds.length === 0) return;
    const nextData = resetEdgeStyle(dataRef.current, edgeIds);
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, applyMutation]);

  const handleCopyEdgeStyle = useCallback(() => {
    const firstEdgeId = selectedEdgeIdsRef.current[0];
    if (!firstEdgeId) return;
    const target = findNode(dataRef.current.root, firstEdgeId);
    if (!target) return;
    const cleaned = cleanEdgeStyle(target.incomingEdgeStyle);
    setCopiedEdgeStyle(cleaned ? { ...cleaned } : {});
  }, []);

  const handlePasteEdgeStyle = useCallback(() => {
    if (readOnly || copiedEdgeStyle === null) return;
    const edgeIds = selectedEdgeIdsRef.current;
    if (edgeIds.length === 0) return;
    const resetFirst = resetEdgeStyle(dataRef.current, edgeIds);
    const nextData =
      Object.keys(copiedEdgeStyle).length === 0
        ? resetFirst
        : updateEdgeStyle(resetFirst, edgeIds, copiedEdgeStyle);
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, copiedEdgeStyle, applyMutation]);

  const handleApplyEdgeStyleToAll = useCallback(() => {
    if (readOnly) return;
    const firstEdgeId = selectedEdgeIdsRef.current[0];
    if (!firstEdgeId) return;
    const target = findNode(dataRef.current.root, firstEdgeId);
    if (!target) return;
    const nextData = applyEdgeStyleToAll(
      dataRef.current,
      target.incomingEdgeStyle ?? {},
    );
    if (nextData !== dataRef.current) {
      applyMutation(nextData);
    }
  }, [readOnly, applyMutation]);

  const handleSelectAllNodes = useCallback(() => {
    const allIds = collectAllNodeIds(dataRef.current.root);
    setSelectedNodeIds(allIds);
    setSelectedEdgeIds([]);
  }, []);

  const handleSelectAllEdges = useCallback(() => {
    const allEdgeIds = collectAllEdgeIds(dataRef.current.root);
    if (allEdgeIds.length === 0) return;
    setSelectedNodeIds([]);
    setSelectedEdgeIds(allEdgeIds);
    setShowStylePanel(true);
  }, []);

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
    const validNodes = selectedNodeIdsRef.current.filter((id) =>
      Boolean(findNode(previous.root, id)),
    );
    const validEdges = selectedEdgeIdsRef.current.filter(
      (id) => id !== previous.root.id && Boolean(findNode(previous.root, id)),
    );
    setSelectedNodeIds(
      validNodes.length > 0 || validEdges.length > 0
        ? validNodes
        : [previous.root.id],
    );
    setSelectedEdgeIds(validEdges);
    onChange?.();
  }, [readOnly, onChange]);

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
    const validNodes = selectedNodeIdsRef.current.filter((id) =>
      Boolean(findNode(next.root, id)),
    );
    const validEdges = selectedEdgeIdsRef.current.filter(
      (id) => id !== next.root.id && Boolean(findNode(next.root, id)),
    );
    setSelectedNodeIds(
      validNodes.length > 0 || validEdges.length > 0
        ? validNodes
        : [next.root.id],
    );
    setSelectedEdgeIds(validEdges);
    onChange?.();
  }, [readOnly, onChange]);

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
        return renderTreeToSvgWithFonts(current, { theme: 'light' });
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
        setSelectedNodeIds([cloned.root.id]);
        setSelectedEdgeIds([]);
        requestAnimationFrame(() => fitToView());
      },
      fitToView,
    }),
    [fitToView],
  );

  // Canvas keyboard shortcuts
  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (editingId) return;
      if (e.nativeEvent.isComposing) return;

      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (readOnly) return;

      const mod = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();

      if (mod && keyLower === 'a') {
        e.preventDefault();
        handleSelectAllNodes();
        return;
      }
      if (mod && keyLower === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && keyLower === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.altKey && keyLower === 'c') {
        e.preventDefault();
        if (
          selectedEdgeIdsRef.current.length > 0 &&
          selectedNodeIdsRef.current.length === 0
        ) {
          handleCopyEdgeStyle();
        } else {
          handleCopyNodeStyle();
        }
        return;
      }
      if (e.altKey && keyLower === 'v') {
        e.preventDefault();
        if (
          selectedEdgeIdsRef.current.length > 0 &&
          selectedNodeIdsRef.current.length === 0
        ) {
          handlePasteEdgeStyle();
        } else {
          handlePasteNodeStyle();
        }
        return;
      }
      if (!mod && !e.altKey && keyLower === 'v') {
        e.preventDefault();
        setInteractionMode('select');
        return;
      }
      if (!mod && !e.altKey && keyLower === 'h') {
        e.preventDefault();
        setInteractionMode('pan');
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
        const firstId = selectedNodeIdsRef.current[0];
        if (firstId) startInlineEdit(firstId);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelectedNodes();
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
      handleSelectAllNodes,
      handleUndo,
      handleRedo,
      handleCopyNodeStyle,
      handlePasteNodeStyle,
      handleCopyEdgeStyle,
      handlePasteEdgeStyle,
      handleAddChild,
      handleAddSibling,
      startInlineEdit,
      handleDeleteSelectedNodes,
      handleChangeLayout,
    ],
  );

  // Canvas background mousedown: either Pan or Marquee Box-Selection
  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.button !== 1) return;
      const target = e.target as HTMLElement | SVGElement | null;
      if (
        target?.closest('[data-mm-node="1"]') ||
        target?.closest('[data-mm-edge="1"]') ||
        target?.closest('[data-testid="mindmap-style-panel"]') ||
        target?.tagName === 'INPUT'
      ) {
        return;
      }
      if (editingId) {
        commitInlineEdit(true);
      }
      containerRef.current?.focus();

      const shouldPan =
        readOnly ||
        e.button === 1 ||
        spacePressed ||
        (interactionMode === 'pan' && !e.shiftKey);

      if (shouldPan) {
        panStartRef.current = {
          clientX: e.clientX,
          clientY: e.clientY,
          originX: viewportRef.current.x,
          originY: viewportRef.current.y,
        };
        setIsPanning(true);
        return;
      }

      // Marquee selection in 'select' mode (or Shift+drag in 'pan' mode)
      const area = canvasAreaRef.current;
      if (!area) return;
      const areaRect = area.getBoundingClientRect();
      const startLocalX = e.clientX - areaRect.left;
      const startLocalY = e.clientY - areaRect.top;
      const additive = e.shiftKey || e.ctrlKey || e.metaKey;

      marqueeDragRef.current = {
        startLocalX,
        startLocalY,
        additive,
        baseNodeIds: additive ? [...selectedNodeIdsRef.current] : [],
        baseEdgeIds: additive ? [...selectedEdgeIdsRef.current] : [],
        moved: false,
      };
      setMarqueeScreenRect({
        x: startLocalX,
        y: startLocalY,
        width: 0,
        height: 0,
      });
    },
    [readOnly, editingId, commitInlineEdit, spacePressed, interactionMode],
  );

  // Window mousemove/mouseup for panning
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

  // Window mousemove/mouseup for marquee box selection
  useEffect(() => {
    if (!marqueeScreenRect) return;
    const handleMove = (e: MouseEvent) => {
      const drag = marqueeDragRef.current;
      const area = canvasAreaRef.current;
      if (!drag || !area) return;
      const areaRect = area.getBoundingClientRect();
      const curLocalX = e.clientX - areaRect.left;
      const curLocalY = e.clientY - areaRect.top;

      if (
        !drag.moved &&
        Math.hypot(curLocalX - drag.startLocalX, curLocalY - drag.startLocalY) < 4
      ) {
        return;
      }
      drag.moved = true;

      const screenRect = normalizeRect(
        drag.startLocalX,
        drag.startLocalY,
        curLocalX,
        curLocalY,
      );
      setMarqueeScreenRect(screenRect);

      const vp = viewportRef.current;
      const worldRect: SelectionRect = {
        x: (screenRect.x - vp.x) / vp.scale,
        y: (screenRect.y - vp.y) / vp.scale,
        width: screenRect.width / vp.scale,
        height: screenRect.height / vp.scale,
      };
      const hit = findElementsInMarquee(layoutRef.current, worldRect);

      if (drag.additive) {
        const mergedNodes = Array.from(
          new Set([...drag.baseNodeIds, ...hit.nodeIds]),
        );
        const mergedEdges = Array.from(
          new Set([...drag.baseEdgeIds, ...hit.edgeIds]),
        );
        setSelectedNodeIds(mergedNodes);
        setSelectedEdgeIds(mergedEdges);
      } else {
        setSelectedNodeIds(hit.nodeIds);
        setSelectedEdgeIds(hit.edgeIds);
      }
    };

    const handleUp = () => {
      const drag = marqueeDragRef.current;
      marqueeDragRef.current = null;
      setMarqueeScreenRect(null);
      if (drag && !drag.moved && !drag.additive) {
        // Plain click on empty canvas clears selection
        setSelectedNodeIds([]);
        setSelectedEdgeIds([]);
      }
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [Boolean(marqueeScreenRect)]);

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
    fontFamily: UI_FONT_FAMILY,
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

  const canvasCursor = isPanning
    ? 'grabbing'
    : spacePressed || interactionMode === 'pan' || readOnly
      ? 'grab'
      : 'default';

  const statusSummary = (() => {
    if (selectedNodeItems.length > 0 && selectedEdgeItems.length > 0) {
      return `已选 ${selectedNodeItems.length} 个节点 · ${selectedEdgeItems.length} 条连线`;
    }
    if (selectedNodeItems.length > 1) {
      return `已选 ${selectedNodeItems.length} 个节点`;
    }
    if (selectedEdgeItems.length > 0) {
      return selectedEdgeItems.length === 1
        ? '已选 1 条箭头连线'
        : `已选 ${selectedEdgeItems.length} 条箭头连线`;
    }
    if (primarySelectedNode) {
      return `当前节点: ${primarySelectedNode.label}`;
    }
    return '未选中元素';
  })();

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
        fontFamily: UI_FONT_FAMILY,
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
            {/* Mode Switch: Marquee Select (V) vs Hand Pan (H) */}
            <button
              type="button"
              onClick={() => setInteractionMode('select')}
              aria-pressed={interactionMode === 'select'}
              title="框选模式 (V)：拖拽空白区域框选多个节点与连线；按住 Space 拖拽可临时平移"
              style={btnStyle(interactionMode === 'select')}
            >
              框选 (V)
            </button>
            <button
              type="button"
              onClick={() => setInteractionMode('pan')}
              aria-pressed={interactionMode === 'pan'}
              title="抓手模式 (H)：拖拽平移画布；按住 Shift 拖拽可临时框选"
              style={btnStyle(interactionMode === 'pan')}
            >
              抓手 (H)
            </button>

            <div style={dividerStyle} />

            <button
              type="button"
              onClick={() => setShowStylePanel((prev) => !prev)}
              aria-pressed={showStylePanel}
              title="展开 / 收起左侧样式面板"
              style={btnStyle(showStylePanel)}
            >
              样式面板
            </button>

            <div style={dividerStyle} />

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
                !primarySelectedNode ||
                primarySelectedNode.id === data.root.id
                  ? '为根节点添加子节点 (Enter)'
                  : '添加同级节点 (Enter)'
              }
              style={btnStyle()}
            >
              + 同级
            </button>
            <button
              type="button"
              onClick={() => {
                if (primarySelectedNode) startInlineEdit(primarySelectedNode.id);
              }}
              disabled={!primarySelectedNode}
              title="编辑选中节点文字 (F2 / 双击)"
              style={btnStyle(false, !primarySelectedNode)}
            >
              编辑
            </button>
            <button
              type="button"
              onClick={handleDeleteSelectedNodes}
              disabled={!canDeleteSelectedNodes}
              title="删除选中节点 (Delete)"
              style={btnStyle(false, !canDeleteSelectedNodes, true)}
            >
              删除
            </button>

            <div style={dividerStyle} />

            {/* Branch Layout Switcher (applies to all selected nodes!) */}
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
                aria-pressed={sharedSelectedLayout === opt.value}
                style={btnStyle(sharedSelectedLayout === opt.value)}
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
          cursor: canvasCursor,
          userSelect: 'none',
        }}
      >
        {/* Excalidraw-Style Floating Left Style Inspector */}
        {!readOnly && showStylePanel && (
          <StylePanel
            theme={theme}
            selectedNodes={selectedNodeItems}
            selectedEdges={selectedEdgeItems}
            totalEdgeCount={layoutResult.edges.length}
            hasCopiedNodeStyle={copiedNodeStyle !== null}
            hasCopiedEdgeStyle={copiedEdgeStyle !== null}
            onUpdateNodesStyle={handleUpdateNodesStyle}
            onResetNodesStyle={handleResetNodesStyle}
            onCopyNodeStyle={handleCopyNodeStyle}
            onPasteNodeStyle={handlePasteNodeStyle}
            onApplyToDescendants={handleApplyToDescendants}
            onApplyToSiblings={handleApplyToSiblings}
            onDuplicateNode={handleDuplicateSelected}
            onDeleteNodes={handleDeleteSelectedNodes}
            onUpdateEdgesStyle={handleUpdateEdgesStyle}
            onResetEdgesStyle={handleResetEdgesStyle}
            onCopyEdgeStyle={handleCopyEdgeStyle}
            onPasteEdgeStyle={handlePasteEdgeStyle}
            onApplyEdgeStyleToAll={handleApplyEdgeStyleToAll}
            onSelectAllNodes={handleSelectAllNodes}
            onSelectAllEdges={handleSelectAllEdges}
            onClose={() => setShowStylePanel(false)}
          />
        )}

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

            {/* Arrowhead Markers (auto-start-reverse supports BOTH markerStart and markerEnd!) */}
            {Array.from(markerDefs.entries()).map(([mkId, spec]) => (
              <marker
                key={mkId}
                id={mkId}
                viewBox="0 0 8 8"
                refX={spec.arrowhead === 'dot' ? '5.5' : '7'}
                refY="4"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                {spec.arrowhead === 'triangle' ? (
                  <path d="M 1 1.2 L 7.2 4 L 1 6.8 Z" fill={spec.color} />
                ) : spec.arrowhead === 'dot' ? (
                  <circle cx="4" cy="4" r="2.5" fill={spec.color} />
                ) : (
                  <path
                    d="M 1 1.2 L 7 4 L 1 6.8"
                    fill="none"
                    stroke={spec.color}
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </marker>
            ))}

            {/* Hachure / Cross-Hatch Fill Patterns */}
            {Array.from(patternDefs.entries()).map(([patId, spec]) => (
              <pattern
                key={patId}
                id={patId}
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                {spec.fillStyle === 'cross-hatch' ? (
                  <path
                    d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6 M -2 6 L 2 10 M 0 0 L 8 8 M 6 -2 L 10 2"
                    stroke={spec.color}
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6"
                    stroke={spec.color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                )}
              </pattern>
            ))}
          </defs>

          {/* Subtle dot grid background */}
          <rect width="100%" height="100%" fill={`url(#${dotPatternId})`} />

          {/* Pan & Zoom Transformed Tree Group */}
          <g
            transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.scale})`}
          >
            {/* Interactive Clickable Connectors */}
            <g>
              {layoutResult.edges.map((edge) => {
                const es = edge.style;
                const edgeColor = es.hasCustomColor
                  ? es.color
                  : colors.edgeStroke;
                const strokeW = getRenderStrokeWidth(es.strokeWidth);
                const dash = getStrokeDasharray(es.strokeStyle);
                const d = buildRoughEdgePath(edge.path, es.roughness, edge.id);
                const isSelected = selectedEdgeIdSet.has(edge.toId);
                const isHovered = hoveredEdgeId === edge.toId;

                const markerStart =
                  es.startArrowhead !== 'none'
                    ? `url(#${getArrowMarkerId(idPrefix, es.startArrowhead, edgeColor)})`
                    : undefined;
                const markerEnd =
                  es.endArrowhead !== 'none'
                    ? `url(#${getArrowMarkerId(idPrefix, es.endArrowhead, edgeColor)})`
                    : undefined;

                return (
                  <g
                    key={edge.id}
                    data-mm-edge="1"
                    data-edge-id={edge.toId}
                    style={{ cursor: readOnly ? 'default' : 'pointer' }}
                    onMouseEnter={() => setHoveredEdgeId(edge.toId)}
                    onMouseLeave={() =>
                      setHoveredEdgeId((prev) =>
                        prev === edge.toId ? null : prev,
                      )
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (readOnly) return;
                      if (editingId) commitInlineEdit(false);
                      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
                      if (additive) {
                        setSelectedEdgeIds((prev) =>
                          prev.includes(edge.toId)
                            ? prev.filter((id) => id !== edge.toId)
                            : [...prev, edge.toId],
                        );
                      } else {
                        setSelectedNodeIds([]);
                        setSelectedEdgeIds([edge.toId]);
                      }
                      containerRef.current?.focus();
                    }}
                  >
                    {/* Wide invisible hit target for effortless clicking */}
                    <path
                      d={edge.path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Selection / Hover Halo */}
                    {(isSelected || isHovered) && (
                      <path
                        d={d}
                        fill="none"
                        stroke={colors.selectedStroke}
                        strokeOpacity={isSelected ? 0.35 : 0.18}
                        strokeWidth={strokeW + 6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                    )}

                    {/* Visible Styled Arrow Path */}
                    <path
                      d={d}
                      fill="none"
                      stroke={edgeColor}
                      strokeWidth={strokeW}
                      strokeDasharray={dash}
                      opacity={es.opacity / 100}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      markerStart={markerStart}
                      markerEnd={markerEnd}
                      style={{ pointerEvents: 'none' }}
                    />

                    {/* Excalidraw-style endpoint handles when selected */}
                    {isSelected && (
                      <>
                        <circle
                          cx={edge.startPoint.x}
                          cy={edge.startPoint.y}
                          r={3.5}
                          fill="#ffffff"
                          stroke={colors.selectedStroke}
                          strokeWidth={1.6}
                          style={{ pointerEvents: 'none' }}
                        />
                        <circle
                          cx={edge.endPoint.x}
                          cy={edge.endPoint.y}
                          r={3.5}
                          fill="#ffffff"
                          stroke={colors.selectedStroke}
                          strokeWidth={1.6}
                          style={{ pointerEvents: 'none' }}
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Nodes */}
            <g>
              {layoutResult.nodes.map((node) => {
                const isSelected = selectedNodeIdSet.has(node.id);
                const isHovered = node.id === hoveredNodeId;
                const isEditing = node.id === editingId;
                const s = node.style;

                const strokeColor = s.hasCustomStrokeColor
                  ? s.strokeColor
                  : colors.nodeStroke;
                const baseBg = s.hasCustomBackgroundColor
                  ? s.backgroundColor
                  : colors.nodeFill;
                const textColor = s.hasCustomTextColor
                  ? s.textColor
                  : s.hasCustomStrokeColor
                    ? s.strokeColor
                    : colors.text;

                const strokeW = getRenderStrokeWidth(s.strokeWidth);
                const dash = getStrokeDasharray(s.strokeStyle);
                const radius = getCornerRadius(s.roundness);
                const fontFamily = getFontFamilyStack(s.fontFamily);

                let fillValue = 'none';
                if (baseBg !== 'transparent') {
                  if (s.fillStyle === 'solid') {
                    fillValue =
                      isHovered && !s.hasCustomBackgroundColor
                        ? colors.nodeHoverFill
                        : baseBg;
                  } else {
                    fillValue = `url(#${getFillPatternId(idPrefix, s.fillStyle, baseBg)})`;
                  }
                }

                const { textX, textAnchor } = computeTextAnchorAndX(
                  node.x,
                  node.width,
                  node.padX,
                  s.textAlign,
                );
                const totalTextH = node.lines.length * node.lineHeightPx;
                const firstLineY =
                  node.y +
                  (node.height - totalTextH) / 2 +
                  node.lineHeightPx * 0.74;

                const roughFill =
                  s.roughness > 0 && fillValue !== 'none'
                    ? buildRoughRectFillPath(
                        node.x,
                        node.y,
                        node.width,
                        node.height,
                        radius,
                        s.roughness,
                        node.id,
                      )
                    : null;
                const roughStrokes =
                  s.roughness > 0
                    ? buildRoughRectStrokes(
                        node.x,
                        node.y,
                        node.width,
                        node.height,
                        radius,
                        s.roughness,
                        node.id,
                      )
                    : [];

                return (
                  <g
                    key={node.id}
                    data-mm-node="1"
                    data-node-id={node.id}
                    style={{ cursor: readOnly ? 'default' : 'pointer' }}
                    onMouseEnter={() => setHoveredNodeId(node.id)}
                    onMouseLeave={() =>
                      setHoveredNodeId((prev) =>
                        prev === node.id ? null : prev,
                      )
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (editingId && editingId !== node.id) {
                        commitInlineEdit(false);
                      }
                      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
                      if (additive && !readOnly) {
                        setSelectedNodeIds((prev) =>
                          prev.includes(node.id)
                            ? prev.filter((id) => id !== node.id)
                            : [...prev, node.id],
                        );
                      } else {
                        setSelectedNodeIds([node.id]);
                        setSelectedEdgeIds([]);
                      }
                      containerRef.current?.focus();
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startInlineEdit(node.id);
                    }}
                  >
                    {/* Transparent hit area so transparent/rough nodes stay easy to click */}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.width}
                      height={node.height}
                      rx={radius}
                      ry={radius}
                      fill="transparent"
                      stroke="none"
                    />

                    {/* Selection Halo */}
                    {isSelected && (
                      <rect
                        x={node.x - 4}
                        y={node.y - 4}
                        width={node.width + 8}
                        height={node.height + 8}
                        rx={radius + 3}
                        ry={radius + 3}
                        fill="none"
                        stroke={colors.selectedStroke}
                        strokeOpacity={0.65}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                    )}

                    {/* Node Visual Body with Opacity */}
                    <g opacity={s.opacity / 100}>
                      {s.roughness === 0 ? (
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.width}
                          height={node.height}
                          rx={radius}
                          ry={radius}
                          fill={fillValue}
                          stroke={strokeColor}
                          strokeWidth={strokeW}
                          strokeDasharray={dash}
                        />
                      ) : (
                        <>
                          {roughFill && (
                            <path
                              d={roughFill}
                              fill={fillValue}
                              stroke="none"
                            />
                          )}
                          {roughStrokes.map((d, idx) => (
                            <path
                              key={idx}
                              d={d}
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth={
                                idx === 0
                                  ? strokeW
                                  : Math.max(0.9, strokeW * 0.78)
                              }
                              strokeDasharray={dash}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          ))}
                        </>
                      )}

                      {!isEditing && (
                        <text
                          x={textX}
                          y={firstLineY}
                          textAnchor={textAnchor}
                          fontFamily={fontFamily}
                          fontSize={node.fontSizePx}
                          fontWeight={node.depth === 0 ? 500 : 400}
                          fill={textColor}
                          style={{ pointerEvents: 'none', userSelect: 'none' }}
                        >
                          {node.lines.length === 1
                            ? node.lines[0]
                            : node.lines.map((line, idx) => (
                                <tspan
                                  key={idx}
                                  x={textX}
                                  dy={idx === 0 ? 0 : node.lineHeightPx}
                                >
                                  {line}
                                </tspan>
                              ))}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Translucent Blue Marquee Box-Selection Overlay */}
        {marqueeScreenRect &&
          (marqueeScreenRect.width > 2 || marqueeScreenRect.height > 2) && (
            <div
              data-testid="mindmap-marquee-box"
              style={{
                position: 'absolute',
                left: marqueeScreenRect.x,
                top: marqueeScreenRect.y,
                width: marqueeScreenRect.width,
                height: marqueeScreenRect.height,
                background: 'rgba(59, 130, 246, 0.10)',
                border: '1px solid #3b82f6',
                borderRadius: 2,
                pointerEvents: 'none',
                zIndex: 18,
              }}
            />
          )}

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
                Math.round(editingNode.fontSizePx * viewport.scale),
              ),
              fontFamily: getFontFamilyStack(editingNode.style.fontFamily),
              textAlign: editingNode.style.textAlign,
              color: colors.text,
              background: colors.inputBg,
              border: `2px solid ${colors.selectedStroke}`,
              borderRadius: getCornerRadius(editingNode.style.roundness),
              boxShadow: `0 4px 12px ${colors.selectedGlow}`,
              outline: 'none',
              zIndex: 20,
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
          <strong style={{ color: colors.text, fontWeight: 600 }}>
            {statusSummary}
          </strong>
          {' · '}共 {totalNodes} 节点 · {layoutResult.edges.length} 连线
        </span>
        {!readOnly && (
          <span>
            V 框选 · H 抓手 · Space 临时平移 · Shift+点击多选 · Ctrl+A 全选 ·
            Tab 子节点 · Enter 同级
          </span>
        )}
      </div>
    </div>
  );
});

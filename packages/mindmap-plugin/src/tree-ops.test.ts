import { describe, expect, it } from 'vitest';
import { DEFAULT_EDGE_STYLE, resolveEdgeStyle } from './style-utils';
import {
  addChildNode,
  addSiblingNode,
  applyEdgeStyleToAll,
  applyStyleToDescendants,
  applyStyleToSiblings,
  cloneDiagramData,
  countNodes,
  deleteNode,
  deleteNodes,
  duplicateNode,
  findNode,
  findParent,
  resetEdgeStyle,
  resetNodeStyle,
  updateEdgeStyle,
  updateNodeLabel,
  updateNodeLayout,
  updateNodesLayout,
  updateNodesStyle,
  updateNodeStyle,
  validateTreeDiagramData,
} from './tree-ops';
import type { EdgeStyle, NodeStyle, TreeDiagramData, TreeNode } from './types';

function makeBaseRoot(): TreeNode {
  return {
    id: 'root',
    label: '根节点',
    layout: 'horizontal',
    children: [
      {
        id: 'a',
        label: '节点 A',
        children: [{ id: 'a1', label: '子节点 A1' }],
      },
      { id: 'b', label: '节点 B' },
    ],
  };
}

describe('tree-ops', () => {
  it('adds child and sibling nodes immutably', () => {
    const root = makeBaseRoot();
    const { root: withChild, newNodeId: childId } = addChildNode(
      root,
      'b',
      '子节点 B1',
      'b1',
    );
    expect(childId).toBe('b1');
    expect(findNode(root, 'b1')).toBeNull();
    expect(findNode(withChild, 'b1')?.label).toBe('子节点 B1');
    expect(findParent(withChild, 'b1')?.parent.id).toBe('b');

    expect(addSiblingNode(withChild, 'root', '无效')).toBeNull();

    const siblingRes = addSiblingNode(withChild, 'a', '节点 A-同级', 'a-sib');
    expect(siblingRes).not.toBeNull();
    expect(siblingRes!.root.children?.map((c) => c.id)).toEqual([
      'a',
      'a-sib',
      'b',
    ]);
  });

  it('updates node label and branch layout', () => {
    const root = makeBaseRoot();
    const renamed = updateNodeLabel(root, 'b', '节点 B（已更新）');
    expect(findNode(renamed, 'b')?.label).toBe('节点 B（已更新）');
    expect(findNode(root, 'b')?.label).toBe('节点 B');

    const relayout = updateNodeLayout(renamed, 'a', 'inline');
    expect(findNode(relayout, 'a')?.layout).toBe('inline');
  });

  it('updates, resets, and propagates node styles cleanly', () => {
    const data: TreeDiagramData = { version: 1, root: makeBaseRoot() };

    const styled = updateNodeStyle(data, 'a', {
      strokeColor: '#e03131',
      backgroundColor: '#ffc9c9',
      fillStyle: 'hachure',
      strokeWidth: 4,
      fontSize: 'L',
    });
    expect(findNode(data.root, 'a')?.style).toBeUndefined();
    expect(findNode(styled.root, 'a')?.style).toEqual({
      strokeColor: '#e03131',
      backgroundColor: '#ffc9c9',
      fillStyle: 'hachure',
      strokeWidth: 4,
      fontSize: 'L',
    });

    // Apply to descendants propagates to 'a' and 'a1' only
    const propagatedDesc = applyStyleToDescendants(
      styled,
      'a',
      findNode(styled.root, 'a')!.style!,
    );
    expect(findNode(propagatedDesc.root, 'a1')?.style?.strokeColor).toBe(
      '#e03131',
    );
    expect(findNode(propagatedDesc.root, 'b')?.style).toBeUndefined();

    // Apply to siblings propagates from 'a' to 'b'
    const propagatedSib = applyStyleToSiblings(
      styled,
      'a',
      findNode(styled.root, 'a')!.style!,
    );
    expect(findNode(propagatedSib.root, 'b')?.style?.backgroundColor).toBe(
      '#ffc9c9',
    );
    expect(findNode(propagatedSib.root, 'root')?.style).toBeUndefined();

    // Reset removes style completely
    const reset = resetNodeStyle(styled, 'a');
    expect(findNode(reset.root, 'a')?.style).toBeUndefined();
  });

  it('duplicates non-root node with subtree and fresh IDs', () => {
    const data: TreeDiagramData = {
      version: 1,
      root: makeBaseRoot(),
    };
    const styled = updateNodeStyle(data, 'a', { strokeColor: '#1971c2' });

    expect(duplicateNode(styled, 'root')).toBeNull();

    const dup = duplicateNode(styled, 'a');
    expect(dup).not.toBeNull();
    expect(countNodes(dup!.data.root)).toBe(countNodes(styled.root) + 2);

    const children = dup!.data.root.children!;
    expect(children).toHaveLength(3);
    expect(children[0].id).toBe('a');
    expect(children[1].id).toBe(dup!.newNodeId);
    expect(children[1].id).not.toBe('a');
    expect(children[1].label).toBe('节点 A');
    expect(children[1].style).toEqual({ strokeColor: '#1971c2' });
    expect(children[1].children?.[0].label).toBe('子节点 A1');
    expect(children[1].children?.[0].id).not.toBe('a1');
  });

  it('deletes non-root nodes and picks sensible next selection', () => {
    const root = makeBaseRoot();
    expect(deleteNode(root, 'root')).toBeNull();

    const afterDeleteB = deleteNode(root, 'b');
    expect(afterDeleteB).not.toBeNull();
    expect(afterDeleteB!.nextSelectedId).toBe('a');
    expect(countNodes(afterDeleteB!.root)).toBe(3);

    const afterDeleteA = deleteNode(afterDeleteB!.root, 'a');
    expect(afterDeleteA).not.toBeNull();
    expect(afterDeleteA!.nextSelectedId).toBe('root');
    expect(afterDeleteA!.root.children).toBeUndefined();
    expect(countNodes(afterDeleteA!.root)).toBe(1);
  });

  it('deep-clones and validates TreeDiagramData including NodeStyle', () => {
    const fullStyle: NodeStyle = {
      strokeColor: '#1971c2',
      backgroundColor: '#a5d8ff',
      fillStyle: 'cross-hatch',
      strokeWidth: 2,
      strokeStyle: 'dashed',
      roughness: 1,
      roundness: 'sharp',
      fontFamily: 'hand-drawn',
      fontSize: 'XL',
      textAlign: 'left',
      textColor: '#1e1e1e',
      opacity: 85,
      edgeStyle: 'curved',
      arrowhead: 'triangle',
      edgeColor: '#2f9e44',
    };
    const data: TreeDiagramData = {
      version: 1,
      root: { id: 'root', label: '带样式根', style: fullStyle },
    };

    const cloned = cloneDiagramData(data);
    expect(cloned).toEqual(data);
    expect(cloned.root).not.toBe(data.root);
    expect(cloned.root.style).not.toBe(data.root.style);

    expect(validateTreeDiagramData(data)).toEqual(data);
    expect(validateTreeDiagramData({ version: 2, root: data.root })).toBeNull();
    expect(
      validateTreeDiagramData({
        version: 1,
        root: { id: 'r', label: 'ok', layout: 'invalid-mode' },
      }),
    ).toBeNull();
    expect(
      validateTreeDiagramData({
        version: 1,
        root: { id: 'r', label: 'bad', style: { strokeColor: 'javascript:alert(1)' } },
      }),
    ).toBeNull();
    expect(
      validateTreeDiagramData({
        version: 1,
        root: { id: 'r', label: 'bad', style: { strokeWidth: 9 } },
      }),
    ).toBeNull();
    expect(validateTreeDiagramData(null)).toBeNull();
  });

  it('resolves EdgeStyle precedence (child > parent legacy > default) and supports batch node/edge operations', () => {
    // Precedence check
    const fromDefault = resolveEdgeStyle(undefined, undefined);
    expect(fromDefault.color).toBe(DEFAULT_EDGE_STYLE.color);
    expect(fromDefault.routing).toBe('elbow');
    expect(fromDefault.startArrowhead).toBe('none');
    expect(fromDefault.endArrowhead).toBe('arrow');

    const fromParentLegacy = resolveEdgeStyle(undefined, {
      edgeColor: '#2f9e44',
      edgeStyle: 'curved',
      arrowhead: 'triangle',
    });
    expect(fromParentLegacy.color).toBe('#2f9e44');
    expect(fromParentLegacy.routing).toBe('curved');
    expect(fromParentLegacy.endArrowhead).toBe('triangle');

    const childOverride = resolveEdgeStyle(
      {
        color: '#e03131',
        routing: 'sharp',
        startArrowhead: 'dot',
        endArrowhead: 'none',
        strokeWidth: 4,
        strokeStyle: 'dashed',
        roughness: 2,
        opacity: 75,
      },
      { edgeColor: '#2f9e44', edgeStyle: 'curved', arrowhead: 'triangle' },
    );
    expect(childOverride.color).toBe('#e03131');
    expect(childOverride.routing).toBe('sharp');
    expect(childOverride.startArrowhead).toBe('dot');
    expect(childOverride.endArrowhead).toBe('none');
    expect(childOverride.strokeWidth).toBe(4);
    expect(childOverride.strokeStyle).toBe('dashed');
    expect(childOverride.roughness).toBe(2);
    expect(childOverride.opacity).toBe(75);

    // Batch edge & node operations
    const data: TreeDiagramData = { version: 1, root: makeBaseRoot() };
    const batchNodes = updateNodesStyle(data, ['a', 'b'], {
      backgroundColor: '#a5d8ff',
      fontFamily: 'hand-drawn',
    });
    expect(findNode(batchNodes.root, 'a')?.style?.backgroundColor).toBe('#a5d8ff');
    expect(findNode(batchNodes.root, 'b')?.style?.fontFamily).toBe('hand-drawn');

    const batchLayout = updateNodesLayout(batchNodes, ['a', 'b'], 'vertical');
    expect(findNode(batchLayout.root, 'a')?.layout).toBe('vertical');
    expect(findNode(batchLayout.root, 'b')?.layout).toBe('vertical');

    const edgePatch: EdgeStyle = {
      color: '#1971c2',
      startArrowhead: 'dot',
      endArrowhead: 'triangle',
      strokeStyle: 'dashed',
    };
    const styledEdges = updateEdgeStyle(batchLayout, ['root', 'a', 'b'], edgePatch);
    expect(findNode(styledEdges.root, 'root')?.incomingEdgeStyle).toBeUndefined();
    expect(findNode(styledEdges.root, 'a')?.incomingEdgeStyle).toEqual(edgePatch);
    expect(findNode(styledEdges.root, 'b')?.incomingEdgeStyle).toEqual(edgePatch);

    const allEdges = applyEdgeStyleToAll(styledEdges, {
      color: '#e03131',
      routing: 'curved',
    });
    expect(findNode(allEdges.root, 'a1')?.incomingEdgeStyle?.routing).toBe('curved');
    expect(findNode(allEdges.root, 'root')?.incomingEdgeStyle).toBeUndefined();

    const resetEdges = resetEdgeStyle(allEdges, ['a', 'b']);
    expect(findNode(resetEdges.root, 'a')?.incomingEdgeStyle).toBeUndefined();
    expect(findNode(resetEdges.root, 'a1')?.incomingEdgeStyle?.color).toBe('#e03131');

    // Batch delete ignores root and removes selected children
    const del = deleteNodes(resetEdges, ['root', 'b']);
    expect(del).not.toBeNull();
    expect(findNode(del!.data.root, 'b')).toBeNull();
    expect(findNode(del!.data.root, 'root')).not.toBeNull();
  });
});

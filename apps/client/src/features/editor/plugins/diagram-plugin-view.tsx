import { Suspense } from "react";
import { NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import { DiagramPlaceholder } from "@/features/editor/components/common/diagram-placeholder";
import { useDiagramEditor } from "@/features/editor/components/common/use-diagram-editor";
import { getDiagramPlugin } from "./diagram-registry";

export function createDiagramNodeView(type: string) {
  function DiagramPluginNodeView({
    editor,
    node,
    selected,
    getPos,
  }: NodeViewProps) {
    const editing = useDiagramEditor(editor, type);
    const plugin = getDiagramPlugin(type);
    const EditorComponent = plugin?.Editor;

    return (
      <NodeViewWrapper data-drag-handle>
        <DiagramPlaceholder
          editor={editor}
          node={node}
          selected={selected}
          type={type}
          onOpen={(name) => void editing.open(node, getPos, name)}
        />
        {editing.session && EditorComponent && (
          <Suspense fallback={null}>
            <EditorComponent
              session={editing.session}
              onClose={editing.close}
            />
          </Suspense>
        )}
      </NodeViewWrapper>
    );
  }

  DiagramPluginNodeView.displayName = `DiagramPluginNodeView(${type})`;
  return DiagramPluginNodeView;
}

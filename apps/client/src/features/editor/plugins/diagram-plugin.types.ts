import type { ComponentType, CSSProperties } from "react";
import type { Editor, Node as TiptapNode, Range } from "@tiptap/core";
import type { NodeViewProps } from "@tiptap/react";
import type { DiagramEditorProps } from "@/features/editor/components/common/use-diagram-draft";
import type { EditorMenuProps } from "@/features/editor/components/table/types/types";

export type DiagramAlign = "left" | "center" | "right";

export interface DiagramPluginIconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export interface DiagramPlugin {
  /** Unique diagram type and ProseMirror node name (e.g. "drawio", "excalidraw", "mindmap"). */
  type: string;
  /** Short label shown in the fixed toolbar menu (e.g. "Draw.io", "Excalidraw", "Mindmap"). */
  label: string;
  /** Title shown in the slash command menu (e.g. "Draw.io (diagrams.net)"). */
  slashTitle: string;
  /** Description shown in the slash command menu. */
  description: string;
  /** Default base name suggested in DiagramNameDialog (e.g. "Mindmap diagram"). */
  defaultDiagramName: string;
  /** Placeholder text shown before a diagram has saved content. */
  placeholderText: string;
  /** Search terms for the slash command menu. */
  searchTerms: string[];
  /** Icon component used in slash menu, toolbar, and diagram history modal. */
  icon: ComponentType<DiagramPluginIconProps>;
  /** Unconfigured Tiptap Node extension; configured with view + resize handles in extensions.ts. */
  extension: TiptapNode<any, any>;
  /** Modal/fullscreen editor component (typically lazy-loaded). */
  Editor: ComponentType<DiagramEditorProps>;
  /** Optional custom NodeView component; defaults to createDiagramNodeView(type). */
  View?: ComponentType<NodeViewProps>;
  /** Optional custom BubbleMenu component; defaults to DiagramPluginMenu. */
  Menu?: ComponentType<EditorMenuProps>;
  /** Inserts an empty diagram node, optionally replacing the given slash command range. */
  insertCommand: (editor: Editor, range?: Range) => boolean;
  /** Optional alignment command; defaults to updating the node's align attribute. */
  setAlignCommand?: (editor: Editor, align: DiagramAlign) => boolean;
  /** CSS class prefix applied to the resizable container (defaults to `node-${type}`). */
  resizeClassPrefix?: string;
  /** When true, skip the naming dialog on create and auto-generate a unique filename. */
  autoNameOnCreate?: boolean;
}

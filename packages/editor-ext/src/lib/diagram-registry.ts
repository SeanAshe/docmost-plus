import {
  Node,
  mergeAttributes,
  type CommandProps,
  type RawCommands,
} from "@tiptap/core";
import { EditorState, NodeSelection } from "@tiptap/pm/state";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ResizableNodeView } from "./resizable-nodeview";
import type { ResizableNodeViewDirection } from "./resizable-nodeview";
import {
  normalizeFileUrl,
  syncAltBadge,
  syncEmptyDiagramLabel,
} from "./media-utils";

export const BUILTIN_DIAGRAM_TYPES = [
  "drawio",
  "excalidraw",
  "mindmap",
] as const;

export type BuiltinDiagramType = (typeof BUILTIN_DIAGRAM_TYPES)[number];

export type DiagramType = string;

export type DiagramAlign = "left" | "center" | "right";

export const DIAGRAM_TYPE_PATTERN = /^[a-z][a-z0-9_-]{1,31}$/;

export type DiagramResizeOptions = {
  enabled: boolean;
  directions?: ResizableNodeViewDirection[];
  minWidth?: number;
  minHeight?: number;
  alwaysPreserveAspectRatio?: boolean;
  createCustomHandle?: (direction: ResizableNodeViewDirection) => HTMLElement;
  className?: {
    container?: string;
    wrapper?: string;
    handle?: string;
    resizing?: string;
  };
};

export interface DiagramOptions {
  HTMLAttributes: Record<string, any>;
  view: any;
  resize: DiagramResizeOptions | false;
}

export interface DiagramAttributes {
  src?: string;
  title?: string;
  alt?: string;
  size?: number;
  width?: number | string;
  height?: number;
  aspectRatio?: number;
  align?: string;
  attachmentId?: string;
  draftId?: string;
}

export interface CreateDiagramExtensionConfig {
  name: string;
  defaultAlign?: DiagramAlign;
  /**
   * Pixel dimension (width === height) signaling an empty diagram SVG
   * (e.g., 1 for drawio, 20 for excalidraw). Set to `null` to disable.
   * Defaults to `20`.
   */
  emptyDiagramSize?: number | null;
  /**
   * Optional node-specific command names registered alongside the generic
   * `setDiagram`, `setDiagramAlign`, and `setDiagramSize` commands.
   */
  commandNames?: {
    insert?: string;
    align?: string;
    size?: string;
  };
  /**
   * Whether to register `name` in the diagram type registry automatically.
   * Defaults to `true`.
   */
  registerType?: boolean;
}

export type MindmapResizeOptions = DiagramResizeOptions;

export interface MindmapOptions extends DiagramOptions {}

export interface MindmapAttributes extends DiagramAttributes {}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    diagram: {
      setDiagram: (
        type: DiagramType,
        attributes?: DiagramAttributes,
      ) => ReturnType;
      setDiagramAlign: (
        align: DiagramAlign,
        type?: DiagramType,
      ) => ReturnType;
      setDiagramSize: (
        width: number,
        height: number,
        type?: DiagramType,
      ) => ReturnType;
    };
    mindmap: {
      setMindmap: (attributes?: MindmapAttributes) => ReturnType;
      setMindmapAlign: (align: DiagramAlign) => ReturnType;
      setMindmapSize: (width: number, height: number) => ReturnType;
    };
  }
}

const registeredDiagramTypes = new Set<string>(BUILTIN_DIAGRAM_TYPES);
const registeredDiagramExtensions = new Map<string, Node<DiagramOptions, any>>();

export function isValidDiagramType(type: string): boolean {
  return typeof type === "string" && DIAGRAM_TYPE_PATTERN.test(type);
}

export function getDiagramTypes(): string[] {
  return Array.from(registeredDiagramTypes);
}

export function registerDiagramType(type: string): void {
  if (!isValidDiagramType(type)) {
    throw new Error(
      `Invalid diagram type "${type}". Expected pattern ${DIAGRAM_TYPE_PATTERN.source}.`,
    );
  }
  registeredDiagramTypes.add(type);
}

export function isDiagramNodeType(name: string | null | undefined): boolean {
  return typeof name === "string" && registeredDiagramTypes.has(name);
}

export function getDiagramExtension(
  type: string,
): Node<DiagramOptions, any> | undefined {
  return registeredDiagramExtensions.get(type);
}

export function getRegisteredDiagramExtensions(): Node<DiagramOptions, any>[] {
  return Array.from(registeredDiagramExtensions.values());
}

function resolveActiveDiagramType(
  state: EditorState,
  explicitType?: DiagramType,
  fallbackName?: string,
): string | null {
  if (explicitType) {
    return explicitType;
  }

  const { selection } = state;
  if (
    selection instanceof NodeSelection &&
    isDiagramNodeType(selection.node.type.name)
  ) {
    return selection.node.type.name;
  }

  return fallbackName ?? null;
}

function applyAlignment(container: HTMLElement, align: string) {
  if (align === "left") {
    container.style.justifyContent = "flex-start";
  } else if (align === "right") {
    container.style.justifyContent = "flex-end";
  } else {
    container.style.justifyContent = "center";
  }
}

export function createDiagramExtension<
  Options extends DiagramOptions = DiagramOptions,
>(config: CreateDiagramExtensionConfig): Node<Options, any> {
  const {
    name,
    defaultAlign = "center",
    emptyDiagramSize = 20,
    commandNames,
    registerType = true,
  } = config;

  if (registerType) {
    registerDiagramType(name);
  }

  const extension = Node.create<Options>({
    name,
    inline: false,
    group: "block",
    isolating: true,
    atom: true,
    defining: true,
    draggable: true,

    addOptions() {
      return {
        HTMLAttributes: {},
        view: null,
        resize: false,
      } as Options;
    },

    addAttributes() {
      return {
        src: {
          default: "",
          parseHTML: (element) => element.getAttribute("data-src"),
          renderHTML: (attributes) => ({
            "data-src": attributes.src,
          }),
        },
        title: {
          default: undefined,
          parseHTML: (element) => element.getAttribute("data-title"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-title": attributes.title,
          }),
        },
        alt: {
          default: undefined,
          parseHTML: (element) => element.getAttribute("data-alt"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-alt": attributes.alt,
          }),
        },
        width: {
          default: null,
          parseHTML: (element) => {
            const raw = element.getAttribute("data-width");
            if (!raw) return null;
            if (raw.endsWith("%")) return raw;
            const num = parseFloat(raw);
            return isNaN(num) ? null : num;
          },
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-width": attributes.width,
          }),
        },
        height: {
          default: null,
          parseHTML: (element) => {
            const raw = element.getAttribute("data-height");
            if (!raw) return null;
            const num = parseFloat(raw);
            return isNaN(num) ? null : num;
          },
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-height": attributes.height,
          }),
        },
        size: {
          default: null,
          parseHTML: (element) => element.getAttribute("data-size"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-size": attributes.size,
          }),
        },
        aspectRatio: {
          default: null,
          parseHTML: (element) => element.getAttribute("data-aspect-ratio"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-aspect-ratio": attributes.aspectRatio,
          }),
        },
        align: {
          default: defaultAlign,
          parseHTML: (element) => element.getAttribute("data-align"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-align": attributes.align,
          }),
        },
        draftId: { default: null, rendered: false },
        attachmentId: {
          default: undefined,
          parseHTML: (element) => element.getAttribute("data-attachment-id"),
          renderHTML: (attributes: DiagramAttributes) => ({
            "data-attachment-id": attributes.attachmentId,
          }),
        },
      };
    },

    parseHTML() {
      return [
        {
          tag: `div[data-type="${this.name}"]`,
        },
      ];
    },

    renderHTML({ HTMLAttributes }) {
      return [
        "div",
        mergeAttributes(
          { "data-type": this.name },
          this.options.HTMLAttributes,
          HTMLAttributes,
        ),
        [
          "img",
          {
            src: HTMLAttributes["data-src"],
            alt: HTMLAttributes["data-alt"] || HTMLAttributes["data-title"],
            title: HTMLAttributes["data-title"],
            width: HTMLAttributes["data-width"],
          },
        ],
      ];
    },

    addCommands() {
      const nodeCommands: Record<string, any> = {
        setDiagram:
          (type: DiagramType, attrs?: DiagramAttributes) =>
          ({ commands }: CommandProps) => {
            return commands.insertContent({
              type,
              attrs,
            });
          },

        setDiagramAlign:
          (align: DiagramAlign, type?: DiagramType) =>
          ({ commands, state }: CommandProps) => {
            const targetType = resolveActiveDiagramType(state, type, this.name);
            if (!targetType) return false;
            return commands.updateAttributes(targetType, { align });
          },

        setDiagramSize:
          (width: number, height: number, type?: DiagramType) =>
          ({ commands, state }: CommandProps) => {
            const targetType = resolveActiveDiagramType(state, type, this.name);
            if (!targetType) return false;
            return commands.updateAttributes(targetType, { width, height });
          },
      };

      if (commandNames?.insert) {
        nodeCommands[commandNames.insert] =
          (attrs?: DiagramAttributes) =>
          ({ commands }: CommandProps) => {
            return commands.insertContent({
              type: this.name,
              attrs,
            });
          };
      }

      if (commandNames?.align) {
        nodeCommands[commandNames.align] =
          (align: DiagramAlign) =>
          ({ commands }: CommandProps) =>
            commands.updateAttributes(this.name, { align });
      }

      if (commandNames?.size) {
        nodeCommands[commandNames.size] =
          (width: number, height: number) =>
          ({ commands }: CommandProps) =>
            commands.updateAttributes(this.name, { width, height });
      }

      return nodeCommands as Partial<RawCommands>;
    },

    addNodeView() {
      const resize = this.options.resize;

      if (!resize || !resize.enabled) {
        this.editor.isInitialized = true;
        return ReactNodeViewRenderer(this.options.view);
      }

      const {
        directions,
        minWidth,
        minHeight,
        alwaysPreserveAspectRatio,
        createCustomHandle,
        className,
      } = resize;

      return (props) => {
        const { node, getPos, editor } = props;

        if (!node.attrs.src) {
          editor.isInitialized = true;
          const reactView = ReactNodeViewRenderer(this.options.view);
          const view = reactView(props);

          const originalUpdate = view.update?.bind(view);
          view.update = (updatedNode, decorations, innerDecorations) => {
            if (updatedNode.attrs.src && !node.attrs.src) {
              return false;
            }
            if (originalUpdate) {
              return originalUpdate(updatedNode, decorations, innerDecorations);
            }
            return true;
          };

          return view;
        }

        const el = document.createElement("img");
        el.src = normalizeFileUrl(node.attrs.src);
        el.alt = node.attrs.alt || node.attrs.title || "";
        el.title = node.attrs.title || "";
        el.style.display = "block";
        el.style.maxWidth = "100%";
        el.style.borderRadius = "8px";

        let currentNode = node;

        const nodeView = new ResizableNodeView({
          element: el,
          editor,
          node,
          getPos,
          onResize: (w, h) => {
            el.style.width = `${w}px`;
            el.style.height = `${h}px`;
          },
          onCommit: () => {
            const pos = getPos();
            if (pos === undefined) return;

            this.editor
              .chain()
              .setNodeSelection(pos)
              .updateAttributes(this.name, {
                width: Math.round(el.offsetWidth),
                height: Math.round(el.offsetHeight),
              })
              .run();
          },
          onUpdate: (updatedNode, _decorations, _innerDecorations) => {
            if (updatedNode.type !== currentNode.type) {
              return false;
            }

            if (!updatedNode.attrs.src) {
              return false;
            }

            if (updatedNode.attrs.src !== currentNode.attrs.src) {
              el.src = normalizeFileUrl(updatedNode.attrs.src);
            }

            if (
              updatedNode.attrs.alt !== currentNode.attrs.alt ||
              updatedNode.attrs.title !== currentNode.attrs.title
            ) {
              el.title = updatedNode.attrs.title || "";
              el.alt = updatedNode.attrs.alt || updatedNode.attrs.title || "";
            }

            const w = updatedNode.attrs.width;
            const h = updatedNode.attrs.height;
            if (w != null) {
              el.style.width = `${w}px`;
            }
            if (h != null) {
              el.style.height = `${h}px`;
            }

            const align = updatedNode.attrs.align || defaultAlign;
            const container = nodeView.dom as HTMLElement;
            applyAlignment(container, align);

            if (emptyDiagramSize !== null && emptyDiagramSize > 0) {
              syncEmptyDiagramLabel(nodeView.wrapper, el, emptyDiagramSize);
            }
            syncAltBadge(nodeView.wrapper, updatedNode.attrs.alt);

            currentNode = updatedNode;
            return true;
          },
          options: {
            directions,
            min: {
              width: minWidth,
              height: minHeight,
            },
            preserveAspectRatio: alwaysPreserveAspectRatio === true,
            createCustomHandle,
            className,
          },
        });

        const dom = nodeView.dom as HTMLElement;

        syncAltBadge(nodeView.wrapper, node.attrs.alt);

        applyAlignment(dom, node.attrs.align || defaultAlign);

        // Handle percentage width backward compat
        const widthAttr = node.attrs.width;
        if (typeof widthAttr === "string" && widthAttr.endsWith("%")) {
          requestAnimationFrame(() => {
            const parentEl = dom.parentElement;
            if (parentEl) {
              const containerWidth = parentEl.clientWidth;
              const pctValue = parseInt(widthAttr, 10);
              if (!isNaN(pctValue) && containerWidth > 0) {
                const pxWidth = Math.round(containerWidth * (pctValue / 100));
                el.style.width = `${pxWidth}px`;
                if (node.attrs.aspectRatio) {
                  el.style.height = `${Math.round(pxWidth / node.attrs.aspectRatio)}px`;
                }
              }
            }
            dom.style.visibility = "";
            dom.style.pointerEvents = "";
          });
        }

        // Show skeleton background while image loads from server
        dom.style.pointerEvents = "none";
        el.classList.add("media-pulse");

        const finishLoading = () => {
          if (emptyDiagramSize !== null && emptyDiagramSize > 0) {
            syncEmptyDiagramLabel(nodeView.wrapper, el, emptyDiagramSize);
          }
          dom.style.pointerEvents = "";
          el.classList.remove("media-pulse");
        };
        el.onload = finishLoading;
        el.onerror = finishLoading;

        return nodeView;
      };
    },
  });

  if (registerType) {
    registeredDiagramExtensions.set(
      name,
      extension as unknown as Node<DiagramOptions, any>,
    );
  }

  return extension;
}

export const Mindmap = createDiagramExtension<MindmapOptions>({
  name: "mindmap",
  defaultAlign: "center",
  emptyDiagramSize: 20,
  commandNames: {
    insert: "setMindmap",
    align: "setMindmapAlign",
    size: "setMindmapSize",
  },
});

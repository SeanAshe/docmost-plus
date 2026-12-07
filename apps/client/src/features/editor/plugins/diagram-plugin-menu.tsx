import { Suspense, useCallback } from "react";
import { NodeBubbleMenu } from "@/features/editor/components/bubble-menu/node-bubble-menu";
import { findParentNode, posToDOMRect, useEditorState } from "@tiptap/react";
import { useSetAtom } from "jotai";
import { Node as PMNode } from "@tiptap/pm/model";
import { isEditorReady } from "@docmost/editor-ext";
import {
  EditorMenuProps,
  ShouldShowProps,
} from "@/features/editor/components/table/types/types";
import { ActionIcon, Tooltip } from "@mantine/core";
import clsx from "clsx";
import {
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignRight,
  IconDownload,
  IconEdit,
  IconTrash,
  IconZoomIn,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { getFileUrl } from "@/lib/config";
import { useAltTextControl } from "@/features/editor/components/common/use-alt-text-control";
import { lightboxRequestAtom } from "@/features/editor/atoms/editor-atoms";
import { DiagramActionsMenu } from "@/features/editor/components/common/diagram-actions-menu";
import { useDiagramEditor } from "@/features/editor/components/common/use-diagram-editor";
import classes from "@/features/editor/components/common/toolbar-menu.module.css";
import type { DiagramAlign, DiagramPlugin } from "./diagram-plugin.types";
import { getDiagramPlugins } from "./diagram-registry";
import { ensureBuiltinDiagramPlugins } from "./builtin-diagram-plugins";

interface DiagramPluginMenuProps extends EditorMenuProps {
  plugin: DiagramPlugin;
}

export function DiagramPluginMenu({ editor, plugin }: DiagramPluginMenuProps) {
  const { type, Editor: EditorComponent, setAlignCommand } = plugin;
  const { t } = useTranslation();
  const setLightboxRequest = useSetAtom(lightboxRequestAtom);
  const editing = useDiagramEditor(editor, type);

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) {
        return null;
      }

      const attrs = ctx.editor.getAttributes(type);
      return {
        isActive: ctx.editor.isActive(type),
        isAlignLeft: ctx.editor.isActive(type, { align: "left" }),
        isAlignCenter: ctx.editor.isActive(type, { align: "center" }),
        isAlignRight: ctx.editor.isActive(type, { align: "right" }),
        src: attrs?.src || null,
        attachmentId: attrs?.attachmentId || null,
        alt: attrs?.alt || "",
      };
    },
  });

  const shouldShow = useCallback(
    ({ state }: ShouldShowProps) => {
      if (!state) {
        return false;
      }

      return editor.isActive(type) && Boolean(editor.getAttributes(type)?.src);
    },
    [editor, type],
  );

  const getReferencedVirtualElement = useCallback(() => {
    if (!isEditorReady(editor)) return;
    const { selection } = editor.state;
    const predicate = (node: PMNode) => node.type.name === type;
    const parent = findParentNode(predicate)(selection);

    if (parent) {
      const dom = editor.view.nodeDOM(parent.pos) as HTMLElement;
      const domRect = dom.getBoundingClientRect();
      return {
        getBoundingClientRect: () => domRect,
        getClientRects: () => [domRect],
      };
    }

    const domRect = posToDOMRect(editor.view, selection.from, selection.to);
    return {
      getBoundingClientRect: () => domRect,
      getClientRects: () => [domRect],
    };
  }, [editor, type]);

  const setAlign = useCallback(
    (align: DiagramAlign) => {
      if (setAlignCommand) {
        setAlignCommand(editor, align);
        return;
      }
      editor
        .chain()
        .focus(undefined, { scrollIntoView: false })
        .updateAttributes(type, { align })
        .run();
    },
    [editor, setAlignCommand, type],
  );

  const alignLeft = useCallback(() => setAlign("left"), [setAlign]);
  const alignCenter = useCallback(() => setAlign("center"), [setAlign]);
  const alignRight = useCallback(() => setAlign("right"), [setAlign]);

  const handleDownload = useCallback(() => {
    if (!editorState?.src) return;
    const url = getFileUrl(editorState.src);
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    a.click();
  }, [editorState?.src]);

  const handleDelete = useCallback(() => {
    editor.commands.deleteSelection();
  }, [editor]);

  const {
    button: altTextButton,
    panel: altTextPanel,
    isEditing: isEditingAlt,
  } = useAltTextControl({
    editor,
    nodeName: type,
    currentAlt: editorState?.alt || "",
  });

  return (
    <>
      <NodeBubbleMenu
        editor={editor}
        pluginKey={`${type}-menu`}
        ref={(element) => {
          if (element) element.style.zIndex = "99";
        }}
        updateDelay={0}
        getReferencedVirtualElement={getReferencedVirtualElement}
        options={{
          placement: "top",
          offset: 8,
          flip: false,
        }}
        shouldShow={shouldShow}
      >
        {isEditingAlt ? (
          altTextPanel
        ) : (
          <div className={classes.toolbar}>
            <Tooltip
              position="top"
              label={t("Align left")}
              withinPortal={false}
            >
              <ActionIcon
                onClick={alignLeft}
                size="lg"
                aria-label={t("Align left")}
                variant="subtle"
                className={clsx({
                  [classes.active]: editorState?.isAlignLeft,
                })}
              >
                <IconLayoutAlignLeft size={18} />
              </ActionIcon>
            </Tooltip>

            <Tooltip
              position="top"
              label={t("Align center")}
              withinPortal={false}
            >
              <ActionIcon
                onClick={alignCenter}
                size="lg"
                aria-label={t("Align center")}
                variant="subtle"
                className={clsx({
                  [classes.active]: editorState?.isAlignCenter,
                })}
              >
                <IconLayoutAlignCenter size={18} />
              </ActionIcon>
            </Tooltip>

            <Tooltip
              position="top"
              label={t("Align right")}
              withinPortal={false}
            >
              <ActionIcon
                onClick={alignRight}
                size="lg"
                aria-label={t("Align right")}
                variant="subtle"
                className={clsx({
                  [classes.active]: editorState?.isAlignRight,
                })}
              >
                <IconLayoutAlignRight size={18} />
              </ActionIcon>
            </Tooltip>

            <div className={classes.divider} />

            {altTextButton}

            <div className={classes.divider} />

            <Tooltip position="top" label={t("Expand")} withinPortal={false}>
              <ActionIcon
                onClick={() =>
                  editorState?.src &&
                  setLightboxRequest({
                    src: getFileUrl(editorState.src),
                    type: "image",
                  })
                }
                size="lg"
                aria-label={t("Expand")}
                variant="subtle"
              >
                <IconZoomIn size={18} />
              </ActionIcon>
            </Tooltip>

            <Tooltip position="top" label={t("Edit")} withinPortal={false}>
              <ActionIcon
                onClick={editing.openSelected}
                size="lg"
                aria-label={t("Edit")}
                variant="subtle"
                loading={editing.loading}
              >
                <IconEdit size={18} />
              </ActionIcon>
            </Tooltip>

            <DiagramActionsMenu
              editor={editor}
              type={type}
              hasAttachment={Boolean(editorState?.attachmentId)}
            />

            <Tooltip position="top" label={t("Download")} withinPortal={false}>
              <ActionIcon
                onClick={handleDownload}
                size="lg"
                aria-label={t("Download")}
                variant="subtle"
              >
                <IconDownload size={18} />
              </ActionIcon>
            </Tooltip>

            <Tooltip position="top" label={t("Delete")} withinPortal={false}>
              <ActionIcon
                onClick={handleDelete}
                size="lg"
                aria-label={t("Delete")}
                variant="subtle"
              >
                <IconTrash size={18} />
              </ActionIcon>
            </Tooltip>
          </div>
        )}
      </NodeBubbleMenu>

      {editing.session && (
        <Suspense fallback={null}>
          <EditorComponent session={editing.session} onClose={editing.close} />
        </Suspense>
      )}
    </>
  );
}

export function DiagramPluginMenus({ editor }: EditorMenuProps) {
  ensureBuiltinDiagramPlugins();
  const plugins = getDiagramPlugins();

  return (
    <>
      {plugins.map((plugin) => {
        if (plugin.Menu) {
          const CustomMenu = plugin.Menu;
          return <CustomMenu key={plugin.type} editor={editor} />;
        }
        return (
          <DiagramPluginMenu
            key={plugin.type}
            editor={editor}
            plugin={plugin}
          />
        );
      })}
    </>
  );
}

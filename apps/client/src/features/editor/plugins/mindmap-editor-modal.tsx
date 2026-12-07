import { useEffect, useRef, useState } from "react";
import { Button, Group, useComputedColorScheme } from "@mantine/core";
import ReactClearModal from "react-clear-modal";
import { useTranslation } from "react-i18next";
import {
  TreeEditorCanvas,
  loadTreeFromBlob,
  type MindmapEditorHandle,
  type TreeDiagramData,
} from "@docmost/mindmap-plugin";
import {
  type DiagramEditorProps,
  useDiagramDraft,
} from "@/features/editor/components/common/use-diagram-draft";
import { notifyDiagramSaveError } from "@/features/editor/components/common/diagram-save-error";

export function MindmapEditorModal(props: DiagramEditorProps) {
  const { session } = props;
  const { t } = useTranslation();
  const theme = useComputedColorScheme();
  const canvasRef = useRef<MindmapEditorHandle>(null);
  const [initialData, setInitialData] = useState<
    TreeDiagramData | null | undefined
  >(session.initial ? undefined : null);
  const draft = useDiagramDraft(props);

  useEffect(() => {
    if (!session.initial) {
      setInitialData(null);
      return;
    }
    let active = true;
    loadTreeFromBlob(session.initial)
      .then((data) => {
        if (active) setInitialData(data);
      })
      .catch((error) => {
        if (active) {
          notifyDiagramSaveError(error);
          props.onClose();
        }
      });
    return () => {
      active = false;
    };
  }, [session]);

  async function exportSvg() {
    if (!canvasRef.current) {
      throw new Error("Diagram editor is still loading");
    }
    return canvasRef.current.exportSvg();
  }

  useEffect(() => {
    if (initialData === undefined) return;
    const timer = setInterval(
      () => draft.autosave(exportSvg),
      session.previousAttachmentId ? 60_000 : 30_000,
    );
    return () => clearInterval(timer);
  }, [initialData, session]);

  return (
    <ReactClearModal
      isOpen
      onRequestClose={draft.requestClose}
      disableCloseOnBgClick
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)", padding: 0, zIndex: 200 }}
      contentProps={{ style: { padding: 0, width: "90vw" } }}
    >
      <Group
        justify="flex-end"
        wrap="nowrap"
        bg="var(--mantine-color-body)"
        p="xs"
      >
        <Button
          onClick={() => draft.publish(exportSvg)}
          size="compact-sm"
          disabled={initialData === undefined}
          loading={draft.isPublishing}
        >
          {t("Save & Exit")}
        </Button>
        <Button
          onClick={draft.requestClose}
          disabled={draft.isPublishing}
          color="red"
          size="compact-sm"
        >
          {t("Exit")}
        </Button>
      </Group>
      <div style={{ height: "90vh" }}>
        {initialData !== undefined && (
          <TreeEditorCanvas
            ref={canvasRef}
            initialData={initialData}
            theme={theme === "dark" ? "dark" : "light"}
            readOnly={draft.isPublishing}
            onChange={draft.markChanged}
            style={{ width: "100%", height: "100%" }}
          />
        )}
      </div>
    </ReactClearModal>
  );
}

export default MindmapEditorModal;

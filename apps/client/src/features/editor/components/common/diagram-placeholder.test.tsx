import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { DiagramPlaceholder } from "./diagram-placeholder";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createEditor(
  existingNodes: Array<{ type: string; attrs: Record<string, unknown> }> = [],
  options: { isEditable?: boolean; pageId?: string } = {},
) {
  const { isEditable = true, pageId = "page-1" } = options;
  return {
    isEditable,
    storage: pageId ? { pageId } : {},
    state: {
      doc: {
        descendants: (visit: (node: object) => void) => {
          for (const item of existingNodes) {
            visit({ type: { name: item.type }, attrs: item.attrs });
          }
        },
      },
    },
  } as unknown as Editor;
}

function createNode(type: string, attrs: Record<string, unknown> = {}) {
  return { type: { name: type }, attrs } as unknown as PMNode;
}

describe("DiagramPlaceholder", () => {
  it("skips DiagramNameDialog and auto-names MindTree on double-click", () => {
    const onOpen = vi.fn();
    render(
      <MantineProvider env="test">
        <DiagramPlaceholder
          editor={createEditor()}
          node={createNode("mindmap")}
          selected={false}
          type="mindmap"
          onOpen={onOpen}
        />
      </MantineProvider>,
    );

    fireEvent.click(screen.getByText("Double-click to edit MindTree"), {
      detail: 2,
    });

    expect(onOpen).toHaveBeenCalledExactlyOnceWith("MindTree.mindmap.svg");
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });

  it("increments auto-generated MindTree name when one already exists on the page", () => {
    const onOpen = vi.fn();
    render(
      <MantineProvider env="test">
        <DiagramPlaceholder
          editor={createEditor([
            { type: "mindmap", attrs: { title: "MindTree.mindmap.svg" } },
          ])}
          node={createNode("mindmap")}
          selected={false}
          type="mindmap"
          onOpen={onOpen}
        />
      </MantineProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit diagram" }));

    expect(onOpen).toHaveBeenCalledExactlyOnceWith("MindTree 2.mindmap.svg");
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });

  it("reuses existing .svg title for MindTree when already set on the node", () => {
    const onOpen = vi.fn();
    render(
      <MantineProvider env="test">
        <DiagramPlaceholder
          editor={createEditor()}
          node={createNode("mindmap", { title: "Org Chart.mindmap.svg" })}
          selected={false}
          type="mindmap"
          onOpen={onOpen}
        />
      </MantineProvider>,
    );

    fireEvent.click(screen.getByText("Double-click to edit MindTree"), {
      detail: 2,
    });

    expect(onOpen).toHaveBeenCalledExactlyOnceWith("Org Chart.mindmap.svg");
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });

  it.each([
    ["drawio", "Double-click to edit Draw.io diagram"],
    ["excalidraw", "Double-click to edit Excalidraw diagram"],
  ] as const)(
    "still opens DiagramNameDialog for %s instead of auto-naming",
    (type, placeholder) => {
      const onOpen = vi.fn();
      render(
        <MantineProvider env="test">
          <DiagramPlaceholder
            editor={createEditor()}
            node={createNode(type)}
            selected={false}
            type={type}
            onOpen={onOpen}
          />
        </MantineProvider>,
      );

      fireEvent.click(screen.getByText(placeholder), { detail: 2 });

      expect(onOpen).not.toHaveBeenCalled();
      expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy();
    },
  );
});

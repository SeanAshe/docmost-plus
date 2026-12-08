import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { PageEditMode } from "@/features/user/types/user.types";
import { PageEditModeToggle } from "./page-state-pref";

const changeEditModeMock = vi.fn();
let currentEditMode: PageEditMode = PageEditMode.Read;

vi.mock("@/ee/page-verification/hooks/use-page-edit-mode", () => ({
  usePageEditMode: () => ({
    editMode: currentEditMode,
    changeEditMode: changeEditModeMock,
  }),
}));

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
  currentEditMode = PageEditMode.Read;
});

describe("PageEditModeToggle", () => {
  it("switches from Viewing to Editing when pressing Ctrl+Q", () => {
    currentEditMode = PageEditMode.Read;
    render(
      <MantineProvider env="test">
        <PageEditModeToggle pageId="page-1" />
      </MantineProvider>,
    );

    const event = new KeyboardEvent("keydown", {
      key: "q",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.documentElement.dispatchEvent(event);

    expect(changeEditModeMock).toHaveBeenCalledTimes(1);
    expect(changeEditModeMock).toHaveBeenCalledWith(PageEditMode.Edit);
    expect(event.defaultPrevented).toBe(true);
  });

  it("switches from Editing to Viewing when pressing Ctrl+Q", () => {
    currentEditMode = PageEditMode.Edit;
    render(
      <MantineProvider env="test">
        <PageEditModeToggle pageId="page-1" />
      </MantineProvider>,
    );

    const event = new KeyboardEvent("keydown", {
      key: "q",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.documentElement.dispatchEvent(event);

    expect(changeEditModeMock).toHaveBeenCalledTimes(1);
    expect(changeEditModeMock).toHaveBeenCalledWith(PageEditMode.Read);
    expect(event.defaultPrevented).toBe(true);
  });

  it("triggers Ctrl+Q even when focused inside a contenteditable editor", () => {
    currentEditMode = PageEditMode.Edit;
    render(
      <MantineProvider env="test">
        <div>
          <PageEditModeToggle pageId="page-1" />
          <div data-testid="editor" contentEditable="true" tabIndex={0} />
        </div>
      </MantineProvider>,
    );

    const editorEl = screen.getByTestId("editor");
    editorEl.focus();
    fireEvent.keyDown(editorEl, { key: "q", ctrlKey: true });

    expect(changeEditModeMock).toHaveBeenCalledTimes(1);
    expect(changeEditModeMock).toHaveBeenCalledWith(PageEditMode.Read);
  });

  it("does not trigger Ctrl+Q when a visible modal dialog is open", () => {
    currentEditMode = PageEditMode.Read;
    render(
      <MantineProvider env="test">
        <div>
          <PageEditModeToggle pageId="page-1" />
          <div data-testid="modal" aria-modal="true" />
        </div>
      </MantineProvider>,
    );

    const modalEl = screen.getByTestId("modal");
    modalEl.getClientRects = () =>
      [{ width: 400, height: 300 }] as unknown as DOMRectList;

    const event = new KeyboardEvent("keydown", {
      key: "q",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.documentElement.dispatchEvent(event);

    expect(changeEditModeMock).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});

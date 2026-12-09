import { act, render, screen, fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { I18nProvider } from "../i18n";
import { Button, Modal, ErrorState, Skeleton, Toast, ToastProvider, type ToastApi } from "./index";

describe("ui kit", () => {
  it("Button disabled sets attribute and title tooltip", () => {
    render(<Button disabled title="Not allowed">Go</Button>);
    const b = screen.getByRole("button");
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.getAttribute("title")).toBe("Not allowed");
  });
  it("Modal closes on Escape, has aria-modal, renders nothing when closed", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal title="T" open onClose={onClose}>body</Modal>);
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    rerender(<Modal title="T" open={false} onClose={onClose}>body</Modal>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("Modal focuses first focusable and traps Tab", () => {
    render(
      <Modal title="T" open onClose={() => {}} footer={<button>Last</button>}>
        <input aria-label="in" />
      </Modal>,
    );
    const first = screen.getByRole("button", { name: /close/i });
    const last = screen.getByRole("button", { name: "Last" });
    expect(document.activeElement).toBe(first);
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });
  it("ErrorState shows retry only with onRetry", () => {
    const { rerender } = render(<ErrorState title="E" body="b" />);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ErrorState title="E" body="b" onRetry={() => {}} />);
    expect(screen.getByRole("button")).toBeTruthy();
  });
  it("Skeleton renders lines rows", () => {
    const { container } = render(<Skeleton lines={3} />);
    expect(container.querySelectorAll(".skeleton")).toHaveLength(3);
  });
  it("Toast has role status", () => {
    render(<Toast message="Saved" />);
    expect(screen.getByRole("status").textContent).toContain("Saved");
  });
  it("ToastProvider translates messages shown from outside the tree (main.tsx's preference error)", () => {
    const api = createRef<ToastApi>();
    render(
      <I18nProvider lang="vi">
        <ToastProvider apiRef={api}>
          <p>app</p>
        </ToastProvider>
      </I18nProvider>,
    );
    act(() => api.current!.show("Could not save your preferences."));
    expect(screen.getByRole("status").textContent).toContain("Không thể lưu tùy chọn của bạn.");
  });
  it("ErrorState retry label is translated in vi", () => {
    render(
      <I18nProvider lang="vi">
        <ErrorState title="E" body="b" onRetry={() => {}} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button").textContent).toContain("Thử lại");
  });
});

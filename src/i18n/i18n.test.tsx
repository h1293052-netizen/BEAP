import { render } from "@testing-library/react";
import { useRef } from "react";
import { translate, translateInterfaceText, useAutoTranslate } from "./index";

describe("i18n", () => {
  it("translates interface strings", () =>
    expect(translate("vi", "Production readiness")).toBe("Sẵn sàng sản xuất"));
  it("falls back to English then key", () => {
    expect(translate("vi", "Totally unknown")).toBe("Totally unknown");
    expect(translate("en", "Production readiness")).toBe("Production readiness");
  });
  it("interpolates", () =>
    expect(translate("en", "{count} open issues", { count: 3 })).toBe("3 open issues"));
  it("keeps prototype regex translations", () =>
    expect(translateInterfaceText("3 fields confirmed")).toBe("3 trường đã xác nhận"));
  it("useAutoTranslate rewrites text but not .paper content", () => {
    const Probe = ({ lang }: { lang: "en" | "vi" }) => {
      const ref = useRef<HTMLDivElement>(null);
      useAutoTranslate(ref, lang);
      return (
        <div ref={ref}>
          <p>Operations workspace</p>
          <div className="paper">Operations workspace</div>
        </div>
      );
    };
    const { container, unmount } = render(<Probe lang="vi" />);
    expect(container.querySelector("p")!.textContent).toBe("Không gian vận hành");
    expect(container.querySelector(".paper")!.textContent).toBe("Operations workspace");
    unmount();
    const en = render(<Probe lang="en" />);
    expect(en.container.querySelector("p")!.textContent).toBe("Operations workspace");
  });
});

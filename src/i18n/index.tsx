import { createContext, useContext, useEffect, type ReactNode, type RefObject } from "react";
import { en } from "./en";
import { vi } from "./vi";
import { viInterface } from "./viInterface";

export type Lang = "en" | "vi";

export function translate(
  lang: Lang,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const raw = lang === "vi" ? (viInterface[key] ?? vi[key] ?? en[key] ?? key) : (en[key] ?? key);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

const LangContext = createContext<Lang>("en");

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = (): Lang => useContext(LangContext);

export function useT(): (key: string, vars?: Record<string, string | number>) => string {
  const lang = useLang();
  return (key, vars) => translate(lang, key, vars);
}

export const translateInterfaceText = (text: string) => {
  if (viInterface[text]) return viInterface[text];
  if (text.includes(" · Evidence: ")) return text.replace(" · Evidence: ", " · Bằng chứng: ");
  if (/^Clarification email sent for \S+ .+\. Waiting for reply\.$/.test(text))
    return text.replace(
      /^Clarification email sent for (\S+) (.+)\. Waiting for reply\.$/,
      "Đã gửi email yêu cầu làm rõ cho $1 ($2). Đang chờ phản hồi.",
    );
  if (/^\d+ fields confirmed$/.test(text))
    return text.replace("fields confirmed", "trường đã xác nhận");
  if (/^\d+ review-confidence fields left for manual checking$/.test(text))
    return text.replace(
      "review-confidence fields left for manual checking",
      "trường cần rà soát được để lại cho kiểm tra thủ công",
    );
  if (/^\d+ panels · gap \d+$/.test(text))
    return text.replace(/^(\d+) panels · gap (\d+)$/, "$1 tấm · thiếu $2");
  if (/^Approved wastage rate v\d+ · /.test(text))
    return text.replace("Approved wastage rate", "Tỷ lệ hao hụt đã duyệt");
  if (/^SO-1024 · Customer A · \d+ oak dining tables$/.test(text))
    return text.replace("oak dining tables", "bàn ăn gỗ sồi");
  if (text.endsWith(" stock detail")) return text.replace(" stock detail", " · chi tiết tồn kho");
  if (/^Review (CI|PL|BL|DN)-1024$/.test(text)) return text.replace("Review", "Rà soát");
  if (/^\d+ of \d+$/.test(text)) return text.replace("of", "trên");
  if (/^\d+ of 4 documents$/.test(text))
    return text.replace("of", "trên").replace("documents", "chứng từ");
  if (/^\d+ source documents$/.test(text))
    return text.replace("source documents", "chứng từ nguồn");
  if (/^\d+ open differences?$/.test(text))
    return text.replace(/open differences?/, "khác biệt chưa xử lý");
  if (/^\d+ panels remain uncovered$/.test(text))
    return text.replace("panels remain uncovered", "tấm vẫn chưa được đáp ứng");
  if (/^SO-1024 has \d+ open source differences? across four documents\.$/.test(text))
    return text
      .replace("has", "có")
      .replace(/open source differences?/, "khác biệt nguồn chưa xử lý")
      .replace("across four documents.", "trên bốn chứng từ.");
  if (/^SO-26041 needs \d+ panels with a current gap of \d+ panels\.$/.test(text))
    return text
      .replace("needs", "cần")
      .replace("panels with a current gap of", "tấm, hiện còn thiếu")
      .replace(/ panels\.$/, " tấm.");
  if (/^Oak panels · \d+ available$/.test(text))
    return text.replace("Oak panels", "Tấm gỗ sồi").replace("available", "khả dụng");
  if (/^Steel kits · \d+ available$/.test(text))
    return text.replace("Steel kits", "Bộ thép").replace("available", "khả dụng");
  if (/^Available \d+$/.test(text)) return text.replace("Available", "Khả dụng");
  if (/^Need \d+$/.test(text)) return text.replace("Need", "Nhu cầu");
  if (/^\d+ panels$/.test(text)) return text.replace("panels", "tấm");
  if (/^\d+ tables$/.test(text)) return text.replace("tables", "bàn");
  if (/^\d+ kits$/.test(text)) return text.replace("kits", "bộ");
  if (/^\d+ records$/.test(text)) return text.replace("records", "bản ghi");
  if (/^Based on \d+ sample records$/.test(text))
    return text.replace("Based on", "Dựa trên").replace("sample records", "bản ghi mẫu");
  if (/^Approve \d+(?:\.\d+)?% as new version$/.test(text))
    return text.replace("Approve", "Phê duyệt").replace("as new version", "làm phiên bản mới");
  if (/^\d+ materials$/.test(text)) return text.replace("materials", "vật liệu");
  if (/^\d+(?:\.\d+)? h saved$/.test(text)) return text.replace("h saved", "giờ tiết kiệm");
  if (/^\d+ documents read successfully$/.test(text))
    return text.replace("documents read successfully", "chứng từ đã được đọc thành công");
  if (/^\d+ documents read; bill of lading is still missing$/.test(text))
    return text.replace(
      "documents read; bill of lading is still missing",
      "chứng từ đã được đọc; vẫn còn thiếu vận đơn",
    );
  if (/^\d+ fields confirmed\. \d+ needs? your check\.$/.test(text)) {
    const [, confirmed, review] =
      text.match(/^(\d+) fields confirmed\. (\d+) needs? your check\.$/) || [];
    return `Đã xác nhận ${confirmed} trường. ${review} trường cần bạn kiểm tra.`;
  }
  if (/^Confirmed \d+ high-confidence fields$/.test(text)) {
    const count = text.match(/\d+/)?.[0] || "0";
    return `Đã xác nhận ${count} trường có độ tin cậy cao`;
  }
  if (text.startsWith("Switched to ")) return text.replace("Switched to", "Đã chuyển sang");
  if (text.endsWith(" highlighted")) {
    const target = text.replace(" highlighted", "");
    const [object, field] = target.split(" · ");
    return `${object}${field ? ` · ${viInterface[field] || field}` : ""} đã được tô sáng`;
  }
  if (text.includes(" submitted")) return text.replace(" submitted", " đã được gửi");
  if (text.includes(" saved")) return text.replace(" saved", " đã được lưu");
  if (text.includes(" verified")) return text.replace(" verified", " đã được xác minh");
  if (text.includes(" restored")) return text.replace(" restored", " đã được khôi phục");
  if (text.endsWith(" removed from this selection"))
    return `${text.replace(" removed from this selection", "")} đã được xóa khỏi lựa chọn`;
  if (text.endsWith(" document type updated"))
    return `Đã cập nhật loại chứng từ cho ${text.replace(" document type updated", "")}`;
  if (/^\d+\/\d+ confirmed$/.test(text)) return text.replace("confirmed", "đã xác nhận");
  if (text.startsWith("Source location:"))
    return text.replace("Source location:", "Vị trí nguồn:").replace("original", "giá trị gốc");
  if (text.startsWith("Verify ") && text.endsWith(" from original"))
    return text.replace("Verify", "Xác minh").replace("from original", "từ bản gốc");
  if (text.startsWith("Original extraction:"))
    return text
      .replace("Original extraction:", "Trích xuất ban đầu:")
      .replace("edited by", "được sửa bởi");
  if (text.includes(" confidence · source:"))
    return text
      .replace("High confidence", "Độ tin cậy cao")
      .replace("Review confidence", "Cần rà soát")
      .replace("source:", "nguồn:");
  if (text.endsWith(" is not present in this source"))
    return `${text.replace(" is not present in this source", "")} không có trong nguồn này`;
  if (text.endsWith(" saved with its modification reason")) {
    const field = text.replace(" saved with its modification reason", "");
    return `${viInterface[field] || field} đã được lưu cùng lý do chỉnh sửa`;
  }
  if (text.includes(" verified for "))
    return text.replace(/^(.+) verified for (.+)$/, (_, field, object) => {
      const translatedField = viInterface[field] || field;
      return `Đã xác minh ${translatedField.toLowerCase()} cho ${object}`;
    });
  if (text.startsWith("Verified ") && text.endsWith(" extraction")) {
    const field = text.slice("Verified ".length, -" extraction".length);
    return `Đã xác minh trích xuất ${(viInterface[field] || field).toLowerCase()}`;
  }
  if (text.startsWith("Corrected extracted ")) {
    const field = text.slice("Corrected extracted ".length);
    return `Đã sửa nội dung trích xuất ${(viInterface[field] || field).toLowerCase()}`;
  }
  if (text.endsWith(" sample state loaded")) {
    const preset = text.slice(0, -" sample state loaded".length);
    return `Đã tải trạng thái mẫu ${viInterface[preset] || preset}`;
  }
  return text;
};

export function useAutoTranslate(rootRef: RefObject<HTMLElement | null>, lang: Lang): void {
  useEffect(() => {
    if (lang !== "vi") return;
    const root = rootRef.current;
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (
        parent &&
        !parent.closest(".paper") &&
        !parent.closest("[data-preserve-language]") &&
        !["SCRIPT", "STYLE", "OPTION"].includes(parent.tagName)
      ) {
        const original = node.nodeValue || "";
        const trimmed = original.trim();
        const translated = translateInterfaceText(trimmed);
        if (trimmed && translated !== trimmed) {
          node.nodeValue = original.replace(trimmed, translated);
        }
      }
      node = walker.nextNode();
    }
    root
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[placeholder]")
      .forEach((input) => {
        const placeholder = input.getAttribute("placeholder") || "";
        const translated = viInterface[placeholder];
        if (translated) input.setAttribute("placeholder", translated);
      });
  });
}

# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: settings.spec.ts >> preferences >> Vietnamese and dark mode survive a reload
- Location: e2e/settings.spec.ts:5:3

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: locator.click: Test timeout of 60000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /Dark/ })

```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - complementary [ref=f1e4]:
    - link "Koda · Về Tổng quan" [ref=f1e5] [cursor=pointer]:
      - /url: /
      - generic [aria-hidden] [ref=f1e6]: KODΛ
      - generic [ref=f1e7]: KodaFlow · Không gian vận hành
    - generic [ref=f1e8]: Demo Dữ liệu mẫu
    - navigation "Menu chính" [ref=f1e10]:
      - link "Tổng quan" [ref=f1e12] [cursor=pointer]:
        - /url: /
      - generic [ref=f1e16]:
        - button "Lập kế hoạch vật liệu" [expanded] [ref=f1e17] [cursor=pointer]
        - generic [ref=f1e23]:
          - generic [ref=f1e24]: Tồn kho & kế hoạch
          - link "Tồn kho" [ref=f1e25] [cursor=pointer]:
            - /url: /planning/stock
        - generic [ref=f1e27]:
          - generic [ref=f1e28]: Sử dụng & sẵn sàng
          - link "Yêu cầu vật liệu" [ref=f1e29] [cursor=pointer]:
            - /url: /planning/requisitions
      - link "Thông báo 2" [ref=f1e33] [cursor=pointer]:
        - /url: /notifications
        - generic [ref=f1e36]: Thông báo
        - emphasis [ref=f1e37]: "2"
    - link "Cài đặt" [ref=f1e38] [cursor=pointer]:
      - /url: /settings
  - generic [ref=f1e42]:
    - banner [ref=f1e43]:
      - generic [ref=f1e44]:
        - link "Tổng quan" [ref=f1e45] [cursor=pointer]:
          - /url: /
        - generic [ref=f1e48]: Cài đặt
      - generic [ref=f1e49]:
        - button "Cỡ chữ" [ref=f1e51] [cursor=pointer]: Aa
        - 'button "Ngôn ngữ: VI" [ref=f1e52] [cursor=pointer]': VI
        - link "Thông báo" [ref=f1e55] [cursor=pointer]:
          - /url: /notifications
          - generic [ref=f1e58]: "2"
        - button "Lan Nhân viên kho" [ref=f1e60] [cursor=pointer]:
          - generic [aria-hidden] [ref=f1e61]: L
          - generic [ref=f1e62]:
            - generic [ref=f1e63]: Lan
            - generic [ref=f1e64]: Nhân viên kho
    - main [ref=f1e67]:
      - heading "Cài đặt" [level=1] [ref=f1e70]
      - generic [ref=f1e71]:
        - generic [ref=f1e72]:
          - heading "Ngôn ngữ không gian làm việc" [level=3] [ref=f1e73]
          - paragraph [ref=f1e74]: Cập nhật điều hướng, các điều khiển dùng chung và nhãn của màn hình hiện tại. Nội dung chứng từ gốc không thay đổi.
          - generic [ref=f1e75]:
            - button "English Ngôn ngữ mặc định của không gian làm việc" [ref=f1e76] [cursor=pointer]:
              - generic [ref=f1e77]: English
              - generic [ref=f1e78]: Ngôn ngữ mặc định của không gian làm việc
            - button "Tiếng Việt Giao diện tiếng Việt" [active] [pressed] [ref=f1e79] [cursor=pointer]:
              - generic [ref=f1e80]: Tiếng Việt
              - generic [ref=f1e81]: Giao diện tiếng Việt
        - generic [ref=f1e85]:
          - heading "Hiển thị" [level=3] [ref=f1e86]
          - paragraph [ref=f1e87]: Chọn cỡ chữ thoải mái cho toàn bộ không gian làm việc.
          - heading "Cỡ chữ" [level=4] [ref=f1e88]
          - generic [ref=f1e89]:
            - button "Nhỏ 90%" [ref=f1e90] [cursor=pointer]:
              - generic [ref=f1e91]: Nhỏ
              - generic [ref=f1e92]: 90%
            - button "Mặc định 100%" [pressed] [ref=f1e93] [cursor=pointer]:
              - generic [ref=f1e94]: Mặc định
              - generic [ref=f1e95]: 100%
            - button "Lớn 115%" [ref=f1e99] [cursor=pointer]:
              - generic [ref=f1e100]: Lớn
              - generic [ref=f1e101]: 115%
            - button "Rất lớn 130%" [ref=f1e102] [cursor=pointer]:
              - generic [ref=f1e103]: Rất lớn
              - generic [ref=f1e104]: 130%
        - generic [ref=f1e105]:
          - heading "Giao diện" [level=3] [ref=f1e106]
          - paragraph [ref=f1e107]: Giao diện áp dụng cho toàn bộ không gian KodaFlow.
          - generic [ref=f1e108]:
            - button "Sáng Không gian màu trắng ngà ấm" [pressed] [ref=f1e109] [cursor=pointer]:
              - generic [ref=f1e110]: Sáng
              - generic [ref=f1e111]: Không gian màu trắng ngà ấm
            - button "Tối Không gian ánh sáng dịu" [ref=f1e115] [cursor=pointer]:
              - generic [ref=f1e116]: Tối
              - generic [ref=f1e117]: Không gian ánh sáng dịu
        - generic [ref=f1e118]:
          - heading "Thông báo trong ứng dụng" [level=3] [ref=f1e119]
          - paragraph [ref=f1e120]: Các cảnh báo thiết yếu vẫn hiển thị trên màn hình nghiệp vụ.
          - generic [ref=f1e121]:
            - generic [ref=f1e122]:
              - generic [ref=f1e123]: Cập nhật hoạt động
              - text: Phê duyệt, trả lại và thay đổi quy trình
            - checkbox "Cập nhật hoạt động Phê duyệt, trả lại và thay đổi quy trình" [checked] [ref=f1e124]
          - generic [ref=f1e125]:
            - generic [ref=f1e126]:
              - generic [ref=f1e127]: Cập nhật kế hoạch
              - text: Thiếu hụt, kiểm kê kho và thay đổi tham số
            - checkbox "Cập nhật kế hoạch Thiếu hụt, kiểm kê kho và thay đổi tham số" [checked] [ref=f1e128]
          - generic [ref=f1e129]:
            - generic [ref=f1e130]:
              - generic [ref=f1e131]: Email tổng hợp hằng tuần
              - text: Bản tổng hợp hoạt động hằng tuần trong không gian làm việc của bạn
            - checkbox "Email tổng hợp hằng tuần Bản tổng hợp hoạt động hằng tuần trong không gian làm việc của bạn" [checked] [ref=f1e132]
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import { signInAs } from "./helpers";
  3  | 
  4  | test.describe("preferences", () => {
  5  |   test("Vietnamese and dark mode survive a reload", async ({ page }) => {
  6  |     await signInAs(page, "lan");
  7  |     await page.goto("/settings");
  8  |     await page.getByRole("button", { name: /Tiếng Việt/ }).click();
> 9  |     await page.getByRole("button", { name: /Dark/ }).click();
     |                                                      ^ Error: locator.click: Test timeout of 60000ms exceeded.
  10 |     await expect(page.locator(".app")).toHaveClass(/dark/);
  11 |     await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();
  12 | 
  13 |     await page.reload();
  14 |     await expect(page.locator(".app")).toHaveClass(/dark/);
  15 |     await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();
  16 | 
  17 |     // Put the shared demo account back the way it was.
  18 |     await page.getByRole("button", { name: /English/ }).click();
  19 |     await page.getByRole("button", { name: /Light|Sáng/ }).click();
  20 |     await expect(page.locator(".app")).not.toHaveClass(/dark/);
  21 |     await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  22 |   });
  23 | 
  24 |   test("at 390 px the menu drawer opens and closes", async ({ page }) => {
  25 |     await page.setViewportSize({ width: 390, height: 800 });
  26 |     await signInAs(page, "lan");
  27 |     const sidebar = page.locator("#app-sidebar");
  28 |     await expect(sidebar).not.toHaveClass(/open/);
  29 |     await page.getByRole("button", { name: "Open menu" }).click();
  30 |     await expect(sidebar).toHaveClass(/open/);
  31 |     await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "Stock" }).click();
  32 |     await expect(page).toHaveURL(/\/planning\/stock$/);
  33 |     await expect(sidebar).not.toHaveClass(/open/);
  34 |     await page.getByRole("button", { name: "Open menu" }).click();
  35 |     await page.keyboard.press("Escape");
  36 |     await expect(sidebar).not.toHaveClass(/open/);
  37 |   });
  38 | });
  39 | 
```
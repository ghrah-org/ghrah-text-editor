// SPDX-License-Identifier: Apache-2.0
/** 用真实构建检查隔离挂载、退出查询和宿主回调。只使用虚构文档。 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  const files = new Map([
    ["/editor.js", await readFile(new URL("../dist/editor.js", import.meta.url))],
    ["/shell/vue.js", await readFile(new URL("../node_modules/vue/dist/vue.esm-browser.prod.js", import.meta.url))],
  ]);
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
    const body = files.get(path);
    return body ? route.fulfill({ contentType: "text/javascript", body }) : route.abort();
  });
  for (const inputOnly of [true, false]) {
    await page.goto("https://editor.invalid/");
    const initial = await page.evaluate(async inputOnly => {
      const { mountReceived } = await import("/editor.js");
      const events = { dirty: [] as boolean[], picks: 0, opens: 0, saves: 0, title: "" };
      document.addEventListener("click", e => {
        if (e.target instanceof HTMLInputElement && e.target.type === "file") {
          e.preventDefault();
          events.picks++;
        }
      }, true);
      const opened = Promise.withResolvers();
      const editor = mountReceived(document.querySelector("#root"), {
        mode: "native", inputOnly, copyOnly: false,
        open() { events.opens++; return opened.promise; },
        async save(_: unknown, raw: string) {
          if (++events.saves === 1) throw "large";
          return { name: "• 已保存.txt", raw, writable: false };
        },
        release() {},
      }, (title: string) => events.title = title, (value: boolean) => events.dirty.push(value));
      (window as any).state = () => ({ ...events, vote: editor.requestLeave() });
      const vote = editor.requestLeave();
      opened.resolve({ name: "• 样例.txt", raw: "原文", writable: false });
      return vote;
    }, inputOnly);
    assert.equal(initial, "pending");
    const state = () => page.evaluate(() => (window as any).state());
    const area = page.getByRole("textbox");
    await expect(area).toHaveValue("原文");
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "打开文件" })).toHaveCount(0);
    await area.press("Control+o");
    await area.press("Meta+o");
    assert.deepEqual(await state(), {
      dirty: [false], title: "• 样例.txt", vote: "ready", opens: 1, picks: 0, saves: 0,
    });
    await area.fill("改稿");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("接收窗口");
    await expect(page.getByRole("status")).not.toContainText("8 MiB");
    await expect(area).toHaveValue("改稿");
    assert.equal((await state()).vote, "unsaved");
    await page.getByRole("button", { name: "另存为" }).click();
    await expect(page.getByRole("status")).toHaveText("已保存");
    assert.deepEqual(await state(), {
      dirty: [false, true, false], title: "• 已保存.txt", vote: "ready", opens: 1, picks: 0, saves: 2,
    });
  }
  console.log("隔离挂载、只读退出查询、编辑状态与超限恢复通过");
} finally {
  await browser.close();
}

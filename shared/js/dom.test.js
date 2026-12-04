// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { esc, h } from "./dom.js";

test("h setzt Text sicher", () => {
  const el = h("p", { class: "b-x" }, "<b>x</b>");
  expect(el.innerHTML).toBe("&lt;b&gt;x&lt;/b&gt;");
  expect(el.className).toBe("b-x");
});

test("h hängt Kinder und Ereignisse an", () => {
  let n = 0;
  const b = h("button", { onclick: () => n++ }, h("span", {}, "a"));
  b.click();
  expect(n).toBe(1);
  expect(b.querySelector("span")?.textContent).toBe("a");
});

test("esc maskiert", () => expect(esc('<a href="x">&')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;"));

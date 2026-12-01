import test from "node:test";
import assert from "node:assert/strict";
import { equatorialToHorizontal, formatDec, formatRa, solarSystemPositions } from "../src/astronomy.js";

// Small DOM stand-in: the test calls the actual atlas event handlers, without
// animation, canvas drawing, storage, geolocation, or external image requests.
function makeDocument() {
  const nodes = new Map();
  const document = {
    activeElement: null,
    createElement,
    addEventListener() {},
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, createElement());
      return nodes.get(selector);
    },
  };
  function createElement() {
    const listeners = new Map();
    const classes = new Set();
    return {
      ownerDocument: document,
      children: [],
      dataset: {},
      options: [],
      style: {},
      textContent: "",
      classList: {
        add: (...names) => names.forEach((name) => classes.add(name)),
        remove: (...names) => names.forEach((name) => classes.delete(name)),
        contains: (name) => classes.has(name),
        toggle(name, force) {
          if (force ?? !classes.has(name)) classes.add(name);
          else classes.delete(name);
        },
      },
      querySelector: document.querySelector,
      setAttribute() {},
      removeAttribute(name) { delete this[name]; },
      getContext: () => ({}),
      getBoundingClientRect: () => ({ width: 800, height: 600 }),
      addEventListener(type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
      },
      dispatch(type, target = this) {
        for (const handler of listeners.get(type) ?? []) handler({ target, currentTarget: this });
      },
      insertBefore(child, next) {
        child.remove();
        const index = next === null ? this.children.length : this.children.indexOf(next);
        assert.notEqual(index, -1);
        this.children.splice(index, 0, child);
        child.parentElement = this;
      },
      append(...children) { for (const child of children) this.insertBefore(child, null); },
      replaceChildren() { for (const child of [...this.children]) child.remove(); },
      remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
      },
      get nextSibling() {
        const siblings = this.parentElement?.children ?? [];
        return siblings[siblings.indexOf(this) + 1] ?? null;
      },
    };
  }
  return document;
}

test("changing the observer time refreshes the open Moon inspector before the next frame", async (t) => {
  const document = makeDocument();
  for (const [name, value] of Object.entries({
    document,
    window: { addEventListener() {}, clearTimeout() {}, setTimeout() {} },
    requestAnimationFrame() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js");
  const $ = document.querySelector;
  const read = (selector) => $(selector).textContent;
  function changeTime(value) {
    $("#dateTimeInput").value = value;
    $("#dateTimeInput").dispatch("change");
  }
  changeTime("2026-12-01T02:00");
  $("#searchInput").value = "Moon";
  $("#searchInput").dispatch("input");
  assert.match($("#searchResults").innerHTML, /data-id="planet-moon"/);
  $("#searchResults").dispatch("click", {
    closest: () => ({ dataset: { id: "planet-moon" } }),
  });
  assert.equal(read("#objectName"), "Moon");
  const previousRa = read("#objectRa");

  changeTime("2026-12-09T02:00");
  const date = new Date("2026-12-09T02:00Z");
  const moon = solarSystemPositions(date).find(({ name }) => name === "Moon");
  const { alt } = equatorialToHorizontal(moon.ra, moon.dec, date, 40.7128, -74.006);
  assert.notEqual(formatRa(moon.ra), previousRa);
  assert.deepEqual([read("#objectRa"), read("#objectDec"), read("#objectAlt")], [
    formatRa(moon.ra), formatDec(moon.dec), `${alt.toFixed(1)}°`,
  ]);
  assert.equal(read("#objectName"), "Moon");
});

import test from "node:test";
import assert from "node:assert/strict";
import { equatorialToHorizontal, formatDec, formatRa, solarSystemPositions } from "../src/astronomy.js";

// Small DOM stand-in: the test calls the actual atlas event handlers, without
// animation, canvas drawing, storage, geolocation, or external image requests.
function makeDocument() {
  const nodes = new Map();
  const listeners = new EventTarget();
  const document = {
    activeElement: null,
    createElement,
    addEventListener: listeners.addEventListener.bind(listeners),
    dispatchEvent: listeners.dispatchEvent.bind(listeners),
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
      attributes: new Map(),
      setAttribute(name, value) { this.attributes.set(name, value); },
      getAttribute(name) { return this.attributes.get(name) ?? null; },
      focus() {
        if (document.activeElement === this ||
            [...nodes.values()].some((node) => node.inert && node.contains(this))) return;
        document.activeElement = this;
        this.dispatch("focus");
      },
      contains(child) { return this === child || this.children.some((node) => node.contains(child)); },
      removeAttribute(name) { delete this[name]; },
      getContext: () => ({}),
      getBoundingClientRect: () => ({ width: 800, height: 600, left: 0, top: 0 }),
      setPointerCapture() {},
      addEventListener(type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
      },
      dispatch(type, target = this, fields = {}) {
        for (const handler of listeners.get(type) ?? []) handler({ target, currentTarget: this, ...fields });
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

test("reframing or leaving deep survey cannot show imagery for the previous view", async (t) => {
  const document = makeDocument();
  let load;
  for (const [name, value] of Object.entries({
    document,
    window: {
      addEventListener() {},
      clearTimeout() { load = null; },
      setTimeout(callback) { load = callback; },
    },
    requestAnimationFrame() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?survey-regression");
  const $ = document.querySelector;
  const image = $("#surveyImage");
  const badge = $("#surveyBadge");
  const status = $("#surveyStatus");
  const search = $("#searchInput");
  const results = $("#searchResults");
  function frame(name, id) {
    search.value = name;
    search.dispatch("input");
    assert.ok(results.innerHTML.includes(`data-id="${id}"`));
    results.dispatch("click", { closest: () => ({ dataset: { id } }) });
  }

  frame("Moon", "planet-moon");
  load();
  const oldLoad = image.onload;
  const oldError = image.onerror;

  frame("Mars", "planet-mars");
  oldLoad();
  assert.equal(image.classList.contains("visible"), false, "ignore load during the debounce window");
  oldError();
  assert.equal(status.textContent, "Preparing deep-sky survey…", "ignore errors from retired images");

  load();
  const newestLoad = image.onload;
  newestLoad();
  assert.equal(image.classList.contains("visible"), true);

  frame("Moon", "planet-moon");
  assert.equal(image.classList.contains("visible"), false, "hide already-loaded imagery while changing targets");
  load();
  const delayedLoad = image.onload;
  $("#resetView").dispatch("click");
  delayedLoad();
  assert.equal(image.classList.contains("visible"), false);
  assert.equal(badge.hidden, true);
});


test("Tonight and search expose the drawer only while open and closing restores focus", async (t) => {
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
  const $ = document.querySelector;
  const drawer = $("#inspector");
  const toggle = $("#tonightToggle");
  const close = $("#closeInspector");
  drawer.append(close);
  await import("../src/app.js?drawer-accessibility");
  assert.equal(drawer.inert, true);
  toggle.focus();
  close.focus();
  assert.equal(document.activeElement, toggle, "a closed drawer must not take focus");

  toggle.dispatch("click");
  assert.equal(drawer.inert, false);
  assert.equal(toggle.attributes.get("aria-expanded"), "true");
  close.focus();
  assert.equal(document.activeElement, close);
  close.dispatch("click");
  assert.equal(drawer.inert, true);
  assert.equal(toggle.attributes.get("aria-expanded"), "false");
  assert.equal(document.activeElement, toggle);

  $("#searchInput").value = "Moon";
  $("#searchInput").dispatch("input");
  $("#searchResults").dispatch("click", {
    closest: () => ({ dataset: { id: "planet-moon" } }),
  });
  assert.equal($("#objectName").textContent, "Moon");
  assert.equal(drawer.inert, false, "search must re-enable drawer controls");
  assert.equal(toggle.attributes.get("aria-expanded"), "true");
});


test("a survey drag retires old imagery and refreshes its new field even when canceled", async (t) => {
  const document = makeDocument();
  let timer;
  for (const [name, value] of Object.entries({
    document,
    window: {
      addEventListener() {},
      clearTimeout() { timer = null; },
      setTimeout(callback) { timer = callback; },
    },
    requestAnimationFrame() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?survey-pointer");
  const $ = document.querySelector;
  const canvas = $("#skyCanvas");
  const image = $("#surveyImage");
  const search = $("#searchInput");
  search.value = "Moon";
  search.dispatch("input");
  $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }) });
  const flush = () => {
    assert.equal(typeof timer, "function", "survey refresh must be scheduled");
    const callback = timer;
    timer = null;
    callback();
  };
  flush();
  const originalRa = new URL(image.src).searchParams.get("ra");
  const previousLoad = image.onload;
  previousLoad();
  const pointer = (type, pointerId, clientX) => canvas.dispatch(type, canvas, {
    pointerId, clientX, clientY: 150, button: 0,
  });

  pointer("pointerdown", 1, 100);
  pointer("pointermove", 1, 102);
  assert.equal(image.classList.contains("visible"), true, "tap jitter does not shift the field");
  assert.equal(timer, null);
  pointer("pointermove", 1, 130);
  assert.equal(image.classList.contains("visible"), false, "dragging immediately retires the old field");
  previousLoad();
  assert.equal(image.classList.contains("visible"), false, "a late load cannot restore the old field");
  const afterMove = timer;

  pointer("pointerdown", 2, 400);
  pointer("pointermove", 2, 500);
  pointer("pointercancel", 2, 500);
  assert.equal(timer, afterMove, "another touch cannot move or cancel the active drag");
  pointer("pointermove", 1, 170);
  assert.notEqual(timer, afterMove, "the original pointer can still move the field");
  pointer("pointercancel", 1, 170);

  flush();
  assert.notEqual(new URL(image.src).searchParams.get("ra"), originalRa);
  image.onload();
  assert.equal(image.classList.contains("visible"), true);
  pointer("pointermove", 1, 185);
  assert.equal(timer, null, "the canceled drag no longer moves the field");
});

test("Escape from a focused search result returns to the input without reopening results", async (t) => {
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
  await import("../src/app.js?search-escape");
  const $ = document.querySelector;
  const input = $("#searchInput");
  const results = $("#searchResults");
  input.value = "Moon";
  input.focus();
  assert.equal(results.hidden, false);
  assert.match(results.innerHTML, /planet-moon/);
  const result = document.createElement("button");
  results.append(result);
  result.focus();
  assert.equal(document.activeElement, result);

  const escape = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
  document.dispatchEvent(escape);
  assert.equal(escape.defaultPrevented, true);
  assert.equal(document.activeElement, input);
  assert.equal(results.hidden, true);
  assert.equal(input.value, "Moon");

  input.value = "Mars";
  input.dispatch("input");
  assert.equal(results.hidden, false);
  assert.match(results.innerHTML, /planet-mars/);
  $("#tonightToggle").focus();
  input.focus();
  assert.equal(results.hidden, false, "normal focus still opens matching results");
});

test("Escape dismisses focused search suggestions before the open object inspector", async (t) => {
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
  await import("../src/app.js?search-inspector-escape");
  const $ = document.querySelector;
  const input = $("#searchInput");
  const results = $("#searchResults");
  const inspector = $("#inspector");
  input.value = "Moon";
  input.focus();
  results.dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }) });
  assert.equal(inspector.classList.contains("open"), true);
  input.value = "Mars";
  input.dispatch("input");
  const result = document.createElement("button");
  results.append(result);
  result.focus();

  const escape = () => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(document.activeElement, result);
  assert.equal(results.hidden, false);
  assert.equal(inspector.classList.contains("open"), true);
  assert.equal(escape(), true);
  assert.equal(inspector.classList.contains("open"), true, "search Escape must preserve the open inspector");
  assert.equal(document.activeElement, input);
  assert.equal(results.hidden, true);
  assert.equal(input.value, "Mars");

  assert.equal(escape(), true);
  assert.equal(document.activeElement, $("#tonightToggle"));
  assert.equal(inspector.classList.contains("open"), false);
});

test("activating a search result with the keyboard focuses the opened object details", async (t) => {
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
  await import("../src/app.js?search-keyboard-selection");
  const $ = document.querySelector;
  const input = $("#searchInput");
  const results = $("#searchResults");
  const heading = $("#objectName");
  $("#inspector").append(heading);

  function activate(name, id, detail) {
    input.value = name;
    input.focus();
    const result = document.createElement("button");
    result.dataset.id = id;
    result.closest = () => result;
    results.replaceChildren(result);
    result.focus();
    assert.match(results.innerHTML, new RegExp(id));
    results.dispatch("click", result, { detail });
    assert.equal(results.hidden, true);
    assert.equal(heading.textContent, name);
    assert.equal($("#inspector").inert, false);
  }

  activate("Moon", "planet-moon", 0);
  assert.equal(document.activeElement, heading);
  activate("Mars", "planet-mars", 1);
  assert.notEqual(document.activeElement, heading, "pointer activation does not jump focus");
});

test("the observing plan stops accepting focus immediately when closed", async (t) => {
  const document = makeDocument();
  for (const [name, value] of Object.entries({
    document,
    window: { addEventListener() {}, clearTimeout() {}, setTimeout() {} },
    requestAnimationFrame() {},
    setTimeout() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?plan-close-focus");
  const $ = document.querySelector;
  const rail = $("#planRail");
  const toggle = $("#planToggle");
  const close = $("#closePlan");
  for (const selector of ["#searchResults", "#layersPanel", "#locationPanel", "#aboutPanel"]) $(selector).hidden = true;
  rail.append(close);

  assert.equal(rail.inert, true);
  close.focus();
  assert.equal(document.activeElement, null);

  toggle.dispatch("click");
  assert.equal(rail.inert, false);
  close.focus();
  assert.equal(document.activeElement, close);
  close.dispatch("click");
  assert.equal(document.activeElement, toggle);
  assert.equal(rail.inert, true);
  close.focus();
  assert.equal(document.activeElement, toggle, "focus cannot re-enter during the exit animation");

  toggle.dispatch("click");
  close.focus();
  const escape = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
  document.dispatchEvent(escape);
  assert.equal(escape.defaultPrevented, true);
  assert.equal(document.activeElement, toggle);
  assert.equal(rail.inert, true);

  toggle.dispatch("click");
  close.focus();
  toggle.dispatch("click");
  assert.equal(document.activeElement, toggle, "programmatic toggle close also returns focus");
  assert.equal(rail.inert, true);
});

test("choosing a new time rate keeps the playback button's action in sync", async (t) => {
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
  await import("../src/app.js?playback-rate");
  const $ = document.querySelector;
  const toggle = $("#playToggle");
  const rate = $("#speedSelect");
  function readControls() {
    return [toggle.getAttribute("aria-label"), $("#playIcon").textContent, rate.value];
  }
  assert.deepEqual(readControls(), ["Pause time", "Ⅱ", "1"]);
  toggle.dispatch("click");
  assert.deepEqual(readControls(), ["Resume time", "▶", "1"]);

  rate.value = "-3600";
  rate.dispatch("change");
  assert.deepEqual(readControls(), ["Pause time", "Ⅱ", "-3600"]);
  toggle.dispatch("click");
  assert.deepEqual(readControls(), ["Resume time", "▶", "-3600"]);
  $("#nowButton").dispatch("click");
  assert.deepEqual(readControls(), ["Pause time", "Ⅱ", "1"]);
});

test("closing location or about controls returns keyboard focus to the opener", async (t) => {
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
  await import("../src/app.js?popover-close-focus");
  const $ = document.querySelector;
  for (const [panel, toggle, close] of [
    [$("#locationPanel"), $("#locationToggle"), $("#closeLocation")],
    [$("#aboutPanel"), $("#aboutToggle"), $("#closeAbout")],
  ]) {
    panel.hidden = true;
    panel.append(close);
    toggle.focus();
    toggle.dispatch("click", toggle, { stopPropagation() {} });
    assert.equal(panel.hidden, false);
    assert.equal(toggle.getAttribute("aria-expanded"), "true");

    close.focus();
    assert.equal(document.activeElement, close);
    close.dispatch("click");
    assert.equal(panel.hidden, true);
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    assert.ok(document.activeElement === toggle, "focus returns to the control that opened the panel");
  }
});

test("the canvas clears its hover ring when a pointer leaves or starts a drag", async (t) => {
  const document = makeDocument();
  const canvas = document.querySelector("#skyCanvas");
  let frame;
  let hoverStrokes = 0;
  const context = new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 25 }),
    stroke() {
      if (this.strokeStyle === "rgba(169,223,250,.8)") hoverStrokes += 1;
    },
  }, { get: (object, key) => object[key] ?? (() => {}) });
  canvas.getContext = () => context;
  for (const [name, value] of Object.entries({
    document,
    window: { addEventListener() {}, clearTimeout() {}, setTimeout() {} },
    requestAnimationFrame(callback) { frame = callback; },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?canvas-hover-regression");
  const $ = document.querySelector;
  $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }) });
  const draw = () => {
    hoverStrokes = 0;
    frame(performance.now());
    return hoverStrokes;
  };
  const send = (type) => canvas.dispatch(type, canvas, {
    pointerId: 1, clientX: 400, clientY: 300, button: 0,
  });
  assert.equal(draw(), 0);
  send("pointermove");
  assert.equal(draw(), 1, "hovering the centered Moon draws a ring");
  assert.equal(canvas.style.cursor, "pointer");
  send("pointerleave");
  assert.equal(draw(), 0, "leaving the canvas removes the stale ring");
  assert.equal(canvas.style.cursor, "grab");
  send("pointermove");
  assert.equal(draw(), 1);
  send("pointerdown");
  assert.equal(draw(), 0, "captured drags must not keep the previous hover ring");
  assert.equal(canvas.style.cursor, "grab");
  send("pointerup");
  assert.equal($("#objectName").textContent, "Moon", "a click still selects the hit");
});

test("keyboard selection moves from a Tonight suggestion to the object heading", async (t) => {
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
  await import("../src/app.js?tonight-keyboard-selection");
  const $ = document.querySelector;
  const heading = $("#objectName");
  const empty = $("#emptyInspector");
  const list = $("#tonightList");
  $("#inspector").append(empty, heading);
  empty.append(list);
  $("#dateTimeInput").value = "2026-12-05T04:00";
  $("#dateTimeInput").dispatch("change");

  function activate(detail) {
    $("#tonightToggle").dispatch("click");
    assert.equal(empty.hidden, false);
    const result = list.children[1];
    assert.ok(result?.dataset.id, "the Tonight drawer must have a real suggestion");
    result.closest = () => result;
    result.focus();
    assert.equal(document.activeElement, result);
    list.dispatch("click", result, { detail });
    assert.equal(empty.hidden, true);
    assert.equal(heading.textContent, result.children[0].children[0].textContent);
    return result;
  }

  activate(0);
  assert.ok(document.activeElement === heading, "keyboard focus should move to the opened heading");
  const pointerResult = activate(1);
  assert.equal(document.activeElement, pointerResult, "pointer activation does not jump focus");
});

test("the live sky readout only writes labels when they change", async (t) => {
  const document = makeDocument();
  const $ = document.querySelector;
  const canvas = $("#skyCanvas");
  canvas.getContext = () => new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 25 }),
  }, { get: (object, key) => object[key] ?? (() => {}) });
  const writes = [];
  for (const [selector, field] of [
    ["#viewMode", "textContent"], ["#viewDirection", "textContent"],
    ["#skyConditionLabel", "textContent"], ["#skyCondition", "innerHTML"],
  ]) {
    let label = $(selector)[field];
    Object.defineProperty($(selector), field, {
      get: () => label,
      set(value) { label = value; writes.push([selector, value]); },
    });
  }
  let frame;
  for (const [name, value] of Object.entries({
    document,
    window: { addEventListener() {}, clearTimeout() {}, setTimeout() {} },
    requestAnimationFrame(callback) { frame = callback; },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?readout-live-region");
  $("#playToggle").dispatch("click");

  const changeTime = (value) => {
    $("#dateTimeInput").value = value;
    $("#dateTimeInput").dispatch("change");
  };
  changeTime("2026-12-05T04:00");
  frame(performance.now());
  writes.length = 0;
  frame(performance.now());
  assert.deepEqual(writes, [], "a repeated frame does not churn the live region");

  $("#zoomIn").dispatch("click");
  frame(performance.now());
  assert.deepEqual(writes.map(([selector]) => selector), ["#viewDirection"]);
  writes.length = 0;

  changeTime("2026-12-05T17:00");
  frame(performance.now());
  assert.deepEqual(writes, [["#skyConditionLabel", "Daylight"]]);
  assert.equal($("#skyCondition").classList.contains("day"), true);
});

test("Escape dismisses the focused toolbar panel before the object inspector", async (t) => {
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
  await import("../src/app.js?toolbar-panel-escape");
  const $ = document.querySelector;
  const inspector = $("#inspector");
  $("#searchInput").value = "Moon";

  const escape = () => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
  };
  for (const name of ["location", "layers", "about"]) {
    for (const focusInside of [false, true]) {
      $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }) });
      const panel = $(`#${name}Panel`);
      const toggle = $(`#${name}Toggle`);
      toggle.focus();
      toggle.dispatch("click", toggle, { stopPropagation() {} });
      const control = document.createElement("button");
      panel.append(control);
      if (focusInside) control.focus();
      assert.equal(panel.hidden, false);
      assert.equal(inspector.classList.contains("open"), true);

      escape();

      assert.equal(panel.hidden, true, `dismiss the ${name} panel first`);
      assert.equal(toggle.getAttribute("aria-expanded"), "false");
      assert.equal(document.activeElement, toggle);
      assert.equal(inspector.classList.contains("open"), true);
    }
  }
  escape();
  assert.equal(inspector.classList.contains("open"), false);
  assert.equal(document.activeElement, $("#tonightToggle"));
});

test("Escape leaves search open when the input method or focused control handled it", async (t) => {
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
  await import("../src/app.js?search-composing-escape");
  const input = document.querySelector("#searchInput");
  const results = document.querySelector("#searchResults");
  input.value = "Moon";
  input.focus();
  assert.match(results.innerHTML, /data-id="planet-moon"/);

  const sendEscape = (fields = {}, handled = false) => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape", ...fields });
    if (handled) event.preventDefault();
    document.dispatchEvent(event);
    return event;
  };
  assert.equal(sendEscape({ isComposing: true }).defaultPrevented, false);
  assert.equal(sendEscape({ keyCode: 229 }).defaultPrevented, false);
  sendEscape({}, true);
  assert.equal(results.hidden, false);
  assert.equal(document.activeElement, input);

  assert.equal(sendEscape().defaultPrevented, true);
  assert.equal(results.hidden, true);
  assert.equal(document.activeElement, input);
});

test("refreshing the paused object inspector leaves its unchanged coordinates in place", async (t) => {
  const document = makeDocument();
  const $ = document.querySelector;
  $("#skyCanvas").getContext = () => new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 25 }),
  }, { get: (object, key) => object[key] ?? (() => {}) });
  const writes = [];
  for (const selector of ["#objectRa", "#objectDec", "#objectAlt", "#objectAz", "#visibilityIcon", "#visibilityTitle", "#visibilityText"]) {
    let value = "";
    Object.defineProperty($(selector), "textContent", {
      get: () => value,
      set(text) { value = text; writes.push(selector); },
    });
  }
  let frame;
  for (const [name, value] of Object.entries({
    document,
    window: { addEventListener() {}, clearTimeout() {}, setTimeout() {} },
    requestAnimationFrame(callback) { frame = callback; },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?quiet-inspector");
  $("#playToggle").dispatch("click");
  $("#dateTimeInput").value = "2026-12-05T04:00";
  $("#dateTimeInput").dispatch("change");
  $("#searchInput").value = "Moon";
  $("#searchInput").dispatch("input");
  $("#searchResults").dispatch("click", {
    closest: () => ({ dataset: { id: "planet-moon" } }),
  }, { detail: 0 });
  assert.equal(document.activeElement, $("#objectName"));
  assert.ok(writes.length > 0, "opening the object populates coordinates");
  const lastAlt = $("#objectAlt").textContent;

  writes.length = 0;
  frame(performance.now() + 1100);
  frame(performance.now() + 2250);
  assert.deepEqual(writes, [], "paused refreshes do not rewrite unchanged coordinates");

  $("#timeForward").dispatch("click");
  assert.notEqual($("#objectAlt").textContent, lastAlt, "a real time change still updates coordinates");
  assert.ok(writes.includes("#objectAlt"));
});

test("Escape from search preserves an already-open toolbar panel", async (t) => {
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
  await import("../src/app.js?search-over-toolbar-escape");
  const $ = document.querySelector;
  const panel = $("#locationPanel");
  const toggle = $("#locationToggle");
  const input = $("#searchInput");
  const results = $("#searchResults");
  panel.hidden = true;
  toggle.focus();
  toggle.dispatch("click", toggle, { stopPropagation() {} });

  input.value = "Moon";
  input.focus();
  assert.equal(results.hidden, false);
  assert.equal(panel.hidden, false);

  const escape = () => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
  };

  escape();
  assert.equal(results.hidden, true);
  assert.equal(panel.hidden, false, "dismissing search should not dismiss the location panel");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement, input);

  escape();
  assert.equal(panel.hidden, true);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, toggle);
});

test("observer time and location changes keep the same loaded deep-sky field", async (t) => {
  const document = makeDocument();
  let timer = null;
  for (const [name, value] of Object.entries({
    document,
    window: {
      addEventListener() {},
      clearTimeout() { timer = null; },
      setTimeout(callback) { timer = callback; },
    },
    requestAnimationFrame() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?observer-survey-stability");
  const $ = document.querySelector;
  $("#dateTimeInput").value = "2026-12-05T04:00";
  $("#dateTimeInput").dispatch("change");
  $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }) });
  const image = $("#surveyImage");
  timer();
  timer = null;
  image.onload();
  const src = image.src;
  const originalAlt = $("#objectAlt").textContent;
  $("#timeForward").dispatch("click");
  assert.equal($("#dateTimeInput").value, "2026-12-05T05:00");
  assert.notEqual($("#objectAlt").textContent, originalAlt);
  assert.equal(image.classList.contains("visible"), true);
  assert.equal(timer, null);
  assert.equal(image.src, src);
  const nextAlt = $("#objectAlt").textContent;

  $("#sitePreset").value = "-33.8688,151.2093,Sydney";
  $("#sitePreset").dispatch("change");
  assert.equal($("#locationName").textContent, "Sydney");
  assert.notEqual($("#objectAlt").textContent, nextAlt);
  assert.equal(image.classList.contains("visible"), true);
  assert.equal(timer, null);
  assert.equal(image.src, src);

  $("#zoomIn").dispatch("click");
  assert.equal(image.classList.contains("visible"), false);
  assert.equal(typeof timer, "function");
});

test("a survey arrow at the polar limit keeps the loaded field visible", async (t) => {
  const document = makeDocument();
  let timer = null;
  for (const [name, value] of Object.entries({
    document,
    window: {
      addEventListener() {},
      clearTimeout() { timer = null; },
      setTimeout(callback) { timer = callback; },
    },
    requestAnimationFrame() {},
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?polar-survey-stability");
  const $ = document.querySelector;
  const input = $("#searchInput");
  input.value = "Polaris";
  input.dispatch("input");
  const result = /data-id="([^"]+)"/.exec($("#searchResults").innerHTML);
  assert.ok(result, "Polaris appears in search");
  $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: result[1] } }), detail: 1 });
  assert.equal($("#objectName").textContent, "Polaris");
  const image = $("#surveyImage");
  const finishRequest = () => {
    assert.equal(typeof timer, "function");
    const callback = timer;
    timer = null;
    callback();
    image.onload();
    assert.equal(image.classList.contains("visible"), true);
    return new URL(image.src);
  };
  const key = (value) => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: value });
    Object.defineProperty(event, "target", { value: $("#skyCanvas") });
    document.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
  };
  const initial = finishRequest();
  key("ArrowUp");
  assert.equal(image.classList.contains("visible"), false, "a real pan retires the old view");
  const atLimit = finishRequest();
  assert.ok(Number(atLimit.searchParams.get("dec")) > Number(initial.searchParams.get("dec")));
  assert.equal(atLimit.searchParams.get("dec"), "89.5");

  key("ArrowUp");
  assert.equal(image.classList.contains("visible"), true, "the same polar field must stay visible");
  assert.equal(timer, null);
  assert.equal(image.src, atLimit.href);

  key("ArrowDown");
  assert.equal(image.classList.contains("visible"), false, "panning back must load a fresh image");
  assert.ok(Number(finishRequest().searchParams.get("dec")) < 89.5);
});

test("survey resize preserves a loaded field until stage dimensions or pixel ratio change", async (t) => {
  const document = makeDocument();
  const $ = document.querySelector;
  let rect = { width: 800, height: 600, left: 0, top: 0 };
  $("#skyStage").getBoundingClientRect = () => rect;
  let timer = null;
  const window = Object.assign(new EventTarget(), {
    devicePixelRatio: 1,
    clearTimeout() { timer = null; },
    setTimeout(callback) { timer = callback; },
  });
  for (const [name, value] of Object.entries({ document, window, requestAnimationFrame() {} })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  await import("../src/app.js?survey-resize-stability");
  const input = $("#searchInput");
  input.value = "Moon";
  input.dispatch("input");
  assert.match($("#searchResults").innerHTML, /data-id="planet-moon"/);
  $("#searchResults").dispatch("click", { closest: () => ({ dataset: { id: "planet-moon" } }), detail: 1 });
  const image = $("#surveyImage");
  const canvas = $("#skyCanvas");
  const finishRequest = () => {
    assert.equal(typeof timer, "function");
    const callback = timer;
    timer = null;
    callback();
    image.onload();
    assert.equal(image.classList.contains("visible"), true);
    return new URL(image.src);
  };
  const first = finishRequest();
  let widthWrites = 0;
  let width = canvas.width;
  Object.defineProperty(canvas, "width", { get: () => width, set: value => { width = value; widthWrites++; } });

  window.dispatchEvent(new Event("resize"));
  assert.equal(image.classList.contains("visible"), true);
  assert.equal(timer, null);
  assert.equal(image.src, first.href);
  assert.equal(widthWrites, 0, "don't reset the drawing buffer");

  rect = { ...rect, width: 600, height: 800 };
  window.dispatchEvent(new Event("resize"));
  assert.equal(image.classList.contains("visible"), false);
  assert.deepEqual([canvas.width, canvas.height], [600, 800]);
  assert.equal(finishRequest().searchParams.get("height"), "800");

  window.devicePixelRatio = 2;
  window.dispatchEvent(new Event("resize"));
  assert.equal(image.classList.contains("visible"), false);
  assert.deepEqual([canvas.width, canvas.height], [1200, 1600]);
  assert.equal(finishRequest().searchParams.get("width"), "1200");
});

test("wheel zoom leaves browser zoom gestures alone", async (t) => {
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
  await import("../src/app.js?browser-wheel-zoom");
  const canvas = document.querySelector("#skyCanvas");
  for (const modifier of ["ctrlKey", "metaKey"]) {
    let canceled = false;
    canvas.dispatch("wheel", canvas, {
      [modifier]: true, deltaY: -300, offsetX: 100, offsetY: 150,
      preventDefault() { canceled = true; },
    });
    assert.equal(canceled, false, modifier + " wheel is reserved for the browser");
  }
  let canceled = false;
  canvas.dispatch("wheel", canvas, {
    deltaY: -300, offsetX: 100, offsetY: 150,
    preventDefault() { canceled = true; },
  });
  assert.equal(canceled, true, "ordinary wheel still controls the sky");
});

test("mean solar clock does not round longitude before crossing midnight", async (t) => {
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
  await import("../src/app.js?solar-midnight");
  const $ = document.querySelector;
  $("#sitePreset").value = "40.7128,-74.0060,New York City";
  $("#sitePreset").dispatch("change");
  $("#dateTimeInput").value = "2026-12-05T04:56";
  $("#dateTimeInput").dispatch("change");
  assert.equal($("#localTimeLabel").textContent, "23:59 mean solar time at longitude");
  $("#dateTimeInput").value = "2026-12-05T04:57";
  $("#dateTimeInput").dispatch("change");
  assert.equal($("#localTimeLabel").textContent, "00:00 mean solar time at longitude");
});

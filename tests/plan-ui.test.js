import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as planUiModule from "../src/plan-ui.js";

const { mountPlanUi, renderPlanMarkup } = planUiModule;

test("empty planner directs the user to create or add a target", () => {
  const html = renderPlanMarkup({ plan: null, preview: null, tour: { active: false, currentIndex: -1 } });
  assert.match(html, /Create plan/);
  assert.match(html, /select a target/i);
});

test("agent preview shows proposed context and constellation-thread targets", () => {
  const html = renderPlanMarkup({
    preview: {
      id: "preview-1",
      source: "agent",
      title: "Child's first sky tour",
      audience: "child",
      durationMinutes: 30,
      minAltitude: 25,
      context: {
        date: "2026-08-29T01:00:00.000Z",
        latitude: 40.7128,
        longitude: -74.006,
        locationName: "New York City",
      },
      targets: [{
        targetId: "star-vega",
        name: "Vega",
        category: "bright_star",
        scheduledTime: "2026-08-29T01:00:00.000Z",
        minimumAltitude: 40,
        status: "upcoming",
      }],
    },
    plan: null,
    tour: { active: false, currentIndex: -1 },
  });
  assert.match(html, /Agent preview/);
  assert.match(html, /New York City/);
  assert.match(html, /Vega/);
  assert.match(html, /40° minimum/);
  assert.match(html, /Save this plan/);
});

test("preview target nodes can receive duplicate-target focus", () => {
  const html = renderPlanMarkup({
    preview: {
      id: "preview-1",
      source: "manual",
      title: "Route",
      audience: "general",
      durationMinutes: 10,
      minAltitude: 0,
      context: { date: "2026-08-29T01:00:00.000Z", latitude: 0, longitude: 0 },
      targets: [{
        targetId: "star-vega",
        name: "Vega",
        category: "bright_star",
        scheduledTime: "2026-08-29T01:00:00.000Z",
        minimumAltitude: 40,
        status: "upcoming",
      }],
    },
    plan: null,
    tour: { active: false, currentIndex: -1 },
  });

  assert.match(html, /<li[^>]*data-target-id="star-vega"[^>]*tabindex="-1"/);
});

test("tour markup exposes textual progress and previous-next controls", () => {
  const html = renderPlanMarkup({
    preview: null,
    plan: {
      title: "Tour",
      currentIndex: 0,
      targets: [
        { targetId: "star-vega", name: "Vega", category: "bright_star", status: "current", scheduledTime: "2026-08-29T01:00:00.000Z", minimumAltitude: 40 },
        { targetId: "m31", name: "Andromeda Galaxy", category: "deep_sky", status: "upcoming", scheduledTime: "2026-08-29T01:10:00.000Z", minimumAltitude: 35 },
      ],
    },
    tour: { active: true, currentIndex: 0 },
  });
  assert.match(html, /Target 1 of 2/);
  assert.match(html, /Previous target/);
  assert.match(html, /Next target/);
});

test("plan chip shows tour position while preserving the target count outside a tour", () => {
  assert.equal(typeof planUiModule.planChipPresentation, "function");
  const plan = { targets: [{}, {}, {}] };

  assert.deepEqual(
    planUiModule.planChipPresentation({ plan, preview: null, tour: { active: false, currentIndex: -1 } }),
    { text: "3", ariaLabel: "3 targets" },
  );
  assert.deepEqual(
    planUiModule.planChipPresentation({ plan, preview: null, tour: { active: true, currentIndex: 1 } }),
    { text: "2/3", ariaLabel: "Tour target 2 of 3" },
  );
});

test("saved planner offers edit and tour actions while escaping authored text", () => {
  const html = renderPlanMarkup({
    preview: null,
    plan: {
      title: '<img src=x onerror="alert(1)">',
      context: { locationName: "A&B <site>", latitude: 1, longitude: 2 },
      targets: [{
        targetId: 'bad" onclick="alert(1)',
        name: "Vega <script>alert(1)</script>",
        category: "bright_star",
        status: "upcoming",
        scheduledTime: "2026-08-29T01:00:00.000Z",
        minimumAltitude: 40,
      }],
    },
    tour: { active: false, currentIndex: -1 },
  });
  assert.match(html, /Edit plan/);
  assert.match(html, /Start tour/);
  assert.match(html, /1:00 AM UTC/);
  assert.match(html, /Bright star/);
  assert.doesNotMatch(html, /<script>|<img/);
  assert.match(html, /A&amp;B &lt;site&gt;/);
  assert.match(html, /data-target-id="bad&quot; onclick=&quot;alert\(1\)"/);
});

class FakeEventTarget {
  constructor(ownerDocument = null) {
    this.ownerDocument = ownerDocument;
    this.listeners = new Map();
    this.attributes = new Map();
    this.innerHTML = "";
    this.textContent = "";
    this.focusCount = 0;
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) || []) {
      listener(event);
      if (event.immediatePropagationStopped) break;
    }
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  focus() {
    this.focusCount += 1;
  }
}

function actionTarget(dataset) {
  const button = { dataset };
  return { closest: (selector) => selector === "[data-action]" ? button : null };
}

function fieldTarget(field, value) {
  const target = { dataset: { field }, value };
  target.closest = (selector) => selector === "[data-field]" ? target : null;
  return target;
}

class ReplacingPlanRoot extends FakeEventTarget {
  constructor(ownerDocument) {
    super(ownerDocument);
    this.fields = new Map();
  }

  set innerHTML(value) {
    this._innerHTML = value;
    if (!this.fields) return;
    this.ownerDocument.activeElement = null;
    this.fields = new Map();
    const title = value.match(/data-field="title"[^>]*value="([^"]*)"/)?.[1];
    if (title === undefined) return;
    const field = fieldTarget("title", title);
    field.ownerDocument = this.ownerDocument;
    field.parentNode = this;
    field.selectionStart = 0;
    field.selectionEnd = 0;
    field.selectionDirection = "none";
    field.focus = () => { this.ownerDocument.activeElement = field; };
    field.setSelectionRange = (start, end, direction = "none") => {
      field.selectionStart = start;
      field.selectionEnd = end;
      field.selectionDirection = direction;
    };
    this.fields.set("title", field);
  }

  get innerHTML() {
    return this._innerHTML;
  }

  contains(node) {
    return node?.parentNode === this;
  }

  querySelector(selector) {
    const field = selector.match(/^\[data-field="([^"]+)"\]$/)?.[1];
    return field ? this.fields.get(field) ?? null : null;
  }
}

test("mounted planner delegates actions and editable fields with exact values", () => {
  const calls = [];
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const snapshot = {
    preview: { id: "preview-1", title: "Draft", audience: "general", durationMinutes: 30, notes: "", targets: [] },
    plan: null,
    tour: { active: false, currentIndex: -1 },
  };
  const actions = {
    createManualPlan: (value) => calls.push(["create", value]),
    updatePlan: (value) => calls.push(["update", value]),
    savePlan: (value) => calls.push(["save", value]),
    removeTargetFromPlan: (value) => calls.push(["remove", value]),
    movePlanTarget: (value) => calls.push(["move", value]),
    advanceTour: (value) => calls.push(["tour", value]),
  };
  const ui = mountPlanUi({ root, toggle, status, actions, getSnapshot: () => snapshot });
  ui.render();
  root.dispatch("click", { target: actionTarget({ action: "create-plan" }) });
  root.dispatch("click", { target: actionTarget({ action: "save-plan" }) });
  root.dispatch("click", { target: actionTarget({ action: "move-earlier", targetId: "star-vega" }) });
  root.dispatch("click", { target: actionTarget({ action: "remove-target", targetId: "star-vega" }) });
  root.dispatch("click", { target: actionTarget({ action: "go-target", index: "2" }) });
  root.dispatch("input", { target: fieldTarget("title", "Moon & stars") });
  root.dispatch("change", { target: fieldTarget("audience", "child") });
  root.dispatch("change", { target: fieldTarget("durationMinutes", "45") });
  root.dispatch("input", { target: fieldTarget("notes", "Bring binoculars") });
  assert.deepEqual(calls, [
    ["create", { title: "My observing plan", audience: "general", durationMinutes: 30 }],
    ["save", { previewId: "preview-1" }],
    ["move", { targetId: "star-vega", direction: "earlier" }],
    ["remove", "star-vega"],
    ["tour", { targetIndex: 2 }],
    ["update", { title: "Moon & stars" }],
    ["update", { audience: "child" }],
    ["update", { durationMinutes: 45 }],
    ["update", { notes: "Bring binoculars" }],
  ]);
  ui.announce("Plan updated");
  assert.equal(status.textContent, "Plan updated");
});

test("planner rerenders preserve focus and selection across multi-character input", () => {
  const document = new FakeEventTarget();
  document.activeElement = null;
  const root = new ReplacingPlanRoot(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const snapshot = {
    preview: { id: "preview-1", title: "", audience: "general", durationMinutes: 30, notes: "", targets: [] },
    plan: null,
    tour: { active: false, currentIndex: -1 },
  };
  let ui;
  const actions = {
    updatePlan(value) {
      snapshot.preview = { ...snapshot.preview, ...value };
      ui.render();
    },
  };
  ui = mountPlanUi({ root, toggle, status, actions, getSnapshot: () => snapshot });
  ui.render();

  for (const value of ["M", "Ma", "Mars"]) {
    const field = root.querySelector('[data-field="title"]');
    field.focus();
    field.value = value;
    field.selectionStart = value.length;
    field.selectionEnd = value.length;
    root.dispatch("input", { target: field });

    const replacement = root.querySelector('[data-field="title"]');
    assert.equal(document.activeElement, replacement);
    assert.equal(replacement.value, value);
    assert.equal(replacement.selectionStart, value.length);
    assert.equal(replacement.selectionEnd, value.length);
  }
});

test("rejected planner edits rerender the authoritative field value", () => {
  const document = new FakeEventTarget();
  document.activeElement = null;
  const root = new ReplacingPlanRoot(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const snapshot = {
    preview: { id: "preview-1", title: "Stable route", audience: "general", durationMinutes: 30, notes: "", targets: [] },
    plan: null,
    tour: { active: false, currentIndex: -1 },
  };
  const actions = {
    updatePlan() {
      return { ok: false, error: { code: "INVALID_INPUT", message: "title is required" } };
    },
  };
  const ui = mountPlanUi({ root, toggle, status, actions, getSnapshot: () => snapshot });
  ui.render();
  const field = root.querySelector('[data-field="title"]');
  field.focus();
  field.value = "";

  root.dispatch("input", { target: field });

  const replacement = root.querySelector('[data-field="title"]');
  assert.equal(replacement.value, "Stable route");
  assert.equal(document.activeElement, replacement);
  assert.equal(status.textContent, "title is required");
});

test("edit action delegates through updatePlan and renders the resulting preview", () => {
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const calls = [];
  const saved = {
    id: "plan-1",
    title: "Saved route",
    audience: "general",
    durationMinutes: 30,
    notes: "Keep this note",
    context: { locationName: "New York City", latitude: 40.7128, longitude: -74.006 },
    targets: [],
  };
  const snapshot = {
    preview: null,
    plan: saved,
    tour: { active: false, currentIndex: -1 },
  };
  const actions = {
    updatePlan(value) {
      calls.push(value);
      snapshot.preview = { ...structuredClone(saved), status: "preview", source: "manual" };
    },
  };
  const ui = mountPlanUi({ root, toggle, status, actions, getSnapshot: () => snapshot });
  ui.render();
  assert.match(root.innerHTML, /Saved route/);
  assert.match(root.innerHTML, /Start tour/);

  root.dispatch("click", { target: actionTarget({ action: "edit-plan" }) });

  assert.deepEqual(calls, [{}]);
  assert.match(root.innerHTML, /data-field="title"/);
  assert.match(root.innerHTML, /value="Saved route"/);
  assert.match(root.innerHTML, /Keep this note/);
});

test("mobile plan label remains available to assistive technology", () => {
  const css = readFileSync(new URL("../plan.css", import.meta.url), "utf8");
  const labelRule = css.match(/\.plan-toggle > span:nth-child\(2\)\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.doesNotMatch(labelRule, /display:\s*none/);
  assert.match(labelRule, /clip-path:\s*inset\(50%\)/);
});

test("mounted planner focuses its heading after click activation and returns focus on Escape close", async () => {
  let closeCount = 0;
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const heading = new FakeEventTarget(document);
  const rail = { querySelector: (selector) => selector === "h2" ? heading : null };
  document.getElementById = (id) => id === "planRail" ? rail : null;
  toggle.setAttribute("aria-controls", "planRail");
  toggle.setAttribute("aria-expanded", "true");
  mountPlanUi({
    root,
    toggle,
    status,
    actions: {},
    getSnapshot: () => ({ plan: null, preview: null, tour: { active: false, currentIndex: -1 } }),
    onClose: () => { closeCount += 1; },
  });
  toggle.dispatch("click");
  await Promise.resolve();
  assert.equal(heading.focusCount, 0);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(heading.focusCount, 1);
  document.dispatch("keydown", { key: "Escape" });
  assert.equal(closeCount, 1);
  assert.equal(toggle.focusCount, 1);
  toggle.setAttribute("aria-expanded", "false");
  document.dispatch("keydown", { key: "Escape" });
  assert.equal(closeCount, 1);
});

test("planner's earlier Escape listener closes a higher-priority shell overlay before the plan", () => {
  let planCloseCount = 0;
  let shellFallbackCount = 0;
  let overlayOpen = true;
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const overlayToggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  toggle.setAttribute("aria-expanded", "true");
  mountPlanUi({
    root,
    toggle,
    status,
    actions: {},
    getSnapshot: () => ({ plan: null, preview: null, tour: { active: false, currentIndex: -1 } }),
    onClose: () => { planCloseCount += 1; },
    closeTopmostOverlay: () => {
      if (!overlayOpen) return false;
      overlayOpen = false;
      overlayToggle.focus();
      return true;
    },
  });
  document.addEventListener("keydown", () => { shellFallbackCount += 1; });

  const escapeEvent = () => ({
    key: "Escape",
    immediatePropagationStopped: false,
    preventDefault() {},
    stopImmediatePropagation() { this.immediatePropagationStopped = true; },
  });

  document.dispatch("keydown", escapeEvent());
  assert.equal(overlayOpen, false);
  assert.equal(overlayToggle.focusCount, 1);
  assert.equal(planCloseCount, 0);
  assert.equal(toggle.focusCount, 0);
  assert.equal(shellFallbackCount, 0);

  document.dispatch("keydown", escapeEvent());
  assert.equal(planCloseCount, 1);
  assert.equal(toggle.focusCount, 1);
  assert.equal(shellFallbackCount, 0);
});

test("mounted planner close control returns focus to the Plan toggle", () => {
  let closeCount = 0;
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const closeButton = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  mountPlanUi({
    root,
    toggle,
    closeButton,
    status,
    actions: {},
    getSnapshot: () => ({ plan: null, preview: null, tour: { active: false, currentIndex: -1 } }),
    onClose: () => { closeCount += 1; },
  });

  closeButton.dispatch("click");

  assert.equal(closeCount, 1);
  assert.equal(toggle.focusCount, 1);
});

test("Dismiss preview returns to the saved route instead of merely closing the panel", () => {
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const snapshot = {
    plan: { title: "Saved route", targets: [] },
    preview: { id: "agent-1", source: "agent", title: "Proposal", targets: [] },
  };
  const heading = new FakeEventTarget(document);
  root.querySelector = (selector) => selector === "h3" ? heading : null;
  const dismissed = [];
  const actions = {
    dismissPlanPreview(input) {
      dismissed.push(input);
      snapshot.preview = null;
    },
  };
  const ui = mountPlanUi({ root, toggle, actions, getSnapshot: () => snapshot });
  ui.render();
  assert.match(root.innerHTML, /Dismiss preview/);
  const action = root.innerHTML.match(/data-action="([^"]+)"[^>]*>Dismiss preview/)[1];
  root.dispatch("click", { target: actionTarget({ action }) });
  assert.deepEqual(dismissed, [{ previewId: "agent-1" }]);
  assert.match(root.innerHTML, /Saved route/);
  assert.doesNotMatch(root.innerHTML, /Dismiss preview/);
  assert.equal(heading.focusCount, 1);
});

test("planner keeps keyboard focus on a reordered target, even at the move boundary", () => {
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const targetId = 'target "with brackets]"';
  let rendered = [];
  let row;
  let atBoundary = false;

  function focusable(dataset, disabled = false) {
    return { dataset, disabled, focus() { document.activeElement = this; } };
  }
  Object.defineProperty(root, "innerHTML", {
    set() {
      if (root.contains(document.activeElement)) document.activeElement = null;
      rendered = [
        focusable({ action: "move-earlier", targetId }, atBoundary),
        focusable({ action: "move-earlier", targetId: "another-target" }),
      ];
      row = focusable({ targetId });
    },
  });
  root.contains = (el) => Boolean(el && (rendered.includes(el) || el === row));
  root.querySelectorAll = (selector) => {
    if (selector === "[data-action]") return rendered;
    if (selector === ".plan-target[data-target-id]") return [row];
    return [];
  };
  root.querySelector = () => null;
  const ui = mountPlanUi({ root, toggle, actions: {}, getSnapshot: () => ({}) });
  ui.render();
  rendered[0].focus();
  const original = rendered[0];
  ui.render();
  assert.notEqual(original, rendered[0]);
  assert.equal(document.activeElement, rendered[0]);

  atBoundary = true;
  ui.render();
  assert.equal(document.activeElement, row);
  ui.render();
  assert.equal(document.activeElement, row);

  const outside = focusable({});
  outside.focus();
  ui.render();
  assert.equal(document.activeElement, outside);
});

test("planner keeps the original title input during composition and commits it once", async () => {
  const document = new FakeEventTarget();
  const root = new ReplacingPlanRoot(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const snapshot = {
    preview: { id: "preview-1", title: "Old title", audience: "general", durationMinutes: 30, notes: "", targets: [] },
  };
  const committed = [];
  const ui = mountPlanUi({
    root, toggle, status, getSnapshot: () => snapshot,
    actions: { updatePlan(update) {
      committed.push(update);
      Object.assign(snapshot.preview, update);
      ui.render();
    } },
  });
  ui.render();

  const getTitle = () => root.querySelector('[data-field="title"]');
  for (const [title, hasTrailingInput] of [["月", true], ["望遠鏡", false]]) {
    const field = getTitle();
    const before = committed.length;
    field.focus();
    root.dispatch("compositionstart", { target: field });
    field.value = "つき";
    root.dispatch("input", { target: field, isComposing: true });
    // Some event sequences expose composition through lifecycle only.
    root.dispatch("input", { target: field });
    assert.equal(getTitle(), field);
    assert.equal(document.activeElement, field);
    assert.equal(committed.length, before);

    field.value = title;
    field.selectionStart = title.length;
    field.selectionEnd = title.length;
    root.dispatch("compositionend", { target: field });
    await Promise.resolve();
    assert.equal(getTitle(), field, "the end event must not destroy the field before trailing input");
    if (hasTrailingInput) root.dispatch("input", { target: field, isComposing: false });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(committed.slice(before), [{ title }]);
    assert.equal(getTitle().value, title);
    assert.equal(document.activeElement, getTitle());
    assert.equal(getTitle().selectionStart, title.length);
  }
});

test("a valid duration blur doesn't replace a pressed plan action before click", async () => {
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  const status = new FakeEventTarget(document);
  const snapshot = {
    preview: { id: "one", title: "Route", durationMinutes: 30, targets: [] },
  };
  const calls = [];
  const ui = mountPlanUi({
    root, toggle, status, getSnapshot: () => snapshot,
    actions: {
      updatePlan({ durationMinutes }) {
        snapshot.preview = { ...snapshot.preview, durationMinutes, id: "updated" };
        ui.render();
      },
      savePlan({ previewId }) { calls.push(previewId); },
    },
  });
  const down = { isPrimary: true, button: 0, pointerId: 1, target: actionTarget({ action: "save-plan" }) };
  const duration = (value) => ({ target: fieldTarget("durationMinutes", value) });
  ui.render();
  const oldMarkup = root.innerHTML;

  root.dispatch("pointerdown", down);
  root.dispatch("change", duration("45"));
  await new Promise(resolve => setTimeout(resolve, 12));
  assert.equal(root.innerHTML, oldMarkup, "a held Save press still needs its original button");
  assert.equal(snapshot.preview.durationMinutes, 45);
  document.dispatch("pointerup", { pointerId: 1 });
  root.dispatch("click", { target: down.target });
  assert.deepEqual(calls, ["updated"]);
  assert.match(root.innerHTML, /value="45"/);

  root.dispatch("pointerdown", down);
  root.dispatch("change", duration("60"));
  document.dispatch("pointercancel", { pointerId: 1 });
  await new Promise(resolve => setTimeout(resolve, 12));
  assert.match(root.innerHTML, /value="60"/);
  assert.deepEqual(calls, ["updated"]);

  root.dispatch("change", duration("90"));
  assert.match(root.innerHTML, /value="90"/);
});

test("removing a focused route target keeps focus by the surviving route or empty instructions", () => {
  const document = new FakeEventTarget();
  const root = new FakeEventTarget(document);
  const toggle = new FakeEventTarget(document);
  let ids = ["first", "middle", 'last [with "quotes"]'];
  let rows, buttons, title, empty;

  function focusable(dataset = {}) {
    return { dataset, focus() { document.activeElement = this; } };
  }
  Object.defineProperty(root, "innerHTML", {
    set(markup) {
      if (root.contains(document.activeElement)) document.activeElement = null;
      rows = ids.map((targetId) => focusable({ targetId }));
      for (const [index, row] of rows.entries()) {
        row.previousElementSibling = rows[index - 1] ?? null;
        row.nextElementSibling = rows[index + 1] ?? null;
      }
      buttons = rows.map((row) => {
        const button = focusable({ action: "remove-target", targetId: row.dataset.targetId });
        button.closest = (selector) => selector === "[data-action]" ? button : row;
        return button;
      });
      title = focusable({ field: "title" });
      empty = !ids.length && markup.includes('data-focus-anchor="empty-targets" tabindex="-1"')
        ? focusable({ focusAnchor: "empty-targets" }) : null;
    },
  });
  root.contains = (el) => Boolean(el && (rows?.includes(el) || buttons?.includes(el) || el === title || el === empty));
  root.querySelectorAll = (selector) => selector === "[data-action]" ? buttons : rows;
  root.querySelector = (selector) => ({
    '[data-field="title"]': title,
    '[data-focus-anchor="empty-targets"]': empty,
  })[selector] ?? null;
  const ui = mountPlanUi({
    root, toggle,
    actions: {
      removeTargetFromPlan(id) {
        ids = ids.filter((targetId) => targetId !== id);
        ui.render(); // The app redraws synchronously as well as after the click.
      },
    },
    getSnapshot: () => ({ preview: { targets: ids.map((targetId) => ({ targetId, name: targetId })) } }),
  });
  ui.render();
  for (const [removeIndex, nextId] of [[1, ids[2]], [1, ids[0]], [0, null]]) {
    const button = buttons[removeIndex];
    button.focus();
    root.dispatch("click", { target: button });
    assert.equal(document.activeElement, nextId === null ? empty : rows.find((row) => row.dataset.targetId === nextId));
  }
});

test("preview, saved route and tour show the stored UTC date and mark targets after midnight", () => {
  const plan = {
    title: "December sky tour",
    context: { date: "2026-12-08T18:55:00-05:00", latitude: 40.36, longitude: -80.69 },
    targets: [
      { targetId: "star-vega", name: "Vega", scheduledTime: "2026-12-08T23:55:00Z", minimumAltitude: 20 },
      { targetId: "m31", name: "Andromeda Galaxy", scheduledTime: "2026-12-09T00:10:00Z", minimumAltitude: 20 },
    ],
  };
  for (const snapshot of [
    { preview: plan },
    { plan },
    { plan, tour: { active: true, currentIndex: 0 } },
  ]) {
    const html = renderPlanMarkup(snapshot);
    assert.match(html, /Route starts<\/dt><dd><time datetime="2026-12-08T23:55:00\.000Z">Dec 8, 2026, 11:55 PM UTC<\/time>/);
    assert.match(html, /class="plan-target-schedule">11:55 PM UTC · 20° minimum<\/span>/);
    assert.match(html, /class="plan-target-schedule">Dec 9, 12:10 AM UTC · 20° minimum<\/span>/);
  }
});

test("invalid or absent route dates do not become an epoch or hide target times", () => {
  for (const date of [undefined, null, "not a date"]) {
    const html = renderPlanMarkup({ plan: {
      title: "Undated route",
      context: { date },
      targets: [
        { targetId: "m31", name: "Andromeda Galaxy", scheduledTime: "2026-12-09T00:10:00Z" },
      ],
    } });
    assert.doesNotMatch(html, /Route starts|Jan 1, 1970/);
    assert.match(html, /class="plan-target-schedule">12:10 AM UTC/);
  }
});

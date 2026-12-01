import test from "node:test";
import assert from "node:assert/strict";
import { renderTonightList } from "../src/tonight-list.js";

// Mimic ordinary insertBefore, which resets focus if it moves a focused node.
class Element {
  children = [];
  dataset = {};
  textContent = "";
  parentElement = null;
  constructor(document, tagName) {
    this.ownerDocument = document;
    this.tagName = tagName;
  }
  set innerHTML(html) {
    for (const child of [...this.children]) child.remove();
    this.append(this.ownerDocument.createElement("div"));
    for (const [, id] of html.matchAll(/data-id="([^"]+)"/g)) {
      const row = this.ownerDocument.createElement("button");
      row.dataset.id = id;
      this.append(row);
    }
  }
  get nextSibling() {
    const siblings = this.parentElement.children;
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
    if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = null;
  }
  insertBefore(child, next) {
    child.remove();
    const index = next ? this.children.indexOf(next) : this.children.length;
    assert.ok(index >= 0);
    this.children.splice(index, 0, child);
    child.parentElement = this;
  }
  append(...children) {
    for (const child of children) this.insertBefore(child, null);
  }
  focus() { this.ownerDocument.activeElement = this; }
}

function setup() {
  const document = { activeElement: null, createElement: (tag) => new Element(document, tag) };
  return { document, list: document.createElement("div") };
}

function item(id, alt) {
  return {
    object: { id, name: id, type: "Star", constellation: "Lyra" },
    horizontal: { alt },
  };
}

test("sky refresh updates altitude without replacing or moving the focused target", () => {
  const { document, list } = setup();
  renderTonightList(list, [item("Vega", 80), item("Deneb", 65)]);
  const [, vega, deneb] = list.children;
  deneb.focus();
  renderTonightList(list, [item("Deneb", 71.6), item("Altair", 66), item("Vega", 61)]);
  assert.equal(document.activeElement, deneb);
  assert.equal(list.children[1], deneb);
  assert.equal(list.children[3], vega);
  assert.equal(deneb.children[1]?.textContent, "72° high");
});

test("when a focused target is no longer suggested, focus moves to the stable list heading", () => {
  const { document, list } = setup();
  renderTonightList(list, [item("Vega", 19), item("Deneb", 55)]);
  const [heading, vega] = list.children;
  vega.focus();
  renderTonightList(list, [item("Deneb", 54)]);
  assert.equal(list.children[0], heading);
  assert.equal(document.activeElement, heading);
  assert.equal(heading.tabIndex, -1);
  assert.deepEqual(list.children.slice(1).map((row) => row.dataset.id), ["Deneb"]);
});

test("a sky refresh never steals focus from outside the suggestions", () => {
  const { document, list } = setup();
  const outside = document.createElement("input");
  outside.focus();
  renderTonightList(list, [item("Vega", 70)]);
  renderTonightList(list, []);
  assert.equal(document.activeElement, outside);
  assert.equal(list.children.length, 1);
});

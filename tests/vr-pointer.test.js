import test from "node:test";
import assert from "node:assert/strict";
import { bindPreviewPointer, bindPreviewWheel } from "../src/vr-pointer.js";

function fixture() {
  const canvas = new EventTarget();
  const events = [];
  let presenting = false;
  canvas.setPointerCapture = (id) => events.push(["capture", id]);
  bindPreviewPointer(canvas, {
    isPresenting: () => presenting,
    start: () => events.push(["start"]),
    move: (dx, dy) => events.push(["move", dx, dy]),
    select: (x, y) => events.push(["select", x, y]),
  });
  return {
    events,
    pointer: (type, pointerId, clientX, clientY = 5, button = 0) => {
      canvas.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY, button }));
    },
    setPresenting: () => { presenting = true; },
  };
}

test("secondary pointer activity cannot move, end or select during a preview drag", () => {
  const { pointer, events } = fixture();
  pointer("pointerdown", 1, 10);
  pointer("pointerdown", 2, 50);
  pointer("pointermove", 2, 60);
  pointer("pointerup", 2, 60);
  pointer("pointercancel", 2, 60);
  pointer("lostpointercapture", 2, 60);
  pointer("pointermove", 1, 20, 6);
  pointer("pointerup", 1, 20, 6);
  pointer("pointermove", 1, 25);
  assert.deepEqual(events, [["capture", 1], ["start"], ["move", 10, 1]]);
});

test("an owned tap selects, with cancellation and lost capture releasing ownership", () => {
  const { pointer, events } = fixture();
  pointer("pointerdown", 1, 10);
  pointer("pointercancel", 1, 10);
  pointer("pointerup", 1, 10);
  pointer("pointerdown", 2, 30);
  pointer("lostpointercapture", 2, 30);
  pointer("pointerup", 2, 30);
  pointer("pointerdown", 3, 50);
  pointer("pointerdown", 4, 60);
  pointer("pointerup", 4, 60);
  pointer("pointerup", 3, 50);
  assert.deepEqual(events, [
    ["capture", 1], ["start"], ["capture", 2], ["start"],
    ["capture", 3], ["start"], ["select", 50, 5],
  ]);
});

test("right mouse buttons and active headsets do not start a preview gesture", () => {
  const { pointer, events, setPresenting } = fixture();
  pointer("pointerdown", 1, 10, 5, 2);
  pointer("pointerup", 1, 10, 5, 2);
  setPresenting();
  pointer("pointerdown", 2, 20);
  pointer("pointermove", 2, 30);
  pointer("pointerup", 2, 30);
  assert.deepEqual(events, []);
});

test("browser zoom gestures never change the 3D preview's zoom", () => {
  const canvas = new EventTarget();
  const deltas = [];
  let presenting = false;
  bindPreviewWheel(canvas, {
    isPresenting: () => presenting,
    zoom: (delta) => deltas.push(delta),
  });
  const wheel = (modifiers = {}) => {
    const event = Object.assign(new Event("wheel", { cancelable: true }), {
      deltaY: 160,
      ...modifiers,
    });
    canvas.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
  };
  wheel({ ctrlKey: true });
  wheel({ metaKey: true });
  assert.deepEqual(deltas, []);
  wheel();
  assert.deepEqual(deltas, [160]);
  presenting = true;
  wheel();
  assert.deepEqual(deltas, [160]);
});

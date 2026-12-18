import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("sky readout distinguishes civil, nautical and astronomical twilight", () => {
  const source = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const start = source.indexOf("function updateReadout(");
  const end = source.indexOf("\nfunction formatFov(", start);
  assert.ok(start >= 0 && end > start, "find the production sky readout");
  const node = { style: {}, classList: { contains: () => false, toggle() {} } };
  let actual;
  const updateReadout = runInNewContext(source.slice(start, end) + "\nupdateReadout;", {
    $: () => node,
    state: { fov: 120, centerAlt: 85 },
    isSurveyMode: () => false,
    currentCenterEquatorial: () => ({}),
    formatFov: String,
    clamp: (value) => value,
    setTextIfChanged(selector, value) {
      if (selector === "#skyConditionLabel") actual = value;
    },
  });
  for (const [altitude, expected] of [
    [10, "Daylight"], [-3, "Civil twilight"], [-6, "Nautical twilight"],
    [-9, "Nautical twilight"], [-12, "Astronomical twilight"],
    [-15, "Astronomical twilight"], [-18, "Night sky"], [-24, "Night sky"],
  ]) {
    updateReadout(altitude);
    assert.equal(actual, expected, "Sun altitude " + altitude + "°");
  }
});

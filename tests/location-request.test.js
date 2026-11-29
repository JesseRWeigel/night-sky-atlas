import test from "node:test";
import assert from "node:assert/strict";
import { createLocationRequest, wireManualCoordinates } from "../src/location-request.js";

function setup(getGeolocation) {
  const attempts = [];
  const messages = [];
  const applied = [];
  const controller = createLocationRequest({
    getGeolocation: getGeolocation ?? (() => ({
      getCurrentPosition(success, failure, options) { attempts.push({ success, failure, options }); },
    })),
    showMessage: (text) => messages.push(text),
    apply: (...coordinates) => applied.push(coordinates),
  });
  return { controller, attempts, messages, applied };
}

const fix = { coords: { latitude: 40.12345, longitude: -80.12345, accuracy: 20.4 } };

test("manual observing location can invalidate a pending device result", () => {
  const { controller, attempts, messages, applied } = setup();
  controller.request();
  assert.equal(attempts[0].options.timeout, 12000);
  controller.invalidate();
  attempts[0].success(fix);
  assert.deepEqual(applied, []);
  assert.equal(messages.at(-1), "");
});

test("only the most recent request gets to change the observing location or status", () => {
  const { controller, attempts, messages, applied } = setup();
  controller.request();
  controller.request();
  attempts[0].failure({ message: "Denied" });
  assert.equal(messages.at(-1), "Requesting your location…");
  attempts[1].success(fix);
  assert.deepEqual(applied, [[40.12345, -80.12345]]);
  controller.invalidate();
  attempts[0].success(fix);
  assert.equal(applied.length, 1);
  assert.equal(messages.at(-1), "");
});

test("normal completion reports accuracy even if applying it synchronizes the observer controls", () => {
  let success;
  let message;
  const controller = createLocationRequest({
    getGeolocation: () => ({ getCurrentPosition(cb) { success = cb; } }),
    showMessage: (text) => { message = text; },
    apply: () => controller.invalidate(),
  });
  controller.request();
  success(fix);
  assert.equal(message, "Location accurate to about 20 m.");
});

test("missing, blocked and denied geolocation leave manual observing controls usable", () => {
  const missing = setup(() => undefined);
  missing.controller.request();
  assert.match(missing.messages.at(-1), /does not provide/);
  const blocked = setup(() => { throw new DOMException("Blocked", "SecurityError"); });
  blocked.controller.request();
  assert.equal(blocked.messages.at(-1), "Location unavailable: Blocked");
  const denied = setup();
  denied.controller.request();
  denied.attempts[0].failure({ message: "Permission denied" });
  assert.equal(denied.messages.at(-1), "Location unavailable: Permission denied");
});

function manualSetup() {
  const latitudeInput = Object.assign(new EventTarget(), { value: "40.7" });
  const longitudeInput = Object.assign(new EventTarget(), { value: "-74" });
  const { controller, attempts, messages, applied } = setup();
  wireManualCoordinates({
    latitudeInput, longitudeInput,
    invalidateDevice: controller.invalidate,
    showMessage: (message) => messages.push(message),
    apply: (...coordinates) => applied.push(coordinates),
  });
  return { latitudeInput, longitudeInput, controller, attempts, messages, applied };
}

test("clearing a coordinate leaves the observing site unchanged, but explicit zero is valid", () => {
  const { latitudeInput, longitudeInput, messages, applied } = manualSetup();
  for (const value of ["", "  ", "91", "NaN"]) {
    latitudeInput.value = value;
    latitudeInput.dispatchEvent(new Event("change"));
    assert.deepEqual(applied, []);
    assert.match(messages.at(-1), /Enter a latitude/);
  }
  latitudeInput.value = "0";
  longitudeInput.value = "0";
  longitudeInput.dispatchEvent(new Event("change"));
  assert.deepEqual(applied, [[0, 0]]);
  assert.equal(messages.at(-1), "Custom coordinates applied.");
});

test("typing coordinates cancels a pending device fix before the field commits", () => {
  const { latitudeInput, controller, attempts, messages, applied } = manualSetup();
  controller.request();
  latitudeInput.value = "";
  latitudeInput.dispatchEvent(new Event("input"));
  attempts[0].success(fix);
  assert.deepEqual(applied, []);
  assert.equal(latitudeInput.value, "");
  assert.equal(messages.at(-1), "");
});

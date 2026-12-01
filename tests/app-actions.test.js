import test from "node:test";
import assert from "node:assert/strict";
import * as appActionsModule from "../src/app-actions.js";
import { PLAN_STORAGE_KEY } from "../src/plan-store.js";
import { planChipPresentation, renderPlanMarkup } from "../src/plan-ui.js";

const { createAppActions } = appActionsModule;

function harness(storageOverride = null) {
  const changes = [];
  const stored = new Map();
  const state = {
    date: new Date("2026-08-29T01:00:00.000Z"),
    latitude: 40.7128,
    longitude: -74.006,
    locationName: "New York City",
    centerAz: 180,
    centerAlt: 45,
    centerRa: 0,
    centerDec: 0,
    fov: 110,
    playing: true,
    timeRate: 1,
    selected: null,
    layers: { stars: true, objects: true, constellations: true, grid: true, labels: true },
    survey: "auto",
    plan: null,
    planPreview: null,
    planPanelOpen: false,
    tour: { active: false, currentIndex: -1 },
  };
  const actions = createAppActions({
    state,
    storage: storageOverride || {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    },
    effects: { onStateChanged: (change) => changes.push(change) },
    now: () => "2026-08-28T20:00:00.000Z",
    createId: (prefix) => prefix + "-fixed",
  });
  return { actions, changes, state, stored };
}

function startedTwoTargetPlan() {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "Restored route", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-vega");
  actions.addTargetToPlan("star-arcturus");
  actions.savePlan({ previewId: state.planPreview.id });
  actions.advanceTour({ direction: "start" });
  return structuredClone(state.plan);
}

test("sky context and target detail actions do not emit mutations", () => {
  const { actions, changes } = harness();
  const context = actions.getSkyContext();
  const vega = actions.getTargetDetails("star-vega");
  assert.equal(context.location.name, "New York City");
  assert.equal(vega.target.id, "star-vega");
  assert.deepEqual(changes, []);
});

test("observer actions validate first and emit one visible change", () => {
  const { actions, changes, state } = harness();
  const location = actions.setObserverLocation({
    latitude: 51.5074,
    longitude: -0.1278,
    locationName: "London",
  });
  assert.equal(location.location.name, "London");
  assert.equal(state.locationName, "London");
  assert.equal(changes.at(-1).type, "observer-location");
  actions.setObserverTime({ isoTime: "2026-08-29T02:00:00.000Z" });
  assert.equal(state.playing, false);
  assert.equal(changes.at(-1).type, "observer-time");
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.setObserverLocation({ latitude: 100, longitude: 0, locationName: "Bad" }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
});

test("framing and layer actions update shared state and report the change", () => {
  const { actions, changes, state } = harness();
  const frame = actions.frameTarget({ targetId: "star-vega", fieldOfView: 12 });
  assert.equal(state.selected.id, "star-vega");
  assert.equal(state.fov, 12);
  assert.equal(frame.target.id, "star-vega");
  assert.equal(changes.at(-1).type, "target-framed");
  const layers = actions.configureLayers({ grid: false, labels: false, survey: "off" });
  assert.equal(state.layers.grid, false);
  assert.equal(state.layers.labels, false);
  assert.equal(state.survey, "off");
  assert.equal(layers.layers.stars, true);
  assert.equal(changes.at(-1).type, "layers-configured");
});

test("survey mode transitions preserve a framed target across coordinate systems", () => {
  const { actions, state } = harness();
  actions.frameTarget({ targetId: "star-vega", fieldOfView: 12 });
  const framed = { ra: state.centerRa, dec: state.centerDec };

  actions.configureLayers({ survey: "off" });

  assert.ok(Math.abs(state.centerAz - 158.27) < 0.02);
  assert.ok(Math.abs(state.centerAlt - 87.93) < 0.02);

  actions.configureLayers({ survey: "auto" });

  assert.ok(Math.abs(state.centerRa - framed.ra) < 0.001);
  assert.ok(Math.abs(state.centerDec - framed.dec) < 0.001);
});

test("direct framing uses horizontal coordinates when deep survey is off", () => {
  const { actions, state } = harness();
  state.fov = 12;
  state.survey = "off";

  actions.frameTarget({ targetId: "star-vega", fieldOfView: 12 });

  assert.ok(Math.abs(state.centerAz - 158.27) < 0.02);
  assert.ok(Math.abs(state.centerAlt - 87.93) < 0.02);
  assert.equal(state.centerRa, 0);
  assert.equal(state.centerDec, 0);
});

test("tour advancement uses horizontal coordinates when deep survey is off", () => {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "Local sky", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  state.fov = 12;
  state.survey = "off";
  state.centerRa = 12;
  state.centerDec = -20;

  actions.advanceTour({ direction: "start" });

  assert.ok(Math.abs(state.centerAz - 158.27) < 0.02);
  assert.ok(Math.abs(state.centerAlt - 87.93) < 0.02);
  assert.equal(state.centerRa, 12);
  assert.equal(state.centerDec, -20);
});

test("empty layer configuration is rejected without mutation", () => {
  const { actions, state } = harness();
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.configureLayers({}),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
});

test("preview and save preserve observer context until an explicit observer action", () => {
  const { actions, changes, state } = harness();
  const candidates = actions.findObservableTargets({
    categories: ["bright_star"],
    minAltitude: 0,
    limit: 1,
  });
  const preview = actions.previewPlan({
    title: "Preview first",
    audience: "child",
    notes: "",
    durationMinutes: 10,
    targetIds: [candidates.targets[0].id],
    categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
    minAltitude: 0,
    startTime: "2026-08-29T01:00:00.000Z",
    observer: {
      latitude: 51.5074,
      longitude: -0.1278,
      locationName: "London",
    },
    source: "agent",
  });
  assert.equal(state.locationName, "New York City");
  assert.equal(state.planPreview.context.locationName, "London");
  assert.equal(state.planPreview.source, "agent");
  assert.equal(changes.at(-1).type, "plan-previewed");
  const saved = actions.savePlan({ previewId: preview.preview.id });
  assert.equal(state.plan.status, "saved");
  assert.equal("source" in state.plan, false);
  assert.equal(state.locationName, "New York City");
  assert.equal(saved.plan.id, "plan-fixed");
});

test("saving a replacement preview resets stale tour progress", () => {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "First route", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  actions.advanceTour({ direction: "start" });
  assert.deepEqual(state.tour, { active: true, currentIndex: 0 });

  const replacement = actions.previewPlan({
    title: "Replacement route",
    audience: "general",
    durationMinutes: 10,
    targetIds: ["star-vega"],
    categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
    minAltitude: 0,
  });
  actions.savePlan({ previewId: replacement.preview.id });

  assert.deepEqual(state.tour, { active: false, currentIndex: -1 });
  assert.equal(state.plan.currentIndex, -1);
  assert.deepEqual(state.plan.targets.map((target) => target.status), ["upcoming"]);
});

test("tour rejects location mismatch before mutating progress", () => {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "Manual", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  state.planPreview.context.latitude = 51.5074;
  state.planPreview.context.longitude = -0.1278;
  actions.savePlan({ previewId: state.planPreview.id });
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.advanceTour({ direction: "start" }),
    (error) => error.code === "LOCATION_MISMATCH",
  );
  assert.deepEqual(state, snapshot);
});

function antimeridianPlan(actions, state) {
  actions.setObserverLocation({ latitude: 50, longitude: 180, locationName: "Dateline" });
  actions.createManualPlan({ title: "Dateline tour", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-polaris");
  actions.addTargetToPlan("star-dubhe");
  actions.savePlan({ previewId: state.planPreview.id });
}

test("tour starts from the same longitude expressed as negative 180 degrees", () => {
  const { actions, state } = harness();
  antimeridianPlan(actions, state);
  actions.setObserverLocation({ latitude: 50, longitude: -180, locationName: "Dateline" });

  const result = actions.advanceTour({ direction: "start" });

  assert.equal(result.target.id, "star-polaris");
  assert.equal(state.plan.context.longitude, 180);
  assert.equal(state.longitude, -180);
});

test("startup restores the target and permits advancement across the antimeridian tolerance", () => {
  const prior = harness();
  antimeridianPlan(prior.actions, prior.state);
  prior.actions.advanceTour({ direction: "start" });
  const { actions, state } = harness();
  actions.setObserverLocation({ latitude: 50, longitude: -179.99995, locationName: "Dateline" });
  actions.setObserverTime({ isoTime: "2026-08-29T04:00:00.000Z" });

  appActionsModule.restoreSavedPlan(state, prior.state.plan);

  assert.equal(state.selected?.id, "star-polaris");
  assert.equal(state.date.toISOString(), prior.state.plan.targets[0].scheduledTime);
  assert.equal(actions.advanceTour({ direction: "next" }).target.id, "star-dubhe");
});

test("tour still rejects a longitude beyond the tolerance across the antimeridian", () => {
  const { actions, state } = harness();
  antimeridianPlan(actions, state);
  actions.setObserverLocation({ latitude: 50, longitude: -179.99, locationName: "Dateline" });
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.advanceTour({ direction: "start" }),
    (error) => error.code === "LOCATION_MISMATCH",
  );
  assert.deepEqual(state, snapshot);
});

test("manual target edits and tour advancement share the saved plan state", () => {
  const { actions, changes, state } = harness();
  actions.createManualPlan({ title: "Manual", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-vega");
  actions.addTargetToPlan("star-arcturus");
  actions.movePlanTarget({ targetId: "star-arcturus", direction: "earlier" });
  assert.deepEqual(state.planPreview.targets.map((target) => target.targetId), [
    "star-arcturus",
    "star-vega",
  ]);
  actions.savePlan({ previewId: state.planPreview.id });
  const result = actions.advanceTour({ direction: "start" });
  assert.equal(result.tour.currentIndex, 0);
  assert.equal(state.selected.id, "star-arcturus");
  assert.equal(state.playing, false);
  assert.equal(changes.at(-1).type, "tour-advanced");
  assert.throws(
    () => actions.savePlan({ previewId: "stale" }),
    (error) => error.code === "PLAN_PREVIEW_NOT_FOUND",
  );
});

test("tour boundary rejects the next direction without changing progress", () => {
  const { actions, changes, state, stored } = harness();
  actions.createManualPlan({ title: "One target", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  actions.advanceTour({ direction: "start" });
  const snapshot = structuredClone(state);
  const persistedSnapshot = stored.get(PLAN_STORAGE_KEY);
  const changeCount = changes.length;
  assert.throws(
    () => actions.advanceTour({ direction: "next" }),
    (error) => error.code === "TOUR_BOUNDARY",
  );
  assert.deepEqual(state, snapshot);
  assert.equal(stored.get(PLAN_STORAGE_KEY), persistedSnapshot);
  assert.equal(changes.length, changeCount);
});

test("each successful tour advancement persists its validated progress", () => {
  const { actions, changes, state, stored } = harness();
  actions.createManualPlan({ title: "Stored progress", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-vega");
  actions.addTargetToPlan("star-arcturus");
  actions.savePlan({ previewId: state.planPreview.id });
  const changeCount = changes.length;

  const result = actions.advanceTour({ direction: "start" });
  const persisted = JSON.parse(stored.get(PLAN_STORAGE_KEY));

  assert.equal(result.persisted, true);
  assert.equal(persisted.currentIndex, 0);
  assert.deepEqual(persisted.targets.map((target) => target.status), ["current", "upcoming"]);
  assert.equal(changes.length, changeCount + 1);
  assert.equal(changes.at(-1).type, "tour-advanced");
  assert.equal(changes.at(-1).persisted, true);
});

test("tour advancement remains usable and reports memory-only progress when storage fails", () => {
  const values = new Map();
  let writes = 0;
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      writes += 1;
      if (writes > 1) throw new Error("storage denied");
      values.set(key, value);
    },
    removeItem: (key) => values.delete(key),
  };
  const { actions, changes, state } = harness(storage);
  actions.createManualPlan({ title: "Memory route", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  const changeCount = changes.length;

  const result = actions.advanceTour({ direction: "start" });

  assert.equal(writes, 2);
  assert.equal(result.persisted, false);
  assert.equal(result.warning.code, "PERSISTENCE_UNAVAILABLE");
  assert.equal(state.plan.currentIndex, 0);
  assert.deepEqual(state.tour, { active: true, currentIndex: 0 });
  assert.equal(changes.length, changeCount + 1);
  assert.equal(changes.at(-1).type, "tour-advanced");
  assert.equal(changes.at(-1).persisted, false);
  assert.match(changes.at(-1).message, /could not be stored/i);
});

test("startup restoration makes persisted tour progress active and advances from it", () => {
  assert.equal(typeof appActionsModule.restoreSavedPlan, "function");
  const savedPlan = startedTwoTargetPlan();
  const { actions, state } = harness();

  const restored = appActionsModule.restoreSavedPlan(state, savedPlan);

  assert.equal(restored, state.plan);
  assert.deepEqual(state.tour, { active: true, currentIndex: 0 });
  assert.equal(state.planPanelOpen, true);
  assert.equal(state.selected.id, "star-vega");
  assert.equal(state.date.toISOString(), savedPlan.targets[0].scheduledTime);
  assert.equal(state.playing, false);
  assert.notEqual(state.centerAz, 180);
  assert.notEqual(state.centerAlt, 45);

  const result = actions.advanceTour({ direction: "next" });
  assert.equal(result.tour.currentIndex, 1);
  assert.equal(state.selected.id, "star-arcturus");
});

test("startup restoration ignores a structurally valid plan with an unknown catalog target", () => {
  assert.equal(typeof appActionsModule.restoreSavedPlan, "function");
  const savedPlan = startedTwoTargetPlan();
  savedPlan.targets[0].targetId = "catalog-object-removed";
  const { state } = harness();
  const snapshot = structuredClone(state);

  const restored = appActionsModule.restoreSavedPlan(state, savedPlan);

  assert.equal(restored, null);
  assert.deepEqual(state, snapshot);
});

test("manual draft validation leaves state unchanged", () => {
  const { actions, state } = harness();
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.createManualPlan({
      title: "Invalid",
      audience: "general",
      durationMinutes: 10,
      categoryRequirements: { bright_star: 1 },
    }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
});

test("empty manual draft updates validate before replacing the preview", () => {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "Manual", audience: "general", durationMinutes: 10 });
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.updatePlan({ minAltitude: 91 }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
});

test("empty update converts a saved plan into one editable preview change", () => {
  const { actions, changes, state } = harness();
  actions.createManualPlan({ title: "Saved route", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  actions.advanceTour({ direction: "start" });
  const saved = structuredClone(state.plan);
  const changeCount = changes.length;

  const result = actions.updatePlan({});

  assert.equal(result.preview.id, "preview-fixed");
  assert.equal(result.preview.status, "preview");
  assert.equal(result.preview.currentIndex, -1);
  assert.deepEqual(result.preview.targets.map((target) => target.status), ["upcoming"]);
  assert.deepEqual(state.plan, saved);
  assert.deepEqual(state.tour, { active: false, currentIndex: -1 });
  assert.equal(changes.length, changeCount + 1);
  assert.deepEqual(changes.at(-1), {
    type: "plan-edit-started",
    message: "Editing plan Saved route",
    planId: "plan-fixed",
    previewId: "preview-fixed",
  });
  state.planPreview.title = "Changed preview";
  assert.equal(state.plan.title, "Saved route");
});

test("invalid saved plans cannot enter editing or emit partial changes", () => {
  const { actions, changes, state } = harness();
  actions.createManualPlan({ title: "Saved route", audience: "general", durationMinutes: 10 });
  actions.addTargetToPlan("star-vega");
  actions.savePlan({ previewId: state.planPreview.id });
  state.plan.audience = "unsupported";
  const snapshot = structuredClone(state);
  const changeCount = changes.length;

  assert.throws(() => actions.updatePlan({}), (error) => error.code === "INVALID_INPUT");
  assert.deepEqual(state, snapshot);
  assert.equal(changes.length, changeCount);
});

test("plan previews reject whitespace-only titles without mutating state", () => {
  const { actions, state, changes } = harness();
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.previewPlan({
      title: " ",
      audience: "general",
      durationMinutes: 10,
      targetIds: ["star-vega"],
      categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
      minAltitude: 0,
    }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
  assert.deepEqual(changes, []);
});

test("save keeps the preview when persistence rejects its structural shape", () => {
  const { actions, state, changes } = harness();
  const preview = actions.previewPlan({
    title: "Valid title",
    audience: "general",
    durationMinutes: 10,
    targetIds: ["star-vega"],
    categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
    minAltitude: 0,
  });
  state.planPreview.title = " ";
  const snapshot = structuredClone(state);
  const changeCount = changes.length;
  assert.throws(
    () => actions.savePlan({ previewId: preview.preview.id }),
    (error) => error.code === "INVALID_PLAN",
  );
  assert.deepEqual(state, snapshot);
  assert.equal(changes.length, changeCount);
});

test("preview rejects a null observer with typed atomic validation", () => {
  const { actions, state, changes } = harness();
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.previewPlan({
      title: "Null observer",
      audience: "general",
      durationMinutes: 10,
      targetIds: ["star-vega"],
      categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
      minAltitude: 0,
      observer: null,
    }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
  assert.deepEqual(changes, []);
});

test("preview rejects observer names that persistence cannot store", () => {
  const { actions, state, changes } = harness();
  const snapshot = structuredClone(state);
  assert.throws(
    () => actions.previewPlan({
      title: "Unsaveable observer",
      audience: "general",
      durationMinutes: 10,
      targetIds: ["star-vega"],
      categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
      minAltitude: 0,
      observer: {
        latitude: 40.7128,
        longitude: -74.006,
        locationName: "L".repeat(81),
      },
    }),
    (error) => error.code === "INVALID_INPUT",
  );
  assert.deepEqual(state, snapshot);
  assert.deepEqual(changes, []);
});

for (const [description, isoTime] of [
  ["ambiguous wall time", "2026-11-01T01:30:00"],
  ["date without time", "2026-11-01"],
  ["non-ISO date", "November 1, 2026"],
  ["impossible leap day", "2026-02-29T23:30:00-05:00"],
]) {
  test(`observer time rejects ${description} without moving the sky`, () => {
    const { actions, changes, state } = harness();
    const before = structuredClone(state);
    assert.throws(() => actions.setObserverTime({ isoTime }), { code: "INVALID_INPUT" });
    assert.deepEqual(state, before);
    assert.deepEqual(changes, []);
  });
}

test("explicit repeated-hour offsets select distinct sky instants and leap-day offset crosses midnight", () => {
  const { actions, changes, state } = harness();
  for (const [input, expected] of [
    ["2026-11-01T01:30:00-04:00", "2026-11-01T05:30:00.000Z"],
    ["2026-11-01T01:30:00-05:00", "2026-11-01T06:30:00.000Z"],
    ["2028-02-29T23:30:00-05:00", "2028-03-01T04:30:00.000Z"],
  ]) {
    actions.setObserverTime({ isoTime: input });
    assert.equal(state.date.toISOString(), expected);
  }
  assert.equal(changes.length, 3);
});

test("target details and plan preview also require an explicit time zone", () => {
  const { actions, changes } = harness();
  const ambiguousTime = "2026-11-01T01:30:00";
  assert.throws(() => actions.getTargetDetails("star-vega", ambiguousTime), { code: "INVALID_INPUT" });
  assert.throws(() => actions.previewPlan({
    title: "An evening sky", audience: "general", durationMinutes: 20,
    targetIds: ["star-vega"],
    categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
    minAltitude: 0,
    startTime: ambiguousTime,
  }), { code: "INVALID_INPUT" });
  assert.deepEqual(changes, []);
});

test("the plan chip follows an agent preview and restores saved tour progress when dismissed", () => {
  const { actions, state, stored } = harness();
  actions.createManualPlan({ title: "Saved tour", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-vega");
  actions.addTargetToPlan("star-arcturus");
  actions.savePlan({ previewId: state.planPreview.id });
  actions.advanceTour({ direction: "start" });
  const saved = structuredClone(state.plan);
  const persisted = stored.get(PLAN_STORAGE_KEY);
  const { preview } = actions.previewPlan({
    title: "Alternative",
    audience: "general",
    durationMinutes: 10,
    targetIds: ["star-vega"],
    minAltitude: 0,
    categoryRequirements: { planet: 0, bright_star: 1, deep_sky: 0 },
    source: "agent",
  });

  assert.throws(() => actions.dismissPlanPreview({ previewId: "stale" }),
    (error) => error.code === "PLAN_PREVIEW_NOT_FOUND");
  assert.equal(state.planPreview, preview);
  const snapshot = () => ({ preview: state.planPreview, plan: state.plan, tour: state.tour });
  assert.match(renderPlanMarkup(snapshot()), /Agent preview/);
  assert.deepEqual(planChipPresentation(snapshot()), { text: "1", ariaLabel: "1 target" });
  actions.dismissPlanPreview({ previewId: preview.id });
  assert.equal(state.planPreview, null);
  assert.match(renderPlanMarkup(snapshot()), /Tour in progress/);
  assert.deepEqual(planChipPresentation(snapshot()), { text: "1/2", ariaLabel: "Tour target 1 of 2" });
  assert.deepEqual(state.plan, saved);
  assert.equal(stored.get(PLAN_STORAGE_KEY), persisted);
  assert.equal(actions.advanceTour({ direction: "next" }).target.id, "star-arcturus");
});

test("saved route navigation explains a changed observing location and recovers when restored", () => {
  const { actions, state } = harness();
  actions.createManualPlan({ title: "Home route", audience: "general", durationMinutes: 20 });
  actions.addTargetToPlan("star-vega");
  actions.addTargetToPlan("star-arcturus");
  actions.savePlan({ previewId: state.planPreview.id });
  const markup = () => renderPlanMarkup({ plan: state.plan, tour: state.tour, observer: state });
  assert.match(markup(), /data-action="start-tour">Start tour/);

  const remote = { latitude: 51.5074, longitude: -0.1278, locationName: "London" };
  const home = { latitude: state.latitude, longitude: state.longitude, locationName: state.locationName };
  actions.setObserverLocation(remote);
  assert.match(markup(), /Return to the plan location/);
  assert.match(markup(), /data-action="start-tour" disabled>Start tour/);
  assert.throws(() => actions.advanceTour({ direction: "start" }), { code: "LOCATION_MISMATCH" });

  actions.setObserverLocation(home);
  actions.advanceTour({ direction: "start" });
  assert.match(markup(), /data-action="next-target">Next target/);
  assert.match(markup(), /data-action="go-target" data-index="1" aria-label="Go to Arcturus">Arcturus/);

  actions.setObserverLocation(remote);
  assert.match(markup(), /Target 1 of 2/);
  assert.match(markup(), /Return to the plan location/);
  assert.match(markup(), /New York City/);
  assert.match(markup(), /40\.7128°, -74\.0060°/);
  assert.match(markup(), /data-action="next-target" disabled>Next target/);
  assert.match(markup(), /data-action="go-target" data-index="1" aria-label="Go to Arcturus" disabled>Arcturus/);
  assert.equal(state.plan.currentIndex, 0);

  actions.setObserverLocation(home);
  assert.doesNotMatch(markup(), /Return to the plan location/);
  assert.match(markup(), /data-action="next-target">Next target/);
  assert.equal(actions.advanceTour({ direction: "next" }).target.id, "star-arcturus");
});

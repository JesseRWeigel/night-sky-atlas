import { observerMatchesPlan } from "./app-actions.js";

const CATEGORY_LABELS = {
  planet: "Planet",
  bright_star: "Bright star",
  deep_sky: "Deep sky",
};

export function planChipPresentation(snapshot = {}) {
  const count = (snapshot.preview || snapshot.plan)?.targets?.length || 0;
  const index = snapshot.tour?.currentIndex;
  if (!snapshot.preview && snapshot.plan && snapshot.tour?.active && Number.isInteger(index) && index >= 0 && index < count) {
    return { text: `${index + 1}/${count}`, ariaLabel: `Tour target ${index + 1} of ${count}` };
  }
  return { text: String(count), ariaLabel: `${count} ${count === 1 ? "target" : "targets"}` };
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]);
}

const scheduleTime = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});
const routeStartDate = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const crossDayDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function validDate(value) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function formatScheduledTime(value, routeStart) {
  const date = validDate(value);
  if (!date) return "Time unavailable";
  const time = scheduleTime.format(date).replace("GMT", "UTC");
  const crossesDay = routeStart && routeStartDate.format(routeStart) !== routeStartDate.format(date);
  return crossesDay ? `${crossDayDate.format(date)}, ${time}` : time;
}

function renderRouteStart(routeStart) {
  if (!routeStart) return "";
  return `<div class="plan-route-start"><dt>Route starts</dt><dd><time datetime="${routeStart.toISOString()}">${routeStartDate.format(routeStart)}, ${formatScheduledTime(routeStart.toISOString())}</time></dd></div>`;
}

function audienceOptions(selected) {
  return [
    ["child", "Child"],
    ["beginner", "Beginner"],
    ["general", "General"],
    ["experienced", "Experienced"],
  ].map(([value, label]) => (
    `<option value="${value}"${selected === value ? " selected" : ""}>${label}</option>`
  )).join("");
}

function renderContext(context = {}, routeStart = null) {
  const place = context.locationName || "Selected observer location";
  const latitude = Number.isFinite(context.latitude) ? context.latitude.toFixed(4) : "—";
  const longitude = Number.isFinite(context.longitude) ? context.longitude.toFixed(4) : "—";
  return `
    <dl class="plan-context" aria-label="Plan context">
      <div><dt>Observer</dt><dd>${escapeHtml(place)}</dd></div>
      <div><dt>Coordinates</dt><dd>${escapeHtml(latitude)}°, ${escapeHtml(longitude)}°</dd></div>
      ${renderRouteStart(routeStart)}
    </dl>`;
}

function renderTargets(targets = [], mode, routeStart, locationMismatch = false) {
  if (targets.length === 0) {
    return '<p class="plan-empty-targets" data-focus-anchor="empty-targets" tabindex="-1">Select a target in the sky, then choose Add to plan.</p>';
  }
  return `<ol class="plan-thread">
    ${targets.map((target, index) => {
      const name = escapeHtml(target.name);
      const targetId = escapeHtml(target.targetId);
      const status = ["current", "complete"].includes(target.status) ? target.status : "upcoming";
      const statusText = status === "current" ? "Current target" : status === "complete" ? "Complete" : "Upcoming";
      const category = CATEGORY_LABELS[target.category] || target.category || "Target";
      const minimum = Number.isFinite(target.minimumAltitude) ? `${Math.round(target.minimumAltitude)}° minimum` : "Altitude unavailable";
      const editControls = mode === "preview" ? `
        <div class="plan-target-actions" aria-label="Reorder or remove ${name}">
          <button type="button" data-action="move-earlier" data-target-id="${targetId}" aria-label="Move ${name} earlier"${index === 0 ? " disabled" : ""}>↑</button>
          <button type="button" data-action="move-later" data-target-id="${targetId}" aria-label="Move ${name} later"${index === targets.length - 1 ? " disabled" : ""}>↓</button>
          <button type="button" data-action="remove-target" data-target-id="${targetId}" aria-label="Remove ${name} from plan">Remove</button>
        </div>` : "";
      const targetName = mode === "tour"
        ? `<button type="button" class="plan-target-name" data-action="go-target" data-index="${index}" aria-label="Go to ${name}"${locationMismatch ? " disabled" : ""}>${name}</button>`
        : `<strong class="plan-target-name">${name}</strong>`;
      return `<li class="plan-target plan-target-${status}" data-target-id="${targetId}" tabindex="-1">
        <span class="plan-node" aria-hidden="true"></span>
        <div class="plan-target-copy">
          <span class="plan-target-status">${statusText}</span>
          ${targetName}
          <span class="plan-target-category">${escapeHtml(category)}</span>
          <span class="plan-target-schedule">${escapeHtml(formatScheduledTime(target.scheduledTime, routeStart))} · ${escapeHtml(minimum)}</span>
          ${editControls}
        </div>
      </li>`;
    }).join("")}
  </ol>`;
}

function renderEmpty() {
  return `<section class="plan-state plan-empty-state">
    <span class="plan-state-label">No route yet</span>
    <h3 tabindex="-1">Build a night worth remembering.</h3>
    <p>Select a target in the sky and add it here, or create a plan and fill the route as you explore.</p>
    <button type="button" class="plan-primary-action" data-action="create-plan">Create plan</button>
  </section>`;
}

function renderPreview(preview) {
  const isAgent = preview.source === "agent";
  const routeStart = validDate(preview.context?.date);
  const targetCount = Array.isArray(preview.targets) ? preview.targets.length : 0;
  return `<section class="plan-state plan-edit-state">
    <span class="plan-state-label">${isAgent ? "Agent preview" : "Edit plan"}</span>
    <form class="plan-form">
      <label for="plan-title">Title</label>
      <input id="plan-title" name="title" data-field="title" maxlength="90" value="${escapeHtml(preview.title)}" />
      <div class="plan-form-row">
        <label>Audience
          <select name="audience" data-field="audience">${audienceOptions(preview.audience)}</select>
        </label>
        <label>Duration
          <span class="plan-number-field"><input name="durationMinutes" data-field="durationMinutes" type="number" min="10" max="180" step="1" value="${escapeHtml(preview.durationMinutes ?? 30)}" /><span>min</span></span>
        </label>
      </div>
      <label for="plan-notes">Notes</label>
      <textarea id="plan-notes" name="notes" data-field="notes" maxlength="500" rows="3">${escapeHtml(preview.notes)}</textarea>
    </form>
    ${renderContext(preview.context, routeStart)}
    <div class="plan-validation" role="status">
      <strong>${targetCount ? `${targetCount} ${targetCount === 1 ? "target" : "targets"} ready` : "Route needs a target"}</strong>
      <span>${targetCount ? `${escapeHtml(preview.minAltitude ?? 20)}° altitude floor` : "Add at least one target before saving."}</span>
    </div>
    ${renderTargets(preview.targets, "preview", routeStart)}
    <div class="plan-footer-actions">
      <button type="button" class="plan-secondary-action" data-action="${isAgent ? "dismiss-preview" : "close-plan"}">${isAgent ? "Dismiss preview" : "Close"}</button>
      <button type="button" class="plan-primary-action" data-action="save-plan"${targetCount === 0 ? " disabled" : ""}>${isAgent ? "Save this plan" : "Save plan"}</button>
    </div>
  </section>`;
}

function locationWarning(locationMismatch) {
  return locationMismatch
    ? '<p class="plan-validation" role="status">Return to the plan location in the observer controls to use this tour.</p>'
    : "";
}

function renderSaved(plan, locationMismatch) {
  const routeStart = validDate(plan.context?.date);
  return `<section class="plan-state plan-saved-state">
    <span class="plan-state-label">Saved route</span>
    <h3 tabindex="-1">${escapeHtml(plan.title)}</h3>
    ${renderContext(plan.context, routeStart)}
    ${locationWarning(locationMismatch)}
    ${renderTargets(plan.targets, "saved", routeStart)}
    <div class="plan-footer-actions">
      <button type="button" class="plan-secondary-action" data-action="edit-plan">Edit plan</button>
      <button type="button" class="plan-primary-action" data-action="start-tour"${plan.targets?.length && !locationMismatch ? "" : " disabled"}>Start tour</button>
    </div>
  </section>`;
}

function renderTour(plan, tour, locationMismatch) {
  const routeStart = validDate(plan.context?.date);
  const targets = Array.isArray(plan.targets) ? plan.targets : [];
  const index = Number.isInteger(tour.currentIndex) ? tour.currentIndex : plan.currentIndex;
  const progress = targets.length ? `Target ${index + 1} of ${targets.length}` : "No targets";
  return `<section class="plan-state plan-tour-state">
    <span class="plan-state-label">Tour in progress</span>
    <h3 tabindex="-1">${escapeHtml(plan.title)}</h3>
    <p class="plan-progress" aria-live="polite">${progress}</p>
    ${locationWarning(locationMismatch)}
    ${plan.context ? renderContext(plan.context, routeStart) : ""}
    ${renderTargets(targets, "tour", routeStart, locationMismatch)}
    <div class="plan-footer-actions plan-tour-actions">
      <button type="button" class="plan-secondary-action" data-action="previous-target"${locationMismatch || index <= 0 ? " disabled" : ""}>Previous target</button>
      <button type="button" class="plan-primary-action" data-action="next-target"${locationMismatch || index >= targets.length - 1 ? " disabled" : ""}>Next target</button>
    </div>
  </section>`;
}

export function renderPlanMarkup(snapshot = {}) {
  if (snapshot.preview) return renderPreview(snapshot.preview);
  const locationMismatch = snapshot.plan?.context && snapshot.observer &&
    !observerMatchesPlan(snapshot.plan.context, snapshot.observer);
  if (snapshot.plan && snapshot.tour?.active) return renderTour(snapshot.plan, snapshot.tour, locationMismatch);
  if (snapshot.plan) return renderSaved(snapshot.plan, locationMismatch);
  return renderEmpty();
}

export function mountPlanUi({
  root,
  toggle,
  closeButton,
  status,
  actions,
  getSnapshot,
  onClose = () => {},
  closeTopmostOverlay = () => false,
}) {
  let actionPointer = null;
  let committingDuration = false;
  let renderDeferred = false;
  const render = () => {
    // A duration's change can fire on pointerdown, before the pressed
    // action receives its click. Keep that button in the DOM meanwhile.
    if (committingDuration && actionPointer !== null) {
      renderDeferred = true;
      return;
    }
    renderDeferred = false;
    const active = root.ownerDocument.activeElement;
    const activeData = active && root.contains(active) ? active.dataset : null;
    const removedRow = activeData?.action === "remove-target" ? active.closest(".plan-target") : null;
    const neighborIds = removedRow ? [removedRow.nextElementSibling, removedRow.previousElementSibling]
      .map((row) => row?.dataset.targetId).filter((id) => id !== undefined) : [];
    const activeField = activeData?.field;
    const selection = activeField && Number.isInteger(active.selectionStart) && Number.isInteger(active.selectionEnd)
      ? { start: active.selectionStart, end: active.selectionEnd, direction: active.selectionDirection || "none" }
      : null;
    root.innerHTML = renderPlanMarkup(getSnapshot());
    const replacement = activeField ? root.querySelector(`[data-field="${activeField}"]`) : null;
    if (replacement) {
      replacement.focus();
      if (selection && typeof replacement.setSelectionRange === "function") {
        replacement.setSelectionRange(selection.start, selection.end, selection.direction);
      }
    } else if (activeData?.focusAnchor === "empty-targets") {
      root.querySelector('[data-focus-anchor="empty-targets"]')?.focus();
    } else if (activeData?.action || activeData?.targetId !== undefined) {
      // Match the old control by identity, not list position or selector text.
      const control = activeData.action && [...root.querySelectorAll("[data-action]")]
        .find(({ dataset, disabled }) => !disabled &&
          dataset.action === activeData.action &&
          dataset.targetId === activeData.targetId && dataset.index === activeData.index);
      const rows = activeData.targetId === undefined ? [] : [...root.querySelectorAll(".plan-target[data-target-id]")];
      const row = rows.find((item) => item.dataset.targetId === activeData.targetId);
      // Keep removal focus in the route without arming the next Remove button.
      const neighbor = neighborIds.map((id) => rows.find((item) => item.dataset.targetId === id)).find(Boolean);
      const empty = removedRow && root.querySelector('[data-focus-anchor="empty-targets"]');
      (control || row || neighbor || empty || root.querySelector("h3") || root.querySelector('[data-field="title"]'))?.focus();
    }
  };
  const close = () => {
    onClose();
    toggle.focus();
  };

  closeButton?.addEventListener("click", close);

  root.addEventListener("pointerdown", (event) => {
    const action = event.target.closest("[data-action]");
    if (event.isPrimary && event.button === 0 && action && !action.disabled) {
      actionPointer = event.pointerId;
    }
  });
  const releaseAction = () => {
    actionPointer = null;
    // A normal click renders the completed action. Release outside the
    // button or cancellation still needs to render the duration update.
    if (renderDeferred) setTimeout(() => { if (renderDeferred) render(); }, 0);
  };
  const finishPress = (event) => {
    if (event.pointerId === actionPointer) releaseAction();
  };
  root.ownerDocument.addEventListener("pointerup", finishPress, true);
  root.ownerDocument.addEventListener("pointercancel", finishPress, true);
  root.ownerDocument.defaultView?.addEventListener("blur", releaseAction);

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "create-plan") actions.createManualPlan({
      title: "My observing plan",
      audience: "general",
      durationMinutes: 30,
    });
    if (action === "edit-plan") actions.updatePlan({});
    if (action === "save-plan") actions.savePlan({ previewId: getSnapshot().preview.id });
    if (action === "start-tour") actions.advanceTour({ direction: "start" });
    if (action === "next-target") actions.advanceTour({ direction: "next" });
    if (action === "previous-target") actions.advanceTour({ direction: "previous" });
    if (action === "go-target") actions.advanceTour({ targetIndex: Number(button.dataset.index) });
    if (action === "remove-target") actions.removeTargetFromPlan(button.dataset.targetId);
    if (action === "move-earlier" || action === "move-later") {
      actions.movePlanTarget({
        targetId: button.dataset.targetId,
        direction: action === "move-earlier" ? "earlier" : "later",
      });
    }
    if (action === "dismiss-preview") {
      actions.dismissPlanPreview({ previewId: getSnapshot().preview?.id });
      render();
      root.querySelector("h3")?.focus();
      return;
    }
    if (action === "close-plan") {
      close();
      return;
    }
    render();
  });

  const updateField = (event, allowedFields) => {
    const field = event.target.closest("[data-field]");
    if (!field || !allowedFields.includes(field.dataset.field)) return;
    const isDuration = field.dataset.field === "durationMinutes";
    const value = isDuration ? Number(field.value) : field.value;
    let result;
    committingDuration = isDuration;
    try {
      result = actions.updatePlan({ [field.dataset.field]: value });
    } finally {
      committingDuration = false;
    }
    if (result?.ok === false) {
      if (result.error?.message) status.textContent = result.error.message;
      render();
    }
  };
  const textFields = ["title", "notes"];
  let composingField = null;
  root.addEventListener("compositionstart", (event) => {
    const field = event.target.closest("[data-field]");
    if (textFields.includes(field?.dataset.field)) composingField = field;
  });
  root.addEventListener("input", (event) => {
    if (event.isComposing || event.target === composingField) return;
    updateField(event, textFields);
  });
  root.addEventListener("compositionend", (event) => {
    const field = event.target.closest("[data-field]");
    const name = field?.dataset.field;
    if (!textFields.includes(name)) return;
    composingField = null;
    // A plan update replaces the form. Let a trailing committed input event
    // run first; otherwise commit once if the same field is still mounted.
    setTimeout(() => {
      if (composingField === field || root.querySelector(`[data-field="${name}"]`) !== field ||
          getSnapshot().preview?.[name] === field.value) return;
      updateField(event, textFields);
    }, 0);
  });
  root.addEventListener("change", (event) => updateField(event, ["audience", "durationMinutes"]));
  root.addEventListener("submit", (event) => event.preventDefault());

  toggle.addEventListener("click", () => {
    setTimeout(() => {
      if (toggle.getAttribute("aria-expanded") !== "true") return;
      const rail = root.ownerDocument.getElementById(toggle.getAttribute("aria-controls"));
      rail?.querySelector("h2")?.focus();
    }, 0);
  });
  root.ownerDocument.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const closedOverlay = closeTopmostOverlay();
    if (!closedOverlay && toggle.getAttribute("aria-expanded") !== "true") return;
    event.preventDefault?.();
    event.stopImmediatePropagation?.();
    if (closedOverlay) return;
    close();
  });

  return {
    render,
    focusTarget(targetId) {
      const target = [...root.querySelectorAll(".plan-target[data-target-id]")]
        .find((item) => item.dataset.targetId === targetId);
      target?.focus();
      return Boolean(target);
    },
    announce(message) {
      status.textContent = message;
    },
  };
}

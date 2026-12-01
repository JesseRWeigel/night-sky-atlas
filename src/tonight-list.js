const lists = new WeakMap();

function createSuggestion(document, object) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tonight-item";
  button.dataset.id = object.id;
  const label = document.createElement("span");
  const name = document.createElement("strong");
  name.textContent = object.name;
  const detail = document.createElement("small");
  detail.textContent = object.constellation ? `${object.type} · ${object.constellation}` : object.type;
  const altitude = document.createElement("span");
  label.append(name, detail);
  button.append(label, altitude);
  return { button, altitude };
}

export function renderTonightList(list, suggestions) {
  const document = list.ownerDocument;
  if (!lists.has(list)) {
    const heading = document.createElement("div");
    heading.className = "tonight-title";
    heading.textContent = "In your sky now";
    heading.tabIndex = -1;
    list.append(heading);
    lists.set(list, { heading, entries: new Map() });
  }
  const { heading, entries } = lists.get(list);
  const active = document.activeElement;
  const focused = [...entries.values()].some(({ button }) => button === active);
  const ordered = suggestions.map(({ object, horizontal }) => {
    if (!entries.has(object.id)) entries.set(object.id, createSuggestion(document, object));
    const { button, altitude } = entries.get(object.id);
    const label = `${Math.round(horizontal.alt)}° high`;
    if (altitude.textContent !== label) altitude.textContent = label;
    return button;
  });
  const wanted = new Set(ordered);
  for (const [id, { button }] of entries) {
    if (!wanted.has(button)) {
      button.remove();
      entries.delete(id);
    }
  }

  // Reorder around the focused button; moving a focused DOM node can blur it.
  const anchor = ordered.indexOf(active);
  let next = anchor < 0 ? null : active;
  for (let index = (anchor < 0 ? ordered.length : anchor) - 1; index >= 0; index--) {
    const button = ordered[index];
    if (button.parentElement !== list || button.nextSibling !== next) list.insertBefore(button, next);
    next = button;
  }
  if (anchor >= 0) {
    let previous = active;
    for (const button of ordered.slice(anchor + 1)) {
      if (previous.nextSibling !== button) list.insertBefore(button, previous.nextSibling);
      previous = button;
    }
  } else if (focused) {
    heading.focus({ preventScroll: true });
  }
}

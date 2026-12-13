// Desktop and touch preview input is separate from the WebXR controllers.
export function bindPreviewPointer(canvas, { isPresenting, start, move, select }) {
  let owner = null;
  let startX, startY, moved;
  canvas.addEventListener("pointerdown", (event) => {
    if (owner !== null || event.button !== 0 || isPresenting()) return;
    canvas.setPointerCapture(event.pointerId);
    owner = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    moved = false;
    start();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== owner || isPresenting()) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.hypot(dx, dy) > 3) moved = true;
    move(dx, dy);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (event.pointerId !== owner) return;
    owner = null;
    if (!moved && !isPresenting()) select(event.clientX, event.clientY);
  });
  const release = (event) => {
    if (event.pointerId === owner) owner = null;
  };
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
}

export function bindPreviewWheel(canvas, { isPresenting, zoom }) {
  canvas.addEventListener("wheel", (event) => {
    // A trackpad pinch can arrive as Ctrl+wheel. Let the browser handle it.
    if (isPresenting() || event.ctrlKey || event.metaKey) return;
    zoom(event.deltaY);
  }, { passive: true });
}

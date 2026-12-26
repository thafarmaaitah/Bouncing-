// RC8 fixed on-screen movement control. This maps touch position to the
// existing digital directions; movement speed and game physics stay upstream.
export function bindTouchStick(element, { onChange, canMove }) {
  const directions = new Set();
  const listeners = [];
  let owner = null;

  const listen = (target, name, handler, options) => {
    target.addEventListener(name, handler, options);
    listeners.push(() => target.removeEventListener(name, handler, options));
  };
  const prevent = event => { if (event.cancelable) event.preventDefault(); };
  const paint = (x = 0, y = 0, active = false) => {
    element.style.setProperty('--stick-x', `${x}px`);
    element.style.setProperty('--stick-y', `${y}px`);
    element.classList.toggle('is-active', active);
  };
  const reset = () => {
    const previous = owner;
    owner = null;
    const wasMoving = directions.size > 0;
    directions.clear();
    paint();
    if (previous || wasMoving) onChange([]);
    if (!previous) return;
    if (previous.kind === 'pointer') {
      try {
        if (element.hasPointerCapture(previous.id)) element.releasePointerCapture(previous.id);
      } catch (_) { /* The browser may already have cancelled this pointer. */ }
    }
  };
  const update = (x, y) => {
    if (!owner) return;
    if (!canMove()) { reset(); return; }
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) { reset(); return; }
    const thumb = element.querySelector('[data-stick-thumb]');
    const thumbRect = thumb?.getBoundingClientRect();
    const radius = thumbRect
      ? Math.max(12, (Math.min(rect.width, rect.height) - Math.max(thumbRect.width, thumbRect.height)) / 2 - 6)
      : Math.min(rect.width, rect.height) * 0.32;
    const dx = x - rect.left - rect.width / 2;
    const dy = y - rect.top - rect.height / 2;
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    paint(dx * scale, dy * scale, true);

    const next = new Set();
    if (distance >= radius * 0.22) {
      // The angular threshold avoids accidental sideways movement near an axis.
      // The existing game loop continues to normalize diagonal movement.
      if (Math.abs(dx / distance) >= 0.38) next.add(dx < 0 ? 'left' : 'right');
      if (Math.abs(dy / distance) >= 0.38) next.add(dy < 0 ? 'forward' : 'back');
    }
    const changed = next.size !== directions.size || [...next].some(direction => !directions.has(direction));
    directions.clear();
    for (const direction of next) directions.add(direction);
    if (changed) onChange([...directions]);
  };

  element.setAttribute('role', 'group');
  if (!element.hasAttribute('aria-label')) {
    element.setAttribute('aria-label', 'Movement control. Drag to move; release to stop. Arrow keys or W A S D also work.');
  }
  paint();

  if (window.PointerEvent) {
    listen(element, 'pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (owner) { prevent(event); return; }
      if (!canMove()) return;
      prevent(event);
      owner = { kind: 'pointer', id: event.pointerId };
      try { element.setPointerCapture(event.pointerId); } catch (_) { /* Window listeners still cover release. */ }
      update(event.clientX, event.clientY);
    }, { passive: false });
    listen(window, 'pointermove', event => {
      if (!owner || owner.kind !== 'pointer' || event.pointerId !== owner.id) return;
      prevent(event);
      update(event.clientX, event.clientY);
    }, { capture: true, passive: false });
    const finish = event => {
      if (!owner || owner.kind !== 'pointer' || event.pointerId !== owner.id) return;
      prevent(event);
      reset();
    };
    listen(window, 'pointerup', finish, { capture: true, passive: false });
    listen(window, 'pointercancel', finish, { capture: true, passive: false });
    listen(element, 'lostpointercapture', event => {
      if (owner?.kind === 'pointer' && event.pointerId === owner.id) reset();
    });
  } else {
    listen(element, 'touchstart', event => {
      if (owner) { prevent(event); return; }
      if (!canMove() || !event.changedTouches.length) return;
      prevent(event);
      const touch = event.changedTouches[0];
      owner = { kind: 'touch', id: touch.identifier };
      update(touch.clientX, touch.clientY);
    }, { passive: false });
    listen(window, 'touchmove', event => {
      if (!owner || owner.kind !== 'touch') return;
      const touch = Array.from(event.changedTouches).find(item => item.identifier === owner.id);
      if (!touch) return;
      prevent(event);
      update(touch.clientX, touch.clientY);
    }, { capture: true, passive: false });
    const finish = event => {
      if (!owner || owner.kind !== 'touch') return;
      if (!Array.from(event.changedTouches).some(item => item.identifier === owner.id)) return;
      prevent(event);
      reset();
    };
    listen(window, 'touchend', finish, { capture: true, passive: false });
    listen(window, 'touchcancel', finish, { capture: true, passive: false });
  }

  listen(window, 'blur', reset);
  listen(window, 'pagehide', reset);
  listen(window, 'resize', reset);
  listen(window, 'orientationchange', reset);
  listen(document, 'visibilitychange', () => { if (document.hidden) reset(); });
  return {
    reset,
    destroy() { reset(); for (const remove of listeners) remove(); }
  };
}

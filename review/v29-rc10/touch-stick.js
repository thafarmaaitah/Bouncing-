// RC10: arrow presses can become a continuous thumb gesture without lifting.
// step() must run AFTER each fixed simulation update. A released press that
// has not reached an update is consumed once; held contacts remain active.
export function bindTouchStick(element, { onChange, canMove }) {
  const allowed = new Set(['forward', 'back', 'left', 'right']);
  const contacts = new Map();
  const released = new Set(); // At most four pending directions, never a timer.
  const listeners = [];
  const buttons = [...element.querySelectorAll('button[data-dir]')]
    .filter(button => allowed.has(button.dataset.dir));
  let dragOwner = null;
  let visualOwner = null;
  const STEER_THRESHOLD = 8; // CSS pixels from the initial press.
  let emitted = new Set();

  const listen = (target, name, handler, options) => {
    target.addEventListener(name, handler, options);
    listeners.push(() => target.removeEventListener(name, handler, options));
  };
  const prevent = event => { if (event.cancelable) event.preventDefault(); };
  const buttonAt = target => {
    const button = target?.closest?.('button[data-dir]');
    return button && element.contains(button) && allowed.has(button.dataset.dir) ? button : null;
  };
  const publish = () => {
    const next = new Set(released);
    for (const contact of contacts.values()) {
      for (const direction of contact.held) next.add(direction);
      for (const direction of contact.pending) next.add(direction);
    }
    if (next.size === emitted.size && [...next].every(direction => emitted.has(direction))) return;
    emitted = next;
    onChange([...next]);
  };
  const paint = () => {
    const drag = visualOwner === null ? null : contacts.get(visualOwner);
    element.style.setProperty('--stick-x', `${drag?.thumbX || 0}px`);
    element.style.setProperty('--stick-y', `${drag?.thumbY || 0}px`);
    element.classList.toggle('is-active', contacts.size > 0);
    for (const button of buttons) {
      button.classList.toggle('is-held', [...contacts.values()].some(contact => contact.held.has(button.dataset.dir)));
    }
  };
  const releaseCapture = contact => {
    if (contact.kind !== 'pointer') return;
    try {
      if (contact.target.hasPointerCapture(contact.id)) contact.target.releasePointerCapture(contact.id);
    } catch (_) { /* Capture may already have ended or may be unavailable. */ }
  };
  const reset = () => {
    const previous = [...contacts.values()];
    contacts.clear();
    released.clear();
    dragOwner = null;
    visualOwner = null;
    paint();
    publish();
    for (const contact of previous) releaseCapture(contact);
  };
  const finish = (key, cancelled = false) => {
    const contact = contacts.get(key);
    if (!contact) return;
    contacts.delete(key);
    if (dragOwner === key) dragOwner = null;
    if (visualOwner === key) {
      visualOwner = null;
      for (const remainingKey of contacts.keys()) visualOwner = remainingKey;
    }
    // Normal release keeps only input that no simulation update has consumed.
    // Cancellation and unexpected capture loss never leave a pending action.
    if (!cancelled && canMove()) for (const direction of contact.pending) released.add(direction);
    paint();
    publish();
    releaseCapture(contact);
  };
  const geometry = () => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const thumbRect = element.querySelector('[data-stick-thumb]')?.getBoundingClientRect();
    const radius = thumbRect
      ? Math.max(12, (Math.min(rect.width, rect.height) - Math.max(thumbRect.width, thumbRect.height)) / 2 - 6)
      : Math.min(rect.width, rect.height) * .32;
    return { rect, radius };
  };
  const updateDrag = (contact, x, y) => {
    if (!canMove()) { reset(); return; }
    const measured = geometry();
    if (!measured) { finish(contact.key, true); return; }
    const { rect, radius } = measured;
    visualOwner = contact.key;
    const dx = x - rect.left - rect.width / 2;
    const dy = y - rect.top - rect.height / 2;
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    contact.thumbX = dx * scale;
    contact.thumbY = dy * scale;
    const next = new Set();
    if (distance >= radius * .22) {
      if (Math.abs(dx / distance) >= .38) next.add(dx < 0 ? 'left' : 'right');
      if (Math.abs(dy / distance) >= .38) next.add(dy < 0 ? 'forward' : 'back');
    }
    const changed = next.size !== contact.held.size || [...next].some(direction => !contact.held.has(direction));
    contact.held = next;
    // Keep only the latest unconsumed direction of this gesture, not a path queue.
    if (changed) contact.pending = new Set(next);
    paint();
    publish();
  };
  const move = (contact, x, y) => {
    // Small finger motion preserves the labelled button press. Once steering
    // starts, the same contact follows the circle until released or cancelled.
    if (!contact.steering) {
      if (Math.hypot(x - contact.startX, y - contact.startY) < STEER_THRESHOLD) return;
      contact.steering = true;
    }
    updateDrag(contact, x, y);
  };
  const begin = (kind, id, target, x, y) => {
    const key = `${kind}:${id}`;
    if (!canMove() || contacts.has(key) || contacts.size >= 16) return false;
    const button = buttonAt(target);
    if (!button && dragOwner !== null) return false;
    const held = new Set(button ? [button.dataset.dir] : []);
    const contact = { key, kind, id, button, target: button || element, held, pending: new Set(held), thumbX: 0, thumbY: 0, startX: x, startY: y, steering: !button };
    contacts.set(key, contact);
    visualOwner = key;
    if (!button) dragOwner = key;
    else {
      const radius = geometry()?.radius || 0;
      contact.thumbX = button.dataset.dir === 'left' ? -radius : button.dataset.dir === 'right' ? radius : 0;
      contact.thumbY = button.dataset.dir === 'forward' ? -radius : button.dataset.dir === 'back' ? radius : 0;
    }
    if (kind === 'pointer') {
      try { contact.target.setPointerCapture(id); } catch (_) { /* Window listeners still cover release. */ }
    }
    if (button) { paint(); publish(); }
    else updateDrag(contact, x, y);
    return true;
  };

  element.setAttribute('role', 'group');
  if (!element.hasAttribute('aria-label')) element.setAttribute('aria-label', 'Movement controls. Press an arrow, then slide to steer without lifting; return to the center or release to stop.');
  paint();

  if (window.PointerEvent) {
    listen(element, 'pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!canMove()) return;
      prevent(event);
      begin('pointer', event.pointerId, event.target, event.clientX, event.clientY);
    }, { passive: false });
    listen(window, 'pointermove', event => {
      const contact = contacts.get(`pointer:${event.pointerId}`);
      if (!contact) return;
      prevent(event);
      if (!canMove()) { reset(); return; }
      move(contact, event.clientX, event.clientY);
    }, { capture: true, passive: false });
    for (const name of ['pointerup', 'pointercancel']) {
      listen(window, name, event => {
        const key = `pointer:${event.pointerId}`;
        if (!contacts.has(key)) return;
        prevent(event);
        if (!canMove()) { reset(); return; }
        finish(key, name === 'pointercancel');
      }, { capture: true, passive: false });
    }
    listen(window, 'lostpointercapture', event => {
      // The normal pointerup removed its owner before automatic capture loss.
      // A loss while still held is a cancellation and clears that contact.
      finish(`pointer:${event.pointerId}`, true);
    }, { capture: true });
  } else {
    listen(element, 'touchstart', event => {
      if (!canMove()) return;
      prevent(event);
      for (const touch of event.changedTouches) {
        begin('touch', touch.identifier, touch.target || event.target, touch.clientX, touch.clientY);
      }
    }, { passive: false });
    listen(window, 'touchmove', event => {
      for (const touch of event.changedTouches) {
        const contact = contacts.get(`touch:${touch.identifier}`);
        if (!contact) continue;
        prevent(event);
        if (!canMove()) { reset(); return; }
        move(contact, touch.clientX, touch.clientY);
      }
    }, { capture: true, passive: false });
    for (const name of ['touchend', 'touchcancel']) {
      listen(window, name, event => {
        for (const touch of event.changedTouches) {
          const key = `touch:${touch.identifier}`;
          if (!contacts.has(key)) continue;
          prevent(event);
          if (!canMove()) { reset(); return; }
          finish(key, name === 'touchcancel');
        }
      }, { capture: true, passive: false });
    }
  }

  listen(element, 'click', event => {
    const button = buttonAt(event.target);
    if (!button || event.detail !== 0 || event.pointerType || !canMove()) return;
    prevent(event);
    released.add(button.dataset.dir);
    publish();
  });
  for (const name of ['blur', 'pagehide', 'resize', 'orientationchange']) listen(window, name, reset);
  listen(document, 'visibilitychange', () => { if (document.hidden) reset(); });

  return {
    reset,
    step() {
      if (!canMove()) { reset(); return; }
      released.clear();
      for (const contact of contacts.values()) contact.pending.clear();
      publish();
    },
    destroy() { reset(); for (const remove of listeners) remove(); }
  };
}

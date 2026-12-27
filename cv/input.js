const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

export function controls({ canvas, stick, isPaused, turn, select, hover, inspect, jump, reset, signal }) {
  const keys = new Set();
  const thumb = stick.firstElementChild;
  const joystick = { x: 0, y: 0 };
  let touch = null, drag = null, tap = false;

  function releaseStick() {
    touch = null;
    joystick.x = joystick.y = 0;
    thumb.style.transform = '';
  }
  function release() {
    keys.clear();
    releaseStick();
    drag = null;
    tap = false;
    canvas.classList.remove('dragging', 'over');
    hover();
  }
  const listen = (element, name, fn) => element.addEventListener(name, fn, { signal });
  listen(window, 'keydown', e => {
    if (isPaused() || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Space' && !e.defaultPrevented && !e.isComposing &&
        (e.target === document.body || e.target === canvas)) {
      e.preventDefault();
      if (!e.repeat) jump();
    }
    if (movementKeys.has(e.code)) {
      keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
    if (!e.repeat && e.code === 'KeyE' && !inspect.hidden) inspect.click();
    if (!e.repeat && e.code === 'Home') {
      e.preventDefault();
      reset();
    }
  });
  listen(window, 'keyup', e => keys.delete(e.code));
  listen(window, 'blur', release);
  listen(document, 'visibilitychange', release);

  listen(canvas, 'pointerdown', e => {
    if (drag || isPaused() || e.button !== 0) return;
    tap = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas, 'pointermove', e => {
    if (!drag) {
      if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.moved || Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      canvas.classList.add('dragging');
      hover();
      turn(-dx * 5.1 / canvas.clientWidth, dy * 1.45 / canvas.clientHeight);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  listen(canvas, 'pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    tap = !drag.moved;
    drag = null;
    canvas.classList.remove('dragging');
  });
  // Wait for the browser's click. Opening on touch release retargets the
  // subsequent synthetic click to the modal backdrop and closes it again.
  listen(canvas, 'click', e => {
    if (tap && !isPaused()) select(e.clientX, e.clientY);
    tap = false;
  });
  listen(canvas, 'pointercancel', release);
  listen(canvas, 'pointerleave', () => hover());

  function stickMove(e) {
    if (e.pointerId !== touch) return;
    const { x, y, width, height } = stick.getBoundingClientRect();
    const dx = e.clientX - x - width / 2, dy = e.clientY - y - height / 2;
    const span = (width - thumb.offsetWidth) / 2;
    const scale = Math.max(span, Math.hypot(dx, dy));
    joystick.x = dx / scale;
    joystick.y = dy / scale;
    thumb.style.transform = 'translate(' + joystick.x * span + 'px,' + joystick.y * span + 'px)';
  }
  listen(stick, 'pointerdown', e => {
    if (touch !== null || isPaused()) return;
    touch = e.pointerId;
    stick.setPointerCapture(touch);
    stickMove(e);
  });
  listen(stick, 'pointermove', stickMove);
  listen(stick, 'lostpointercapture', releaseStick);
  listen(stick, 'pointercancel', releaseStick);

  function read() {
    const key = (...codes) => Number(codes.some(code => keys.has(code)));
    const x = key('KeyD') - key('KeyA') + joystick.x;
    const orbit = key('ArrowLeft') - key('ArrowRight');
    const z = key('KeyS','ArrowDown') - key('KeyW','ArrowUp') + joystick.y;
    const run = key('ShiftLeft','ShiftRight') || Math.hypot(joystick.x, joystick.y) > .84;
    return { x, z, run, orbit };
  }
  return { read, release };
}

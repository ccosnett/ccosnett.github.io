const $ = selector => document.querySelector(selector);
const world = $('#world');
const archive = $('#archive');
const dialog = $('dialog');
const scroll = $('.scroll');
const panels = new Map(Array.from(archive.children, el => [el.id, el]));
const roles = Array.from(archive.querySelectorAll('article'), article => {
  const { x, z, years, color, art } = article.dataset;
  return { id: article.id, title: article.querySelector('h2').textContent,
    x: Number(x), z: Number(z), years, color, art };
});
const inspect = $('#inspect');
const stick = $('#stick');
const expand = $('#expand');
const next = $('#next');
let current, game, rotation, rotated;
let lastFocus;
const hash = () => location.hash.slice(1);
const coarse = matchMedia('(pointer: coarse)');

const copyNumber = $('#copy-number');
copyNumber.hidden = false;
copyNumber.onclick = async () => {
  try {
    await navigator.clipboard.writeText($('#call-action').getAttribute('href').slice(4));
    copyNumber.textContent = 'Number copied';
  } catch {
    window.getSelection().selectAllChildren($('#call .number'));
    copyNumber.textContent = 'Number selected';
  }
};

function link(role, css) {
  const a = document.createElement('a');
  a.href = '#' + role.id;
  a.className = css;
  a.style.setProperty('--tint', role.color);
  return a;
}

for (const role of roles) {
  const label = link(role, 'label');
  const name = document.createElement('strong');
  name.textContent = role.title;
  const years = document.createElement('small');
  years.textContent = role.years;
  label.append(name, years);
  label.hidden = true;
  $('#labels').append(label);
  const li = document.createElement('li');
  const entry = link(role, 'entry');
  entry.append(role.title, years.cloneNode(true));
  li.append(entry);
  $('#index ol').append(li);
  const pin = link(role, 'pin');
  pin.title = role.title;
  pin.setAttribute('aria-label', role.title);
  pin.style.left = 50 + 3.48 * role.x + '%';
  pin.style.top = 50 + 3.48 * (role.z - 10.25) + '%';
  $('.dial').append(pin);
  panels.get(role.id).style.setProperty('--tint', role.color);
  Object.assign(role, { label, pin });
}

function renderPanel() {
  const panel = panels.get(hash());
  if (current) {
    const old = panels.get(current);
    old.querySelector('h1,h2').removeAttribute('id');
    archive.append(old);
  }
  rotation = null;
  rotated = false;
  current = panel?.id;
  copyNumber.textContent = 'Copy number';
  const index = roles.findIndex(role => role.id === current);
  game?.display(current);
  if (!panel) {
    if (dialog.open) dialog.close();
    if (lastFocus?.isConnected && !lastFocus.hidden) lastFocus.focus({ preventScroll: true });
    else if (world.classList.contains('playing')) $('canvas').focus({ preventScroll: true });
    return;
  }
  scroll.append(panel);
  const heading = panel.querySelector('h1,h2');
  heading.id = 'dialog-title';
  dialog.classList.toggle('detail', index !== -1 || current === 'call');
  $('.panel-nav').hidden = index === -1;
  $('#back').hidden = current === 'index';
  $('#back').textContent = current === 'call' ? '← Contact' : '← CV index';
  if (index !== -1) {
    const item = roles[(index + 1) % roles.length];
    next.textContent = item.title;
    next.href = '#' + item.id;
  }
  if (!dialog.open) {
    lastFocus = document.activeElement;
    dialog.showModal();
  }
  scroll.scrollTop = 0;
  $('#close').focus({ preventScroll: true });
}

function show(name) {
  if (!current && name) history.pushState({ gallery: true }, '', '#' + name);
  else history.replaceState(history.state, '', name ? '#' + name : location.pathname + location.search);
  renderPanel();
}

function closePanel() {
  if (history.state?.gallery) history.back();
  else show();
}

function reset() {
  if (current) closePanel();
  game?.reset();
}

window.addEventListener('hashchange', renderPanel);
document.addEventListener('click', event => {
  const anchor = event.target.closest('a');
  if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
  if (anchor.classList.contains('brand')) {
    event.preventDefault();
    reset();
  } else if (anchor.origin === location.origin && panels.has(anchor.hash.slice(1))) {
    event.preventDefault();
    show(anchor.hash.slice(1));
  }
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closePanel();
});
function onBackdrop(event) {
  if (event.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

dialog.addEventListener('pointerdown', event => {
  rotated = false;
  if (!game || !onBackdrop(event) || !dialog.classList.contains('detail')) return;
  event.preventDefault(); // Rotate the artwork without selecting text across the panel.
  rotation = { id: event.pointerId, x: event.clientX };
  dialog.setPointerCapture(event.pointerId);
});
dialog.addEventListener('pointermove', event => {
  if (rotation?.id !== event.pointerId) return;
  const dx = event.clientX - rotation.x;
  if (!rotated && Math.abs(dx) < 5) return;
  rotated = true;
  rotation.x = event.clientX;
  game?.rotate(dx * 7 / Math.min(780, innerWidth));
});
dialog.addEventListener('lostpointercapture', () => { rotation = null; });
dialog.addEventListener('click', event => {
  if (!rotated && onBackdrop(event)) closePanel();
});
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    game?.rotate(event.key === 'ArrowLeft' ? -.18 : .18);
  }
});
$('#close').onclick = closePanel;
$('#back').onclick = () => show(current === 'call' ? 'contact' : 'index');
$('#prev').onclick = () => {
  const i = roles.findIndex(r => r.id === current);
  show(roles[(i + roles.length - 1) % roles.length].id);
};
$('#reset').onclick = reset;

if (document.fullscreenEnabled) {
  expand.hidden = false;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { expand.hidden = true; }
  };
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement;
    expand.title = full ? 'Exit full screen' : 'Full screen';
    expand.setAttribute('aria-label', expand.title);
    expand.querySelector('path').setAttribute('d', full
      ? 'M3 8h5V3m6 0v5h5m0 6h-5v5m-6 0v-5H3' : 'M3 8V3h5m6 0h5v5m0 6v5h-5m-6 0H3v-5');
  });
}

// With no WebGL, the still scene retains the same links and complete CV.
function still() {
  world.classList.remove('playing');
  world.classList.add('still');
  game?.stop();
  game = null;
  const phone = $('#call-marker');
  phone.hidden = false;
  phone.onclick = () => show('call');
  const position = () => {
    const mobile = innerWidth / innerHeight <= 1;
    const aspect = mobile ? 480 / 984 : 1.6;
    const width = Math.min(innerWidth, innerHeight * aspect);
    const height = width / aspect;
    // Projected location of the arrow in each still image.
    const phoneX = innerWidth / 2 + (mobile ? .307 : .191) * width;
    phone.style.left = Math.min(innerWidth - 62, phoneX) + 'px';
    phone.style.top = innerHeight / 2 + (mobile ? .073 : -.014) * height + 'px';
    phone.style.setProperty('--extent', height * (mobile ? .22 : .32) + 'px');
    const points = mobile ? [[.5, .309, .28], [.799, .198, .20], [.201, .198, .20]]
      : [[.5, .256, .33], [.831, .242, .40], [.169, .242, .40]];
    roles.forEach(({ label }, i) => {
      label.hidden = i >= points.length;
      if (label.hidden) return;
      const [x, y, h] = points[i];
      const half = label.offsetWidth / 2 + 3;
      const left = innerWidth / 2 + (x - .5) * width;
      label.style.left = Math.max(half, Math.min(innerWidth - half, left)) + 'px';
      label.style.top = Math.max(innerHeight / 2 + (y - .5) * height, innerHeight < 550 ? 104 : innerHeight < 630 ? 115 : 133) + 'px';
      label.style.setProperty('--extent', h * height + 'px');
      label.style.setProperty('--target', width * (mobile ? .31 : .21) + 'px');
      label.classList.toggle('middle', !i);
    });
  };
  position();
  window.addEventListener('resize', position);
}

archive.hidden = true;
world.hidden = false;
document.body.classList.add('loaded');
renderPanel();
async function start() {
  try {
    const { gallery } = await import('./game.js');
    const canvas = $('canvas');
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return still();
    game = gallery({ canvas, gl, roles, show, inspect, stick, indicator: $('.dial i'), reset });
    canvas.addEventListener('webglcontextlost', still, { once: true });
    game.display(current, true);
    world.classList.add('playing');
    const updateStick = () => { stick.hidden = !coarse.matches; };
    coarse.addEventListener('change', updateStick);
    updateStick();
  } catch (error) {
    console.error('Gallery unavailable', error);
    still();
  }
}
start();

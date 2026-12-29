(() => {
  const DOT = 21;           // how far Miro's blue connector dots sit outside the image
  const GRIP = DOT + 20;    // grips sit a little beyond the dots
  let app, appOrigin, target, view, dragging = false;

  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000';
  document.body.appendChild(root);

  function make(css, title) {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;box-sizing:border-box;display:none;' + css;
    if (title) el.title = title;
    root.appendChild(el);
    return el;
  }

  const ghost = make('border:2px dashed #4262ff');
  const grips = [
    { nx: 0, ny: -1 }, { nx: 1, ny: 0 }, { nx: 0, ny: 1 }, { nx: -1, ny: 0 },
  ].map((g) => ({
    ...g,
    el: make('width:14px;height:14px;background:#fff;border:2px solid #4262ff;border-radius:3px;pointer-events:auto;touch-action:none', 'Stretch'),
  }));

  const bar = make('pointer-events:auto;background:#fff;border-radius:10px;box-shadow:0 2px 10px #0003;padding:4px;gap:4px;white-space:nowrap');
  const icons = {
    'Flip horizontal': '<path d="M2 4l6 6-6 6z" fill="#1c1c1e"/><path d="M18 4l-6 6 6 6z"/><path d="M10 1v18" stroke-dasharray="2 2"/>',
    'Flip vertical': '<path d="M4 2l6 6 6-6z" fill="#1c1c1e"/><path d="M4 18l6-6 6 6z"/><path d="M1 10h18" stroke-dasharray="2 2"/>',
  };
  Object.entries(icons).forEach(([title, paths], i) => {
    const button = document.createElement('button');
    button.title = title;
    button.style.cssText = 'border:0;background:none;cursor:pointer;padding:6px';
    button.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#1c1c1e" stroke-width="1.5">${paths}</svg>`;
    button.onclick = () => send(i === 0 ? { flipH: true } : { flipV: true });
    bar.appendChild(button);
  });

  function send(edit) {
    app.postMessage({ to: 'flip-stretch', id: target.id, ...edit }, appOrigin);
  }

  // The board drawing area is the largest canvas on the page.
  function boardRect() {
    const rects = [...document.querySelectorAll('canvas')].map((c) => c.getBoundingClientRect());
    return rects.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  }

  // The image's centre, size and directions, in screen pixels.
  function onScreen() {
    const rect = boardRect();
    const k = rect.width / view.width;
    const a = (target.rotation * Math.PI) / 180;
    return {
      k, a,
      cx: rect.left + (target.x - view.x) * k,
      cy: rect.top + (target.y - view.y) * k,
      w: target.width * k,
      h: target.height * k,
    };
  }

  // A point given relative to the image centre, before rotation.
  const point = (s, x, y) => ({
    x: s.cx + x * Math.cos(s.a) - y * Math.sin(s.a),
    y: s.cy + x * Math.sin(s.a) + y * Math.cos(s.a),
  });

  function put(el, p, w, h) {
    el.style.display = 'block';
    el.style.left = `${p.x - w / 2}px`;
    el.style.top = `${p.y - h / 2}px`;
  }

  function draw() {
    if (dragging) return;
    if (!target || !view || !boardRect()) {
      [...root.children].forEach((el) => (el.style.display = 'none'));
      return;
    }
    const s = onScreen();
    for (const g of grips) {
      put(g.el, point(s, g.nx * (s.w / 2 + GRIP), g.ny * (s.h / 2 + GRIP)), 14, 14);
      g.el.style.cursor = g.nx ? 'ew-resize' : 'ns-resize';
    }
    put(bar, point(s, 0, s.h / 2 + GRIP + 34), 72, 40);
    bar.style.display = 'flex';
  }

  for (const g of grips) {
    g.el.onpointerdown = (down) => {
      down.preventDefault();
      down.stopPropagation();
      dragging = true;
      g.el.setPointerCapture(down.pointerId);
      const s = onScreen();
      let grow = 0;
      g.el.onpointermove = (move) => {
        const mx = move.clientX - down.clientX;
        const my = move.clientY - down.clientY;
        // How far the pointer moved along the direction this grip faces.
        const along = g.nx * (mx * Math.cos(s.a) + my * Math.sin(s.a)) + g.ny * (-mx * Math.sin(s.a) + my * Math.cos(s.a));
        const size = g.nx ? s.w : s.h;
        grow = Math.max(20 - size, along);
        const w = s.w + (g.nx ? grow : 0);
        const h = s.h + (g.ny ? grow : 0);
        const centre = point(s, (g.nx * grow) / 2, (g.ny * grow) / 2);
        put(ghost, centre, w, h);
        Object.assign(ghost.style, { width: `${w}px`, height: `${h}px`, transform: `rotate(${target.rotation}deg)` });
        put(g.el, point(s, g.nx * (s.w / 2 + GRIP + grow), g.ny * (s.h / 2 + GRIP + grow)), 14, 14);
      };
      const end = (commit) => {
        g.el.onpointermove = g.el.onpointerup = g.el.onpointercancel = null;
        dragging = false;
        ghost.style.display = 'none';
        if (commit && Math.abs(grow) > 2) {
          send({
            sx: g.nx ? (s.w + grow) / s.w : 1,
            sy: g.ny ? (s.h + grow) / s.h : 1,
            dx: (g.nx * grow) / 2 / s.k,
            dy: (g.ny * grow) / 2 / s.k,
          });
        }
        draw();
      };
      g.el.onpointerup = () => end(true);
      g.el.onpointercancel = () => end(false);
    };
  }

  window.addEventListener('message', (event) => {
    if (event.data?.from !== 'flip-stretch' || event.source === window) return;
    app = event.source;
    appOrigin = event.origin;
    target = event.data.target;
    view = event.data.view;
    draw();
  });
})();

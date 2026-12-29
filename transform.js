const $ = (id) => document.getElementById(id);
let image, source, base, box;
let flipH = false;
let flipV = false;

function draw() {
  Object.assign($('box').style, {
    left: `${box.l}px`, top: `${box.t}px`,
    width: `${box.r - box.l}px`, height: `${box.b - box.t}px`,
  });
  $('pic').style.transform = `scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`;
}

function dragGrip(edge) {
  const grip = $(edge);
  grip.onpointerdown = (down) => {
    down.preventDefault();
    grip.setPointerCapture(down.pointerId);
    const from = { ...box };
    grip.onpointermove = (move) => {
      const dx = move.clientX - down.clientX;
      const dy = move.clientY - down.clientY;
      if (edge === 'left') box.l = Math.min(from.r - 20, from.l + dx);
      if (edge === 'right') box.r = Math.max(from.l + 20, from.r + dx);
      if (edge === 'bottom') box.b = Math.max(from.t + 20, from.b + dy);
      draw();
    };
    grip.onpointerup = grip.onpointercancel = () => (grip.onpointermove = null);
  };
}

async function done() {
  $('done').disabled = true;
  try {
    const sx = (box.r - box.l) / (base.r - base.l);
    const sy = (box.b - box.t) / (base.b - base.t);
    const url = await redraw(source, { sx, sy, flipH, flipV });
    // Board units per screen pixel, so the edges you didn't drag stay put.
    const unit = image.width / (base.r - base.l);
    const dx = ((box.l + box.r - base.l - base.r) / 2) * unit;
    const dy = ((box.t + box.b - base.t - base.b) / 2) * unit;
    const rotation = (flipH !== flipV ? -1 : 1) * (image.rotation || 0);
    const a = (rotation * Math.PI) / 180;
    const pos = await boardPosition(image);
    await place(image, url, {
      ...pos,
      x: pos.x + dx * Math.cos(a) - dy * Math.sin(a),
      y: pos.y + dx * Math.sin(a) + dy * Math.cos(a),
      width: image.width * sx,
      rotation,
    }, true);
    await miro.board.ui.closeModal();
  } catch (e) {
    console.error(e);
    await miro.board.notifications.showError('The image could not be changed');
    $('done').disabled = false;
  }
}

(async () => {
  $('cancel').onclick = () => miro.board.ui.closeModal();
  image = await miro.board.getById(new URLSearchParams(location.search).get('id'));
  source = await image.getDataUrl();
  const img = await loadImage(source);
  $('pic').src = source;
  const stage = $('stage').getBoundingClientRect();
  const fitScale = Math.min((stage.width * 0.5) / img.naturalWidth, (stage.height * 0.6) / img.naturalHeight);
  const w = img.naturalWidth * fitScale;
  const h = img.naturalHeight * fitScale;
  base = { l: (stage.width - w) / 2, t: (stage.height - h) / 2 };
  base.r = base.l + w;
  base.b = base.t + h;
  box = { ...base };
  draw();
  ['left', 'right', 'bottom'].forEach(dragGrip);
  $('flipH').onclick = () => { flipH = !flipH; draw(); };
  $('flipV').onclick = () => { flipV = !flipV; draw(); };
  $('done').onclick = done;
  $('done').disabled = false;
})();

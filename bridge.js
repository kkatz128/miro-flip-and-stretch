// Talks to the Chrome extension: reports where the selected image is, and applies its edits.
const MIRO = 'https://miro.com';

setInterval(async () => {
  try {
    const items = await miro.board.getSelection();
    let target = null;
    if (items.length === 1 && items[0].type === 'image') {
      const i = items[0];
      const { x, y } = await boardPosition(i);
      target = { id: i.id, x, y, width: i.width, height: i.height, rotation: i.rotation || 0 };
    }
    const view = target && (await miro.board.viewport.get());
    window.top.postMessage({ from: 'flip-stretch', target, view }, MIRO);
  } catch (e) {
    console.warn(e);
  }
}, 200);

let busy = false;
window.addEventListener('message', async (event) => {
  const m = event.data;
  if (event.origin !== MIRO || event.source !== window.top || m?.to !== 'flip-stretch' || busy) return;
  busy = true;
  try {
    const image = await miro.board.getById(m.id);
    const { sx = 1, sy = 1, dx = 0, dy = 0, flipH = false, flipV = false } = m;
    const url = await redraw(await image.getDataUrl(), { sx, sy, flipH, flipV });
    const rotation = (flipH !== flipV ? -1 : 1) * (image.rotation || 0);
    const a = (rotation * Math.PI) / 180;
    const pos = await boardPosition(image);
    const created = await place(image, url, {
      ...pos,
      x: pos.x + dx * Math.cos(a) - dy * Math.sin(a),
      y: pos.y + dx * Math.sin(a) + dy * Math.cos(a),
      width: image.width * sx,
      rotation,
    }, true);
    await miro.board.select({ id: created.id });
  } catch (e) {
    console.error(e);
    await miro.board.notifications.showError('The image could not be changed');
  } finally {
    busy = false;
  }
});

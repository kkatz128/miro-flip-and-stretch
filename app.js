const $ = (id) => document.getElementById(id);
const notify = (msg) => miro.board.notifications.showInfo(msg);
const fail = (msg) => miro.board.notifications.showError(msg);

async function selectedImages() {
  const images = (await miro.board.getSelection()).filter((i) => i.type === 'image');
  if (!images.length) await notify('Select an image first');
  return images;
}

async function flip(axis) {
  for (const image of await selectedImages()) {
    const url = await redraw(await image.getDataUrl(), { flipH: axis === 'h', flipV: axis === 'v' });
    const pos = await boardPosition(image);
    const copy = !$('replace').checked;
    await place(image, url, {
      ...pos,
      x: pos.x + (copy && axis === 'h' ? image.width + 40 : 0),
      y: pos.y + (copy && axis === 'v' ? image.height + 40 : 0),
      width: image.width,
      // Mirroring a tilted image also mirrors its tilt.
      rotation: -(image.rotation || 0),
    }, $('replace').checked);
  }
}

async function stretch() {
  const sx = Number($('wn').value) / 100;
  const sy = Number($('hn').value) / 100;
  if (!(sx > 0 && sy > 0)) return notify('Enter a width and height above 0');
  for (const image of await selectedImages()) {
    const url = await redraw(await image.getDataUrl(), { sx, sy });
    const pos = await boardPosition(image);
    const width = image.width * sx;
    await place(image, url, {
      ...pos,
      x: pos.x + ($('replace').checked ? 0 : (image.width + width) / 2 + 40),
      width,
      rotation: image.rotation || 0,
    }, $('replace').checked);
  }
}

async function fit() {
  const selection = await miro.board.getSelection();
  const images = selection.filter((i) => i.type === 'image');
  const boxes = selection.filter((i) => i.type === 'shape');
  if (images.length !== 1 || boxes.length !== 1) return notify('Select exactly one image and one rectangle');
  const [image] = images;
  const [box] = boxes;
  const sx = 1;
  const sy = (box.height / box.width) / (image.height / image.width);
  const url = await redraw(await image.getDataUrl(), { sx, sy });
  await place(image, url, { ...(await boardPosition(box)), width: box.width, rotation: box.rotation || 0 }, $('replace').checked);
}

const buttons = [...document.querySelectorAll('button')];
function run(action) {
  return async () => {
    buttons.forEach((b) => (b.disabled = true));
    try { await action(); }
    catch (e) { console.error(e); await fail('That did not work: ' + String(e.message || e).slice(0, 50)); }
    finally { buttons.forEach((b) => (b.disabled = false)); }
  };
}

$('flipH').onclick = run(() => flip('h'));
$('flipV').onclick = run(() => flip('v'));
$('stretch').onclick = run(stretch);
$('fit').onclick = run(fit);
for (const k of ['w', 'h']) {
  $(k).oninput = () => ($(k + 'n').value = $(k).value);
  $(k + 'n').oninput = () => ($(k).value = $(k + 'n').value);
}

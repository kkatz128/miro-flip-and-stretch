// Longest side of the generated image, in pixels. Keeps uploads from getting too large.
const MAX_SIDE = 4096;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be read'));
    img.src = src;
  });
}

// Redraws the pixels, scaled by sx / sy and optionally mirrored.
async function redraw(dataUrl, { sx = 1, sy = 1, flipH = false, flipV = false }) {
  const img = await loadImage(dataUrl);
  let w = img.naturalWidth * sx;
  let h = img.naturalHeight * sy;
  const shrink = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * shrink));
  canvas.height = Math.max(1, Math.round(h * shrink));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(flipH ? canvas.width : 0, flipV ? canvas.height : 0);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpeg = dataUrl.startsWith('data:image/jpeg');
  return canvas.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.92);
}

// Items inside a frame report positions relative to the frame's top-left corner.
async function boardPosition(item) {
  if (!item.parentId) return { x: item.x, y: item.y, frame: null };
  const frame = await miro.board.getById(item.parentId);
  return {
    x: frame.x - frame.width / 2 + item.x,
    y: frame.y - frame.height / 2 + item.y,
    frame,
  };
}

async function place(original, url, { x, y, width, rotation, frame }, replace) {
  const created = await miro.board.createImage({ url, x, y, width, rotation, title: original.title || '' });
  if (frame) {
    try { await frame.add(created); } catch (e) { console.warn('Left outside the frame', e); }
  }
  if (replace) await miro.board.remove(original);
  return created;
}


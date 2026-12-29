// Adds buttons to the menu that appears when an image is selected.
miro.board.ui.on('icon:click', () => miro.board.ui.openPanel({ url: 'app.html' }));

async function flipInPlace(items, axis) {
  try {
    for (const image of items.filter((i) => i.type === 'image')) {
      const url = await redraw(await image.getDataUrl(), { flipH: axis === 'h', flipV: axis === 'v' });
      await place(image, url, {
        ...(await boardPosition(image)),
        width: image.width,
        rotation: -(image.rotation || 0),
      }, true);
    }
  } catch (e) {
    console.error(e);
    await miro.board.notifications.showError('The image could not be flipped');
  }
}

async function addAction(event, label, description, icon, handler) {
  await miro.board.ui.on(`custom:${event}`, ({ items }) => handler(items));
  const action = {
    event,
    ui: { label: { en: label }, description: { en: description }, icon },
    scope: 'local',
    predicate: { type: 'image' },
    contexts: { item: {} },
  };
  try {
    await miro.board.experimental.action.register(action);
  } catch (e) {
    action.ui.icon = 'chat-two'; // the icon name used in Miro's own example
    await miro.board.experimental.action.register(action);
  }
}

(async () => {
  await addAction('flip-horizontal', 'Flip horizontal', 'Mirror left to right', 'arrows-right',
    (items) => flipInPlace(items, 'h'));
  await addAction('flip-vertical', 'Flip vertical', 'Mirror top to bottom', 'arrows-down',
    (items) => flipInPlace(items, 'v'));
  await addAction('free-stretch', 'Stretch', 'Stretch with edge grips', 'expand', async (items) => {
    const image = items.find((i) => i.type === 'image');
    if (image) await miro.board.ui.openModal({ url: `transform.html?id=${image.id}`, width: 1000, height: 720 });
  });
})();

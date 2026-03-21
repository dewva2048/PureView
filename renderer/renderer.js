const imageEl = document.getElementById('image');
const viewerEl = document.getElementById('viewer');
const supportedExt = new Set(['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.tif', '.tiff', '.ico', '.webp']);

const state = {
  scale: 1,
  baseFitScale: 1,
  panX: 0,
  panY: 0,
  leftDraggingWindow: false,
  loaded: false
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function updateTransform() {
  if (!state.loaded) return;
  imageEl.style.transform = `translate(calc(-50% + ${state.panX}px), calc(-50% + ${state.panY}px)) scale(${state.scale})`;
}

function resetView() {
  state.scale = state.baseFitScale || 1;
  state.panX = 0;
  state.panY = 0;
  updateTransform();
}

function fitImageToViewport() {
  if (!state.loaded) return;

  const vw = viewerEl.clientWidth;
  const vh = viewerEl.clientHeight;
  const iw = imageEl.naturalWidth;
  const ih = imageEl.naturalHeight;

  if (!vw || !vh || !iw || !ih) return;

  state.baseFitScale = Math.min(vw / iw, vh / ih, 1);
  resetView();
}

function setImage(src) {
  imageEl.src = src;
}

function isSupportedImagePath(filePath) {
  if (!filePath) return false;
  const lower = filePath.toLowerCase();
  for (const ext of supportedExt) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

imageEl.addEventListener('load', () => {
  state.loaded = true;
  imageEl.style.display = 'block';
  fitImageToViewport();
});

imageEl.addEventListener('error', () => {
  state.loaded = false;
  imageEl.style.display = 'none';
});

viewerEl.addEventListener('dragover', (event) => {
  event.preventDefault();
});

viewerEl.addEventListener('drop', (event) => {
  event.preventDefault();
  const files = Array.from(event.dataTransfer?.files || []);
  if (files.length === 0) return;

  const imageFiles = files.filter((file) => {
    if (file.type && file.type.startsWith('image/')) return true;
    return isSupportedImagePath(file.path);
  });

  if (imageFiles.length === 0) return;

  setImage(URL.createObjectURL(imageFiles[0]));

  const additionalPaths = imageFiles.slice(1)
    .map((file) => file.path)
    .filter((filePath) => typeof filePath === 'string' && filePath.length > 0);

  if (additionalPaths.length > 0) {
    window.nullViewerApi.openImagePaths(additionalPaths);
  }
});

viewerEl.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (!state.loaded) return;

  const delta = event.deltaY < 0 ? 1.12 : 0.88;
  state.scale = clamp(state.scale * delta, 0.05, 32);
  updateTransform();
}, { passive: false });

viewerEl.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.nullViewerApi.showContextMenu();
});

viewerEl.addEventListener('mousedown', (event) => {
  if (event.button !== 0) return;
  state.leftDraggingWindow = true;
  window.nullViewerApi.startWindowDrag(event.screenX, event.screenY);
});

window.addEventListener('mousemove', (event) => {
  if (!state.leftDraggingWindow) return;
  window.nullViewerApi.updateWindowDrag(event.screenX, event.screenY);
});

window.addEventListener('mouseup', (event) => {
  if (event.button !== 0) return;
  state.leftDraggingWindow = false;
  window.nullViewerApi.endWindowDrag();
});

window.addEventListener('blur', () => {
  if (!state.leftDraggingWindow) return;
  state.leftDraggingWindow = false;
  window.nullViewerApi.endWindowDrag();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    window.nullViewerApi.sendWindowCommand('close');
    return;
  }

  if (!state.loaded) return;

  if (event.key === '+' || event.key === '=') {
    state.scale = clamp(state.scale * 1.12, 0.05, 32);
    updateTransform();
  }

  if (event.key === '-') {
    state.scale = clamp(state.scale * 0.88, 0.05, 32);
    updateTransform();
  }

  if (event.key === '0') {
    resetView();
  }
});

window.addEventListener('resize', () => {
  if (state.loaded) {
    fitImageToViewport();
  }
});

window.nullViewerApi.onContextAction((action) => {
  if (action === 'reset') {
    resetView();
  }
});

window.nullViewerApi.onLoadImagePath((fileUrl) => {
  setImage(fileUrl);
});

const imageEl = document.getElementById('image');
const viewerEl = document.getElementById('viewer');
const zoomPanelEl = document.getElementById('zoomPanel');
const zoomRangeEl = document.getElementById('zoomRange');
const zoomInputEl = document.getElementById('zoomInput');
const zoomToggleEl = document.getElementById('zoomToggle');
const zoomOptionsEl = document.getElementById('zoomOptions');
const supportedExt = new Set(['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.tif', '.tiff', '.ico', '.webp']);
const MIN_SCALE = 0.01;
const MAX_SCALE = 8;
const ZOOM_OPTIONS = [10, 25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800];
const zoomOptionButtons = [];

const state = {
  scale: 1,
  baseFitScale: 1,
  panX: 0,
  panY: 0,
  lastViewerWidth: 0,
  lastViewerHeight: 0,
  lastScreenX: 0,
  lastScreenY: 0,
  leftDraggingWindow: false,
  rightDraggingImage: false,
  rightDragMoved: false,
  dragStartX: 0,
  dragStartY: 0,
  panStartX: 0,
  panStartY: 0,
  suppressNextContextMenu: false,
  zoomPanelVisible: false,
  zoomOptionsVisible: false,
  zoomInputEditing: false,
  zoomOptionIndex: 0,
  pendingFullscreenFitReset: false,
  fullscreenFitTimer: null,
  loaded: false
};

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

function nearestZoomOptionIndex(percent) {
  let bestIndex = 0;
  let bestDelta = Number.POSITIVE_INFINITY;

  for (let i = 0; i < ZOOM_OPTIONS.length; i += 1) {
    const delta = Math.abs(ZOOM_OPTIONS[i] - percent);
    if (delta < bestDelta) {
      bestDelta = delta;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function updateZoomOptionHighlight() {
  for (let i = 0; i < zoomOptionButtons.length; i += 1) {
    zoomOptionButtons[i].classList.toggle('active', i === state.zoomOptionIndex);
  }

  const activeButton = zoomOptionButtons[state.zoomOptionIndex];
  if (activeButton && state.zoomOptionsVisible) {
    activeButton.scrollIntoView({ block: 'nearest' });
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function updateTransform() {
  if (!state.loaded) return;
  imageEl.style.transform = `translate(calc(-50% + ${state.panX}px), calc(-50% + ${state.panY}px)) scale(${state.scale})`;
}

function getScalePercent() {
  return state.scale * 100;
}

function updateZoomControls() {
  const percent = clamp(getScalePercent(), 1, 800);
  zoomRangeEl.value = percent.toFixed(1);
  zoomInputEl.value = `${Number(percent.toFixed(1))}%`;
  state.zoomOptionIndex = nearestZoomOptionIndex(percent);
  updateZoomOptionHighlight();
}

function setScalePercent(percent) {
  state.scale = clamp(percent / 100, MIN_SCALE, MAX_SCALE);
  updateTransform();
  updateZoomControls();
}

function centerImage() {
  state.panX = 0;
  state.panY = 0;
  updateTransform();
}

function toggleZoomPanel(forceValue) {
  state.zoomPanelVisible = typeof forceValue === 'boolean' ? forceValue : !state.zoomPanelVisible;
  zoomPanelEl.classList.toggle('hidden', !state.zoomPanelVisible);
  if (!state.zoomPanelVisible) {
    toggleZoomOptions(false);
  }
  updateZoomControls();
}

function toggleZoomOptions(forceValue) {
  state.zoomOptionsVisible = typeof forceValue === 'boolean' ? forceValue : !state.zoomOptionsVisible;
  zoomOptionsEl.classList.toggle('hidden', !state.zoomOptionsVisible);
  if (state.zoomOptionsVisible) {
    state.zoomOptionIndex = nearestZoomOptionIndex(getScalePercent());
    updateZoomOptionHighlight();
  }
}

function resetView() {
  state.scale = state.baseFitScale || 1;
  centerImage();
  updateZoomControls();
}

function parsePercentInput(rawText) {
  if (!rawText) return null;
  const normalized = rawText.replace('%', '').trim();
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return clamp(value, 1, 800);
}

function recalculateBaseFitScale() {
  if (!state.loaded) return;

  const vw = viewerEl.clientWidth;
  const vh = viewerEl.clientHeight;
  const iw = imageEl.naturalWidth;
  const ih = imageEl.naturalHeight;

  if (!vw || !vh || !iw || !ih) return;

  state.baseFitScale = Math.min(vw / iw, vh / ih, 1);
}

function fitImageToViewport() {
  recalculateBaseFitScale();
  resetView();
}

function refreshResizeReference() {
  state.lastViewerWidth = viewerEl.clientWidth;
  state.lastViewerHeight = viewerEl.clientHeight;
  state.lastScreenX = window.screenX;
  state.lastScreenY = window.screenY;
}

function scheduleFullscreenFitReset() {
  if (!state.loaded) return;

  if (state.fullscreenFitTimer) {
    clearTimeout(state.fullscreenFitTimer);
  }

  // Wait until fullscreen transition and follow-up resize events settle.
  state.fullscreenFitTimer = setTimeout(() => {
    state.fullscreenFitTimer = null;
    if (!state.loaded || !state.pendingFullscreenFitReset) return;

    fitImageToViewport();
    refreshResizeReference();
    state.pendingFullscreenFitReset = false;
  }, 140);
}

function setImage(src) {
  imageEl.src = src;
}

function loadInitialImageFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const imageUrl = params.get('image');
  if (!imageUrl) return;
  setImage(imageUrl);
}

function isSupportedImagePath(filePath) {
  if (!filePath) return false;
  const lower = filePath.toLowerCase();
  for (const ext of supportedExt) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

loadInitialImageFromQuery();

imageEl.addEventListener('load', () => {
  state.loaded = true;
  imageEl.style.display = 'block';
  fitImageToViewport();
  refreshResizeReference();
  updateZoomControls();
});

imageEl.addEventListener('error', () => {
  state.loaded = false;
  state.pendingFullscreenFitReset = false;
  if (state.fullscreenFitTimer) {
    clearTimeout(state.fullscreenFitTimer);
    state.fullscreenFitTimer = null;
  }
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
    window.pureViewApi.openImagePaths(additionalPaths);
  }
});

viewerEl.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (!state.loaded) return;

  const delta = event.deltaY < 0 ? 1.12 : 0.88;
  setScalePercent(getScalePercent() * delta);
}, { passive: false });

viewerEl.addEventListener('contextmenu', (event) => {
  if (state.suppressNextContextMenu) {
    state.suppressNextContextMenu = false;
    event.preventDefault();
    return;
  }

  event.preventDefault();
  window.pureViewApi.showContextMenu({
    zoomPanelVisible: state.zoomPanelVisible
  });
});

viewerEl.addEventListener('mousedown', (event) => {
  if (event.target.closest('#zoomPanel')) {
    return;
  }

  if (event.button === 0) {
    state.leftDraggingWindow = true;
    window.pureViewApi.startWindowDrag(event.screenX, event.screenY);
    return;
  }

  if (event.button === 2 && state.loaded) {
    state.rightDraggingImage = true;
    state.rightDragMoved = false;
    state.dragStartX = event.clientX;
    state.dragStartY = event.clientY;
    state.panStartX = state.panX;
    state.panStartY = state.panY;
  }
});

window.addEventListener('mousemove', (event) => {
  if (state.leftDraggingWindow) {
    window.pureViewApi.updateWindowDrag(event.screenX, event.screenY);
  }

  if (state.rightDraggingImage) {
    const dx = event.clientX - state.dragStartX;
    const dy = event.clientY - state.dragStartY;

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      state.rightDragMoved = true;
    }

    state.panX = state.panStartX + dx;
    state.panY = state.panStartY + dy;
    updateTransform();
  }
});

window.addEventListener('mouseup', (event) => {
  if (event.button === 0) {
    state.leftDraggingWindow = false;
    window.pureViewApi.endWindowDrag();
    return;
  }

  if (event.button === 2) {
    if (state.rightDragMoved) {
      state.suppressNextContextMenu = true;
    }
    state.rightDraggingImage = false;
    state.rightDragMoved = false;
  }
});

window.addEventListener('blur', () => {
  if (state.leftDraggingWindow) {
    state.leftDraggingWindow = false;
    window.pureViewApi.endWindowDrag();
  }

  state.rightDraggingImage = false;
  state.rightDragMoved = false;
});

window.addEventListener('keydown', (event) => {
  if (state.zoomInputEditing || isTypingTarget(event.target) || isTypingTarget(document.activeElement)) {
    return;
  }

  if (event.key === 'Escape') {
    window.pureViewApi.sendWindowCommand('close');
    return;
  }

  if (event.key === 'F11') {
    event.preventDefault();
    window.pureViewApi.sendWindowCommand('toggle-fullscreen');
    return;
  }

  if (!state.loaded) return;

  if (event.key === '+' || event.key === '=') {
    setScalePercent(getScalePercent() * 1.12);
  }

  if (event.key === '-') {
    setScalePercent(getScalePercent() * 0.88);
  }

  if (event.key === '0') {
    resetView();
  }
});

window.addEventListener('resize', () => {
  if (state.loaded) {
    const currentViewerWidth = viewerEl.clientWidth;
    const currentViewerHeight = viewerEl.clientHeight;
    const widthDelta = currentViewerWidth - state.lastViewerWidth;
    const heightDelta = currentViewerHeight - state.lastViewerHeight;
    const screenXDelta = window.screenX - state.lastScreenX;
    const screenYDelta = window.screenY - state.lastScreenY;

    if (widthDelta !== 0) {
      const leftEdgeMoved = Math.abs(screenXDelta) > 0.5;
      state.panX += leftEdgeMoved ? widthDelta / 2 : -widthDelta / 2;
    }

    if (heightDelta !== 0) {
      const topEdgeMoved = Math.abs(screenYDelta) > 0.5;
      state.panY += topEdgeMoved ? heightDelta / 2 : -heightDelta / 2;
    }

    recalculateBaseFitScale();
    updateTransform();
    updateZoomControls();
    refreshResizeReference();

    if (state.pendingFullscreenFitReset) {
      scheduleFullscreenFitReset();
    }
  }
});

window.pureViewApi.onContextAction((action) => {
  if (action === 'reset') {
    resetView();
    return;
  }

  if (action === 'center-image') {
    centerImage();
    return;
  }

  if (action === 'toggle-zoom-bar') {
    toggleZoomPanel();
    return;
  }

  if (action === 'toggle-fullscreen') {
    window.pureViewApi.sendWindowCommand('toggle-fullscreen');
    return;
  }

  if (action === 'open-settings') {
    window.pureViewApi.openSettingsWindow();
  }
});

window.pureViewApi.onLoadImagePath((fileUrl) => {
  setImage(fileUrl);
});

window.pureViewApi.onFullscreenChanged(() => {
  if (!state.loaded) return;
  state.pendingFullscreenFitReset = true;
  scheduleFullscreenFitReset();
});

zoomRangeEl.addEventListener('input', () => {
  const percent = Number(zoomRangeEl.value);
  if (!Number.isFinite(percent)) return;
  setScalePercent(percent);
});

zoomPanelEl.addEventListener('wheel', (event) => {
  if (!event.target.closest('#zoomPanel')) return;
  event.stopPropagation();
});

zoomInputEl.addEventListener('keydown', (event) => {
  event.stopPropagation();
  if (event.key !== 'Enter') return;
  const value = parsePercentInput(zoomInputEl.value);
  if (value === null) {
    updateZoomControls();
    return;
  }
  setScalePercent(value);
  toggleZoomOptions(false);
});

zoomInputEl.addEventListener('blur', () => {
  state.zoomInputEditing = false;
  const value = parsePercentInput(zoomInputEl.value);
  if (value === null) {
    updateZoomControls();
  } else {
    setScalePercent(value);
  }
  setTimeout(() => {
    if (!zoomInputEl.matches(':focus') && !zoomToggleEl.matches(':focus')) {
      toggleZoomOptions(false);
    }
  }, 0);
});

zoomToggleEl.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleZoomOptions();
});

zoomInputEl.addEventListener('focus', () => {
  state.zoomInputEditing = true;
  toggleZoomOptions(true);
});

zoomInputEl.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleZoomOptions(true);
});

zoomOptionsEl.addEventListener('mousedown', (event) => {
  event.stopPropagation();
});

for (const percent of ZOOM_OPTIONS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'zoom-option';
  button.textContent = `${percent}%`;
  button.addEventListener('click', () => {
    setScalePercent(percent);
    toggleZoomOptions(false);
  });
  zoomOptionsEl.appendChild(button);
  zoomOptionButtons.push(button);
}

zoomOptionsEl.addEventListener('wheel', (event) => {
  event.preventDefault();
  event.stopPropagation();

  const direction = event.deltaY > 0 ? 1 : -1;
  state.zoomOptionIndex = clamp(state.zoomOptionIndex + direction, 0, ZOOM_OPTIONS.length - 1);
  updateZoomOptionHighlight();
  setScalePercent(ZOOM_OPTIONS[state.zoomOptionIndex]);
}, { passive: false });

window.addEventListener('mousedown', (event) => {
  if (event.target.closest('#zoomInputWrap')) return;
  toggleZoomOptions(false);
});

toggleZoomPanel(false);
toggleZoomOptions(false);
updateZoomControls();

const openInNewWindowCheckboxEl = document.getElementById('openInNewWindowCheckbox');
const tabButtons = Array.from(document.querySelectorAll('.settings-tab'));
const tabPanels = Array.from(document.querySelectorAll('.settings-panel'));

function setActiveTab(tabName) {
  for (const tabButton of tabButtons) {
    const isActive = tabButton.dataset.tab === tabName;
    tabButton.classList.toggle('active', isActive);
    tabButton.setAttribute('aria-selected', isActive ? 'true' : 'false');
  }

  for (const panel of tabPanels) {
    panel.classList.toggle('active', panel.dataset.panel === tabName);
  }
}

async function loadSettings() {
  try {
    const settings = await window.pureViewApi.getSettings();
    openInNewWindowCheckboxEl.checked = Boolean(settings?.openFileInNewWindow);
  } catch {
    openInNewWindowCheckboxEl.checked = false;
  }
}

for (const tabButton of tabButtons) {
  tabButton.addEventListener('click', () => {
    setActiveTab(tabButton.dataset.tab);
  });
}

openInNewWindowCheckboxEl.addEventListener('change', async () => {
  try {
    const settings = await window.pureViewApi.setOpenFileInNewWindow(openInNewWindowCheckboxEl.checked);
    openInNewWindowCheckboxEl.checked = Boolean(settings?.openFileInNewWindow);
  } catch {
    openInNewWindowCheckboxEl.checked = false;
  }
});

setActiveTab('general');
loadSettings();

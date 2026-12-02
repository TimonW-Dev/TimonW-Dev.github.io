import { loadAll, tools } from './tools.js';
import { downloadOfflineFile } from './offline-download.js';
import { initConsent } from './consent.js';

const list = document.getElementById('offline-tool-list');
const status = document.getElementById('downloads-status');
const downloadAll = document.getElementById('download-all');
let consentGranted = false;

document.addEventListener('sas-consent-change', (event) => {
  consentGranted = event.detail.granted;
  downloadAll.disabled = !consentGranted;
  list.querySelectorAll('button[data-download]').forEach((button) => {
    button.disabled = !consentGranted;
  });
});

initConsent();
downloadAll.disabled = true;
downloadAll.addEventListener('click', () => {
  if (!consentGranted) return;
  downloadOfflineFile('offline-tools.zip', downloadAll, status);
});

async function loadDownloads() {
  const loaded = await loadAll();
  const loadedByName = new Map(loaded.map((tool) => [tool.name, tool]));

  if (loaded.length !== tools.length) {
    status.textContent = 'Some tools could not be listed. Please reload the page.';
  }

  for (const tool of [...loadedByName.values()].sort((a, b) => a.title.localeCompare(b.title))) {

    const card = document.createElement('article');
    card.className = 'tile download-tile';

    const title = document.createElement('h3');
    title.className = 'download-tile-title';
    title.textContent = tool.title;
    const description = document.createElement('p');
    description.className = 'desc';
    description.textContent = tool.description;
    const offlineStatus = document.createElement('p');
    offlineStatus.className = `offline-status download-status-tag ${tool.offline ? 'works-offline' : 'requires-internet'}`;
    offlineStatus.textContent = tool.offline ? 'Works offline' : 'Requires internet';

    const actions = document.createElement('div');
    actions.className = 'download-actions';
    const open = document.createElement('a');
    open.className = 'offline-download-button offline-open-button';
    open.href = `../tool.html?name=${encodeURIComponent(tool.name)}`;
    open.textContent = 'Open tool';
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'offline-download-button';
    download.textContent = 'Download HTML';
    download.dataset.download = '';
    download.disabled = !consentGranted;
    download.setAttribute('aria-label', `Download ${tool.title} as standalone HTML`);
    download.addEventListener('click', () => {
      if (!consentGranted) return;
      downloadOfflineFile(`${tool.name}.html`, download, status);
    });

    actions.append(open, download);
    card.append(title, offlineStatus, description, actions);
    list.append(card);
  }
}

loadDownloads();

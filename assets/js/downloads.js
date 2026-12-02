import { loadAll, tools } from './tools.js';
import { downloadOfflineFile } from './offline-download.js';

const list = document.getElementById('offline-tool-list');
const status = document.getElementById('downloads-status');
const downloadAll = document.getElementById('download-all');

downloadAll.addEventListener('click', () =>
  downloadOfflineFile('offline-tools.zip', downloadAll, status));

async function loadDownloads() {
  const loaded = await loadAll();
  const loadedByName = new Map(loaded.map((tool) => [tool.name, tool]));

  if (loaded.length !== tools.length) {
    status.textContent = 'Some tools could not be listed. Please reload the page.';
  }

  for (const entry of tools) {
    const tool = loadedByName.get(entry.name);
    if (!tool) continue;

    const card = document.createElement('article');
    card.className = 'tile';

    const heading = document.createElement('h2');
    heading.textContent = tool.title;
    const description = document.createElement('p');
    description.className = 'desc';
    description.textContent = tool.description;
    const offlineStatus = document.createElement('p');
    offlineStatus.className = `offline-status ${tool.offline ? 'works-offline' : 'requires-internet'}`;
    offlineStatus.textContent = tool.offline ? 'Works offline' : 'Requires internet';

    const actions = document.createElement('div');
    actions.className = 'download-actions';
    const open = document.createElement('a');
    open.href = `../tool.html?name=${encodeURIComponent(tool.name)}`;
    open.textContent = 'Open tool';
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'offline-download-button';
    download.textContent = 'Download HTML';
    download.setAttribute('aria-label', `Download ${tool.title} as standalone HTML`);
    download.addEventListener('click', () =>
      downloadOfflineFile(`${tool.name}.html`, download, status));

    actions.append(open, download);
    card.append(heading, description, offlineStatus, actions);
    list.append(card);
  }
}

loadDownloads();

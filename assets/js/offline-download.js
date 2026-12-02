const DOWNLOAD_BASE = 'https://raw.githubusercontent.com/TimonW-Dev/sysadminsuite-data/main/offline';

export async function downloadOfflineFile(filename, button, status) {
  let objectUrl;
  button.disabled = true;
  status.textContent = `Preparing ${filename}…`;
  try {
    // The host and download payload are documented in pages/apis.html.
    const response = await fetch(`${DOWNLOAD_BASE}/${encodeURIComponent(filename)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    status.textContent = `Download started: ${filename}`;
  } catch (error) {
    console.error(`Offline download failed for "${filename}"`, error);
    status.textContent = `Could not download ${filename}. Check your connection and try again.`;
  } finally {
    button.disabled = false;
    if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

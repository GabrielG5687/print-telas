const DOWNLOAD_TYPES = new Set(['PRINT_TELA_DOWNLOAD_DATA', 'PRINT_TELA_DOWNLOAD_TEXT']);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !DOWNLOAD_TYPES.has(message.type)) return false;

  let url;

  if (message.type === 'PRINT_TELA_DOWNLOAD_DATA') {
    if (typeof message.dataUrl !== 'string' || !message.dataUrl.startsWith('data:')) {
      sendResponse({ ok: false, error: 'Dados de imagem inválidos.' });
      return false;
    }
    url = message.dataUrl;
  } else {
    if (typeof message.text !== 'string') {
      sendResponse({ ok: false, error: 'Conteúdo de texto inválido.' });
      return false;
    }

    const mimeType = message.mimeType || 'text/plain;charset=utf-8';
    url = `data:${mimeType},${encodeURIComponent(message.text)}`;
  }

  const filename = String(message.filename || 'captura')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 180) || 'captura';

  chrome.downloads.download(
    {
      url,
      filename,
      saveAs: message.saveAs === true,
      conflictAction: 'uniquify'
    },
    (downloadId) => {
      const error = chrome.runtime.lastError;
      if (error || downloadId === undefined) {
        sendResponse({ ok: false, error: error?.message || 'O download não foi iniciado.' });
        return;
      }

      sendResponse({ ok: true, downloadId });
    }
  );

  return true;
});

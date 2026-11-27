const DEFAULT_OPTIONS = {
  scale: 'auto',
  autoDownload: false
};

const status = document.querySelector('#status');
const selectButton = document.querySelector('#select-element');
const pageButton = document.querySelector('#capture-page');
const scaleSelect = document.querySelector('#capture-scale');
const resolutionLabel = document.querySelector('#resolution-label');
const autoDownload = document.querySelector('#auto-download');

function setStatus(message, isError = false) {
  status.textContent = message;
  status.className = `status is-visible${isError ? ' is-error' : ''}`;
}

function clearStatus() {
  status.textContent = '';
  status.className = 'status';
}

async function loadOptions() {
  const stored = await chrome.storage.local.get(DEFAULT_OPTIONS);
  scaleSelect.value = ['auto', '1', '2'].includes(stored.scale) ? stored.scale : 'auto';
  autoDownload.checked = stored.autoDownload === true;
  updateResolutionLabel();
}

function updateResolutionLabel() {
  resolutionLabel.textContent = scaleSelect.selectedOptions[0]?.textContent || 'Automática (até 2x)';
}

async function saveOptions() {
  await chrome.storage.local.set({
    scale: scaleSelect.value,
    autoDownload: autoDownload.checked
  });
}

function isRestrictedUrl(url = '') {
  return /^(chrome|chrome-untrusted|edge|brave|opera|vivaldi|chrome-extension|moz-extension|about|devtools|view-source|data|filesystem):/i.test(url);
}

async function ensureContentScript(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: 'PRINT_TELA_PING' });
    if (response?.ok && response?.version === 1) return;
  } catch {
    // A página pode ter sido aberta antes de a extensão ser instalada.
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['lib/html2canvas.min.js', 'content.js']
  });

  const response = await chrome.tabs.sendMessage(tabId, { type: 'PRINT_TELA_PING' });
  if (!response?.ok || response?.version !== 1) {
    throw new Error('Não foi possível iniciar o Print Tela nesta página.');
  }
}

async function runAction(message) {
  clearStatus();
  selectButton.disabled = true;
  pageButton.disabled = true;

  const options = {
    scale: scaleSelect.value,
    autoDownload: autoDownload.checked
  };

  try {
    await saveOptions();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.id) {
      throw new Error('Nenhuma aba ativa foi encontrada.');
    }

    if (isRestrictedUrl(tab.url)) {
      throw new Error('O navegador não permite capturas em páginas internas ou na Chrome Web Store.');
    }

    await ensureContentScript(tab.id);
    const response = await chrome.tabs.sendMessage(tab.id, { ...message, options });

    if (!response?.ok) {
      throw new Error(response?.error || 'Não foi possível iniciar a captura.');
    }

    window.close();
  } catch (error) {
    console.error('[Print Tela]', error);
    setStatus(error.message || 'Ocorreu um erro ao iniciar a captura.', true);
  } finally {
    selectButton.disabled = false;
    pageButton.disabled = false;
  }
}

selectButton.addEventListener('click', () => {
  runAction({ type: 'PRINT_TELA_SELECT' });
});

pageButton.addEventListener('click', () => {
  runAction({ type: 'PRINT_TELA_PAGE' });
});

scaleSelect.addEventListener('change', () => {
  updateResolutionLabel();
  saveOptions();
});
autoDownload.addEventListener('change', saveOptions);

document.querySelector('#open-help').addEventListener('click', () => {
  setStatus(
    'Use “Selecionar elemento” e clique no bloco desejado. O painel de resultado permite copiar ou baixar PNG e HTML. “Página inteira” renderiza também o conteúdo fora do scroll.',
    false
  );
});

loadOptions().catch((error) => {
  console.error('[Print Tela] Falha ao carregar preferências.', error);
});

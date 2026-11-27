(() => {
  'use strict';

  const VERSION = 1;
  const ROOT_ID = 'print-tela-extension-root';
  const MAX_CANVAS_DIMENSION = 32760;
  const MAX_CANVAS_PIXELS = 40000000;

  if (window.__printTelaContentVersion === VERSION) return;
  window.__printTelaContentVersion = VERSION;

  const state = {
    mode: null,
    options: { scale: 'auto', autoDownload: false },
    busy: false,
    lastTarget: null,
    retry: null,
    result: null,
    activeResultTab: 'image'
  };

  const dom = {};
  let selectionListenersAttached = false;
  let globalKeydownAttached = false;

  const shadowStyles = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      pointer-events: none;
      color-scheme: light;
    }

    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }

    .layer {
      position: fixed;
      inset: 0;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      pointer-events: none;
    }

    button, textarea { font: inherit; }
    button { -webkit-tap-highlight-color: transparent; }

    .selection-toolbar {
      position: fixed;
      top: 16px;
      left: 50%;
      display: flex;
      align-items: center;
      gap: 9px;
      max-width: calc(100vw - 32px);
      padding: 9px 9px 9px 13px;
      color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 12px;
      background: rgba(20, 24, 38, 0.94);
      box-shadow: 0 12px 34px rgba(7, 10, 20, 0.28);
      backdrop-filter: blur(12px);
      transform: translateX(-50%);
      pointer-events: auto;
      font-size: 12px;
      line-height: 1.3;
      white-space: nowrap;
    }

    .toolbar-dot {
      width: 7px;
      height: 7px;
      flex: 0 0 7px;
      border-radius: 50%;
      background: #9d8cff;
      box-shadow: 0 0 0 4px rgba(157, 140, 255, 0.16);
    }

    .toolbar-button {
      margin-left: 4px;
      padding: 6px 9px;
      color: #e5e7eb;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.08);
      font-size: 10px;
      font-weight: 650;
      cursor: pointer;
    }

    .toolbar-button:hover { background: rgba(255, 255, 255, 0.15); }
    .toolbar-button kbd { color: #b9bdc9; font: inherit; }

    .selection-highlight {
      position: fixed;
      top: 0;
      left: 0;
      min-width: 2px;
      min-height: 2px;
      border: 2px solid #8067f4;
      border-radius: 4px;
      background: rgba(112, 87, 232, 0.12);
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85), 0 8px 26px rgba(74, 52, 177, 0.22);
      pointer-events: none;
      will-change: transform, width, height;
    }

    .selection-label {
      position: absolute;
      left: -2px;
      bottom: calc(100% + 6px);
      max-width: min(420px, calc(100vw - 40px));
      padding: 5px 8px;
      overflow: hidden;
      color: #fff;
      border-radius: 6px;
      background: #6549dc;
      box-shadow: 0 4px 12px rgba(45, 30, 110, 0.2);
      font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
      font-size: 10px;
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .selection-label.is-below {
      top: calc(100% + 6px);
      bottom: auto;
    }

    .progress-layer {
      display: grid;
      place-items: center;
      padding: 24px;
      background: rgba(15, 18, 29, 0.34);
      backdrop-filter: blur(2px);
      pointer-events: auto;
    }

    .progress-card {
      width: min(420px, calc(100vw - 40px));
      padding: 24px;
      text-align: center;
      border: 1px solid rgba(255, 255, 255, 0.65);
      border-radius: 18px;
      background: #fff;
      box-shadow: 0 24px 70px rgba(7, 10, 20, 0.24);
    }

    .spinner {
      width: 34px;
      height: 34px;
      margin: 0 auto 16px;
      border: 3px solid #ece9fb;
      border-top-color: #7057e8;
      border-radius: 50%;
      animation: pt-spin 800ms linear infinite;
    }

    .spinner.is-error {
      display: grid;
      place-items: center;
      color: #c2415a;
      border: 0;
      background: #fff0f3;
      animation: none;
      font-size: 19px;
      font-weight: 800;
    }

    @keyframes pt-spin { to { transform: rotate(360deg); } }

    .progress-card h2 {
      margin: 0;
      color: #20283b;
      font-size: 16px;
      letter-spacing: -0.025em;
    }

    .progress-card p {
      margin: 8px auto 0;
      max-width: 330px;
      color: #737b8c;
      font-size: 11.5px;
      line-height: 1.55;
    }

    .progress-actions {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-top: 18px;
    }

    .progress-actions button {
      padding: 8px 13px;
      color: #4f5668;
      border: 1px solid #dfe3ec;
      border-radius: 8px;
      background: #fff;
      font-size: 11px;
      font-weight: 650;
      cursor: pointer;
    }

    .progress-actions button:hover { background: #f6f7fa; }

    .result-card {
      position: fixed;
      right: 18px;
      bottom: 18px;
      display: flex;
      width: min(470px, calc(100vw - 36px));
      max-height: calc(100vh - 36px);
      flex-direction: column;
      overflow: hidden;
      color: #20283b;
      border: 1px solid rgba(255, 255, 255, 0.72);
      border-radius: 17px;
      background: #fff;
      box-shadow: 0 22px 70px rgba(7, 10, 20, 0.3);
      pointer-events: auto;
    }

    .result-header {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 16px 17px 13px;
      border-bottom: 1px solid #eceef3;
    }

    .result-heading { min-width: 0; }

    .result-eyebrow {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 5px;
      color: #7057e8;
      font-size: 9px;
      font-weight: 750;
      letter-spacing: 0.07em;
      text-transform: uppercase;
    }

    .result-eyebrow::before {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #36a483;
      content: "";
    }

    .result-header h2 {
      margin: 0;
      overflow: hidden;
      font-size: 14px;
      letter-spacing: -0.02em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .close-button {
      display: grid;
      width: 27px;
      height: 27px;
      flex: 0 0 27px;
      margin-left: auto;
      place-items: center;
      color: #858c9b;
      border: 0;
      border-radius: 7px;
      background: transparent;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }

    .close-button:hover { color: #30394d; background: #f1f3f7; }

    .result-tabs {
      display: flex;
      gap: 4px;
      padding: 9px 14px 0;
    }

    .result-tab {
      padding: 7px 11px;
      color: #7b8291;
      border: 0;
      border-radius: 7px;
      background: transparent;
      font-size: 10.5px;
      font-weight: 650;
      cursor: pointer;
    }

    .result-tab:hover { color: #4f5668; background: #f5f6f9; }

    .result-tab.is-active {
      color: #6549dc;
      background: #efecff;
    }

    .result-content {
      min-height: 0;
      padding: 12px 14px 0;
      overflow: auto;
    }

    .preview-wrap {
      display: grid;
      min-height: 170px;
      max-height: min(44vh, 420px);
      place-items: center;
      overflow: auto;
      border: 1px solid #e6e8ef;
      border-radius: 10px;
      background-color: #f8f9fb;
      background-image:
        linear-gradient(45deg, #eceef3 25%, transparent 25%),
        linear-gradient(-45deg, #eceef3 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #eceef3 75%),
        linear-gradient(-45deg, transparent 75%, #eceef3 75%);
      background-position: 0 0, 0 8px, 8px -8px, -8px 0;
      background-size: 16px 16px;
    }

    .preview-wrap img {
      display: block;
      max-width: 100%;
      max-height: min(44vh, 420px);
      object-fit: contain;
    }

    .code-input {
      display: block;
      width: 100%;
      min-height: 260px;
      max-height: min(44vh, 420px);
      resize: vertical;
      padding: 12px;
      color: #d9e2f2;
      border: 1px solid #293248;
      border-radius: 10px;
      outline: none;
      background: #171d2b;
      font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
      font-size: 10px;
      line-height: 1.5;
      tab-size: 2;
      white-space: pre;
    }

    .code-input:focus { border-color: #7862e9; }

    .result-meta {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 2px 0;
      color: #9298a6;
      font-size: 9.5px;
    }

    .result-footer {
      padding: 13px 14px 14px;
    }

    .result-actions {
      display: grid;
      grid-template-columns: 1fr 1fr 1.15fr;
      gap: 7px;
    }

    .action-button {
      min-height: 34px;
      padding: 8px 9px;
      color: #51596b;
      border: 1px solid #dfe3ec;
      border-radius: 8px;
      background: #fff;
      font-size: 10px;
      font-weight: 700;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease;
    }

    .action-button:hover { border-color: #cfc6f5; background: #f8f6ff; }
    .action-button:disabled { opacity: 0.55; cursor: wait; }

    .action-button.is-primary {
      color: #fff;
      border-color: #6549dc;
      background: #7057e8;
    }

    .action-button.is-primary:hover { background: #6046d3; }

    .result-status {
      min-height: 14px;
      margin-top: 8px;
      color: #798092;
      font-size: 9.5px;
      line-height: 1.4;
      text-align: center;
    }

    .result-status.is-error { color: #b53c55; }

    @media (max-width: 520px) {
      .result-card { right: 10px; bottom: 10px; width: calc(100vw - 20px); max-height: calc(100vh - 20px); }
      .result-actions { grid-template-columns: 1fr 1fr; }
      .action-button.is-primary { grid-column: 1 / -1; }
      .selection-toolbar { top: 10px; font-size: 11px; }
    }
  `;

  function normalizeOptions(options = {}) {
    return {
      scale: ['auto', '1', '2'].includes(options.scale) ? options.scale : 'auto',
      autoDownload: options.autoDownload === true
    };
  }

  function ensureUI() {
    if (dom.host?.isConnected) return;

    const host = document.createElement('div');
    host.id = ROOT_ID;
    host.setAttribute('data-print-tela-ui', 'true');

    const shadow = host.attachShadow({ mode: 'closed' });

    shadow.innerHTML = `
      <div id="selection" class="layer" hidden>
        <div id="selection-toolbar" class="selection-toolbar">
          <span class="toolbar-dot" aria-hidden="true"></span>
          <span>Clique em um elemento para capturar</span>
          <button id="cancel-selection" class="toolbar-button" type="button">Cancelar <kbd>Esc</kbd></button>
        </div>
        <div id="selection-highlight" class="selection-highlight">
          <div id="selection-label" class="selection-label"></div>
        </div>
      </div>

      <div id="progress" class="layer progress-layer" hidden>
        <div class="progress-card" role="status" aria-live="polite">
          <div id="progress-spinner" class="spinner" aria-hidden="true"></div>
          <h2 id="progress-title">Preparando captura</h2>
          <p id="progress-detail">Aguarde um instante.</p>
          <div class="progress-actions">
            <button id="retry-capture" type="button" hidden>Tentar novamente</button>
            <button id="close-progress" type="button">Fechar</button>
          </div>
        </div>
      </div>

      <div id="result" class="layer" hidden>
        <section class="result-card" aria-label="Resultado da captura">
          <header class="result-header">
            <div class="result-heading">
              <div class="result-eyebrow">Captura concluída</div>
              <h2 id="result-title">Elemento capturado</h2>
            </div>
            <button id="close-result" class="close-button" type="button" aria-label="Fechar resultado">×</button>
          </header>

          <div class="result-tabs" role="tablist" aria-label="Formato do resultado">
            <button class="result-tab is-active" data-result-tab="image" type="button" role="tab" aria-selected="true">Imagem</button>
            <button class="result-tab" data-result-tab="code" type="button" role="tab" aria-selected="false">HTML + CSS</button>
          </div>

          <div class="result-content">
            <div id="image-pane">
              <div class="preview-wrap">
                <img id="capture-preview" alt="Prévia da captura">
              </div>
            </div>
            <div id="code-pane" hidden>
              <textarea id="capture-code" class="code-input" readonly spellcheck="false" aria-label="Código HTML e CSS da captura"></textarea>
            </div>
            <div class="result-meta">
              <span id="result-dimensions"></span>
              <span id="result-size"></span>
            </div>
          </div>

          <footer class="result-footer">
            <div class="result-actions">
              <button id="copy-code" class="action-button" type="button">Copiar código</button>
              <button id="download-html" class="action-button" type="button">Baixar HTML</button>
              <button id="download-image" class="action-button is-primary" type="button">Baixar PNG</button>
            </div>
            <div id="result-status" class="result-status" role="status" aria-live="polite"></div>
          </footer>
        </section>
      </div>
    `;

    try {
      const stylesheet = new CSSStyleSheet();
      stylesheet.replaceSync(shadowStyles);
      shadow.adoptedStyleSheets = [stylesheet];
    } catch {
      const fallbackStyle = document.createElement('style');
      fallbackStyle.textContent = shadowStyles;
      shadow.appendChild(fallbackStyle);
    }

    document.documentElement.appendChild(host);

    Object.assign(dom, {
      host,
      selection: shadow.querySelector('#selection'),
      selectionToolbar: shadow.querySelector('#selection-toolbar'),
      selectionHighlight: shadow.querySelector('#selection-highlight'),
      selectionLabel: shadow.querySelector('#selection-label'),
      cancelSelection: shadow.querySelector('#cancel-selection'),
      progress: shadow.querySelector('#progress'),
      progressSpinner: shadow.querySelector('#progress-spinner'),
      progressTitle: shadow.querySelector('#progress-title'),
      progressDetail: shadow.querySelector('#progress-detail'),
      retryCapture: shadow.querySelector('#retry-capture'),
      closeProgress: shadow.querySelector('#close-progress'),
      result: shadow.querySelector('#result'),
      resultTitle: shadow.querySelector('#result-title'),
      closeResult: shadow.querySelector('#close-result'),
      resultTabs: Array.from(shadow.querySelectorAll('[data-result-tab]')),
      imagePane: shadow.querySelector('#image-pane'),
      codePane: shadow.querySelector('#code-pane'),
      preview: shadow.querySelector('#capture-preview'),
      code: shadow.querySelector('#capture-code'),
      resultDimensions: shadow.querySelector('#result-dimensions'),
      resultSize: shadow.querySelector('#result-size'),
      resultStatus: shadow.querySelector('#result-status'),
      copyCode: shadow.querySelector('#copy-code'),
      downloadHtml: shadow.querySelector('#download-html'),
      downloadImage: shadow.querySelector('#download-image')
    });

    dom.cancelSelection.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      cancelSelection();
    });

    dom.closeProgress.addEventListener('click', () => {
      if (state.busy) return;
      dom.progress.hidden = true;
      state.retry = null;
    });

    dom.retryCapture.addEventListener('click', () => {
      const retry = state.retry;
      state.retry = null;
      if (retry) retry();
    });

    dom.closeResult.addEventListener('click', closeResult);

    dom.resultTabs.forEach((tab) => {
      tab.addEventListener('click', () => setResultTab(tab.dataset.resultTab));
    });

    dom.copyCode.addEventListener('click', copyResultCode);
    dom.downloadHtml.addEventListener('click', () => downloadResultHtml());
    dom.downloadImage.addEventListener('click', () => downloadResultImage());

    if (!globalKeydownAttached) {
      document.addEventListener('keydown', onGlobalKeydown, true);
      globalKeydownAttached = true;
    }
  }

  function onGlobalKeydown(event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;

    if (state.mode === 'select') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelSelection();
      return;
    }

    if (!dom.result?.hidden) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeResult();
    }
  }

  function resetUI() {
    ensureUI();
    detachSelectionListeners();
    state.mode = null;
    state.lastTarget = null;
    state.result = null;
    state.retry = null;
    dom.selection.hidden = true;
    dom.progress.hidden = true;
    dom.result.hidden = true;
    dom.preview.removeAttribute('src');
    dom.code.value = '';
    dom.resultStatus.textContent = '';
    dom.resultStatus.classList.remove('is-error');
  }

  function startSelection(options) {
    if (state.busy) return { ok: false, error: 'Aguarde a captura atual terminar.' };

    const normalized = normalizeOptions(options);
    resetUI();
    state.options = normalized;
    state.mode = 'select';
    state.retry = () => startSelection(normalized);
    dom.selection.hidden = false;
    attachSelectionListeners();

    const initialTarget = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    if (initialTarget) updateSelectionTarget(initialTarget);

    return { ok: true };
  }

  function cancelSelection() {
    if (state.mode !== 'select') return;
    detachSelectionListeners();
    state.mode = null;
    state.lastTarget = null;
    state.retry = null;
    if (dom.selection) dom.selection.hidden = true;
  }

  function attachSelectionListeners() {
    if (selectionListenersAttached) return;
    document.addEventListener('click', onSelectionClick, true);
    document.addEventListener('mousemove', onSelectionMouseMove, true);
    document.addEventListener('scroll', refreshSelectionTarget, true);
    window.addEventListener('resize', refreshSelectionTarget);
    selectionListenersAttached = true;
  }

  function detachSelectionListeners() {
    if (!selectionListenersAttached) return;
    document.removeEventListener('click', onSelectionClick, true);
    document.removeEventListener('mousemove', onSelectionMouseMove, true);
    document.removeEventListener('scroll', refreshSelectionTarget, true);
    window.removeEventListener('resize', refreshSelectionTarget);
    selectionListenersAttached = false;
  }

  function isToolbarEvent(event) {
    return event.composedPath().includes(dom.selectionToolbar);
  }

  function onSelectionMouseMove(event) {
    if (state.mode !== 'select' || isToolbarEvent(event)) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (target) updateSelectionTarget(target);
  }

  function refreshSelectionTarget() {
    if (state.mode !== 'select' || !state.lastTarget?.isConnected) return;
    updateSelectionTarget(state.lastTarget);
  }

  function updateSelectionTarget(target) {
    if (!target || target === dom.host) return;
    state.lastTarget = target;

    const rect = target.getBoundingClientRect();
    const tag = target.tagName?.toLowerCase() || 'elemento';
    const id = target.id ? `#${target.id}` : '';
    const className = typeof target.className === 'string' && target.className.trim()
      ? `.${target.className.trim().split(/\s+/).slice(0, 2).join('.')}`
      : '';

    dom.selectionHighlight.style.width = `${Math.max(2, rect.width)}px`;
    dom.selectionHighlight.style.height = `${Math.max(2, rect.height)}px`;
    dom.selectionHighlight.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
    dom.selectionLabel.textContent = `${tag}${id}${className} · ${Math.round(rect.width)} × ${Math.round(rect.height)} px`;
    dom.selectionLabel.classList.toggle('is-below', rect.top < 34);
  }

  function onSelectionClick(event) {
    if (state.mode !== 'select' || event.button !== 0) return;
    if (isToolbarEvent(event)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    event.stopPropagation();

    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (!target || target === dom.host) {
      cancelSelection();
      return;
    }

    const options = { ...state.options };
    const retryTarget = target;
    detachSelectionListeners();
    state.mode = null;
    state.lastTarget = null;
    state.busy = true;
    state.retry = () => startSelection(options);
    dom.selection.hidden = true;

    showProgress('Capturando elemento', 'Renderizando a imagem e preparando o HTML com o CSS aplicado.');
    setTimeout(() => {
      captureElement(retryTarget, options).catch((error) => showCaptureError(error));
    }, 40);
  }

  function startPageCapture(options) {
    if (state.busy) return { ok: false, error: 'Aguarde a captura atual terminar.' };

    const normalized = normalizeOptions(options);
    resetUI();
    state.options = normalized;
    state.busy = true;
    state.retry = () => startPageCapture(normalized);

    showProgress('Capturando página inteira', 'Renderizando todo o conteúdo, inclusive o que está fora da área visível.');
    setTimeout(() => {
      captureFullPage(normalized).catch((error) => showCaptureError(error));
    }, 40);

    return { ok: true };
  }

  function showProgress(title, detail) {
    ensureUI();
    dom.result.hidden = true;
    dom.progressSpinner.classList.remove('is-error');
    dom.progressSpinner.textContent = '';
    dom.progressTitle.textContent = title;
    dom.progressDetail.textContent = detail;
    dom.retryCapture.hidden = true;
    dom.closeProgress.hidden = true;
    dom.progress.hidden = false;
  }

  function updateProgress(title, detail) {
    if (!dom.progress || dom.progress.hidden) return;
    dom.progressTitle.textContent = title;
    dom.progressDetail.textContent = detail;
  }

  function showCaptureError(error) {
    console.error('[Print Tela] Falha na captura.', error);
    state.busy = false;
    ensureUI();
    dom.progressSpinner.classList.add('is-error');
    dom.progressSpinner.textContent = '!';
    dom.progressTitle.textContent = 'Não foi possível concluir a captura';
    dom.progressDetail.textContent = errorMessage(error);
    dom.retryCapture.hidden = !state.retry;
    dom.closeProgress.hidden = false;
    dom.progress.hidden = false;
    dom.result.hidden = true;
  }

  function errorMessage(error) {
    const message = typeof error === 'string' ? error : error?.message;
    if (!message) return 'Ocorreu um erro inesperado durante a renderização.';

    if (/tainted|cross-origin|CORS|fetch/i.test(message)) {
      return 'Uma imagem ou recurso externo bloqueou a captura. Recursos sem permissão de acesso entre origens podem ficar ausentes.';
    }

    return message;
  }

  async function waitForFonts() {
    if (!document.fonts?.ready) return;
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 4000))
    ]);
  }

  function getDocumentMetrics(doc = document) {
    const documentElement = doc.documentElement;
    const body = doc.body;
    const view = doc.defaultView || window;
    return {
      width: Math.max(
        documentElement.scrollWidth,
        body?.scrollWidth || 0,
        documentElement.clientWidth,
        body?.clientWidth || 0,
        view.innerWidth,
        1
      ),
      height: Math.max(
        documentElement.scrollHeight,
        body?.scrollHeight || 0,
        documentElement.clientHeight,
        body?.clientHeight || 0,
        view.innerHeight,
        1
      )
    };
  }

  function getPageMetrics() {
    return getDocumentMetrics(document);
  }

  function expandScrollContainers(doc) {
    const extensionHost = doc.getElementById(ROOT_ID);
    extensionHost?.remove();

    // Expande primeiro os containers internos para que a altura dos ancestrais
    // seja recalculada já incluindo o conteúdo revelado.
    const byDepth = Array.from(doc.querySelectorAll('*'))
      .filter((element) => {
        if (!element.getClientRects().length) return false;
        if (element.clientWidth < 1 || element.clientHeight < 1) return false;
        if (element.id === ROOT_ID) return false;
        if (element.hasAttribute('data-html2canvas-ignore')) return false;
        if (['IFRAME', 'CANVAS', 'VIDEO', 'SELECT'].includes(element.tagName)) return false;
        return true;
      })
      .map((element, index) => {
        let depth = 0;
        let parent = element.parentElement;
        while (parent) {
          depth += 1;
          parent = parent.parentElement;
        }
        return { element, index, depth };
      })
      .sort((first, second) => second.depth - first.depth || first.index - second.index)
      .map((item) => item.element);

    const scrollableOverflow = new Set(['auto', 'scroll', 'overlay']);
    const clippingOverflow = new Set(['hidden', 'clip']);
    const expandedNodes = new Set();

    const applyExpansion = (element) => {
      const expandY = element.scrollHeight > element.clientHeight + 1;
      const expandX = element.scrollWidth > element.clientWidth + 1;
      if (!expandY && !expandX) return false;

      if (expandX) {
        element.style.width = `${element.scrollWidth}px`;
        element.style.maxWidth = 'none';
        element.style.flexShrink = '0';
      }

      if (expandY) {
        element.style.height = `${element.scrollHeight}px`;
        element.style.maxHeight = 'none';
        element.style.flexShrink = '0';
      }

      element.style.overflow = 'visible';
      element.style.overflowX = 'visible';
      element.style.overflowY = 'visible';
      expandedNodes.add(element);
      return true;
    };

    for (const element of byDepth) {
      const style = doc.defaultView.getComputedStyle(element);
      if (style.contentVisibility === 'auto') element.style.contentVisibility = 'visible';
      const isScrollContainer = scrollableOverflow.has(style.overflowX) || scrollableOverflow.has(style.overflowY);
      if (isScrollContainer) applyExpansion(element);
    }

    // Containers com overflow hidden só são expandidos quando são ancestrais
    // de uma área de rolagem revelada. Assim, menus e acordeões recolhidos
    // continuam respeitando o estado atual da interface.
    const clippingAncestors = new Set();
    for (const expandedNode of expandedNodes) {
      let parent = expandedNode.parentElement;
      while (parent) {
        clippingAncestors.add(parent);
        parent = parent.parentElement;
      }
    }

    for (const element of byDepth) {
      if (!clippingAncestors.has(element) || expandedNodes.has(element)) continue;
      const style = doc.defaultView.getComputedStyle(element);
      const isClippingContainer = clippingOverflow.has(style.overflowX) || clippingOverflow.has(style.overflowY);
      if (isClippingContainer) applyExpansion(element);
    }

    const documentElement = doc.documentElement;
    const body = doc.body;
    for (const element of [body, documentElement]) {
      if (!element) continue;
      const style = doc.defaultView.getComputedStyle(element);
      const constrainsOverflow = scrollableOverflow.has(style.overflowY)
        || scrollableOverflow.has(style.overflowX)
        || clippingOverflow.has(style.overflowY)
        || clippingOverflow.has(style.overflowX);
      if (!constrainsOverflow) continue;
      if (element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1) continue;

      element.style.overflow = 'visible';
      element.style.overflowX = 'visible';
      element.style.overflowY = 'visible';
      element.style.height = 'auto';
      element.style.maxHeight = 'none';
      element.style.width = 'auto';
      element.style.maxWidth = 'none';
    }

    return { ...getDocumentMetrics(doc), expandedCount: expandedNodes.size };
  }

  function requestedScale(options) {
    if (options.scale === '1') return 1;
    if (options.scale === '2') return 2;
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  function limitScale(width, height, scale) {
    const dimensionLimit = Math.min(
      MAX_CANVAS_DIMENSION / Math.max(1, width),
      MAX_CANVAS_DIMENSION / Math.max(1, height)
    );
    const pixelLimit = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height));
    return Math.max(0.05, Math.min(scale, dimensionLimit, pixelLimit));
  }

  async function renderNode(element, width, height, options, backgroundColor = null, expandScroll = false) {
    if (typeof window.html2canvas !== 'function') {
      throw new Error('O motor de renderização não foi carregado. Reabra a extensão e tente novamente.');
    }

    let renderWidth = Math.max(1, Math.ceil(width));
    let renderHeight = Math.max(1, Math.ceil(height));
    let renderScale = limitScale(renderWidth, renderHeight, requestedScale(options));

    const captureOptions = {
      backgroundColor,
      scale: renderScale,
      width: renderWidth,
      height: renderHeight,
      x: 0,
      y: 0,
      windowWidth: Math.max(1, document.documentElement.clientWidth || window.innerWidth),
      windowHeight: Math.max(1, window.innerHeight),
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      useCORS: true,
      allowTaint: false,
      imageTimeout: 15000,
      logging: false,
      removeContainer: true,
      ignoreElements: (node) => node === dom.host || node.id === ROOT_ID,
      onclone: (clonedDocument) => {
        clonedDocument.getElementById(ROOT_ID)?.remove();
        clonedDocument.querySelectorAll('img[loading="lazy"]').forEach((image) => {
          image.loading = 'eager';
        });

        if (!expandScroll) return;

        const expandedMetrics = expandScrollContainers(clonedDocument);
        renderWidth = Math.max(1, Math.ceil(Math.max(expandedMetrics.width, captureOptions.windowWidth)));
        renderHeight = Math.max(1, Math.ceil(expandedMetrics.height));
        renderScale = limitScale(renderWidth, renderHeight, requestedScale(options));

        // O html2canvas lê estas opções depois do callback onclone.
        captureOptions.width = renderWidth;
        captureOptions.height = renderHeight;
        captureOptions.scale = renderScale;
      }
    };

    const canvas = await window.html2canvas(element, captureOptions);
    return { canvas, width: renderWidth, height: renderHeight, scale: renderScale };
  }

  function pageBackgroundColor() {
    for (const element of [document.body, document.documentElement]) {
      if (!element) continue;
      const color = window.getComputedStyle(element).backgroundColor;
      if (color && color !== 'transparent' && !/rgba\([^)]*,\s*0(?:\.0+)?\s*\)/.test(color)) {
        return color;
      }
    }
    return '#ffffff';
  }

  async function captureElement(element, options) {
    if (!element?.isConnected) {
      state.busy = false;
      throw new Error('O elemento selecionado não está mais disponível na página.');
    }

    updateProgress('Capturando elemento', 'Aguardando fontes e imagens da página.');
    await waitForFonts();

    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      state.busy = false;
      throw new Error('Este elemento não possui uma área visível para capturar.');
    }

    updateProgress('Renderizando imagem', `Área selecionada: ${Math.round(rect.width)} × ${Math.round(rect.height)} pixels.`);
    const rendered = await renderNode(element, rect.width, rect.height, options);
    const { canvas } = rendered;
    const image = canvas.toDataURL('image/png');

    updateProgress('Preparando código', 'Copiando o HTML e consolidando os estilos computados.');
    const html = buildStandaloneHTML(element, {
      title: describeElement(element),
      includePseudoElements: true
    });

    completeCapture({
      title: describeElement(element),
      kind: 'elemento',
      image,
      html,
      width: canvas.width,
      height: canvas.height,
      baseWidth: rendered.width,
      baseHeight: rendered.height,
      scale: rendered.scale
    }, options);
  }

  async function captureFullPage(options) {
    updateProgress('Medindo a página', 'Calculando a largura e a altura de todo o documento.');
    await waitForFonts();

    const metrics = getPageMetrics();
    updateProgress(
      'Renderizando página inteira',
      `Documento: ${Math.round(metrics.width)} × ${Math.round(metrics.height)} pixels. Páginas muito longas podem levar alguns segundos.`
    );

    const rendered = await renderNode(
      document.documentElement,
      metrics.width,
      metrics.height,
      options,
      pageBackgroundColor(),
      true
    );
    const { canvas } = rendered;
    const image = canvas.toDataURL('image/png');

    updateProgress('Preparando código', 'Exportando o HTML completo com os estilos computados.');
    const html = buildStandaloneHTML(document.documentElement, {
      title: document.title || 'Página inteira',
      includePseudoElements: false
    });

    completeCapture({
      title: document.title || 'Página inteira',
      kind: 'pagina',
      image,
      html,
      width: canvas.width,
      height: canvas.height,
      baseWidth: rendered.width,
      baseHeight: rendered.height,
      scale: rendered.scale
    }, options);
  }

  function completeCapture(result, options) {
    state.busy = false;
    state.result = result;
    dom.progress.hidden = true;
    dom.resultTitle.textContent = result.title;
    dom.resultTitle.title = result.title;
    dom.resultDimensions.textContent = `${result.width} × ${result.height} px · ${formatScale(result.scale)}`;
    dom.resultSize.textContent = `PNG ≈ ${formatBytes(Math.ceil(result.image.length * 0.75))}`;
    dom.preview.src = result.image;
    dom.code.value = result.html;
    dom.resultStatus.textContent = '';
    dom.resultStatus.classList.remove('is-error');
    setResultTab('image');
    dom.result.hidden = false;
    state.retry = null;

    if (options.autoDownload) {
      downloadBoth(result).catch((error) => {
        setResultStatus(errorMessage(error), true);
      });
    } else {
      setResultStatus('Pronto. Clique em “Baixar PNG” ou “Baixar HTML” para escolher onde salvar.');
    }
  }

  function formatScale(scale) {
    if (Math.abs(scale - Math.round(scale)) < 0.01) return `${Math.round(scale)}x`;
    return `${scale.toFixed(2)}x`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function setResultTab(tabName) {
    state.activeResultTab = tabName === 'code' ? 'code' : 'image';
    dom.resultTabs.forEach((tab) => {
      const active = tab.dataset.resultTab === state.activeResultTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    dom.imagePane.hidden = state.activeResultTab !== 'image';
    dom.codePane.hidden = state.activeResultTab !== 'code';
  }

  function closeResult() {
    if (!dom.result) return;
    dom.result.hidden = true;
    state.result = null;
    state.retry = null;
  }

  function setResultStatus(message, isError = false) {
    dom.resultStatus.textContent = message;
    dom.resultStatus.classList.toggle('is-error', isError);
  }

  async function copyResultCode() {
    if (!state.result?.html) return;

    let copied = false;
    try {
      await navigator.clipboard.writeText(state.result.html);
      copied = true;
    } catch {
      copied = false;
    }

    if (!copied) {
      dom.code.focus();
      dom.code.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      const original = dom.copyCode.textContent;
      dom.copyCode.textContent = 'Código copiado!';
      setResultStatus('HTML + CSS copiados para a área de transferência.');
      setTimeout(() => {
        if (dom.copyCode.isConnected) dom.copyCode.textContent = original;
      }, 1600);
    } else {
      setResultStatus('Não foi possível copiar automaticamente. Abra a aba HTML + CSS e copie manualmente.', true);
      setResultTab('code');
      dom.code.focus();
      dom.code.select();
    }
  }

  function safeFilenamePart(value, fallback) {
    const normalized = String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
    return normalized || fallback;
  }

  function resultFilename(extension) {
    if (!state.result) return `print-tela.${extension}`;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `print-tela-${safeFilenamePart(state.result.title, 'captura')}-${state.result.kind}-${timestamp}.${extension}`;
  }

  async function sendDownload(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) {
      throw new Error(response?.error || 'O navegador não iniciou o download.');
    }
    return response;
  }

  async function downloadResultImage() {
    if (!state.result?.image) return;
    dom.downloadImage.disabled = true;
    try {
      await sendDownload({
        type: 'PRINT_TELA_DOWNLOAD_DATA',
        dataUrl: state.result.image,
        filename: resultFilename('png'),
        mimeType: 'image/png',
        saveAs: true
      });
      setResultStatus('Download do PNG iniciado.');
    } catch (error) {
      setResultStatus(errorMessage(error), true);
    } finally {
      dom.downloadImage.disabled = false;
    }
  }

  async function downloadResultHtml() {
    if (!state.result?.html) return;
    dom.downloadHtml.disabled = true;
    try {
      await sendDownload({
        type: 'PRINT_TELA_DOWNLOAD_TEXT',
        text: state.result.html,
        filename: resultFilename('html'),
        mimeType: 'text/html;charset=utf-8',
        saveAs: true
      });
      setResultStatus('Download do HTML iniciado.');
    } catch (error) {
      setResultStatus(errorMessage(error), true);
    } finally {
      dom.downloadHtml.disabled = false;
    }
  }

  async function downloadBoth(result) {
    const imageFilename = `print-tela-${safeFilenamePart(result.title, 'captura')}-${result.kind}-${Date.now()}.png`;
    const htmlFilename = imageFilename.replace(/\.png$/i, '.html');

    const results = await Promise.allSettled([
      sendDownload({
        type: 'PRINT_TELA_DOWNLOAD_DATA',
        dataUrl: result.image,
        filename: imageFilename,
        mimeType: 'image/png',
        saveAs: false
      }),
      sendDownload({
        type: 'PRINT_TELA_DOWNLOAD_TEXT',
        text: result.html,
        filename: htmlFilename,
        mimeType: 'text/html;charset=utf-8',
        saveAs: false
      })
    ]);

    const failures = results.filter((item) => item.status === 'rejected');
    if (!failures.length) {
      setResultStatus('Downloads automáticos iniciados: PNG e HTML.');
      return;
    }

    const reason = failures[0]?.reason;
    throw reason || new Error('Um ou mais downloads não foram iniciados.');
  }

  function describeElement(element) {
    if (element === document.documentElement) return document.title || 'Página inteira';
    const tag = element.tagName?.toLowerCase() || 'elemento';
    if (element.id) return `${tag}#${element.id}`;
    return tag;
  }

  function escapeAttribute(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function resolveCssUrls(value, baseUrl) {
    return value.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (match, _quote, rawUrl) => {
      const url = rawUrl.trim();
      if (!url || /^(data:|blob:|https?:|\/\/|#)/i.test(url)) return match;
      try {
        return `url("${new URL(url, baseUrl).href}")`;
      } catch {
        return match;
      }
    });
  }

  function resolveAssetUrls(clone) {
    const elements = [clone, ...clone.querySelectorAll('[src], [srcset], [poster]')];

    elements.forEach((node) => {
      for (const attribute of ['src', 'poster']) {
        if (!node.hasAttribute(attribute)) continue;
        const value = node.getAttribute(attribute);
        if (!value || /^(data:|blob:|https?:|\/\/|#)/i.test(value)) continue;
        try {
          node.setAttribute(attribute, new URL(value, location.href).href);
        } catch {
          // Mantém o valor original quando a URL não pode ser resolvida.
        }
      }

      if (node.hasAttribute('srcset')) {
        const value = node.getAttribute('srcset');
        if (value) {
          const resolved = value.split(',').map((candidate) => {
            const parts = candidate.trim().split(/\s+/);
            if (!parts[0] || /^(data:|blob:|https?:|\/\/|#)/i.test(parts[0])) return candidate.trim();
            try {
              parts[0] = new URL(parts[0], location.href).href;
            } catch {
              // Mantém o candidato original.
            }
            return parts.join(' ');
          }).join(', ');
          node.setAttribute('srcset', resolved);
        }
      }
    });
  }

  const SKIPPED_STYLE_PROPERTIES = /^(?:--|animation|transition|scroll-behavior)/i;

  function computedDeclarations(style) {
    const declarations = [];
    for (const property of Array.from(style)) {
      if (SKIPPED_STYLE_PROPERTIES.test(property)) continue;
      let value = style.getPropertyValue(property).trim();
      if (!value) continue;
      if (/url\(/i.test(value)) value = resolveCssUrls(value, location.href);
      declarations.push(`${property}:${value}`);
    }
    return declarations.join(';');
  }

  function addComputedStyles(originalRoot, clonedRoot, includePseudoElements) {
    const originalElements = [originalRoot, ...originalRoot.querySelectorAll('*')];
    const clonedElements = [clonedRoot, ...clonedRoot.querySelectorAll('*')];
    const classByDeclaration = new Map();
    const rules = [];
    let classIndex = 0;

    originalElements.forEach((original, index) => {
      const cloned = clonedElements[index];
      if (!cloned || original.nodeType !== Node.ELEMENT_NODE) return;

      const declarations = computedDeclarations(window.getComputedStyle(original));
      if (declarations) {
        let className = classByDeclaration.get(declarations);
        if (!className) {
          className = `pt-css-${++classIndex}`;
          classByDeclaration.set(declarations, className);
          rules.push(`.${className}{${declarations}}`);
        }
        cloned.classList.add(className);
      }

      if (!includePseudoElements) return;

      for (const pseudo of ['::before', '::after']) {
        const pseudoStyle = window.getComputedStyle(original, pseudo);
        const content = pseudoStyle.getPropertyValue('content').trim();
        if (!content || content === 'none' || content === 'normal') continue;

        const pseudoDeclarations = computedDeclarations(pseudoStyle);
        const className = `pt-pseudo-${pseudo === '::before' ? 'before' : 'after'}-${++classIndex}`;
        rules.push(`.${className}${pseudo}{${pseudoDeclarations}}`);
        cloned.setAttribute(`data-print-tela-${pseudo === '::before' ? 'before' : 'after'}`, className);
      }
    });

    return rules.join('\n');
  }

  function removeExtensionNodes(root) {
    root.querySelectorAll?.(`#${ROOT_ID}, [data-print-tela-ui="true"]`).forEach((node) => node.remove());
    if (root.id === ROOT_ID || root.hasAttribute?.('data-print-tela-ui')) root.remove();
  }

  function createHead(doc, title) {
    const ownerDocument = doc.nodeType === Node.DOCUMENT_NODE ? doc : doc.ownerDocument;
    const head = doc.head || doc.querySelector('head') || ownerDocument.createElement('head');
    head.querySelectorAll('style, link[rel="stylesheet"], base').forEach((node) => node.remove());

    const meta = ownerDocument.createElement('meta');
    meta.setAttribute('http-equiv', 'Content-Security-Policy');
    meta.setAttribute('content', "default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline' https: http:; font-src https: http: data:; media-src https: http: data:; base-uri https: http:; form-action 'none'");

    const charset = ownerDocument.createElement('meta');
    charset.setAttribute('charset', 'utf-8');

    const viewport = ownerDocument.createElement('meta');
    viewport.setAttribute('name', 'viewport');
    viewport.setAttribute('content', 'width=device-width, initial-scale=1.0');

    const base = ownerDocument.createElement('base');
    base.setAttribute('href', location.href);

    const titleElement = ownerDocument.createElement('title');
    titleElement.textContent = `${title} — Print Tela`;

    head.prepend(meta, charset, viewport, base, titleElement);
    return head;
  }

  function buildStandaloneHTML(element, options) {
    const clonedRoot = element.cloneNode(true);
    removeExtensionNodes(clonedRoot);
    resolveAssetUrls(clonedRoot);

    const rules = addComputedStyles(element, clonedRoot, options.includePseudoElements);
    const stylesheet = document.createElement('style');
    stylesheet.textContent = `\n/* HTML e CSS computados pelo Print Tela. Origem: ${location.href} */\n${rules}\n`;

    if (element === document.documentElement) {
      const head = createHead(clonedRoot, options.title);
      head.appendChild(stylesheet);
      return `<!doctype html>\n${clonedRoot.outerHTML}`;
    }

    const doc = document.implementation.createHTMLDocument(`${options.title} — Print Tela`);
    createHead(doc, options.title);
    doc.head.appendChild(stylesheet);

    const body = doc.body;
    body.style.margin = '0';
    body.style.background = '#ffffff';

    if (element === document.body) {
      const exportedBody = doc.createElement('body');
      for (const attribute of Array.from(clonedRoot.attributes)) {
        exportedBody.setAttribute(attribute.name, attribute.value);
      }
      exportedBody.append(...Array.from(clonedRoot.childNodes));
      body.replaceWith(exportedBody);
    } else {
      body.append(clonedRoot);
    }

    return `<!doctype html>\n${doc.documentElement.outerHTML}`;
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'PRINT_TELA_PING') {
      sendResponse({ ok: true, version: VERSION });
      return false;
    }

    if (message.type === 'PRINT_TELA_SELECT') {
      sendResponse(startSelection(message.options));
      return false;
    }

    if (message.type === 'PRINT_TELA_PAGE') {
      sendResponse(startPageCapture(message.options));
      return false;
    }

    return false;
  });
})();

# Print Tela

Extensão para **Google Chrome e Microsoft Edge (Chromium)** que permite:

- selecionar um elemento da página e capturá-lo como **PNG**;
- exportar o **HTML com o CSS computado** do elemento ou da página;
- capturar a **página inteira**, incluindo o conteúdo que está fora da área visível;
- expandir automaticamente áreas de rolagem internas, como tabelas e painéis com `overflow: auto`;
- visualizar, copiar e baixar os resultados sem enviar o conteúdo para servidores externos.

## Instalar

1. Abra `chrome://extensions` no Chrome ou `edge://extensions` no Edge.
2. Ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione esta pasta (`print-tela`).
5. Fixe a extensão na barra de ferramentas, se desejar.

Não há processo de build nem dependências para instalar.

## Usar

### Selecionar um elemento

1. Abra a página desejada.
2. Clique no ícone da extensão.
3. Escolha **Selecionar elemento**.
4. Passe o mouse para visualizar o destaque e clique no elemento desejado.
5. No painel de resultado, use:
   - **Imagem** para ver a prévia;
   - **HTML + CSS** para ver ou selecionar o código;
   - **Copiar código**, **Baixar HTML** ou **Baixar PNG**.

Pressione **Esc** para cancelar a seleção.

### Capturar a página inteira

1. Clique no ícone da extensão.
2. Escolha **Página inteira**.
3. Aguarde a renderização.
4. O PNG terá a altura completa do documento, não apenas a altura da janela.

Por padrão, a captura não inicia downloads. A janela **“Salvar como”** aparece quando você clica em **Baixar PNG** ou **Baixar HTML**. Se você ativar **“Baixar ao capturar”**, a extensão iniciará os dois downloads automaticamente, sem forçar a janela de seleção de destino.

## Preferências

- **Automática (até 2x):** usa a densidade de pixels do monitor, limitada a 2x e ao tamanho máximo seguro do canvas.
- **1x:** menor tamanho de arquivo.
- **2x:** imagem mais nítida, quando o tamanho da captura permite.

As preferências ficam em `chrome.storage.local`.

## Como funciona

A extensão usa o `html2canvas 1.4.1` incluído em `lib/html2canvas.min.js` para renderizar o DOM em um canvas local. Para a página inteira, são calculados `scrollWidth` e `scrollHeight` do documento e a renderização usa a área completa. Antes da captura, o clone do documento é analisado para expandir containers com rolagem interna e revelar também o conteúdo que não está visível dentro deles.

O HTML exportado:

- consolida os estilos computados em classes CSS;
- resolve URLs relativas de imagens e recursos;
- mantém o markup original;
- inclui uma política de segurança que bloqueia scripts ao abrir o arquivo exportado.

## Limitações conhecidas

- Páginas internas do navegador, como `chrome://extensions`, e a Chrome Web Store não permitem injeção de script.
- Imagens de outras origens sem cabeçalhos CORS podem não aparecer na captura.
- Conteúdo carregado somente após uma ação futura, como resultados de busca ou abas internas, não pode ser renderizado sem essa ação.
- Listas virtualizadas que só criam no DOM as linhas visíveis não possuem as demais linhas disponíveis para captura.
- Páginas extremamente longas podem ter a escala reduzida para respeitar os limites de memória e dimensão do canvas do navegador.
- A seleção ocorre no documento principal; elementos dentro de iframes de outras origens não são selecionáveis.

## Teste local

Uma página longa de teste está em `tests/fixture.html`. Para usá-la:

```powershell
python -m http.server 3000
```

Abra `http://localhost:3000/tests/fixture.html` e teste os dois modos. O marcador verde próximo ao final da página deve aparecer na captura de página inteira.

Para validar especificamente uma tabela com rolagem interna, abra `http://localhost:3000/tests/fixture-inner-scroll.html`. Nesse caso, o documento continua com a altura da viewport, mas a captura deve expandir a tabela e incluir a última linha verde.

## Estrutura

```text
manifest.json                 Configuração Manifest V3
background.js                 Downloads dos arquivos
popup.html / popup.css        Interface do popup
popup.js                      Injeção do content script e preferências
content.js                    Seleção, captura, painel e exportação
lib/html2canvas.min.js         Motor local de renderização
icons/                        Ícones da extensão
tests/fixture.html            Página longa para teste manual
tests/fixture-inner-scroll.html Dashboard com rolagem interna
```

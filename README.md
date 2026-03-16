# Pimbalizador

Extensão Chrome (MV3) para automação de comentários em lives do YouTube.

Gerenciado pelo popup da extensão — o usuário configura as mensagens, timing e modo de seleção, e o content script executa os envios automaticamente.

## Como funciona

- **Popup**: gerencia listas de mensagens, configurações e controles (iniciar/parar)
- **Content script**: detecta o chat do YouTube Live e envia as mensagens em loop
- **Storage**: tudo salvo localmente via `chrome.storage.local`

## Comandos

```bash
npm install       # instala dependências
npm run build     # build de produção → dist/
npm run build:dev # build de desenvolvimento com DEBUG=true → dist/
npm test          # roda os testes unitários (Vitest)
```

### `npm run build`

Gera o bundle de produção em `dist/`. Logs de debug desabilitados. Use para carregar no Chrome.

### `npm run build:dev`

Gera o bundle com `__DEBUG__ = true`. Habilita logs no console do popup e do content script (`[pimbalizador]`). Útil para depurar interação com o DOM do YouTube.

### `npm test`

Roda os testes unitários com Vitest (ambiente jsdom). Testa a lógica de seleção de elementos, inserção de texto e detecção de chat.

## Carregar no Chrome

1. Rode `npm run build` (ou `build:dev` para debug)
2. Abra `chrome://extensions`
3. Ative **Modo desenvolvedor**
4. Clique em **Carregar sem compactação** e selecione a pasta `dist/`
5. Após qualquer alteração: rebulide e clique no ícone de atualizar na extensão

## Estrutura

```
src/
  content/      # content script — DOM interaction + send loop
  popup/        # UI da extensão (Preact)
  background/   # service worker — atualiza badge do ícone
  shared/       # tipos de mensagem compartilhados
  styles/       # Tailwind CSS
public/
  icons/        # ícone da extensão
```

## Stack

- TypeScript + Preact + Tailwind v4
- Vite + vite-plugin-web-extension
- Vitest (testes unitários)

# Pimbalizador — Guia de Uso

O Pimbalizador é uma extensão para Chrome que envia mensagens automaticamente no chat de lives do YouTube, em intervalos configuráveis, a partir de listas de mensagens que você cria.

---

## Instalação

A extensão não está disponível na Chrome Web Store. É necessário instalá-la manualmente no modo de desenvolvedor.

**Pré-requisito:** Baixe e descompacte o arquivo `pimbalizador.zip`.

### 1. Ativar o modo de desenvolvedor

Acesse `chrome://extensions` e ative o **Modo do desenvolvedor** no canto superior direito.

![Chrome com modo do desenvolvedor ativado](./chrome-extensions-developer-mode.png)

### 2. Carregar a extensão

Clique em **Carregar sem compactação**.

![Botão "Carregar sem compactação" destacado](./chrome-extensions-load-unpacked.png)

### 3. Selecionar a pasta

No seletor de arquivos, navegue até a pasta descompactada e selecione a subpasta **`unpacked`**.

![Seletor de arquivo com a pasta unpacked selecionada](./file-picker-select-unpacked-folder.png)

### 4. Confirmar instalação

O Pimbalizador aparecerá na lista de extensões com a versão instalada.

![Pimbalizador listado nas extensões](./pimbalizador-installed.png)

### 5. Ativar a extensão

Certifique-se de que o toggle da extensão está ativado.

![Toggle do Pimbalizador ativado](./pimbalizador-enabled.png)

---

## Como funciona

Após iniciar, o Pimbalizador envia mensagens do chat de uma live do YouTube automaticamente, em intervalos variáveis, seguindo a ordem da lista ativa. O bot continua em loop até você parar manualmente.

- **Intervalo:** configurável na aba Controle (mínimo e máximo em segundos)
- **Listas:** você cria quantas listas quiser, cada uma com suas mensagens
- **Por aba:** o bot roda independentemente por aba do YouTube

---

## Primeiros passos

Antes de iniciar o bot, é necessário criar uma lista de mensagens.

### 1. Criar a lista

Abra o popup da extensão e vá para a aba **Mensagens**. Crie uma lista e adicione as mensagens que deseja enviar.

![Aba Mensagens com lista "Teste" e mensagem "Olá!"](./messages-tab-create-list.png)

### 2. Estado sem lista

Na aba **Controle**, enquanto não houver lista criada, o botão de iniciar fica desabilitado.

![Aba Controle sem lista criada, botão desabilitado](./control-tab-no-list.png)

### 3. Iniciar o bot

Com a lista criada e a live aberta, o botão de iniciar ficará disponível. Clique em **Iniciar**.

![Aba Controle com lista ativa e chat conectado, pronto para iniciar](./control-tab-ready-to-start.png)

O bot começará a enviar as mensagens automaticamente.

---

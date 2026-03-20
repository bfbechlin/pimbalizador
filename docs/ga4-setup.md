# Setup GA4 — Pimbalizador Analytics

## 1. Criar propriedade GA4

1. Acesse [analytics.google.com](https://analytics.google.com)
2. Clique em **Admin** (ícone de engrenagem no canto inferior esquerdo)
3. Em **Account**, clique em **Create Account** → dê um nome (ex: `Pimbalizador`)
4. Em **Property**, clique em **Create Property** → dê um nome (ex: `Pimbalizador Extension`)
5. Selecione fuso horário e moeda → clique em **Next** → preencha os detalhes do negócio → **Create**
6. Na tela de coleta de dados, selecione **Web** (mesmo sendo uma extensão, é o data stream correto)
7. Em **Website URL**, coloque qualquer URL (ex: `https://github.com`) — não é usada pelo Measurement Protocol
8. Clique em **Create stream**

## 2. Obter Measurement ID

1. No data stream criado, copie o **Measurement ID** (formato: `G-XXXXXXXXXX`)

## 3. Criar API Secret

1. No mesmo data stream, clique em **Measurement Protocol API secrets**
2. Clique em **Create** → dê um apelido (ex: `pimbalizador-extension`)
3. Copie o valor gerado (formato: `xxxxxxxxxxxxxxxxxxxx`)

> **Segurança:** O `api_secret` ficará hardcoded no bundle da extensão em `src/shared/ga-config.ts`.
> Qualquer pessoa que inspecionar o `.zip` pode vê-lo. O risco prático é spam de eventos falsos no
> seu GA4 — não há dados sensíveis envolvidos. Se isso ocorrer, gere um novo secret em segundos.

## 4. Configurar na extensão

Edite `src/shared/ga-config.ts` com os valores obtidos:

```ts
export const GA_CONFIG = {
  measurementId: 'G-XXXXXXXXXX',  // seu Measurement ID
  apiSecret: 'xxxxxxxxxxxxxxxxxxxx', // seu API Secret
};
```

## 5. Validar com DebugView

Antes de usar em produção, valide os eventos:

1. No GA4, acesse **Configure → DebugView**
2. No Chrome, carregue a extensão em modo desenvolvedor (unpacked)
3. A extensão detecta `installType === 'development'` e usa o endpoint de debug automaticamente
4. Use a extensão normalmente — os eventos devem aparecer em tempo real no DebugView
5. Verifique que `pimb_session_start`, `pimb_session_stop`, `pimb_message_sent` e `pimb_error` chegam com os parâmetros corretos

> Em produção (extensão zipada e carregada como release), o endpoint muda automaticamente para
> `https://www.google-analytics.com/mp/collect` — os dados ficam disponíveis nos relatórios padrão
> do GA4 em até 24-48h (Realtime aparece em segundos).

## 6. Relatórios úteis no GA4

| O que ver | Onde |
|-----------|------|
| Usuários ativos agora | **Reports → Realtime** |
| Sessões iniciadas (últimos 7 dias) | **Reports → Events → pimb_session_start** |
| Duração média de sessão | **Reports → Events → pimb_session_stop** → parâmetro `duration_ms` |
| Mensagens mais enviadas | **Reports → Events → pimb_message_sent** → parâmetro `message_text` |
| Erros mais comuns | **Reports → Events → pimb_error** → parâmetro `error_type` |
| Usuários únicos | **Reports → User → User acquisition** (`client_id` como identificador) |

## Eventos rastreados

| Evento | Quando dispara | Parâmetros |
|--------|---------------|------------|
| `pimb_session_start` | Ao iniciar o envio automático | `msgs_per_min`, `variance_pct`, `mode`, `active_list_name` |
| `pimb_session_stop` | Ao parar (popup, shortcut ou fechar tab) | `duration_ms`, `messages_sent_count` |
| `pimb_message_sent` | Após cada mensagem enviada | `message_text` (máx 96 chars), `mode`, `message_index` |
| `pimb_error` | Em falhas do loop | `error_type` |

**Valores de `error_type`:** `dom_not_found`, `send_failed`, `slow_mode`, `max_retries_exceeded`

# Quick Task 1: UI fixes - unsaved status, single line layout, list chips - Context

**Gathered:** 2026-03-17
**Status:** Ready for planning

<domain>
## Task Boundary

Fix unsaved status trigger (only on value change, not UI interactions), layout Velocidade/Variação/Modo em linha única com larguras proporcionais ao conteúdo, e substituir o seletor de lista por chips com suporte a múltipla seleção.

</domain>

<decisions>
## Implementation Decisions

### Chips de lista
- Layout: wrap — chips quebram em múltiplas linhas conforme número de seleções crescer
- Remoção via X em cada chip

### Layout linha única
- Velocidade, Variação e Modo em linha única com larguras proporcionais ao conteúdo (cada campo ocupa o mínimo necessário)

### Trigger do unsaved
- Apenas mudança de valor dispara o status de não salvo
- Comparar estado atual com último salvo — interações de UI (expandir dropdown, selecionar item sem confirmar, etc.) não devem disparar

### Claude's Discretion
- Implementação interna do chip selector (componente novo ou inline)
- Estilo visual dos chips (consistente com design atual)

</decisions>

<specifics>
## Specific Ideas

- O trigger do unsaved deve ser baseado em deep comparison do estado atual vs estado salvo, não em eventos de input
- Chips devem permitir selecionar múltiplas listas simultaneamente

</specifics>

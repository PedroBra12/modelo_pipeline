# 01 · gasto por classe e --com-chat no coleta-agentes

**Status:** integrada (ad3aae0, 14/12)
**Bloqueada por:** nenhuma
**Pasta:** .claude/hooks
**Gatilhos previstos:** config_pipeline
**Agente:** desenvolvedor (codigo-seguranca)
**Revisão:** `revisor-seguranca`: muda o pipeline (config_pipeline).

Spec, item 1. O campo `gasto` (as 4 partes somadas por toda a transcrição, cada `message.id` uma vez) e a opção `--com-chat <transcricao.jsonl>`, que soma o chat principal separado por modelo (a transcrição do chat não tem `agentId`). Referência: `/Users/pedrolucas/orca/crm-texas/.claude/hooks/coleta-agentes.mjs` e o teste dele. Atualize `docs/pipeline/sessoes/MODELO.md` (o `gasto` em cada agente e o do chat) e o `AGENTS.md` da pasta. Aceite: os testes novos da spec, verdes.

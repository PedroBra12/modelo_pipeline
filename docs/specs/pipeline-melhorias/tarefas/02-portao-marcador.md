# 02 · marcador de corte e tempo esgotado no portão

**Status:** integrada (aa22289, 14/12)
**Bloqueada por:** 01 (mesma pasta)
**Pasta:** .claude/hooks
**Gatilhos previstos:** config_pipeline
**Agente:** desenvolvedor (codigo-seguranca)
**Revisão:** `revisor-seguranca`: muda o pipeline.

Spec, item 6. No `portao.mjs`, a saída cortada às 60 últimas linhas ganha a linha "(… N linhas anteriores cortadas; rode `npm run <portão>` para ver tudo)", e o `ETIMEDOUT` do `spawnSync` (170 s) ganha "tempo esgotado, não falha de teste". O bloqueio, o verde e o `rapido` não mudam. Teste em `portao.test.mjs`.

# 05 · CLAUDE.md só com o que vale hoje

**Status:** integrada (e422e9f, 14/12)
**Bloqueada por:** nenhuma
**Pasta:** raiz e docs
**Gatilhos previstos:** config_pipeline (CLAUDE.md)
**Agente:** desenvolvedor (codigo-seguranca)
**Revisão:** `revisor-seguranca`: o `CLAUDE.md` é do pipeline.

Spec, item 2. Mova o que é histórico do `CLAUDE.md` (a seção "Estado" e o que mais for histórico) sem mudar o texto para `docs/estado.md`, deixando uma linha de ponteiro; confira com `rg` que nenhum teste nem script depende das frases movidas (o `desenvolvedor.md` copia as regras entre `regras:inicio` e `regras:fim`, que não se mexem). Onde a skill `pipeline` (`fase.md` e o fechamento) manda gravar histórico no `CLAUDE.md`, mande para `docs/estado.md`. Relate `wc -c` antes (9.994) e depois.

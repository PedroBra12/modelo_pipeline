# 03 · -c liberado para git que só lê

**Status:** integrada (cbe3e38, 14/12)
**Bloqueada por:** 02 (mesma pasta)
**Pasta:** .claude/hooks
**Gatilhos previstos:** config_pipeline
**Agente:** desenvolvedor (codigo-seguranca)
**Revisão:** `revisor-seguranca`: afrouxa uma guarda.

Spec, item 6. A `guarda-git` aceita `git -c <chave>=<valor> ...` só quando o subcomando é `log`, `show`, `diff`, `blame` ou `cat-file`; qualquer outro (o `push`, o `commit`, o `config`) com `-c` segue negado, e as outras regras da guarda (remoto, token, push) seguem valendo. Testes dos dois lados em `guarda-git.test.mjs`.

# 04 · saída curta dos testes do pipeline

**Status:** integrada (eb34bac, 14/12)
**Bloqueada por:** 03 (mesma pasta)
**Pasta:** .claude/hooks
**Gatilhos previstos:** config_pipeline
**Agente:** desenvolvedor (codigo-seguranca)
**Revisão:** `revisor-seguranca`: muda o `pre-commit`; `ponytail-review`: lógica nova que vale enxugar.

Spec, item 3. `.claude/hooks/reporter-curto.mjs` (porte em JS de `/Users/pedrolucas/orca/crm-texas/scripts/reporter-curto.ts` e `saida-curta.ts`, com o teste `saida-curta.test.ts` de referência) e o `pre-commit` usando-o, com o `spec` num arquivo em `os.tmpdir()` e o caminho na 1ª linha; `--completo` (ou a variável `PIPELINE_TESTES_COMPLETO=1` no hook) volta à saída inteira sem arquivo. Não muda o código de saída nem as travas do `pre-commit`. Os 5 casos da spec com teste. Meça e relate as linhas na tela antes (1.454) e depois.

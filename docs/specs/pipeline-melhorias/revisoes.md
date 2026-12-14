# Revisões: pipeline-melhorias

Plano (D12). Esforço `medio`: sem `revisor-arquitetura` (D7).

| Checkpoint | Tarefas | Revisores previstos |
|---|---|---|
| 1 | 01 a 05 | `revisor-seguranca` (01 a 05, `config_pipeline`); `ponytail-review` (04) |
| final | 06, 07 e o aceite | `revisor-seguranca` (06); `qa` completo sobre o aceite da spec |

## Registro

- **14/12, checkpoint 1 e final juntos (tarefas 01 a 07 integradas, `196bd23..9e2fa1f`):** `escolhe-revisores.mjs 196bd23 HEAD` (esforço `medio`) pede o `revisor-seguranca` (gatilhos `config_pipeline`, `rede_rota` em `portao.mjs:48`, `lgpd_regras` no `CLAUDE.md`, e mais 20 motivos), o `qa` como condicional e dispensa o `revisor-arquitetura` (esforço `medio`). **Não rodaram:** com o chat principal em `medium` por escolha do usuário, a `guarda-agentes` nega toda delegação (D3); o `ponytail-review` da tarefa 04 também ficou de fora. **Pendente antes de marcar o PR pronto:** voltar o chat a `opus xhigh` e rodar o `revisor-seguranca` (o `-c` de leitura da `guarda-git` primeiro) e o `ponytail-review` do `reporter-curto.mjs`/`testes-pipeline.mjs`. Portões: `node .claude/hooks/testes-pipeline.mjs` → `tests 1403, pass 1403, fail 0` (o pre-commit de cada commit também passou).

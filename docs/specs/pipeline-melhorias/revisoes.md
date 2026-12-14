# Revisões: pipeline-melhorias

Plano (D12). Esforço `medio`: sem `revisor-arquitetura` (D7).

| Checkpoint | Tarefas | Revisores previstos |
|---|---|---|
| 1 | 01 a 05 | `revisor-seguranca` (01 a 05, `config_pipeline`); `ponytail-review` (04) |
| final | 06, 07 e o aceite | `revisor-seguranca` (06); `qa` completo sobre o aceite da spec |

## Registro

- **14/12, checkpoint 1 e final juntos (tarefas 01 a 07 integradas, `196bd23..9e2fa1f`):** `escolhe-revisores.mjs 196bd23 HEAD` (esforço `medio`) pede o `revisor-seguranca` (gatilhos `config_pipeline`, `rede_rota` em `portao.mjs:48`, `lgpd_regras` no `CLAUDE.md`, e mais 20 motivos), o `qa` como condicional e dispensa o `revisor-arquitetura` (esforço `medio`). **Não rodaram:** com o chat principal em `medium` por escolha do usuário, a `guarda-agentes` nega toda delegação (D3); o `ponytail-review` da tarefa 04 também ficou de fora. **Pendente antes de marcar o PR pronto:** voltar o chat a `opus xhigh` e rodar o `revisor-seguranca` (o `-c` de leitura da `guarda-git` primeiro) e o `ponytail-review` do `reporter-curto.mjs`/`testes-pipeline.mjs`. Portões: `node .claude/hooks/testes-pipeline.mjs` → `tests 1403, pass 1403, fail 0` (o pre-commit de cada commit também passou).
- **14/12, a rodada (chat em `opus xhigh`):** `revisor-seguranca` (`opus xhigh`) e `ponytail-review` (`sonnet high`, só a tarefa 04) sobre `196bd23..cd4b0a8`. Achados:
  - **alto** (`revisor-seguranca`, reproduzido): `git -c core.hooksPath=/dev/null --shallow-file log commit -m x` (e `--attr-source` com valor separado) passava; regressão da tarefa 03 (a guarda de 196bd23 negava). O mesmo buraco deixava `git --shallow-file status push origin pr/x` sem a confirmação do push, já antes da D13. Corrigido: as duas na `GIT_OPCOES_COM_VALOR`, e com `-c` só `--no-pager`, `-P` e `--attr-source=` ao lado; testes nos dois arquivos da guarda.
  - **baixo** (`revisor-seguranca`): `-c core.fsmonitor` sem `=` passava (liga o daemon). Corrigido no `C_DE_LEITURA`.
  - **should** (`ponytail-review`): o pre-commit remontava em shell o que o `testes-pipeline.mjs` faz; a recusa apontava só o `.log` (com o reporter quebrado, a causa ficava só no `-stderr.log`). Corrigidos: o hook chama o script, e a falha termina com a linha dos dois arquivos (prova com o reporter quebrado: saída 7 e o `SyntaxError` no stderr).
  - **nice** (`ponytail-review`): código só de teste (o `completo` do `reportersDoTeste`, o `export` do `ehDoArquivo`), tirado; o nome previsível em `/tmp` numa máquina compartilhada, só no relatório.
  - O `qa` (condicional) não rodou: a mudança é do pipeline, coberta pelos testes dele; o motivo vai para o relatório.
- **14/12, conferência do item alto** (`revisor-seguranca`, agente novo, pacote pequeno): fechado para o literal. Achou mais dois: a expansão do shell no valor ao lado do `-c` (`-c color.ui=$X`, `--attr-source=$X`) ainda deslocava o subcomando; e, de antes da D13, o nome partido por aspa vazia ou barra (`core.hook''sPath`, `--no-ver''ify`, `pu''sh` sem confirmação) escapava dos testes de nome. Corrigidos com teste vermelho antes (`juntarPalavra`, `EXPANDE`, `git $SUB` negado); o limite léxico que fica está na D13 (5) e no `AGENTS.md`.
- **14/12, 2ª conferência** (`revisor-seguranca`, agente novo): item 1 fechado; achou a **regressão** da 2ª correção (a `juntarPalavra` nas comparações de igualdade fazia `git config core.hooksPath '.claude/hooks/git\'` passar como o do projeto, desligando os hooks) e mais formas de partir o nome (`$''`, `${Z}`, `$(true)`, a crase do PowerShell). **3ª correção, atacando a premissa** (a guarda não reconstrói o shell): a palavra transformada nega no subcomando, numa opção ou no valor do `-c` (`palavraTransforma`); a junção só nega mais; a exceção por igualdade compara o texto cru. Testes: os 14 casos do revisor no bloqueia e 7 comandos de uso comum no libera. **Teto:** a próxima seria a 4ª rodada; achado novo na conferência desta vai ao usuário, não a outro remendo.

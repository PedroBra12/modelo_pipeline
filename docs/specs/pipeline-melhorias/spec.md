# Spec: melhorias de custo do pipeline (14/12)

## Problema
Numa sessão grande (um plano de ~10 tarefas, no crm-texas), os agentes Sonnet que escrevem código ficaram com 52% do custo, os revisores Opus com 24% e o chat principal com ~24%. Nos agentes de código (mais de 250 chamadas de ferramenta cada), a leitura do cache foi ~48% do custo, a escrita no cache ~27% e a saída ~25%. O que mais pesa é o contexto relido a cada passo, não o esforço. Hoje, no modelo:
- o `coleta-agentes.mjs` soma só o último `usage` (o contexto final), não o gasto, e não lê o chat principal;
- o `pre-commit` joga na tela do agente a saída inteira dos testes do pipeline: 1.454 linhas para 1.368 testes;
- o `CLAUDE.md`, que todo agente relê, guarda o estado do projeto junto com as regras;
- a skill não diz o que fazer com subagente rodando quando a sessão fecha;
- o `portao.mjs` corta a saída sem avisar, e a `guarda-git` nega `git -c ... log/show`, que só leem (a auditoria de harness de 14/12).

## Solução
1. **Gasto por classe de cobrança:** o `coleta-agentes.mjs` ganha o campo `gasto` por agente (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`, cada mensagem uma vez pelo `message.id`) e a opção `--com-chat <transcricao.jsonl>`, que soma a transcrição do chat principal separada por modelo. O `tokens` de hoje fica (o `ajusta-pipeline` o lê). O `MODELO.md` da autoanálise passa a gravar o `gasto`, para todo ajuste ter o antes e o depois.
2. **`CLAUDE.md` só com o que vale hoje:** a seção "Estado" vira uma linha de ponteiro para `docs/estado.md`, que guarda o histórico (o que entrou em cada fase e PR, o que ficou para depois). Onde o pipeline mandava gravar histórico no `CLAUDE.md` (o fechamento de fase), passa a mandar para o `docs/estado.md`.
3. **Saída curta dos testes do pipeline:** um reporter próprio do `node --test` (`.claude/hooks/reporter-curto.mjs`, com o `spec` indo para um arquivo em `os.tmpdir()`). Na tela: o caminho do arquivo na 1ª linha, o que falhou (causa e 1º quadro da pilha do repositório) e os totais. `--completo` volta ao jeito de hoje, sem arquivo. O `pre-commit` passa a usá-lo. Logs com mais de um dia são apagados.
4. **Pausa da sessão:** na skill `pipeline`, seção 6, antes de fechar a sessão o orquestrador grava no livro cada agente rodando, com o branch e o pacote; a retomada parte desse registro e avisa o agente de que o branch já existe. Só documento.
5. **Protocolos de medição (sem rodar):** na skill `pipeline`: o A/B do esforço dos revisores Opus 5.5 (`high` contra `medium`, no próximo checkpoint com `revisor-seguranca`, mesmo pacote e mesmo diff, vale o `high`, compara achados e `gasto`); retomar agente acima de 100 mil tokens contra agente novo; teto de subagentes em paralelo. Cada um diz o custo estimado e espera o "sim" do usuário.
6. **Consertos da auditoria:** o `portao.mjs` diz quantas linhas cortou e quando o portão estourou o tempo; a `guarda-git` libera `-c` só para `log`, `show`, `diff`, `blame` e `cat-file` (o `push` com `-c` continua negado).

## Decisões
- Sem decisão nova: cada mudança de regra entra como emenda datada de 14/12 na decisão dela em `docs/decisoes.md` (D2 e D6 para o gasto e a pausa, D5 para a saída curta, a da guarda-git para o `-c`).
- O reporter é `.mjs`, não `.ts`: o modelo não tem TypeScript nem `package.json`.
- O código de saída, a fila e as travas do `pre-commit` não mudam.

## Testes (costuras)
- `coleta-agentes.test.mjs`: o `gasto` com a mensagem repetida em várias linhas; o `--com-chat` com dois modelos.
- `reporter-curto.test.mjs` (novo): o arquivo de teste que quebra inteiro mostra a causa; os filhos cancelados pelo pai (`cancelledByParent`, `parentAlreadyFinished`, `subtestsFailed`) não aparecem; o erro solto fora de um teste mostra a causa; sem o stderr do Node, uma linha aponta o arquivo de log; logs de mais de um dia saem.
- `portao.test.mjs`: o marcador de corte e o rótulo do tempo esgotado.
- `guarda-git.test.mjs`: `git -c x=y log` passa; `git -c core.hooksPath=/dev/null push` segue negado.

## Fora
- Baixar o esforço do Sonnet que escreve código de risco: recusado pelo usuário em 14/12.
- Rodar qualquer medição (varredura de esforço, teto de paralelos, retomar contra novo): só o protocolo, até o "sim" com o custo.
- Os itens do projeto (`verificar-app`, fixture da web, `local:subir`): moram no repositório do e-commerce, não neste modelo.

## Pastas
- `.claude/hooks` (`.claude/hooks/AGENTS.md`): tarefas 01 a 04.
- Raiz, `docs/` e `.claude/skills/pipeline` (`AGENTS.md` da raiz): tarefas 05 e 06.

## Aceite
- `node --test .claude/hooks/*.test.mjs` verde.
- `node .claude/hooks/coleta-agentes.mjs <pasta> --json` traz `gasto` por agente; com `--com-chat <jsonl>`, o gasto do chat por modelo.
- Um commit que toca `.claude/` mostra no stderr do `pre-commit` menos de 10 linhas quando tudo passa (hoje 1.454), com o caminho da saída inteira; `--completo` devolve as 1.454.
- `wc -c CLAUDE.md` menor que 9.994, com `docs/estado.md` criado e o ponteiro no lugar.
- A skill `pipeline` tem o passo de pausa e os três protocolos; `docs/decisoes.md` tem as emendas datadas.

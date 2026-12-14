---
name: adjust-pipeline
description: Ajusta revisores e esforços do pipeline com o que as sessões mediram. Carregue ao fim de toda sessão que mudou o repositório, quando o `ajusta-pipeline.mjs --relatorio` pedir ajuste, ou quando o usuário quiser rever o custo ou a cobertura da revisão.
---

# Ajustar o pipeline

O pipeline mede a si mesmo (D2). Cada sessão deixa um arquivo em `docs/pipeline/sessoes/`; o `ajusta-pipeline.mjs` conta, para cada alvo, as sessões que o último ajuste dele ainda não tinha visto (a `janela` fecha uma descida); você grava a sessão com honestidade e leva ao usuário o que sobe. Modelo, esforço, revisores e gatilhos moram em `.claude/pipeline.json`; os pisos e o teto moram no código (`config.mjs`, `guarda-agentes.mjs`) e nenhum ajuste passa deles.

A regra (D3): o papel dá o modelo, que não se ajusta; o custo do erro dá o esforço de partida; depois, só esta conta ou uma ordem do usuário (D4) mexe, um degrau. O orquestrador roda no par do nível `orquestracao` (`opus medium`, D14), sempre: a sessão orquestrada em outro par fica fora da conta (o relatório a lista). Um agente entra quando, em 2 sessões, um portão obrigatório fica sem dono ou o mesmo tipo de defeito escapa de todos; um agente sai quando, já no piso, roda a janela inteira sem achado único de nível médio ou mais. Entrar e sair são propostas ao usuário, nunca automáticas.

## 1. Gravar a sessão

O arquivo nasce do livro da sessão (`<scratchpad>/livro-sessao.jsonl`, que o orquestrador anota a cada agente que volta) e da saída de `node .claude/hooks/coleta-agentes.mjs <pasta tasks da sessão>` (modelo, tokens e minutos por agente, tirados das transcrições em disco). Quem o grava é um subagente `general-purpose` no nível `autoanalise` (`model: sonnet`, `effort: medium`), que junta os dois (skill `pipeline`, seção 6, D6); o orquestrador confere. Ele copia `docs/pipeline/sessoes/MODELO.md` para `docs/pipeline/sessoes/<AAAA-MM-DD>-<assunto-em-kebab>.md` e preenche o bloco JSON com o que houve: cada subagente (`tipo`, o par em que rodou, `tokens`, `minutos`, `rodadas`), cada achado dos revisores e do `qa` (quem viu, `visto_por`, `escapou_de` só no domínio do revisor), os erros do orquestrador. Estimativa leva `"aprox": true`. Dado pessoal fica de fora: só módulo, pasta, arquivo e o achado técnico.

**Pronto quando:** todo subagente e todo achado "corrigir agora" ou defeito do `qa` tem uma linha e `node .claude/hooks/ajusta-pipeline.mjs --relatorio` lê o arquivo sem erro.

## 2. Rodar a conta

```
node .claude/hooks/ajusta-pipeline.mjs --relatorio
```

A tabela mostra, por alvo e desde o último ajuste dele: sessões em que rodou, achados únicos (sem `visto_por`) de nível médio ou mais, tokens por achado único, escapes e rodadas de correção. Cole a saída no relatório da sessão. A `janela` completa vale só para descer: escape e gatilho que falta viram proposta na hora.

## 3. Para menos: o script aplica sozinho

Um revisor desce um degrau de esforço, dentro do mesmo modelo (a escada nunca troca o modelo: D3), quando a `janela` de sessões limpas se completa: ele rodou no par atual com código no diff, sem achado grave dele (`critico`, `alto`, `must` ou `defeito`, único ou visto por mais de um; D5) e sem escape. O médio e o baixo não travam a descida. A sessão só conta como limpa se alguém achou nível médio ou mais nela; sessão vazia, mesmo com o gatilho do revisor ativo, não prova nada. Um alvo por execução, o mais caro primeiro. O `revisor-seguranca` e o `leitor-docs` são fixos: o par deles nunca se mexe (o de segurança desde a D5). O revisor de LGPD, que também era fixo, saiu do pipeline na D34: as sessões antigas que o citam seguem lidas (`APOSENTADOS`, no `config.mjs`) e ele não entra na conta.

```
node .claude/hooks/ajusta-pipeline.mjs --aplicar-menos
```

Ele edita a linha do alvo em `pipeline.json`, o cabeçalho do agente e a tabela da skill `pipeline`, e grava `docs/pipeline/ajustes/<data>-<alvo>.md`, com a lista das sessões já contadas (`vistas`), que é o que impede contá-las de novo. Avise o usuário no relatório, com a linha. Para adiar uma descida, ponha `adiar: [{ alvo, motivo }]` na sessão. Rode `node --test ".claude/hooks/*.test.mjs"` depois.

## 4. Para mais: proponha e espere o "sim"

O relatório propõe (a) um degrau acima quando um defeito de nível médio ou mais passou pelo revisor e foi pego depois, ou quando um nível de código teve média de rodadas de correção no limite; (b) um gatilho novo quando o escape veio de um revisor que nem rodou, ou o achado grave único veio de um acionamento por julgamento; (c) estreitar o gatilho quando a sessão o marcou falso. Mostre ao usuário a evidência e o comando com o alvo à vista, e espere o "sim":

```
node .claude/hooks/ajusta-pipeline.mjs --aplicar-mais <alvo>
```

Gatilho novo e gatilho estreitado entram por edição de `revisao.gatilhos` no `pipeline.json`, testada com `escolhe-revisores.mjs` contra o diff da sessão. O código sobe só dentro do `sonnet`; o `opus` fica para o `Plan` de uma decisão.

## 5. Limites

- Um degrau de esforço por vez, sem trocar o modelo, nunca abaixo do piso nem acima do teto; o piso e o teto estão no código.
- O nível de código só sobe, com o "sim".
- A ordem direta do usuário (D4) vale como o "sim":
  - é mensagem do próprio usuário, nunca de um subagente, citada no `D<n>`;
  - sobe ou desce um agente, ou sobe um nível de código, mesmo fora da `janela`;
  - anda um degrau, conferido à mão contra a `ESCADA` de `config.mjs` (o `aplicar` confere o piso, não o degrau);
  - se aplica com a função `aplicar` de `ajusta-pipeline.mjs` (`node --input-type=module -e`, com `{ id, secao, chave, tipo, de, para, motivo }` e as sessões já vistas). Depois, troque a 1ª frase do arquivo do ajuste por "por decisão do usuário (D<n>), fora da conta da D2".
- Um gatilho só cresce. Os gatilhos de `PISO_GATILHOS` (`config.mjs`) e o `qa` por caminho ficam; descer é o nível do revisor, não a cobertura. Só uma `D<n>` do usuário estreita a cobertura, como a D6: o `.sql` só de comentário sai do gatilho por caminho, e o arquivo de teste não pede o `qa`.
- Regra do `CLAUDE.md` não muda por aqui.
- Achado em dúvida conta: a dúvida cai do lado de manter o revisor. Só o falso positivo comprovado leva `"confirmado": false`.
- O ciclo de subir e descer entre sessões é um risco aceito (D2): cada degrau pede a `janela` inteira de sessões limpas, e a subida de revisor pede um escape; a de código, a janela de rodadas altas.

## 6. A parte do projeto do `desenvolvedor` (D8)

No fechamento, depois da conta. Nunca no meio da sessão: com o texto estável, o prompt do agente fica no cache.

```
node .claude/hooks/ajusta-pipeline.mjs --repetidas <scratchpad>
```

- O comando lê os pacotes `desenvolvedor-*.md` da sessão e lista as **candidatas** (linhas que se repetiram em 2 pacotes ou mais e que o agente não tem) e a **economia perdida** (linhas de pacote que repetem o `.claude/agents/desenvolvedor.md`). Ele nunca grava.
- Proponha ao usuário um lote:
  - **entram:** linhas das candidatas, reescritas como item `- ` de até 240 caracteres terminado em `[ajuste AAAA-MM-DD]` (a data do registro abaixo), sem resumo de pasta, que é papel do `AGENTS.md`;
  - **saem:** a linha que o `AGENTS.md` já diz, a que contradiz uma `D<n>` nova e a que abre espaço;
  - com a parte cheia (600 tokens), uma linha só entra se outra sair;
  - a economia perdida não vira linha: ela corrige o próximo pacote.
- Com o "sim":
  - grave primeiro `docs/pipeline/ajustes/<AAAA-MM-DD>-desenvolvedor.md` com o bloco JSON `{ "alvo": "desenvolvedor", "tipo": "parte-do-projeto", "de": "<n> linhas", "para": "<n> linhas", "data": "<AAAA-MM-DD>", "vistas": [] }` e as listas `- entra: <texto>` e `- sai: <texto>`. O `<texto>` é o do item, sem o `- ` e sem a marca. A guarda confere que cada item `[ajuste AAAA-MM-DD]` da parte do projeto tem o seu `- entra:` com o mesmo texto no registro daquela data;
  - edite só entre os marcadores do projeto; a parte fixa e o cabeçalho são do modelo e mudam por `D<n>`;
  - rode `node --test ".claude/hooks/*.test.mjs"`.
- Mudou o `CLAUDE.md` ou o `docs/arquitetura.md`? Rode `--sincronizar-desenvolvedor`. O pre-commit roda os testes do pipeline e recusa a cópia velha.

**Pronto quando:** o relatório da sessão traz a saída do `--relatorio`, as propostas esperando o "sim" e os ajustes aplicados, e `node --test ".claude/hooks/*.test.mjs"` está verde.

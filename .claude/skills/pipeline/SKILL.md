---
name: pipeline
description: Pipeline de desenvolvimento deste projeto. Carregue primeiro, antes de `ponytail`, `diagnosing-bugs` ou `codebase-design`, em toda tarefa que muda o repositório (código, banco, contrato, tela, `AGENTS.md`, `docs/arquitetura.md` ou regra do `CLAUDE.md`), numa decisão de arquitetura ou numa fase do plano.
---

# Pipeline

Todo trabalho que muda o repositório passa pelas mesmas portas, nesta ordem: **classificar → playbook → portões → revisão e QA → commit → relatório**. O `CLAUDE.md` vale acima desta skill, e esta skill vale acima das de terceiros (`.claude/skills/ORIGEM.md`): onde divergirem, siga o playbook.

## 1. Classificar

Leia o pedido e o `AGENTS.md` das pastas que ele toca (e os das pastas acima). Escolha um caminho:

| A tarefa | Caminho |
|---|---|
| pede uma **decisão**: módulo ou pasta nova, mudança no contrato público de outra pasta (API, evento, tipo exportado), dependência nova, tabela que outra pasta vai ler, provedor ou integração nova, mudança numa regra do `CLAUDE.md` ou do `docs/arquitetura.md`, ou qualquer escolha difícil de reverter | [`decisao.md`](decisao.md), **antes** de qualquer outro |
| comportamento novo | [`feature.md`](feature.md) |
| algo quebrado, errado ou lento | [`bug.md`](bug.md) |
| mudar a forma sem mudar o comportamento | [`refactor.md`](refactor.md) |
| um **plano**: a fase do `docs/plano.md`, ou o pedido que não cabe numa tarefa só (mais de uma pasta, ou mais do que um `desenvolvedor` fecha num contexto) | [`plano.md`](plano.md) (spec, tarefas e checkpoints de revisão, D12); a fase segue também [`fase.md`](fase.md) |
| mudança trivial (uma ou duas linhas óbvias, sem lógica nova) | só as seções 3 a 5 abaixo |
| só uma pergunta | responda; sem portão |

Defina também o **esforço do pipeline (D7)** e grave-o em `.claude/estado/esforco` (`mkdir -p .claude/estado && printf '%s\n' <esforco> > .claude/estado/esforco`; atalhos: `/rapido`, `/medio` e `/alto` em `.claude/commands/`):
- `medio` (**padrão** quando o usuário não pede outro): roda os portões, o `qa` e os revisores acionados pelos gatilhos, **sem** `revisor-arquitetura` na revisão do código (D12; desde a D34 não há revisor de LGPD: o `revisor-seguranca` cobre os gatilhos `dado_pessoal`, `lgpd_ignora` e `lgpd_regras` e o aviso do `confere-lgpd` nas linhas novas; `revisor-seguranca`, `ponytail-review` no `grande`, `revisor-tela` no layout novo e `qa` continuam).
- `rapido` (mudança pontual em parte não essencial, quando o usuário pede "rápido" ou `/rapido`): escreve o código e roda só os portões mecânicos da seção 3 (`portaoRapido`, `confere-lgpd`, `confere-docs`) mais o `escolhe-revisores.mjs` para conferir que nenhum gatilho de risco foi tocado; **sem revisores, sem `qa` e sem autoanálise da sessão**.
- `alto` (mudança crítica de arquitetura/banco/LGPD, fase inteira, ou quando o usuário pede "alto" ou `/alto`): roda todos os revisores acionados (`revisor-arquitetura` inclusive, sem revisor de LGPD, D34), o `qa` e a autoanálise.
- **Guardrails mecânicos (D7):** (1) a `guarda-agentes.mjs` exige `.claude/estado/esforco` antes de delegar (sem ele só o `leitor-docs` passa) e bloqueia (`deny`) qualquer chamada de agente fora do esforço gravado; (2) a `guarda-git.mjs` e o `confere-lgpd.mjs` pedem confirmação do usuário (`ask`) ao gravar `rapido` em `.claude/estado/esforco`; (3) o `escolhe-revisores.mjs` lê `.claude/estado/esforco` (ou `--esforco`) e, no `rapido`, recusa com erro 2 se o diff acionar gatilho de risco (`banco`, `permissao`, `dado_pessoal`, `config_pipeline`, `lgpd_ignora`, `lgpd_regras`, `confere-lgpd`); (4) o `portao.mjs` libera no verde sem cobrar revisão quando o esforço é `rapido`.

**Pronto quando:** a 1ª linha da resposta diz o caminho e o esforço (`Pipeline: feature · esforço: medio`), `.claude/estado/esforco` está gravado e a lista de tarefas tem os passos do playbook, copiados.

## 2. Regras de todo caminho

- **Escopo:** só a pasta da tarefa. Fora dela, a mudança se relata ao orquestrador, não se edita.
- **Estilo:** a menor mudança completa (skill `ponytail`). As camadas que a arquitetura pede (contrato, provedor, ponto de extensão) são deliberadas e ficam.
- **Perguntas:** na dúvida sobre onde uma regra ou decisão (`D<n>`) está em `docs/` ou nos `AGENTS.md`, só o chat principal (o `orquestrador`) aciona o subagente `leitor-docs`, que apenas lê e aponta os arquivos e linhas onde focar; o agente de worktree não o aciona e relata a dúvida ao orquestrador. Fato no código se busca com `Explore` (nível leve da seção 7); só a decisão vai para o usuário.
- **Pacote de contexto por agente (D4):** antes de lançar um subagente (código, revisor ou `qa`), o orquestrador grava no scratchpad um pacote só para ele: a decisão e o contrato já fechados, os fatos com a fonte, os arquivos e as LINHAS por onde começar e o que mudar. O pedido aponta o pacote.
  - **Fato** é comando mais saída, ou `arquivo:linha`. A saída que a seção 4 manda passar (a do `confere-lgpd` ao `revisor-seguranca`, a dos portões ao `qa`) vai inteira, ou pelo caminho do arquivo que a guarda. O que o código faz entra como ponteiro, nunca como fato conferido.
  - **Sem dado pessoal nem segredo**, como na autoanálise: nem nome, código de cliente, celular, e-mail, CPF ou cidade. O scratchpad fica fora do repositório, e os hooks não o conferem.
  - **Teto de 50 mil tokens (D5):** o pedido e os arquivos fora do repositório que ele cita por caminho absoluto (o pacote) somam no máximo 50 mil tokens, estimados pelo tamanho ÷ 3; a `guarda-agentes` nega acima disso. Passou, resuma para a função daquele agente: o que ele precisa para executar, não tudo o que você sabe. A retomada por `SendMessage`, que a guarda não vê, segue o mesmo teto.
  - **Agente de código (D8):** é o `desenvolvedor`, sempre em worktree. O pacote dele se chama `desenvolvedor-<assunto>.md` (o `--repetidas` o acha pelo nome) e não repete o que o `.claude/agents/desenvolvedor.md` já diz (regras, portões, commit, relatório). Ele lê só o que o pacote aponta e diz no relatório o que leu a mais.
  - **1º preenchimento do `desenvolvedor` (D8).** Num projeto que adotou o modelo (o `CLAUDE.md` já sem `# <Nome do projeto>`), a `guarda-agentes` nega o `desenvolvedor` com a parte do projeto vazia. Antes da 1ª chamada:
    - rode `node .claude/hooks/ajusta-pipeline.mjs --sincronizar-desenvolvedor`, que gera o bloco das regras do domínio (sem ele, a guarda também nega);
    - acrescente entre os marcadores do projeto os comandos de "Como rodar" e a linguagem e os testes do `docs/arquitetura.md`, um item `- ` por linha, copiado igual à fonte e terminado em `[CLAUDE.md]` ou `[docs/arquitetura.md]`;
    - nada de resumo de pasta, que é do `AGENTS.md`; até 600 tokens.
    O preenchimento sai sem perguntar e vai no relatório. Depois, a parte do projeto só muda no fechamento (skill `adjust-pipeline`, seção 6).
  - **Revisor e `qa`:** o piso é o diff inteiro da rodada (`<base> <head>`, ou o delta). O pacote diz por onde começar, não o limite, e o que lerem a mais vai no relatório. Com o diff acima do teto, o pacote leva o mapa (arquivos, linhas e o que mudou em cada trecho) e cita os pedaços do diff gravados no scratchpad, que ele abre sozinho (D5). Ao fechar a revisão, apague os pedaços, como as capturas do `revisor-tela`. Ele leva fatos e ponteiros, nunca a conclusão do orquestrador nem juízo sobre o que está em revisão (o revisor que recebe a hipótese tende a confirmá-la).
  - **Retomar (D6).** Retome com `SendMessage` só o agente com menos de ~100 mil tokens de contexto (o `subagent_tokens` que ele devolveu), só com o chat no par da orquestração (D3) e o par do agente ainda igual ao do `pipeline.json`. Acima disso, ou fora do par, lance agente novo com o mapa e o item dele. A `guarda-agentes` não vê o `SendMessage`: o teto vale por disciplina.
  - A autoanálise marca `"pacote": true` no agente que recebeu pacote, e o agente retomado ganha linha própria, para medir o efeito.
- **Pedido ao agente de código (D4):** quando a mudança mexe no estado de um item (da lista, da tela, da folha), o pedido lista todas as transições dele antes do código: de onde vem, para onde vai, o que o recarrega e quem mais o muda. Cada transição esquecida custava uma rodada inteira.
- **Regras do `CLAUDE.md`** valem em todo passo. O commit e o push seguem a seção 5.

## 3. Portões

"Pronto" quer dizer todos verdes, com a saída real no relatório. Os comandos de cada portão estão no `CLAUDE.md`, seção "Como rodar".

1. **Rápido:** o portão rápido (tipos, lint, formato, testes sem serviço externo; o script `portaoRapido` de `.claude/pipeline.json`). O hook de fim de turno roda sozinho quando há código alterado.
2. **Completo:** a suíte inteira, quando a mudança tocou banco, rota, permissão ou mais de uma pasta.
3. **Prova:** a coisa de verdade rodou (`principle-prove-it-works`): o teste ficou vermelho antes e verde depois (no refactor, verde antes e depois), a rota respondeu, o comando devolveu o que devia.
4. **Documentação:** em cada pasta tocada, cada campo do `AGENTS.md` confere com o código (skill `writing-for-agents`); decisão nova tem a linha `D<n>` em `docs/decisoes.md`; termo novo está em `docs/glossario.md`.
5. **Tela:** tela nova ou mudada foi feita com a skill `frontend-design`, dentro do `PRODUCT.md`. Quem a vê rodando na tela estreita (320 px) e na larga é o `revisor-tela`, na seção 4 (D3), quando o layout muda (D5).
6. **LGPD:** `node .claude/hooks/confere-lgpd.mjs <pastas da tarefa>` sem achado crítico nem alto. Os avisos (médio) e as supressões vão para o relatório e para o `revisor-lgpd`. O hook do Edit não vê o que o shell escreve; isso só é pego no commit.

Enquanto o projeto não tiver os comandos dos portões 1 e 2, eles não existem: diga isso no relatório, sem fingir verde.

## 4. Revisão e QA

Depois dos portões, o chat principal (o `orquestrador`; o subagente só abre o neto `leitor`, D11, nunca um revisor) roda sempre o script, que lê `.claude/estado/esforco` (ou `--esforco rapido|medio|alto`, padrão `medio`, D7) e dá o **mínimo obrigatório** (no esforço `rapido`, o script confere que nenhum gatilho de risco foi tocado — se foi, sai com erro 2 obrigando a subir para `medio` ou `alto` — e imprime zero obrigatórios; a `guarda-agentes` nega revisores e `qa`):

```
node .claude/hooks/escolhe-revisores.mjs <base> <head> [--esforco rapido|medio|alto]
node .claude/hooks/escolhe-revisores.mjs --trabalho      # antes do commit: o HEAD contra a árvore, com o que ainda não foi commitado (o qa e o revisor-tela só depois dele)
```

`<base>` é a `main` ou o commit de onde o branch saiu, e `<head>` o commit da tarefa (a comparação parte do merge-base). O script aplica a seção `revisao` de `.claude/pipeline.json` ao diff e imprime os revisores com modelo, esforço e o motivo (gatilho, arquivo e linha):
- `grande`: `revisor-arquitetura` e `ponytail-review`, só na mudança grande (D5): o diff aciona o gatilho `banco`, toca mais de uma rota de `app/` (ou `src/app/`, `apps/<nome>/app/`: o 1º segmento depois dos grupos `(…)`; em `api/`, os dois primeiros) ou cria pasta de trabalho (um `AGENTS.md` novo);
- gatilhos por caminho ou por linha do diff, inclusive linha removida onde removê-la enfraquece uma proteção: `permissao`, `dado_pessoal`, `banco`, `config_pipeline`, `rede_rota`, `lgpd_ignora`, `lgpd_regras` e `tela` (este só com layout novo, D5: arquivo de tela criado ou apagado, declaração de layout no CSS, ou elemento, `className` ou `style` no JSX/TSX);
- `revisor-lgpd`, também quando o `confere-lgpd` acha um aviso nas linhas novas do diff (campo sensível, telemetria de fora);
- `qa`, obrigatório quando o diff toca um caminho de `comportamento_caminhos` (no modelo, `apps/`, `packages/` e `src/`, menos arquivos de teste em `comportamento_ignorar`, D6). `--sem-comportamento "<motivo>"` o tira (CSS, texto, renome) e o motivo vai para o relatório; `--comportamento` o exige em qualquer outro código.

Lance numa mensagem só, em paralelo, todos os que o script imprime. O orquestrador pode somar um revisor por julgamento e põe o motivo no relatório; o que o script lista, nunca tira. O que o script não lista foi decidido pelo `pipeline.json`, e mudar isso é a skill `adjust-pipeline`.

Como lançar cada nome:
- `ponytail-review`: subagente `general-purpose`, no nível `revisao-ponytail` (seção 7): "aplique a skill `ponytail-review` a <arquivos>; relate em português, não edite";
- `revisor-arquitetura` e `revisor-seguranca`: subagentes fixos de `.claude/agents/`;
- `revisor-lgpd`: subagente fixo. Ele não roda comando: passe a ele os arquivos tocados e a saída do `confere-lgpd` do portão 6;
- `qa`: subagente fixo. Passe a ele o objetivo, o critério de aceite, as pastas tocadas, os comandos de "Como rodar", a saída dos portões (ele não os repete), o worktree, o commit a testar (o `<head>` do script), o **modo** e o **prazo** (D4):
  - **completo**, na rodada de revisão (a única, D6): um `qa`, com prazo de 20 min, também na mudança grande (D5). Só no caminho `fase` (`fase.md`, passo 5) são três `qa` numa mensagem só, um por **fatia** do plano de teste, cada um com prazo de 15 min: (1) caminho feliz e regressão ao redor; (2) bordas e entrada inválida; (3) permissão, isolamento, repetição e ordem;
  - **curto**, na correção (D6): só os casos corrigidos e os vizinhos deles, com prazo de 10 min. Quem o lança escolhe, pela regra da seção 2 (menos de ~100 mil tokens), entre retomar o `qa` que achou o item e abrir outro; o item de um revisor entra na lista do `qa` curto. A mensagem diz o commit novo, o modo, o prazo e o delta;
  - cada `qa` sobe o simulador e o app numa cópia própria do commit, como o `revisor-tela`. Por isso o `qa` e o `revisor-tela` só rodam sobre commit, nunca sobre o `--trabalho`;
  - o veredito `incompleto` do `qa` ou do `revisor-tela` (prazo vencido com caso de fora, ou caso de permissão ou isolamento em `Suspeitas`) não é aprovado. Relance o que faltou no modo curto, ou leve a falta ao usuário;
- `revisor-tela`: subagente fixo, dono do portão 5. Passe a ele as telas tocadas (arquivos e rotas), o papel e a conta de exemplo de quem as usa, o worktree, o commit a testar e o prazo de 15 min; ele roda uma vez, na rodada de revisão. Na correção só volta se achou o item, e então só nas telas e nos estados do delta (D6). Ele sobe o simulador e o app em portas próprias, numa cópia própria do commit, e grava as capturas numa pasta temporária, que você apaga depois de ler o relatório. O script só o imprime com layout novo (D5); no falso positivo (o elemento mudou, o layout não), `--sem-tela "<motivo>"` o dispensa, e o motivo vai para o relatório.

**Triagem:**
- **corrigir agora:** o "Must fix" do `ponytail-review`, todo achado de bug, risco ou regra não negociável dos revisores, e todo defeito do `qa` (cada um vira teste antes da correção). Depois, siga a correção abaixo, mesmo que o `qa` curto aprove: a correção de um achado já criou defeito novo mais de uma vez;
- **corrigir se couber no escopo:** o "Should fix" e o resto do que é desta pasta; o que não couber, o "Nice to have" e as `Suspeitas` do `qa` vão para o relatório;
- **achado que aparece pela 2ª vez:** vira lint, teste ou script (`principle-encode-lessons-in-structure`), não mais uma linha de texto.

**No caminho `plano` (D12) vale o `plano.md`, não o que segue:** nada de revisão por tarefa; a revisão roda em checkpoints (5 tarefas integradas ou mais, ou o final), e em cada um só os revisores que o plano de revisão, feito na quebra em tarefas, previu para aquele bloco. O `escolhe-revisores.mjs` confere a previsão: gatilho de risco não previsto roda sempre; o resto (`grande`, `tela`, o `qa` do meio) segue o plano, com a dispensa e o motivo em `docs/specs/<assunto>/revisoes.md`. É a única exceção ao "nunca tira" acima.

**Uma rodada de revisão, e a correção (D6):**
- **A rodada.** Com os portões verdes e o commit feito, o script roda uma vez, sobre o branch inteiro (`escolhe-revisores.mjs <base> <head>`), e o conjunto que ele imprime sai numa mensagem só, com o `qa` completo quando o script o imprime (obrigatório, ou condicional que você aceita). É a única vez que o conjunto roda.
- **Correção.** Ela entra em commit, e então:
  - os portões rodam de novo;
  - o `qa` roda no modo curto, sobre os casos corrigidos e os vizinhos deles;
  - o revisor que achou um item de risco (bug, permissão, dado pessoal, regra que não se negocia) confere só aquele item, num agente novo com um pacote pequeno: o item, o delta e o ponteiro da regra. Se ele tem menos de ~100 mil tokens de contexto, a seção 2 deixa retomá-lo com `SendMessage`;
  - o item de texto ou de documentação não volta a revisor: o orquestrador o confere;
  - **LGPD na correção (D6, D34):** se o `confere-lgpd` do delta mostra supressão nova, ou se o `escolhe-revisores.mjs <commit anterior> <head>` imprime o `revisor-seguranca` (gatilho `dado_pessoal`, `lgpd_ignora` ou `confere-lgpd`), o `revisor-seguranca` confere só esse ponto, num agente novo com um pacote pequeno.

  O delta não reabre o conjunto: o `escolhe-revisores` roda sobre ele só para o item da LGPD acima. A rede da correção são os portões, o `qa` curto e quem achou o item. **Risco aceito (D6):** a correção pode criar defeito que só um revisor de fora do item veria; a rede final é o PR, que o usuário revisa antes do merge.
- **Fechar.** A correção sem defeito novo nos portões e no `qa` curto fecha, e o resto vai para o relatório. Defeito novo abre outra correção, que conta no teto.
- **Teto.** Antes de abrir a 4ª rodada de correção, pare. Escreva a premissa que os defeitos têm em comum e teste-a (`principle-attack-the-premise`), ou leve-a ao usuário. Não mande outro remendo.
- **O que se repetiu vira estrutura (D6).** O que a sessão fez duas vezes sai do texto e entra no hook: a `guarda-agentes` nega o subagente com `isolation: worktree` sem `git switch -c` no pedido ou no pacote (o worktree nasce da `main`); a mudança só de comentário num `.sql` não aciona gatilho por caminho nem o `grande` (os gatilhos de conteúdo seguem lendo as linhas dela), e o `.md` e o arquivo de teste não tornam o `qa` obrigatório; o `confere-main` deixa passar o `pack-refs`.

**Pronto quando:** todo achado de "corrigir agora" foi corrigido, com os portões verdes de novo, o `qa` completo da rodada (quando o script o pediu) e o `qa` curto da correção aprovados, o item de risco conferido por quem o achou, e os demais estão no relatório. O `incompleto` não conta: vale o resto relançado no modo curto e aprovado, ou a falta aceita pelo usuário numa mensagem dele, antes do commit final.

## 5. Commit

Com os portões verdes, a revisão feita e o `qa` aprovado, num branch `pr/<assunto-em-kebab>`, nunca na `main` (o pre-commit recusa):
- `git add` só dos arquivos da tarefa;
- o commit que toca `.claude/` roda os testes do pipeline no `pre-commit` (uns 2 min): no Bash, passe `timeout: 600000` ao `git commit`;
- mensagem em português: `<pasta>: <o que mudou>` na 1ª linha; no corpo, o porquê; para cada pasta cujo código mudou sem o `AGENTS.md` mudar, releia o arquivo e, se ele ainda diz o que a pasta é, ponha a linha `Docs-conferidos: <pasta>/AGENTS.md` (arquivo de `gerado/` que o `AGENTS.md` da pasta cita não conta como código); por último, a linha de coautoria que o Claude Code pedir;
- o hook `pre-commit` do git (`confere-lgpd`) recusa o commit com dado pessoal exposto: corrija o arquivo, ou suprima com o motivo, que o `revisor-seguranca` confere (D34);
- o hook `commit-msg` do git (`confere-docs`) recusa o commit quando a documentação não bate com o código: corrija o `AGENTS.md`, nunca só a mensagem. `--no-verify` não existe aqui (a guarda nega);
- num worktree, o subagente commita no branch dele (depois dos portões da seção 3) e devolve o hash e os arquivos ao `orquestrador`, que roda a seção 4;
- **push e PR:** só o orquestrador (o agente `.claude/agents/orquestrador.md`, que roda como agente do chat principal), e cada um com a confirmação do usuário: mostre o comando antes, e a guarda pede a confirmação de novo.
  - No 1º push do branch (`git push -u origin pr/<assunto>`), abra o PR em rascunho (`gh pr create --draft --base main`).
  - Com os portões verdes no branch e a revisão feita, traga a `main` (`git merge main`), suba e marque pronto (`gh pr ready`). A descrição diz o que muda de comportamento, como se conferiu e, até existir CI, a saída dos portões.
  - O merge é do usuário, nunca de quem abriu (a guarda nega o `gh pr merge`). Depois dele: `git switch main` e `git pull --ff-only`.
  - Nunca forçar nem apagar branch remoto (o `pre-push` e a guarda negam), e o branch que subiu só anda para a frente: commit novo ou merge, nunca `--amend` nem rebase. O agente de worktree não faz push (a guarda nega de dentro de `.claude/worktrees/`).

**Pronto quando:** o commit existe (`git log -1`) no branch da tarefa, o `git status` das pastas dela está limpo e o branch está no `origin`, com o PR aberto.

## 6. Relatório e autoanálise

O relatório, curto, em português:
- o que mudou (arquivos);
- os portões, com a saída;
- o que a revisão e o `qa` acharam, e o que ficou;
- as decisões registradas;
- os riscos que o usuário precisa saber (inclusive as linhas finais do `ponytail`);
- o commit (hash e 1ª linha).

**Autoanálise (D2, D6, D7), ao fim de toda sessão que mudou o repositório nos esforços `medio` e `alto` (dispensada no `rapido`).** Ela sobrevive ao compact porque o estado fica fora do contexto:
- **O livro da sessão.** A cada agente que volta, o orquestrador anota uma linha em `<scratchpad>/livro-sessao.jsonl`, na hora, antes de seguir. A linha leva `agentId`, `papel` (`codigo`, `revisor`, `qa`, `consulta` ou `integracao`), `tipo`, `agente` (o `subagent_type`), `modelo`, `esforco`, `modulo`, `modo` (`completo` ou `curto`), `pacote`, `retomado` e `achados` (`severidade`, `resumo` e `visto_por`). Sem dado pessoal, como o arquivo da sessão. O usuário faz compact quando o contexto passa de ~50%: o livro é o que guarda o estado.
- **O arquivo da sessão.** No fim, um subagente `general-purpose` no nível `autoanalise` da seção 7 (ele só junta números e não julga), lê o livro e roda `node .claude/hooks/coleta-agentes.mjs <pasta tasks da sessão> [--desde <ISO>] [--json]`, que tira das transcrições em disco, por `agentId`, o modelo, os tokens (o contexto final), o `gasto` por classe de cobrança (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` e `output_tokens`, cada mensagem uma vez), os minutos, o número de pedidos (mais de um é retomado), o contexto medido do 1º pedido (`contexto1`) e o pacote estimado (`pacote1`, D8). Ele grava `docs/pipeline/sessoes/<AAAA-MM-DD>-<assunto>.md` no formato de `docs/pipeline/sessoes/MODELO.md`: um bloco JSON fixo (agentes com modelo, esforço, tokens, minutos e rodadas; achados com revisor, severidade, se foi só ele que viu, se foi confirmado e quem deveria ter visto e não viu; erros do orquestrador) e um texto curto com as lições. O que for estimado leva `"aprox": true`. Os erros do orquestrador e as lições ele não inventa: vêm do livro e do orquestrador. O gasto do chat principal entra com `--com-chat <transcrição da sessão>.jsonl` (separado por modelo, no campo `sessao.chat`, 14/12): todo ajuste da D2 leva o antes e o depois desse gasto, não só o contexto final.
- **A conta.** O orquestrador confere o arquivo, roda `node .claude/hooks/ajusta-pipeline.mjs --relatorio`, cola a saída no relatório e, se ela pedir ajuste, segue a skill `adjust-pipeline`. A sessão entra no commit da tarefa ou num commit `docs:` à parte.

**Pausa: não fechar a sessão com subagente rodando (14/12).** Quando o Claude Code fecha, o subagente para, e a retomada refaz do zero o contexto que estava em cache. Antes de fechar (o usuário pediu para parar, ou o contexto vai acabar):
1. Espere o agente que está perto do fim; o que não vai terminar, deixe parar.
2. Para cada agente que ainda roda, grave uma linha no livro da sessão: `{"pausa": true, "agentId", "agente", "modelo", "esforco", "branch", "worktree", "pacote" (o caminho no scratchpad), "ultimo_commit" (o `git log -1 --format=%h` do branch), "falta" (o que o pacote pedia e ainda não está no branch)}`. Sem dado pessoal, como o resto do livro.
3. Diga ao usuário quantos agentes ficaram parados, em que branch, e que a retomada parte do livro.

**A retomada** lê as linhas `pausa` do livro, antes de qualquer outra coisa. Para cada uma, confere o branch (`git log -1` no worktree) e lança um agente novo (o parado não volta: o cache dele se perdeu, e a regra dos ~100 mil tokens da seção 2 vale para quem ainda está vivo) com o mesmo pacote e um aviso no pedido: "o branch `<branch>` já existe, no commit `<ultimo_commit>`; não rode `git switch -c`, continue dele; falta: <falta>". A linha nova do livro leva `"retomado": true` e o `agentId` do parado, para a autoanálise medir o custo da pausa.

**Medir antes de mexer (14/12):** os protocolos de medida (o esforço dos revisores, retomar agente grande contra abrir um novo, o teto de subagentes em paralelo) estão em [`medicoes.md`](medicoes.md). Nenhum roda sem o "sim" do usuário com o custo estimado dito antes.

## 7. Agentes: modelo e esforço

**A regra do par (D3):** o papel dá o modelo, que não se ajusta: julgar lendo é `opus`, escrever ou rodar é `sonnet`, só apontar é `haiku`. O custo do erro dá o esforço de partida, do mais alto ao mais baixo: quem orquestra e o revisor cujo erro vaza dado entre donos ou abre a guarda; quem revisa ou testa e o código que toca um gatilho de risco (`permissao`, `dado_pessoal`, `banco`, `config_pipeline`, `rede_rota`); o resto do código; o trivial. Depois, só a conta da D2 ou uma ordem do usuário (D4) mexe, um degrau de esforço, sem trocar o modelo. O par vigente de cada um é o da tabela abaixo.

O orquestrador roda no par do nível `orquestracao` da tabela abaixo (D3, D11): a `guarda-agentes` nega delegar com o chat principal em outro par.

**Nenhum subagente comum herda o modelo do chat principal** (que roda no nível `orquestracao`). A fonte de modelo e esforço é `.claude/pipeline.json` (seções `familias`, `escada`, `comum`, `neto`, `agentes` e `niveis`; D2, D11), que só o `papeis.mjs` lê: os cabeçalhos de `.claude/agents/`, o `model`, o `effortLevel` e o `env` do `.claude/settings.json` (a versão de cada família) e a tabela abaixo são gerados dali (`node .claude/hooks/sincroniza-pares.mjs`; o `--conferir` e um teste acusam a divergência). Mudar o modelo ou o esforço de alguém é mudar o `pipeline.json`, pela skill `adjust-pipeline`. Fora dos agentes fixos, toda chamada passa `model` e `effort` (`low`, `medium` ou `high`), o padrão é o `sonnet`, e o `opus` só entra nas propostas `Plan` de uma decisão de arquitetura (`effort: high`), com o motivo no `description` e a confirmação do usuário. `haiku` fora do `leitor-docs` e do neto `leitor` não se usa. O `desenvolvedor` (D8) traz o modelo e as ferramentas no cabeçalho, que a `guarda-agentes` compara byte a byte, e recebe na chamada o `effort` do nível de código (`leve`, `medio` ou `codigo-seguranca`), obrigatório. Ele só roda com `isolation: "worktree"`, e com worktree só ele passa. Na dúvida entre dois níveis de `sonnet`, use o mais alto. Os pisos, os tetos, a escada e a versão de cada família também moram no `pipeline.json` (D11): a entrada sem `piso` e `teto` é fixa, o ajuste nunca passa do piso nem do teto da entrada, e o código só guarda a estrutura (família `opus`/`sonnet`/`haiku`, `piso ≤ par ≤ teto` no mesmo modelo, o neto só lendo). A `guarda-agentes` pede a confirmação do usuário quando o `pipeline.json` da árvore difere do da `main`, e subagente não edita `.claude/` fora do próprio worktree.

<!-- tabela-agentes:inicio (gerada por sincroniza-pares.mjs; não edite) -->
| Quem | Tarefa | `model` | `effort` |
|---|---|---|---|
| nível `leve` | renomear, buscar (`Explore`), conferir um fato ou um arquivo, mudança trivial (no `desenvolvedor`), `ponytail-debt` | `sonnet` | `low` |
| nível `medio` | código no `desenvolvedor`: feature, bug ou refactor dentro de uma pasta | `sonnet` | `medium` |
| nível `codigo-seguranca` | código no `desenvolvedor` que toca um gatilho de risco (`permissao`, `dado_pessoal`, `banco`, `config_pipeline`, `rede_rota`) e a integração de fase | `sonnet` | `high` |
| nível `revisao-ponytail` | `ponytail-review` e `ponytail-audit` (em `general-purpose`) | `sonnet` | `high` |
| nível `autoanalise` | juntar o livro da sessão (`livro-sessao.jsonl`, no scratchpad) com os números do `coleta-agentes.mjs` e gravar o arquivo da sessão | `sonnet` | `medium` |
| nível `orquestracao` | `orquestrador` (`.claude/agents/orquestrador.md`), só como agente do chat principal | `opus` | `medium` |
| nível `forte` | as propostas `Plan` de uma decisão de arquitetura (`decisao.md`) | `opus` | `medium` |
| agente `revisor-seguranca` (`.claude/agents/`) | revisão de risco: banco, permissão, dado pessoal, rede, segredo, isolamento entre donos de dado | `opus` | `medium` |
| agente `revisor-arquitetura` (`.claude/agents/`) | revisão de arquitetura: fronteiras entre pastas, contrato, AGENTS.md, decisão registrada | `opus` | `medium` |
| agente `qa` (`.claude/agents/`) | rodar a coisa de verdade e tentar quebrar | `sonnet` | `high` |
| agente `revisor-tela` (`.claude/agents/`) | ver a tela tocada rodando a 320 px e a 1280 px no ambiente local, com o detector da `impeccable` (pelo lançador preso) e o `DESIGN.md`, contra o PRODUCT.md (portão 5) | `sonnet` | `high` |
| agente `designer-ui` (`.claude/agents/`) | escrever a tela de `apps/web` (o `.tsx` de `app/` e de `componentes/` e o `estilos.css`): vê a tela rodando no ambiente local, critica com a skill `impeccable` dentro do PRODUCT.md e do DESIGN.md e se confere a 320 px e a 1280 px (D35) | `sonnet` | `high` |
| agente `leitor-docs` (`.claude/agents/`) | ler `docs/` e os `AGENTS.md` e apontar os arquivos e linhas onde focar | `haiku` | `low` |
| agente `leitor` (`.claude/agents/`) | neto (D11): só um subagente o chama; acha no repositório onde um fato está e aponta arquivo e linha | `haiku` | `low` |
<!-- tabela-agentes:fim -->

- Fork (`subagent_type: "fork"`) herda o modelo e o esforço de quem o lança, então não se usa.
- O chat principal é o `orquestrador` no par do nível `orquestracao` (D3, D11): o `.claude/settings.json`, gerado do `pipeline.json`, abre toda sessão como esse agente (`agent`), com o `model` (vence o modelo do `settings.json` do usuário) e o `effortLevel` desse nível. O usuário ainda pode trocar com `/model` ou `/effort`, e aí a `guarda-agentes` nega delegar até ele voltar ao par. A `guarda-agentes` também nega o `orquestrador` como subagente.
- **O neto (D11):** um subagente pode abrir só o agente do `neto` do `pipeline.json` (o `leitor`, que só lê; o par dele está na tabela acima), sem worktree, para achar onde um fato está; o neto não abre outro (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` 2 no `env`), e a chamada dele passa pelo teto de 50 mil tokens e pelo esforço gravado. O chat principal usa o `leitor-docs` ou o `Explore`, não o neto.

## Mapa das skills

| Momento | Skill ou subagente |
|---|---|
| entender um pedido vago | ler `.claude/skills/in-your-own-words/SKILL.md` e `.claude/skills/sharpen/SKILL.md` |
| quebrar um plano (D12) | ler `.claude/skills/to-spec/SKILL.md` (a spec) e `.claude/skills/to-tickets/SKILL.md` (as tarefas e o plano de revisão), pelo `plano.md` |
| decisão em aberto | `grilling`, `codebase-design`, `domain-modeling`; ler `.claude/skills/to-questionnaire/SKILL.md` quando quem decide é outra pessoa |
| desenhar tipos e dados | `principle-foundational-thinking`, `principle-model-the-domain`, `principle-type-system-discipline`, `typescript-best-practices`, `principle-boundary-discipline` |
| desenhar tela | o subagente `designer-ui` (D35), que escreve a tela de `apps/web` com a skill `impeccable` (só pelo lançador preso `.claude/hooks/impeccable.mjs`), dentro do `PRODUCT.md` e do `DESIGN.md`; o subagente `revisor-tela` a vê rodando; os dois leem, por caminho e como lentes, as quatro skills da D37: `pick-ui-library`, `break-ui`, `mobile-native` e `emil-design-eng` |
| escrever | o subagente `desenvolvedor` (D8), `ponytail`, ler `.claude/skills/tdd/SKILL.md`, `principle-test-behavior-not-implementation`, `principle-make-operations-idempotent`, `principle-build-the-lever` |
| consertar | `diagnosing-bugs`, `principle-fix-root-causes`, `principle-attack-the-premise` |
| reorganizar | `principle-subtract-before-you-add`, `principle-migrate-callers-then-delete-legacy-apis`, `principle-minimize-reader-load`, `principle-sequence-verifiable-units`, `principle-outcome-oriented-execution` |
| conferir | `principle-prove-it-works`, `principle-explain-the-number` (antes de confiar num número medido), o subagente `qa` |
| revisar | `ponytail-review`, `revisor-arquitetura`, `revisor-seguranca`, `revisor-tela` |
| fechar uma fase | `ponytail-audit`, `ponytail-debt`, `principle-encode-lessons-in-structure` |
| escrever para agentes | `writing-for-agents`; ler `.claude/skills/unslop/SKILL.md` |

As skills citadas por caminho só o usuário dispara (`/nome`): o agente lê o arquivo e segue.

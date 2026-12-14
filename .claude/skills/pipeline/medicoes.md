# Medições do pipeline (14/12)

Três perguntas de custo que só se respondem gastando tokens. Cada uma tem um protocolo escrito e **não roda** sem o "sim" do usuário, dado depois de ouvir o custo estimado. A régua é o `gasto` do `coleta-agentes.mjs` (as quatro classes de cobrança, cada mensagem uma vez) e, para o chat principal, o `--com-chat`. Fica de fora: baixar o esforço do `sonnet` que escreve código de risco (`codigo-seguranca`, de `high` para `medium`), que o usuário recusou em 14/12.

**Como estimar o custo antes de pedir o "sim":** pegue o `gasto` de um agente do mesmo papel numa sessão recente (`docs/pipeline/sessoes/`) e multiplique cada classe pelo preço do modelo (o `claude-api` tem a tabela): `input` pelo preço de entrada, `cache_creation` por 1,25 × esse preço, `cache_read` pelo preço de leitura do cache e `output` pelo preço de saída. Diga o número ao usuário, com a sessão de onde veio.

**Onde fica o resultado:** num arquivo `docs/pipeline/ajustes/<AAAA-MM-DD>-medicao-<assunto>.md`, com o protocolo seguido, a tabela do `gasto` e a conclusão. Uma troca que a medição justifica é uma proposta "para mais" ou "para menos" da skill `adjust-pipeline`, com o "sim" do usuário quando ela pede.

## 1. O esforço dos revisores `opus`: `high` contra `medium`

**Decidido sem medir (14/12, D14):** o usuário pôs todo `opus` em `medium`. O protocolo fica para o caminho inverso: medir se o `high` acha o que o `medium` perde, antes de subir algum revisor.

Os revisores são cerca de 24% do custo de uma sessão grande. Pelo guia de migração, o Opus 5.5 em `medium` supera o Opus 5 em `high` em código.

- **Quando:** no próximo checkpoint (`plano.md`) ou rodada de revisão com o `revisor-seguranca`.
- **Como:** o `revisor-seguranca` roda como sempre, no esforço do `pipeline.json`. Na mesma mensagem, o braço `medium`: um `general-purpose` com `model: "opus"` e `effort: "medium"`, com o mesmo pacote e o mesmo diff (`<base> <head>`) e o pedido "leia `.claude/agents/revisor-seguranca.md` e siga-o como se fosse ele; só leia e relate". O fixo com outro `effort` a `guarda-agentes` nega (`guarda-agentes.mjs:136`); o `opus` comum ela deixa passar com a confirmação do usuário, que é o "sim" desta medição.
- **Vale o resultado do esforço vigente.** O achado que só o `medium` viu entra na triagem como qualquer outro.
- **Comparar:** quantos achados cada um deu, a severidade de cada um, quais o `medium` perdeu (e se algum era bug, risco ou regra que não se negocia), e o `gasto` de cada um.
- **A troca só entra** se o `medium` achou todos os itens importantes do vigente, e com o "sim" do usuário. Uma rodada não basta para tirar o `revisor-arquitetura` do mesmo degrau: cada revisor tem a sua medição.

## 2. Retomar agente acima de 100 mil tokens contra abrir um agente novo

A seção 2 do `SKILL.md` manda abrir agente novo acima de ~100 mil tokens de contexto. O número nunca foi medido.

- **Quando:** na próxima correção (seção 4) em que o agente que achou o item, ou o `desenvolvedor` da tarefa, esteja entre 100 e 200 mil tokens.
- **Como:** dois braços, no mesmo item e no mesmo commit de partida. (a) Retomar com `SendMessage` o agente grande, com o item e o delta. (b) Um agente novo do mesmo par, com o pacote pequeno da correção (o item, o delta e o ponteiro da regra). O braço (b) roda num worktree próprio, para não pisar no (a).
- **Vale o braço (b)** (a regra de hoje); o (a) só mede.
- **Comparar:** o `gasto` de cada braço (o do retomado é só o dos pedidos novos: `--desde` no `coleta-agentes.mjs`), os minutos, se cada um resolveu o item e se criou defeito novo nos portões.
- **A troca do teto** (subir os 100 mil, ou trocar por outra regra) só entra com três ou mais medições na mesma direção, e com o "sim" do usuário.

## 3. O teto de subagentes em paralelo

Hoje não há teto escrito: o orquestrador lança em paralelo tudo o que é independente. Muitos em paralelo pesam no chat principal (cada relatório volta ao contexto dele) e na máquina (cada `qa` e `revisor-tela` sobe o app).

- **Quando:** no próximo plano com cinco tarefas ou mais sem dependência entre si.
- **Como:** dois lotes de tarefas parecidas (mesmo nível, mesmo tamanho estimado na quebra): um lançado de uma vez, o outro em grupos de dois ou três.
- **Comparar:** o `gasto` do chat principal no trecho de cada lote (`--com-chat` com `--desde`), o `gasto` somado dos agentes, os minutos até o último voltar, e os conflitos na integração (merge que pediu correção).
- **O teto** só entra como regra, no `SKILL.md` ou na `guarda-agentes`, com a medição no arquivo e o "sim" do usuário.

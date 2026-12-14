# Spec: as formas léxicas que passam pela guarda-git (14/12)

**Estado:** aberta, sem tarefas. Em 14/12 o usuário decidiu não corrigir agora e fechar o `pr/pipeline-melhorias` sem a 4ª rodada (registro em `docs/specs/pipeline-melhorias/revisoes.md`). Esta spec guarda os casos para quando ele pedir.

## Problema
A `guarda-git` decide pelo texto do comando, e o shell transforma o texto antes de rodar. A 3ª conferência do `revisor-seguranca` achou 17 formas que passam. A sonda (`decisao` nos 17 casos, guarda de `196bd23` contra a de `84e3150`) mostrou que todas já passavam antes da D13 e que nenhuma piorou. O efeito: push sem a confirmação (o `pre-push` ainda roda), commit sem os hooks, o `core.hooksPath` trocado e o merge de PR pelo `gh`.

## Os 17 casos
```
git push'' --no-verify --force origin main
git commit -nm"fix: algo"
git commit -n'' -m x
git commit'' --no-verify -m x
git -c'' a.b=c push --no-verify --force origin main
git -C'' . push --force origin main
git config core.hooksPath /tmp/x .claude/hooks/git
git commit \-n -m x
git commit ''-n -m x
git log -1 --format=%x5bcore%x5d \--output=.git/config
git {push,--no-verify,--force} origin main
git commit $(echo --no-verify) -m x
NV=--no-verify; git commit $NV -m x
git @('push','--no-verify','--force','origin','main')
gh p''r merge 3
git config --comment -l core.hooksPath /tmp/x
git push origin ''+main \--no-verify
```

## Premissa
"Uma guarda que lê o texto decide o que o shell vai rodar." Três rodadas de correção não a sustentaram: cada conferência achou formas novas. Outro remendo por forma não fecha a classe.

## Caminhos (para decidir quando a tarefa abrir)
1. **Lista de caracteres:** nas palavras que decidem (do `git` ou `gh` até o fim das opções do subcomando), só letras, números e `._/=:@+,-`, e a aspa que envolve o valor inteiro; qualquer outra coisa pede a confirmação (`ask`). Fecha os 17 de uma vez, ao custo de perguntar mais.
2. **A rede fora do texto:** a proteção da `main` no GitHub (checagem obrigatória, sem push forçado), decisão do usuário (já citada no `.claude/hooks/AGENTS.md`).
3. **Deixar como está:** o limite léxico da D13 (5).

## Aceite (quando abrir)
- Os 17 casos no `bloqueia` do `guarda-git.test.mjs`, e os comandos de uso comum do grupo `2b` seguem no `libera`.

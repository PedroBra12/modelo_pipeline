# Sessão 2026-12-14: pipeline-melhorias

7 tarefas de custo do pipeline (D13); 1 revisão e 3 conferências do `revisor-seguranca` e 1 `ponytail-review`. O usuário decidiu não corrigir as 17 formas léxicas antigas da `guarda-git`.

O pipeline errou ao escrever o código no checkout com o chat em medium (exceção à D8), ao abrir uma regressão na 2ª correção da `guarda-git` e ao corrigir cada forma léxica sem rodar antes a sonda na guarda de antes do branch. Mudar: a sonda vem primeiro, e o chat volta a opus xhigh antes do checkpoint.

```json
{
  "sessao": {
    "data": "2026-12-14",
    "assunto": "pipeline-melhorias",
    "orquestrador": {
      "model": "opus",
      "effort": "xhigh"
    },
    "chat": {
      "opus": {
        "input_tokens": 280,
        "cache_creation_input_tokens": 913501,
        "cache_read_input_tokens": 29908768,
        "output_tokens": 177697
      }
    }
  },
  "agentes": [
    {
      "papel": "revisor",
      "tipo": "ponytail-review",
      "modelo": "sonnet",
      "esforco": "high",
      "modulo": ".claude/hooks",
      "tokens": 58740,
      "minutos": 2,
      "modo": "completo",
      "pacote": true,
      "agente": "general-purpose",
      "contexto1": 26135,
      "pacote1": 253,
      "gasto": {
        "input_tokens": 12,
        "cache_creation_input_tokens": 55858,
        "cache_read_input_tokens": 205623,
        "output_tokens": 6731
      }
    },
    {
      "papel": "revisor",
      "tipo": "revisor-seguranca",
      "modelo": "opus",
      "esforco": "xhigh",
      "modulo": ".claude/hooks",
      "tokens": 134472,
      "minutos": 7.7,
      "modo": "completo",
      "pacote": true,
      "agente": "revisor-seguranca",
      "contexto1": 16240,
      "pacote1": 1159,
      "gasto": {
        "input_tokens": 52,
        "cache_creation_input_tokens": 126295,
        "cache_read_input_tokens": 2129558,
        "output_tokens": 47426
      }
    },
    {
      "papel": "revisor",
      "tipo": "revisor-seguranca",
      "modelo": "opus",
      "esforco": "xhigh",
      "modulo": ".claude/hooks",
      "tokens": 100113,
      "minutos": 7.2,
      "modo": "curto",
      "pacote": true,
      "agente": "revisor-seguranca",
      "contexto1": 16237,
      "pacote1": 701,
      "gasto": {
        "input_tokens": 18,
        "cache_creation_input_tokens": 96915,
        "cache_read_input_tokens": 369577,
        "output_tokens": 46584
      }
    },
    {
      "papel": "revisor",
      "tipo": "revisor-seguranca",
      "modelo": "opus",
      "esforco": "xhigh",
      "modulo": ".claude/hooks",
      "tokens": 120557,
      "minutos": 8.3,
      "modo": "curto",
      "pacote": true,
      "agente": "revisor-seguranca",
      "contexto1": 16242,
      "pacote1": 585,
      "gasto": {
        "input_tokens": 24,
        "cache_creation_input_tokens": 104262,
        "cache_read_input_tokens": 749132,
        "output_tokens": 56141
      }
    },
    {
      "papel": "revisor",
      "tipo": "revisor-seguranca",
      "modelo": "opus",
      "esforco": "xhigh",
      "modulo": ".claude/hooks",
      "tokens": 122265,
      "minutos": 8.9,
      "modo": "curto",
      "pacote": true,
      "agente": "revisor-seguranca",
      "contexto1": 16231,
      "pacote1": 694,
      "gasto": {
        "input_tokens": 28,
        "cache_creation_input_tokens": 115356,
        "cache_read_input_tokens": 967222,
        "output_tokens": 61962
      }
    }
  ],
  "achados": [
    {
      "revisor": "ponytail-review",
      "modulo": ".claude/hooks",
      "severidade": "should",
      "acionado_por": "julgamento",
      "resumo": "pre-commit remonta em shell o que testes-pipeline.mjs faz (nome do arquivo duplicado, 000Z fixo)"
    },
    {
      "revisor": "ponytail-review",
      "modulo": ".claude/hooks",
      "severidade": "should",
      "acionado_por": "julgamento",
      "resumo": "recusa do pre-commit aponta só o .log; com reporter quebrado a causa está só no -stderr.log"
    },
    {
      "revisor": "ponytail-review",
      "modulo": ".claude/hooks",
      "severidade": "nice",
      "acionado_por": "julgamento",
      "resumo": "parâmetro completo de reportersDoTeste e export de ehDoArquivo só para teste"
    },
    {
      "revisor": "ponytail-review",
      "modulo": ".claude/hooks",
      "severidade": "nice",
      "acionado_por": "julgamento",
      "resumo": "nome previsível em /tmp em máquina compartilhada"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "guarda-git: opção global com valor desconhecida (--shallow-file, --attr-source separado) desloca o subcomando e deixa -c core.hooksPath chegar ao commit"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "baixo",
      "acionado_por": "gatilho",
      "resumo": "guarda-git: -c core.fsmonitor sem = passa e liga o fsmonitor"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "item conferido fechado para o literal; a expansão do shell no valor do -c de leitura ou do --attr-source= ainda desloca o subcomando"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "antigo: nome partido por aspa vazia ou barra escapa do PULA_CONFERENCIA, do --no-verify e da menciona"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "regressão da 2ª correção: juntarPalavra nas comparações de igualdade deixa core.hooksPath com barra final (pasta inexistente) passar como o do projeto"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "nome partido por $'' ainda passa (--no-ver$''ify, core.hook$''sPath)"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "expansão no valor do próprio -c (core.hook${Z}sPath) e no argumento do commit (--no-ver${Z}ify) passa"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "medio",
      "acionado_por": "gatilho",
      "resumo": "PowerShell: crase no meio do nome não é juntada"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "aspa vazia no fim da palavra (git push'' ..., commit -n'') passa; já passava em 196bd23"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "git config core.hooksPath com value-pattern (3º posicional) passa"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "barra/aspa/crase no começo da opção (\\-n, ''-n) e --output de log passam"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "alto",
      "acionado_por": "gatilho",
      "resumo": "expansão como palavra inteira ($NV, $(echo ...)) e chaves {a,b} passam"
    },
    {
      "revisor": "revisor-seguranca",
      "modulo": ".claude/hooks",
      "severidade": "medio",
      "acionado_por": "gatilho",
      "resumo": "PowerShell @(...); gh p''r merge; config --comment; push ''+main"
    }
  ],
  "gatilho_falso": [],
  "adiar": [],
  "erros_orquestrador": [
    {
      "resumo": "Escreveu o código das tarefas 01 a 07 no próprio checkout, sem o desenvolvedor nem worktree, com o chat em medium (exceção à D8, D13 (8))",
      "custo": "sem revisão no meio; o revisor-seguranca achou no checkpoint um alto de regressão da tarefa 03"
    },
    {
      "resumo": "A 2ª correção da guarda-git usou a junção nas comparações de igualdade e abriu uma regressão",
      "custo": "uma 3ª correção e uma conferência opus xhigh a mais"
    },
    {
      "resumo": "Corrigiu cada forma léxica achada sem antes rodar a sonda na guarda de antes do branch",
      "custo": "3 conferências opus xhigh; a sonda mostrou depois que as 17 formas da 3ª já passavam em 196bd23"
    }
  ],
  "licoes": [
    "Achado léxico numa guarda: rodar a sonda na versão de antes do branch primeiro; o que já passava vai para tarefa à parte, não para outra rodada.",
    "Saída dos testes do pipeline no pre-commit: de 1454 linhas para 2 no verde (de 1368 para 1422 testes).",
    "CLAUDE.md de 9994 para 9987 bytes: o modelo não tinha histórico para mover; o ganho fica nos projetos que o usam.",
    "Conferência curta com agente novo e pacote pequeno: 100.113 a 122.265 tokens de contexto final (as 3 linhas curto do revisor-seguranca), contra 134.472 da revisão completa.",
    "Com o chat em medium, a guarda-agentes nega toda delegação: voltar a opus xhigh antes do checkpoint."
  ]
}
```

// O reporter curto do `node --test` (a saída que o agente lê, 14/12): só o que falhou (o nome, o erro, o arquivo e a linha e o 1º quadro
// da pilha que é do repositório) e os totais da rodada. A saída inteira (uma linha por teste) vai para um arquivo, pelo reporter `spec`
// ao lado dele (`testes-pipeline.mjs`). Carregado por `node --test --test-reporter=./.claude/hooks/reporter-curto.mjs`: o Node o
// importa e chama o export padrão com os eventos. Porte do `scripts/reporter-curto.ts` do crm-texas.

const campo = (v, nome) => (typeof v === 'object' && v !== null && nome in v ? Reflect.get(v, nome) : undefined);
const texto = (v) => (typeof v === 'string' ? v : undefined);
const numero = (v) => (typeof v === 'number' ? v : 0);

/** O erro de um teste: o do `cause` (o que a asserção disse, com o diff) quando o Node o embrulhou; senão a mensagem dele. */
function erroDe(erro) {
  const causa = campo(erro, 'cause');
  const origem = causa === undefined ? erro : causa;
  const mensagem = texto(campo(origem, 'message'));
  if (mensagem !== undefined) return mensagem.trimEnd();
  return typeof origem === 'string' ? origem : 'sem mensagem de erro';
}

/** O 1º quadro da pilha que é do repositório (nem `node:` nem `node_modules`): onde a asserção falhou. */
function quadroDoRepositorio(erro) {
  const causa = campo(erro, 'cause');
  const pilha = texto(campo(causa === undefined ? erro : causa, 'stack'));
  if (pilha === undefined) return undefined;
  const raiz = `${process.cwd()}/`;
  for (const l of pilha.split('\n')) {
    const caminho = /\s+at .*?\(?((?:file:\/\/)?\/[^()\s]+:\d+:\d+)\)?$/.exec(l)?.[1];
    if (caminho !== undefined && !caminho.includes('node:') && !caminho.includes('node_modules')) return caminho.replace('file://', '').replace(raiz, '');
  }
  return undefined;
}

/** A falha é do arquivo inteiro (quebrou ao subir ou saiu sem fechar): o texto dele vem no stderr, não no erro. */
export function ehDoArquivo(data) {
  const nome = texto(campo(data, 'name'));
  return (nome !== undefined && nome === texto(campo(data, 'file'))) || texto(campo(campo(campo(data, 'details'), 'error'), 'message')) === 'test failed';
}

/** O filho que o pai cancelou ou que nem começou porque o pai acabou, e o pai que só falhou por causa de um filho, não contam: quem mostra a causa é o outro. */
const SEM_CAUSA_PROPRIA = new Set(['subtestsFailed', 'cancelledByParent', 'parentAlreadyFinished']);

/** Um teste que falhou: o nome, o arquivo e a linha, o 1º quadro do repositório e o erro por inteiro; `stderr` é o que o arquivo escreveu, se a falha é dele. */
export function falhaDe(data, stderr = '') {
  const erro = campo(campo(data, 'details'), 'error');
  if (SEM_CAUSA_PROPRIA.has(texto(campo(erro, 'failureType')) ?? '')) return undefined;
  const nome = texto(campo(data, 'name')) ?? '(sem nome)';
  const arquivo = texto(campo(data, 'file'));
  const linha = campo(data, 'line');
  const quadro = quadroDoRepositorio(erro);
  const onde = arquivo === undefined ? '' : ` (${arquivo}${typeof linha === 'number' ? `:${linha}` : ''})`;
  const em = quadro === undefined ? '' : ` em ${quadro}`;
  const corpo = (ehDoArquivo(data) && stderr.trim() !== '' ? `${erroDe(erro)}\n${stderr.trimEnd()}` : erroDe(erro))
    .split('\n').map((l) => `    ${l}`).join('\n');
  return `✗ ${nome}${onde}${em}\n${corpo}`;
}

/** A linha de totais da rodada (o evento `test:summary` de fora, o que não é de um arquivo só). */
export function totaisDe(data) {
  const c = campo(data, 'counts');
  return [
    `tests ${numero(campo(c, 'tests'))}`, `pass ${numero(campo(c, 'passed'))}`, `fail ${numero(campo(c, 'failed'))}`,
    `skipped ${numero(campo(c, 'skipped'))}`, `cancelled ${numero(campo(c, 'cancelled'))}`, `duração ${(numero(campo(data, 'duration_ms')) / 1000).toFixed(1)} s`,
  ].join(', ');
}

export default async function* reporterCurto(fonte) {
  // o stderr de cada arquivo (o que um arquivo que quebra inteiro escreve); a falha dele espera o fim para o stderr já ter chegado
  const stderrDe = new Map();
  const doArquivo = [];
  function* soltar() {
    for (const d of doArquivo.splice(0)) {
      const guardado = stderrDe.get(texto(campo(d, 'file')) ?? '') ?? '';
      const falha = falhaDe(d, guardado);
      if (falha === undefined) continue;
      // o Node não manda `test:stderr` de um erro solto fora de qualquer teste: a causa só está nos arquivos da saída inteira
      yield guardado.trim() === '' ? `${falha}\n    (a causa não veio pelo Node: está na saída inteira, nos arquivos da 1ª linha "saída inteira:")\n` : `${falha}\n`;
    }
  }
  for await (const e of fonte) {
    if (e.type === 'test:stderr') {
      const arquivo = texto(campo(e.data, 'file'));
      if (arquivo !== undefined) stderrDe.set(arquivo, `${stderrDe.get(arquivo) ?? ''}${texto(campo(e.data, 'message')) ?? ''}`);
    } else if (e.type === 'test:fail') {
      if (ehDoArquivo(e.data)) doArquivo.push(e.data);
      else {
        const falha = falhaDe(e.data);
        if (falha !== undefined) yield `${falha}\n`;
      }
    } else if (e.type === 'test:summary' && campo(e.data, 'file') === undefined) {
      yield* soltar();
      yield `${totaisDe(e.data)}\n`;
    }
  }
  yield* soltar();
}

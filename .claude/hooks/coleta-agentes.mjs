// Não é hook: só leitura, sem rede. A autoanálise (D44, D63) tira os números dos subagentes do disco, não da memória do
// orquestrador, que se perde no compact. Lê a pasta `tasks/` da sessão (ex.: /private/tmp/claude-501/<projeto>/<sessão>/tasks/):
// cada subagente tem um `<agentId>.output` em JSONL. Só vale como transcrição de agente o arquivo cuja 1ª linha JSON tem
// `agentId`: os `b*.output` são saídas de Bash (texto, ou JSON sem `agentId`) e se pulam.
//   node .claude/hooks/coleta-agentes.mjs <pasta> [--desde <ISO>] [--json]
// Por agente: agentId, modelo, tokens (a soma das 4 partes do ÚLTIMO `usage`, o `subagent_tokens` da notificação), minutos
// (último `timestamp` − primeiro, 1 casa), início, fim, pedidos (as mensagens `user` que não são resultado de ferramenta nem a que o Claude Code injeta, a de texto que começa por `<system-reminder>`; mais
// de uma quer dizer que o agente foi retomado) e a 1ª linha do 1º pedido (100 caracteres). Mais, em campos separados (D8.9):
// `gasto` (as 4 partes do `usage` somadas por toda a transcrição, cada mensagem uma vez pelo `message.id`: o custo por classe de
// cobrança, 14/12), `contexto1` (medido: input + cache_creation + cache_read do 1º `usage`, sem o output; é o prompt de sistema, as ferramentas, o
// `CLAUDE.md` quando entra e o pedido) e `pacote1` (estimado: os tokens dos arquivos de fora do repositório que o 1º pedido cita
// por caminho absoluto, com a conta da guarda: tamanho ÷ CARACTERES_POR_TOKEN). No fim, o total de agentes e de tokens e o gasto somado.
// `--com-chat <transcricao.jsonl>` soma também a transcrição do chat principal (a de ~/.claude/projects/<projeto>/<sessão>.jsonl), separada
// por modelo: o texto ganha uma linha por modelo e o `--json` vira `{ agentes, chat }`.
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARACTERES_POR_TOKEN, caminhosCitados, tamanhoDoArquivo } from './guarda-agentes.mjs';

const PARTES = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'];
const CONTEXTO = PARTES.filter((p) => p !== 'output_tokens');
const CORTE = 100;

/** Os tokens estimados dos arquivos de fora do repositório que o pedido cita (a conta da guarda, sem repetir o mesmo arquivo). `lerTamanho` é o `tamanhoDoArquivo`. */
export function pacoteDoPedido(pedido, lerTamanho = tamanhoDoArquivo) {
  const vistos = new Map();
  for (const citado of caminhosCitados(pedido)) {
    const arquivo = lerTamanho(citado);
    if (arquivo !== null && arquivo !== undefined && !vistos.has(arquivo.real)) vistos.set(arquivo.real, arquivo.bytes);
  }
  return Math.ceil([...vistos.values()].reduce((t, b) => t + b, 0) / CARACTERES_POR_TOKEN);
}

// a mensagem `user` que o Claude Code injeta (o contexto do projeto) começa por <system-reminder>: não é pedido de ninguém
const INJETADA = /^\s*<system-reminder>/;

/** O texto de uma mensagem `user` se ela é um pedido (texto), ou null se é só resultado de ferramenta ou a mensagem injetada. */
function textoDoPedido(mensagem) {
  const c = mensagem?.content;
  let texto = null;
  if (typeof c === 'string') texto = c;
  else if (Array.isArray(c) && c.length > 0 && !c.some((x) => x?.type === 'tool_result')) {
    const textos = c.filter((x) => x?.type === 'text' && typeof x.text === 'string').map((x) => x.text);
    texto = textos.length === 0 ? null : textos.join('\n');
  }
  return texto === null || INJETADA.test(texto) ? null : texto;
}

/** Um agente a partir das linhas JSONL de um `.output`; null se a 1ª linha JSON não tem `agentId` ou se não há `timestamp` (não é transcrição). `lerTamanho` mede os arquivos do `pacote1` (injetável nos testes). */
export function lerAgente(texto, lerTamanho = tamanhoDoArquivo) {
  let agentId;
  let primeira = true;
  let modelo;
  let usage;
  let usage1;
  const gastoPorMensagem = new Map();
  let semId = 0;
  let inicio;
  let fim;
  const pedidos = [];
  for (const linha of texto.split(/\r?\n/)) {
    if (linha.trim() === '') continue;
    let j;
    try {
      j = JSON.parse(linha);
    } catch {
      continue;
    }
    if (typeof j !== 'object' || j === null) continue;
    if (primeira) {
      if (typeof j.agentId !== 'string' || j.agentId === '') return null;
      agentId = j.agentId;
      primeira = false;
    }
    const t = typeof j.timestamp === 'string' ? Date.parse(j.timestamp) : NaN;
    if (!Number.isNaN(t)) {
      if (inicio === undefined || t < inicio) inicio = t;
      if (fim === undefined || t > fim) fim = t;
    }
    if (j.type === 'assistant') {
      if (typeof j.message?.model === 'string' && j.message.model !== '' && !j.message.model.startsWith('<')) modelo = j.message.model;
      if (typeof j.message?.usage === 'object' && j.message.usage !== null) {
        usage = j.message.usage;
        usage1 ??= usage;
        // o gasto por classe: cada mensagem uma vez (as linhas de uma mensagem repetem o mesmo `usage`); sem id, cada linha conta
        gastoPorMensagem.set(typeof j.message.id === 'string' ? j.message.id : `sem-id-${(semId += 1)}`, usage);
      }
    } else if (j.type === 'user') {
      const pedido = textoDoPedido(j.message);
      if (pedido !== null) pedidos.push(pedido);
    }
  }
  if (inicio === undefined) return null;
  return {
    agentId,
    modelo: modelo ?? null,
    tokens: usage === undefined ? 0 : PARTES.reduce((s, p) => s + (Number(usage[p]) || 0), 0),
    gasto: somar([...gastoPorMensagem.values()]),
    minutos: Math.round(((fim - inicio) / 60000) * 10) / 10,
    inicio: new Date(inicio).toISOString(),
    fim: new Date(fim).toISOString(),
    pedidos: pedidos.length,
    contexto1: usage1 === undefined ? null : CONTEXTO.reduce((s, p) => s + (Number(usage1[p]) || 0), 0),
    pacote1: pedidos.length === 0 ? null : pacoteDoPedido(pedidos[0], lerTamanho),
    primeiroPedido: (pedidos[0] ?? '').split(/\r?\n/).find((l) => l.trim() !== '')?.trim().slice(0, CORTE) ?? '',
  };
}

/** Os agentes da pasta (os `.output` que são JSONL com transcrição), do início mais antigo ao mais novo; `desde` (ISO) filtra pelo início. */
export function coletar(pasta, { desde, lerTamanho } = {}) {
  const limite = desde === undefined ? undefined : Date.parse(desde);
  if (limite !== undefined && Number.isNaN(limite)) throw new Error(`--desde não é uma data ISO: ${desde}`);
  const agentes = [];
  for (const nome of readdirSync(pasta).sort()) {
    if (!nome.endsWith('.output')) continue;
    const a = lerAgente(readFileSync(join(pasta, nome), 'utf8'), lerTamanho);
    if (a === null || (limite !== undefined && Date.parse(a.inicio) < limite)) continue;
    agentes.push(a);
  }
  return agentes.sort((x, y) => x.inicio.localeCompare(y.inicio));
}

/** As 4 partes somadas de uma lista de `usage` (ou de `gasto`). */
export function somar(usages) {
  return Object.fromEntries(PARTES.map((p) => [p, usages.reduce((s, u) => s + (Number(u?.[p]) || 0), 0)]));
}

/**
 * O gasto do chat principal por modelo, da transcrição da sessão (`<sessão>.jsonl`): cada resposta `assistant` com `usage` conta uma vez
 * pelo `message.id`, no modelo dela. As linhas de subagente (`isSidechain: true`) ficam de fora: são dos agentes, que o `coletar` já conta.
 */
export function lerChat(texto) {
  const porMensagem = new Map();
  let semId = 0;
  for (const linha of texto.split(/\r?\n/)) {
    if (linha.trim() === '') continue;
    let j;
    try {
      j = JSON.parse(linha);
    } catch {
      continue;
    }
    if (j?.type !== 'assistant' || j.isSidechain === true) continue;
    const usage = j.message?.usage;
    const modelo = j.message?.model;
    if (typeof usage !== 'object' || usage === null || typeof modelo !== 'string' || modelo === '' || modelo.startsWith('<')) continue;
    porMensagem.set(typeof j.message.id === 'string' ? j.message.id : `sem-id-${(semId += 1)}`, { modelo, usage });
  }
  const porModelo = {};
  for (const { modelo, usage } of porMensagem.values()) (porModelo[modelo] ??= []).push(usage);
  return Object.fromEntries(Object.entries(porModelo).map(([m, us]) => [m, somar(us)]));
}

const linhaDoGasto = (g) => `input ${g.input_tokens}, cache_creation ${g.cache_creation_input_tokens}, cache_read ${g.cache_read_input_tokens}, output ${g.output_tokens}`;

/** As linhas do chat principal, uma por modelo. */
export const formatarChat = (chat) => Object.entries(chat).map(([m, g]) => `chat ${m}  gasto: ${linhaDoGasto(g)}`);

export const total = (agentes) => ({ agentes: agentes.length, tokens: agentes.reduce((s, a) => s + a.tokens, 0) });

const ou = (n) => (n === null ? '?' : n);

/** O texto: duas linhas por agente (o contexto do 1º pedido medido e o pacote estimado, separados) e o total no fim. */
export function formatar(agentes) {
  const linhas = agentes.flatMap((a) => [
    `${a.agentId}  ${a.modelo ?? '?'}  ${a.tokens} tokens  ${a.minutos} min  ${a.inicio} .. ${a.fim}  pedidos: ${a.pedidos}${a.pedidos > 1 ? ' (retomado)' : ''}  contexto1: ${ou(a.contexto1)}  pacote1 (est.): ${ou(a.pacote1)}`,
    `  ${a.primeiroPedido}`,
  ]);
  const t = total(agentes);
  return [...linhas, `total: ${t.agentes} agentes, ${t.tokens} tokens`, `gasto dos agentes: ${linhaDoGasto(somar(agentes.map((a) => a.gasto ?? {})))}`].join('\n');
}

function principal(argv) {
  const o = { pasta: undefined, desde: undefined, json: false, chat: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--json') o.json = true;
    else if (argv[i] === '--desde') o.desde = argv[++i];
    else if (argv[i] === '--com-chat') o.chat = argv[++i];
    else if (o.pasta === undefined && !argv[i].startsWith('--')) o.pasta = argv[i];
    else throw new Error(`argumento inesperado: ${argv[i]}`);
  }
  if (o.pasta === undefined || (argv.includes('--desde') && o.desde === undefined) || (argv.includes('--com-chat') && o.chat === undefined)) {
    throw new Error('uso: node .claude/hooks/coleta-agentes.mjs <pasta> [--desde <ISO>] [--com-chat <transcricao.jsonl>] [--json]');
  }
  const agentes = coletar(o.pasta, { desde: o.desde });
  const chat = o.chat === undefined ? undefined : lerChat(readFileSync(o.chat, 'utf8'));
  if (o.json) process.stdout.write(`${JSON.stringify(chat === undefined ? agentes : { agentes, chat }, null, 2)}\n`);
  else process.stdout.write(`${[formatar(agentes), ...(chat === undefined ? [] : formatarChat(chat))].join('\n')}\n`);
}

// realpath dos dois lados: no macOS o /tmp é /private/tmp, e o import.meta.url vem resolvido
const mesmoArquivo = (a, b) => {
  if (a === b) return true;
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return a === b;
  }
};

if (mesmoArquivo(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    principal(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`coleta-agentes: ${e instanceof Error ? e.message : e}\n`);
    process.exit(2);
  }
}

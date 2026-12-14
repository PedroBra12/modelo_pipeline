// A guarda dos subagentes: decidirAgente como função pura, o hook de ponta a ponta e os cabeçalhos de verdade.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync as spawnSyncDoNode } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARQUIVO } from './config.mjs';
import { cabecalho, sincronizar } from './desenvolvedor.mjs';
import { lerAgentes, lerNiveis, lerPapeis, orquestrador, papeisDeObjeto } from './papeis.mjs';
import { cabecalhoDe } from './sincroniza-pares.mjs';
import { ambienteDaMain, copiarAgentesPara, copiarHooks, comNeto as comNetoDe, papeisDeExemplo, semNeto as semNetoDe } from './teste-apoio.mjs';
import { TETO_TOKENS, SO_NO_CHAT, CODIGO, caminhosCitados, decidirAgente as decidirAgenteCom, lerFontesDoDesenvolvedor, decidirEsforcoPipeline, decidirTeto, tamanhoDoArquivo, decidirChamador, decidirContraAMain, ehChatPrincipal, lerPipelineDaMain, CHAVES_DO_CABECALHO, decidirOrquestrador as decidirOrquestradorCom, juntarDecisoes, lerCabecalhoDoArquivo, lerEsforcoDoEstado, lerParDoRegistro, lerRegistroDoArquivo, parDoChat } from './guarda-agentes.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
// A guarda compara o pipeline.json com o da main pelo git (D11): o hook de ponta a ponta roda com um GIT_DIR cuja main tem o arquivo de verdade,
// para a comparação dar "igual" (o git do repositório de quem roda os testes não entra). Os testes da confirmação usam o `spawnSyncDoNode`.
const DA_MAIN = ambienteDaMain(readFileSync(join(AQUI, '..', 'pipeline.json'), 'utf8'));
const spawnSync = (comando, args, opcoes = {}) => spawnSyncDoNode(comando, args, { ...opcoes, env: { ...(opcoes.env ?? process.env), ...DA_MAIN } });
// Os papéis que a guarda recebe de `lerPapeis` (D11), nos pares do EXEMPLO (os cabeçalhos dos testes são montados na mão; o ajuste
// automático desce os do arquivo até o piso), e os nomes dos agentes fixos (sem o desenvolvedor).
const P = papeisDeExemplo();
const FIXOS_DO_PROJETO = Object.keys(lerAgentes().valor);
// o que de verdade está no arquivo (os testes com os cabeçalhos de verdade usam este)
const REAL = lerPapeis().valor;
// o esforço em que o chat principal tem de estar (o nível orquestracao do arquivo de verdade) e um que não é ele
const ESFORCO_DO_CHAT = orquestrador(REAL).effort;
const OUTRO_ESFORCO = ESFORCO_DO_CHAT === 'high' ? 'low' : 'high';
// `decidirAgente` e `decidirOrquestrador` sem `p` valem sobre os papéis do EXEMPLO (P), não sobre o arquivo
const decidirAgente = (entrada, lerCabecalho, p = P, ...resto) => decidirAgenteCom(entrada, lerCabecalho, p, ...resto);
const decidirOrquestrador = (par, p = P) => decidirOrquestradorCom(par, p);
const AGENTES = join(AQUI, '..', 'agents');

// O chat principal dos testes de ponta a ponta: um registro (JSONL) numa pasta temporária e o esforço na entrada do hook.
const PASTA_REGISTROS = mkdtempSync(join(tmpdir(), 'registros-'));
after(() => rmSync(PASTA_REGISTROS, { recursive: true, force: true }));
let contador = 0;
const linhaDoAssistente = (model, effort, extra = {}) => JSON.stringify({ type: 'assistant', ...(effort === undefined ? {} : { effort }), message: { model, role: 'assistant', content: [] }, ...extra });
/** Grava um registro com as linhas dadas e devolve o caminho. */
const registro = (...linhas) => {
  contador += 1;
  const arquivo = join(PASTA_REGISTROS, `r${contador}.jsonl`);
  writeFileSync(arquivo, `${linhas.join('\n')}\n`);
  return arquivo;
};
/** A entrada completa do hook para uma chamada de Agent, com o chat principal no par dado (por padrão, o do nível orquestracao do arquivo de verdade). */
const entradaDoHook = (tool_input, { model = 'claude-opus-5-5', effort = ESFORCO_DO_CHAT, nivelNaEntrada = true } = {}) => JSON.stringify({
  tool_name: 'Agent', tool_input, transcript_path: model === null ? undefined : registro(linhaDoAssistente(model)), ...(nivelNaEntrada && effort !== null ? { effort: { level: effort } } : {}),
});

const tools = 'Read, Grep, Glob';
const cabecalhos = {
  orquestrador: { name: 'orquestrador', model: 'opus', effort: 'xhigh' },
  'revisor-arquitetura': { name: 'revisor-arquitetura', model: 'opus', effort: 'high', tools },
  'revisor-seguranca': { name: 'revisor-seguranca', model: 'opus', effort: 'xhigh', tools },
  'leitor-docs': { name: 'leitor-docs', model: 'haiku', effort: 'low', tools },
  qa: { name: 'qa', model: 'sonnet', effort: 'high', tools: 'Read, Grep, Glob, Bash' },
  'revisor-tela': { name: 'revisor-tela', model: 'sonnet', effort: 'high', tools: 'Read, Grep, Glob, Bash' },
  'designer-ui': { name: 'designer-ui', model: 'sonnet', effort: 'high', tools: 'Read, Grep, Glob, Bash, Edit, Write' },
  desenvolvedor: { name: 'desenvolvedor', model: 'sonnet', effort: 'medium', tools: 'Read, Edit, Write, Bash, Grep, Glob' },
};
const ler = (tipo) => cabecalhos[tipo];
const decide = (entrada) => decidirAgente({ description: 'revisar', prompt: 'x', ...entrada }, ler);
const passa = { decisao: null, motivo: null };

// O desenvolvedor (D8): o agente de verdade, e um CLAUDE.md inventado que ainda não foi adotado.
// (o cabeçalho é o gerado dos papéis P, sem o neto: o do arquivo de verdade leva o `Agent(<neto>)` quando o neto está ligado)
const AGENTE = cabecalhoDe(P, 'desenvolvedor', readFileSync(join(AGENTES, 'desenvolvedor.md'), 'utf8'));
// `ajuste(data)` é o leitor do registro `docs/pipeline/ajustes/<data>-desenvolvedor.md`: só o de 2026-01-01 existe.
const ITEM_DO_AJUSTE = '`npm run checar:rapido`: tipos e testes.';
const ajusteFalso = (data) => (data === '2026-01-01' ? `# Ajuste\n\n- entra: ${ITEM_DO_AJUSTE}\n` : null);
const fontesDe = ({ adotado = false, agente = AGENTE, claude } = {}) => () => ({
  agente,
  fontes: { 'CLAUDE.md': claude ?? (adotado ? `# Projeto Ficticio\n\n${REGRAS_DO_MODELO}` : '# <Nome do projeto>\n'), 'docs/arquitetura.md': '# Arquitetura\n', ajuste: ajusteFalso },
});
const fontesDoModelo = fontesDe();

test('fork é negado, mesmo com model e effort', () => {
  assert.equal(decide({ subagent_type: 'fork' }).decisao, 'deny');
  assert.match(decide({ subagent_type: 'fork', model: 'sonnet', effort: 'high' }).motivo, /fork herda o modelo do chat principal; use um subagente com model/);
});

test('xhigh e max são negados fora dos agentes fixos', () => {
  for (const effort of ['xhigh', 'max', 'XHIGH']) {
    assert.equal(decide({ subagent_type: 'general-purpose', model: 'sonnet', effort }).decisao, 'deny', effort);
  }
  assert.equal(decide({ subagent_type: 'general-purpose', model: 'opus', effort: 'xhigh' }).decisao, 'deny', 'o negado vence o ask');
});

test('o effort fora dos agentes fixos só aceita low, medium e high: qualquer outro valor nega', () => {
  for (const effort of ['low', 'medium', 'high']) {
    assert.deepEqual(decide({ subagent_type: 'general-purpose', model: 'sonnet', effort }), passa, effort);
  }
  for (const effort of ['normal', 'ultra', 'inherit', 'Highest', '0']) {
    const r = decide({ subagent_type: 'general-purpose', model: 'sonnet', effort });
    assert.equal(r.decisao, 'deny', effort);
    assert.match(r.motivo, /low, medium ou high/);
  }
  const cabecalhoSonnet = () => ({ name: 'estranho', model: 'sonnet', effort: 'low', tools });
  assert.equal(decidirAgente({ subagent_type: 'estranho' }, cabecalhoSonnet).decisao, 'deny', 'fora dos fixos o cabeçalho não preenche model nem effort');
  assert.equal(decidirAgente({ subagent_type: 'estranho', model: 'sonnet' }, cabecalhoSonnet).decisao, 'deny', 'nem só o effort');
  assert.equal(decidirAgente({ subagent_type: 'estranho', effort: 'low' }, cabecalhoSonnet).decisao, 'deny', 'nem só o model');
});

test('o revisor-seguranca passa direto em opus xhigh e o revisor-arquitetura em opus high, negando outro modelo ou esforço', () => {
  const subagent_type = 'revisor-seguranca';
  assert.deepEqual(decide({ subagent_type }), passa, `${subagent_type} pelo cabeçalho`);
  assert.deepEqual(decide({ subagent_type, model: 'opus', effort: 'xhigh' }), passa, `${subagent_type} explícito`);
  assert.equal(decide({ subagent_type, model: 'sonnet', effort: 'high' }).decisao, 'deny', `${subagent_type} não aceita sonnet`);
  assert.equal(decide({ subagent_type, model: 'opus', effort: 'high' }).decisao, 'deny', `${subagent_type} não aceita high`);
  for (const tipo of ['revisor-arquitetura']) {
    assert.deepEqual(decide({ subagent_type: tipo }), passa, `${tipo} pelo cabeçalho`);
    assert.deepEqual(decide({ subagent_type: tipo, model: 'opus', effort: 'high' }), passa, `${tipo} explícito`);
    assert.equal(decide({ subagent_type: tipo, model: 'sonnet', effort: 'high' }).decisao, 'deny', `${tipo} não aceita sonnet`);
    assert.equal(decide({ subagent_type: tipo, model: 'opus', effort: 'xhigh' }).decisao, 'deny', `${tipo} não aceita xhigh`);
  }
});

test('o designer-ui passa direto em sonnet high, com Edit e Write, e nega outro modelo, esforço ou ferramentas (D35)', () => {
  const subagent_type = 'designer-ui';
  assert.deepEqual(decide({ subagent_type }), passa, 'pelo cabeçalho');
  assert.deepEqual(decide({ subagent_type, model: 'sonnet', effort: 'high' }), passa, 'explícito');
  assert.equal(decide({ subagent_type, model: 'opus', effort: 'high' }).decisao, 'deny', 'não aceita opus');
  assert.equal(decide({ subagent_type, model: 'sonnet', effort: 'medium' }).decisao, 'deny', 'não aceita medium');
});

test('o leitor-docs passa direto em haiku low (cabeçalho ou chamada) e nega outro modelo ou esforço', () => {
  assert.deepEqual(decide({ subagent_type: 'leitor-docs' }), passa, 'leitor-docs pelo cabeçalho');
  assert.deepEqual(decide({ subagent_type: 'leitor-docs', model: 'haiku', effort: 'low' }), passa, 'leitor-docs explícito');
  assert.deepEqual(decide({ subagent_type: 'leitor-docs', effort: 'low' }), passa, 'só o effort: o modelo vem do cabeçalho');
  assert.equal(decide({ subagent_type: 'leitor-docs', model: 'sonnet', effort: 'low' }).decisao, 'deny', 'leitor-docs não aceita sonnet');
  assert.equal(decide({ subagent_type: 'leitor-docs', model: 'haiku', effort: 'medium' }).decisao, 'deny', 'leitor-docs não aceita medium');
  assert.equal(decide({ subagent_type: 'leitor-docs', model: 'opus', effort: 'xhigh' }).decisao, 'deny', 'leitor-docs não aceita opus xhigh');
});

test('o qa passa direto em sonnet high (cabeçalho ou chamada) e nega outro modelo, outro esforço e outras ferramentas', () => {
  assert.deepEqual(decide({ subagent_type: 'qa' }), passa, 'qa pelo cabeçalho, sem model nem effort');
  assert.deepEqual(decide({ subagent_type: 'qa', model: 'sonnet', effort: 'high' }), passa, 'qa explícito');
  assert.deepEqual(decide({ subagent_type: 'qa', effort: 'high' }), passa, 'só o effort: o modelo vem do cabeçalho');
  for (const [model, effort] of [['opus', 'high'], ['opus', 'xhigh'], ['haiku', 'high'], ['sonnet', 'medium'], ['sonnet', 'xhigh'], ['fable', 'high']]) {
    assert.equal(decide({ subagent_type: 'qa', model, effort }).decisao, 'deny', `qa ${model} ${effort}`);
  }
  assert.equal(P.agentes.qa.tools, 'Read, Grep, Glob, Bash');
  const com = (cabecalho) => (tipo) => (tipo === 'qa' ? { name: 'qa', ...cabecalho } : undefined);
  const certo = { model: 'sonnet', effort: 'high', tools: 'Read, Grep, Glob, Bash' };
  const chamada = { subagent_type: 'qa', description: 'x', prompt: 'x' };
  assert.deepEqual(decidirAgente(chamada, com({ ...certo, tools: 'Bash, Read, Glob, Grep' })), passa, 'a ordem das ferramentas não importa');
  for (const tools of ['Read, Grep, Glob', 'Read, Grep, Glob, Bash, Write', 'Read, Grep, Glob, Edit', '*', undefined]) {
    assert.equal(decidirAgente(chamada, com({ ...certo, tools })).decisao, 'deny', `tools ${tools}`);
  }
  assert.equal(decidirAgente(chamada, com({ ...certo, model: 'opus' })).decisao, 'deny', 'cabeçalho do qa em opus');
  assert.equal(decide({ subagent_type: 'QA' }).decisao, 'deny', 'o subagent_type tem de ser igual ao name');
});

test('o agente fixo com o cabeçalho diferente da tabela (model, effort ou tools) é negado, mesmo com a chamada certa', () => {
  const com = (cabecalho) => (tipo) => (tipo === 'leitor-docs' ? { name: 'leitor-docs', ...cabecalho } : undefined);
  const certo = { model: 'haiku', effort: 'low', tools };
  const chamada = { subagent_type: 'leitor-docs', description: 'x', prompt: 'x' };
  assert.deepEqual(decidirAgente(chamada, com(certo)), passa);
  assert.deepEqual(decidirAgente(chamada, com({ ...certo, tools: 'Grep,Glob, Read' })), passa, 'a ordem das ferramentas não importa');
  assert.equal(decidirAgente(chamada, com({ effort: 'low', tools })).decisao, 'deny', 'sem model');
  assert.equal(decidirAgente(chamada, com({ model: 'haiku', tools })).decisao, 'deny', 'sem effort');
  assert.equal(decidirAgente(chamada, com({})).decisao, 'deny', 'sem nada');
  assert.equal(decidirAgente(chamada, () => undefined).decisao, 'deny', 'sem arquivo');
  for (const outro of [undefined, 'Read', 'Read, Grep', 'Read, Grep, Glob, Bash', 'Read, Grep, Glob, Write', '*']) {
    const r = decidirAgente({ ...chamada, model: 'haiku', effort: 'low' }, com({ ...certo, tools: outro }));
    assert.equal(r.decisao, 'deny', `tools ${outro}`);
    assert.match(r.motivo, /Read, Grep, Glob/);
  }
  assert.equal(decidirAgente({ ...chamada, model: 'haiku', effort: 'low' }, com({ ...certo, model: 'opus' })).decisao, 'deny', 'model do cabeçalho errado');
  assert.equal(decidirAgente({ ...chamada, model: 'haiku', effort: 'low' }, com({ ...certo, effort: 'xhigh' })).decisao, 'deny', 'effort do cabeçalho errado');
  assert.equal(decidirAgente(chamada, com({ ...certo, problema: 'x' })).decisao, 'deny', 'cabeçalho com problema');
});

test('o agente fixo exige o subagent_type igual ao name do cabeçalho, sem mudar a caixa nem aparar', () => {
  for (const subagent_type of ['Leitor-Docs', 'LEITOR-DOCS', ' leitor-docs', 'leitor-docs ']) {
    const r = decide({ subagent_type, model: 'haiku', effort: 'low' });
    assert.equal(r.decisao, 'deny', JSON.stringify(subagent_type));
    assert.match(r.motivo, /igual ao name do cabeçalho/);
  }
  const outroNome = (tipo) => (tipo === 'leitor-docs' ? { name: 'Leitor-Docs', model: 'haiku', effort: 'low', tools } : undefined);
  assert.equal(decidirAgente({ subagent_type: 'leitor-docs' }, outroNome).decisao, 'deny', 'arquivo com name: Leitor-Docs');
  const semName = (tipo) => (tipo === 'leitor-docs' ? { model: 'haiku', effort: 'low', tools } : undefined);
  assert.equal(decidirAgente({ subagent_type: 'leitor-docs' }, semName).decisao, 'deny', 'cabeçalho sem name');
});

test('o orquestrador é negado como subagente em toda combinação de modelo e esforço: roda só como agente do chat principal', () => {
  const modelos = [undefined, 'opus', 'sonnet', 'haiku', 'fable'];
  const esforcos = [undefined, 'low', 'medium', 'high', 'xhigh', 'max'];
  for (const subagent_type of ['orquestrador', 'Orquestrador', ' ORQUESTRADOR ']) {
    for (const model of modelos) {
      for (const effort of esforcos) {
        const r = decide({ subagent_type, model, effort });
        assert.equal(r.decisao, 'deny', `${subagent_type} ${model} ${effort}`);
        assert.match(r.motivo, /só como agente do chat principal/);
      }
    }
  }
});

test('sem model ou sem effort na chamada, só passa o agente fixo, que os traz no cabeçalho', () => {
  assert.match(decide({ subagent_type: 'general-purpose' }).motivo, /passe model e effort; o padrão é sonnet/);
  assert.equal(decide({}).decisao, 'deny', 'sem tipo, é o general-purpose');
  assert.equal(decide({ subagent_type: 'Explore', effort: 'low' }).decisao, 'deny');
  assert.deepEqual(decide({ subagent_type: 'revisor-seguranca' }), passa);
  assert.equal(decide({ subagent_type: 'sem-model' }).decisao, 'deny', 'tipo desconhecido, mesmo com cabeçalho');
  assert.equal(decide({ subagent_type: 'general-purpose', model: 'sonnet' }).decisao, 'deny', 'sonnet sem effort');
  assert.equal(decide({ subagent_type: 'general-purpose', effort: 'medium' }).decisao, 'deny', 'effort sem model');
  assert.equal(decide({ subagent_type: 'general-purpose', model: ' ', effort: 'medium' }).decisao, 'deny');
});

test('sonnet passa; opus e fable fora dos agentes fixos pedem a confirmação com o motivo; haiku é negado', () => {
  assert.deepEqual(decide({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'medium' }), passa);
  const opus = decide({ subagent_type: 'Plan', model: 'opus', effort: 'high', description: 'proposta de arquitetura' });
  assert.deepEqual(opus, { decisao: 'ask', motivo: 'subagente em opus: um sonnet não resolveria? Motivo dado: proposta de arquitetura' });
  assert.equal(decide({ subagent_type: 'general-purpose', model: 'fable', effort: 'high' }).decisao, 'ask');
  assert.equal(decide({ subagent_type: 'general-purpose', model: 'haiku', effort: 'low' }).decisao, 'deny');
  assert.equal(decide({ subagent_type: 'general-purpose', model: 'inherit', effort: 'low' }).decisao, 'deny');
});

test('o hook de ponta a ponta: nega a entrada ilegível, o fork e o orquestrador, pede o opus fora dos agentes fixos, deixa o sonnet e os agentes fixos', () => {
  const hook = (entrada) => {
    const r = spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8', env: { ...process.env, PIPELINE_ESFORCO: 'alto' } });
    return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput;
  };
  const chamada = (tool_input) => entradaDoHook(tool_input);
  assert.equal(hook('não é json')?.permissionDecision, 'deny');
  assert.equal(hook(JSON.stringify({ tool_name: 'Agent' }))?.permissionDecision, 'deny');
  assert.equal(hook(chamada({ subagent_type: 'fork', prompt: 'x' }))?.permissionDecision, 'deny');
  assert.equal(hook(chamada({ subagent_type: 'general-purpose', model: 'opus', effort: 'high', description: 'x' }))?.permissionDecision, 'ask');
  assert.equal(hook(chamada({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'medium', description: 'x' })), null);
  assert.equal(hook(chamada({ subagent_type: 'revisor-seguranca', description: 'x' })), null, 'o cabeçalho de verdade do revisor-seguranca (opus xhigh)');
  assert.equal(hook(chamada({ subagent_type: 'revisor-arquitetura', description: 'x' })), null, 'o cabeçalho de verdade do revisor-arquitetura (opus high)');
  assert.equal(hook(chamada({ subagent_type: 'designer-ui', description: 'x' })), null, 'o cabeçalho de verdade do designer-ui (sonnet high)');
  assert.equal(hook(chamada({ subagent_type: 'leitor-docs', description: 'x' })), null, 'o cabeçalho de verdade do leitor-docs (haiku low)');
  assert.equal(hook(chamada({ subagent_type: 'qa', description: 'x' })), null, 'o cabeçalho de verdade do qa (sonnet high)');
  assert.equal(hook(chamada({ subagent_type: 'revisor-tela', description: 'x' })), null, 'o cabeçalho de verdade do revisor-tela (sonnet high)');
  assert.equal(hook(chamada({ subagent_type: 'qa', model: 'opus', effort: 'high', description: 'x' }))?.permissionDecision, 'deny', 'qa não roda em opus');
  assert.equal(hook(chamada({ subagent_type: 'orquestrador', description: 'x' }))?.permissionDecision, 'deny', 'o orquestrador não roda como subagente');
  assert.equal(hook(chamada({ subagent_type: 'orquestrador', model: 'opus', effort: 'xhigh', description: 'x' }))?.permissionDecision, 'deny');
});

/** Roda o hook de verdade numa pasta temporária com a cópia dele, o config.mjs e o `pipeline.json` que o teste escolhe (texto, ou null = sem arquivo). */
function hookCom(pipeline, tipo = 'qa') {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-json-'));
  try {
    mkdirSync(join(raiz, 'hooks'));
    cpSync(join(AQUI, 'guarda-agentes.mjs'), join(raiz, 'hooks', 'guarda-agentes.mjs'));
    cpSync(join(AQUI, 'desenvolvedor.mjs'), join(raiz, 'hooks', 'desenvolvedor.mjs'));
    cpSync(join(AQUI, 'config.mjs'), join(raiz, 'hooks', 'config.mjs'));
    cpSync(join(AQUI, 'papeis.mjs'), join(raiz, 'hooks', 'papeis.mjs'));
    cpSync(AGENTES, join(raiz, 'agents'), { recursive: true });
    if (pipeline !== null) writeFileSync(join(raiz, 'pipeline.json'), pipeline);
    const entrada = entradaDoHook({ subagent_type: tipo, description: 'x' });
    const r = spawnSync(process.execPath, [join(raiz, 'hooks', 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8', env: { ...process.env, PIPELINE_ESFORCO: 'alto' } });
    return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}
const real = () => readFileSync(ARQUIVO, 'utf8');
const comAgente = (nome, campos) => { const j = JSON.parse(real()); Object.assign(j.agentes[nome], campos); return JSON.stringify(j); };

test('o pipeline.json ausente, ilegível, com marcas de conflito, sem agentes ou fora do formato dá deny em JSON, nunca saída 1 sem decisão', () => {
  const quebrado = [
    ['ausente', null],
    ['ilegível', '{ quebrado'],
    ['marcas de conflito', `<<<<<<< HEAD
${real()}
=======
${real()}
>>>>>>> outro`],
    ['sem agentes', JSON.stringify({ ...JSON.parse(real()), agentes: undefined })],
    ['agente sem tools', comAgente('qa', { tools: undefined })],
    ['abaixo do piso', comAgente('revisor-tela', { effort: 'low' })],
    ['sem o desenvolvedor', JSON.stringify({ ...JSON.parse(real()), agentes: Object.fromEntries(Object.entries(JSON.parse(real()).agentes).filter(([n]) => n !== 'desenvolvedor')) })],
    ['sem a escada', JSON.stringify({ ...JSON.parse(real()), escada: undefined })],
    ['sem o nível orquestracao', JSON.stringify({ ...JSON.parse(real()), niveis: Object.fromEntries(Object.entries(JSON.parse(real()).niveis).filter(([n]) => n !== 'orquestracao')) })],
  ];
  for (const [rotulo, texto] of quebrado) {
    const r = hookCom(texto);
    assert.equal(r.status, 0, `${rotulo}: o hook não sai com erro`);
    assert.equal(r.saida?.permissionDecision, 'deny', rotulo);
    assert.match(r.saida.permissionDecisionReason, /pipeline\.json ilegível/, rotulo);
  }
});

test('o config.mjs quebrado (conflito de merge) dá deny em JSON na guarda, e o hook não sai sem decisão', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-cfg-'));
  try {
    mkdirSync(join(raiz, 'hooks'));
    cpSync(join(AQUI, 'guarda-agentes.mjs'), join(raiz, 'hooks', 'guarda-agentes.mjs'));
    cpSync(join(AQUI, 'desenvolvedor.mjs'), join(raiz, 'hooks', 'desenvolvedor.mjs'));
    cpSync(join(AQUI, 'papeis.mjs'), join(raiz, 'hooks', 'papeis.mjs'));
    writeFileSync(join(raiz, 'hooks', 'config.mjs'), '<<<<<<< HEAD\nexport const ESCADA = [];\n=======\n>>>>>>> outro\n');
    cpSync(ARQUIVO, join(raiz, 'pipeline.json'));
    cpSync(AGENTES, join(raiz, 'agents'), { recursive: true });
    for (const tipo of ['qa', 'general-purpose']) {
      const entrada = entradaDoHook({ subagent_type: tipo, model: 'sonnet', effort: 'low', description: 'x' });
      const r = spawnSync(process.execPath, [join(raiz, 'hooks', 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8' });
      assert.equal(r.status, 0, `${tipo}: ${r.stderr}`);
      assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'deny', tipo);
      assert.match(JSON.parse(r.stdout).hookSpecificOutput.permissionDecisionReason, /config\.mjs ilegível/);
    }
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('o pipeline.json com BOM carrega e a guarda decide normalmente', () => {
  const r = hookCom(`﻿${real()}`);
  assert.deepEqual(r, { status: 0, saida: null });
});

test('o pipeline.json acima do teto da entrada dá ask, dentro da faixa passa e o cabeçalho tem de acompanhar o JSON', () => {
  const acima = hookCom(comAgente('revisor-arquitetura', { effort: 'xhigh' }), 'revisor-arquitetura');
  assert.equal(acima.saida?.permissionDecision, 'deny', 'o papeis.mjs recusa o par acima do teto da própria entrada: nega todos');
  assert.match(acima.saida.permissionDecisionReason, /acima do teto opus:high/);
  const faixa = { piso: 'opus:medium', teto: 'opus:high' };
  const entradaDe = (vigente, cabecalho = vigente) => decidirAgente({ subagent_type: 'revisor-arquitetura', description: 'x' }, () => ({ name: 'revisor-arquitetura', model: cabecalho.model, effort: cabecalho.effort, tools: cabecalho.tools }), { ...P, agentes: { ...P.agentes, 'revisor-arquitetura': vigente } });
  const ferr = P.agentes['revisor-arquitetura'].tools;
  // a leitura recusa estes pares; a guarda ainda assim não deixa passar o de uma entrada montada na mão, e pede a confirmação
  assert.equal(entradaDe({ model: 'opus', effort: 'xhigh', tools: ferr, ...faixa }).decisao, 'ask', 'acima do teto (opus xhigh): confirmação');
  assert.match(entradaDe({ model: 'opus', effort: 'xhigh', tools: ferr, ...faixa }).motivo, /acima do teto/);
  assert.match(entradaDe({ model: 'opus', effort: 'low', tools: ferr, ...faixa }).motivo, /abaixo do piso/);
  assert.equal(entradaDe({ model: 'sonnet', effort: 'high', tools: ferr, ...faixa }).decisao, 'ask', 'outro modelo que o da faixa: confirmação');
  assert.deepEqual(entradaDe({ model: 'opus', effort: 'high', tools: ferr, ...faixa }), passa, 'no teto passa');
  assert.deepEqual(entradaDe({ model: 'opus', effort: 'medium', tools: ferr, ...faixa }), passa, 'no piso passa');
  assert.deepEqual(entradaDe({ model: 'sonnet', effort: 'high', tools: ferr }), passa, 'sem piso e teto a entrada é fixa e o par dela passa');
  assert.equal(entradaDe({ model: 'opus', effort: 'high', tools: ferr, ...faixa }, { model: 'opus', effort: 'high', tools: 'Read, Grep, Glob, Bash' }).decisao, 'deny', 'o cabeçalho com ferramentas diferentes das do JSON nega');
  assert.equal(entradaDe({ model: 'opus', effort: 'high', tools: ferr, ...faixa }, { model: 'opus', effort: 'medium', tools: ferr }).decisao, 'deny', 'o cabeçalho em outro esforço que o do JSON nega');
  const semQa = { ...P, agentes: { [CODIGO]: P.agentes[CODIGO] } };
  assert.equal(decidirAgente({ subagent_type: 'qa', description: 'x' }, () => cabecalhos.qa, semQa).decisao, 'deny', 'o agente falta no pipeline.json');
  assert.match(decidirAgente({ subagent_type: 'qa', description: 'x' }, () => cabecalhos.qa, semQa).motivo, /falta em agentes/, 'com o arquivo do agente, mas sem a entrada, não vira chamada comum');
});

test('os cabeçalhos de verdade de .claude/agents/ batem com a tabela da guarda e o name com o nome do arquivo', () => {
  const arquivos = readdirSync(AGENTES, { recursive: true }).map(String).filter((a) => a.toLowerCase().endsWith('.md'));
  assert.ok(arquivos.length >= 5);
  for (const arquivo of arquivos) {
    const tipo = arquivo.replace(/\.md$/, '');
    const { name, model, effort, tools: ferramentas, problema } = lerCabecalhoDoArquivo(tipo) ?? {};
    assert.equal(name, tipo, `${arquivo}: name ${name}`);
    assert.equal(problema, undefined, `${arquivo}: ${problema}`);
    if (tipo === CODIGO) {
      const { model: m, effort: e, tools: t } = REAL.agentes[CODIGO]; // o esperado vem do arquivo, com ou sem o `Agent(<neto>)`
      assert.deepEqual({ model, effort, tools: ferramentas }, { model: m, effort: e, tools: t }, `${arquivo}: o cabeçalho do desenvolvedor`);
      assert.ok(readFileSync(join(AGENTES, arquivo), 'utf8').startsWith(cabecalho(REAL.agentes[CODIGO])), `${arquivo}: o cabeçalho byte a byte`);
    } else if (tipo === SO_NO_CHAT) {
      const { model: modeloDoJson, effort: esforcoDoJson } = lerNiveis().valor.orquestracao;
      assert.equal(model, modeloDoJson, `${arquivo}: model ${model}`);
      assert.equal(effort, esforcoDoJson, `${arquivo}: effort ${effort}`);
    } else if (FIXOS_DO_PROJETO.includes(tipo)) {
      const vigente = lerAgentes().valor[tipo];
      assert.equal(model, vigente.model, `${arquivo}: model ${model}`);
      assert.equal(effort, vigente.effort, `${arquivo}: effort ${effort}`);
      assert.equal(ferramentas, vigente.tools, `${arquivo}: tools ${ferramentas}`);
    } else {
      assert.fail(`${arquivo}: agente fora das listas da guarda (ou em subpasta)`);
    }
  }
  for (const tipo of FIXOS_DO_PROJETO) assert.ok(arquivos.includes(`${tipo}.md`), `${tipo} da tabela sem arquivo`);
  assert.equal(lerCabecalhoDoArquivo('nao-existe'), undefined);
  assert.equal(lerCabecalhoDoArquivo('../agents/revisor-lgpd'), undefined, 'o tipo não sai da pasta');
});

/** Uma cópia dos agentes de verdade numa pasta temporária, com `mexer(pasta)` aplicado; `fn` recebe a pasta e um decide(tipo) contra ela. */
function comPasta(mexer, fn) {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-'));
  try {
    const pasta = join(raiz, 'agents');
    cpSync(AGENTES, pasta, { recursive: true });
    mexer(pasta);
    fn(pasta, (subagent_type) => decidirAgente({ subagent_type, description: 'x' }, (t) => lerCabecalhoDoArquivo(t, pasta, REAL), REAL));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}
const cabecalhoFalso = (name, extra = 'model: opus\neffort: max\n') => `---\nname: ${name}\ndescription: x\n${extra}---\ncorpo\n`;

test('outro arquivo em .claude/agents nega o agente fixo: com o mesmo name, fora da lista ou em subpasta', () => {
  comPasta(() => {}, (_, decide) => assert.deepEqual(decide('revisor-seguranca'), passa, 'a cópia intacta passa'));
  for (const [rotulo, rel] of [['na raiz', 'zz.md'], ['em subpasta', join('sub', 'zz.md')], ['com .MD', 'zz.MD']]) {
    comPasta((pasta) => {
      if (rel.includes('sub')) mkdirSync(join(pasta, 'sub'));
      writeFileSync(join(pasta, rel), cabecalhoFalso('revisor-seguranca'));
    }, (_, decide) => {
      for (const tipo of FIXOS_DO_PROJETO) {
        const r = decide(tipo);
        assert.equal(r.decisao, 'deny', `${rotulo}: ${tipo}`);
        assert.match(r.motivo, /não é um agente conhecido da guarda/);
      }
    });
  }
  comPasta((pasta) => writeFileSync(join(pasta, 'sub.md'), cabecalhoFalso('outro-nome')), (_, decide) => {
    assert.equal(decide('leitor-docs').decisao, 'deny', 'mesmo com name diferente: o arquivo fora da lista nega');
  });
});

test('um arquivo da lista com o name de outro agente fixo nega esse agente, com aspas ou sem', () => {
  for (const name of ['revisor-seguranca', '"revisor-seguranca"', "'revisor-seguranca'"]) {
    comPasta((pasta) => writeFileSync(join(pasta, 'orquestrador.md'), cabecalhoFalso(name, 'model: opus\neffort: xhigh\n')), (_, decide) => {
      const r = decide('revisor-seguranca');
      assert.equal(r.decisao, 'deny', name);
      assert.match(r.motivo, /orquestrador\.md também tem name: revisor-seguranca/);
    });
  }
});

test('campo repetido no cabeçalho (name, model, effort ou tools) nega o agente fixo', () => {
  for (const [campo, linha] of [['name', 'name: leitor-docs'], ['model', 'model: opus'], ['effort', 'effort: max'], ['tools', 'tools: Bash']]) {
    comPasta((pasta) => {
      const arquivo = join(pasta, 'leitor-docs.md');
      writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n---/, `\n${linha}\n---`));
    }, (_, decide) => {
      const r = decide('leitor-docs');
      assert.equal(r.decisao, 'deny', campo);
      assert.match(r.motivo, new RegExp(`o campo ${campo}: aparece mais de uma vez`));
    });
  }
});

test('o tools do cabeçalho do agente fixo precisa ser o da tabela, de verdade em disco', () => {
  for (const tools of ['Read, Grep, Glob, Bash', 'Read', '*']) {
    comPasta((pasta) => {
      const arquivo = join(pasta, 'revisor-arquitetura.md');
      writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/^tools:.*$/m, `tools: ${tools}`));
    }, (_, decide) => assert.equal(decide('revisor-arquitetura').decisao, 'deny', tools));
  }
  comPasta((pasta) => {
    const arquivo = join(pasta, 'revisor-arquitetura.md');
    writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/^tools:.*\r?\n/m, ''));
  }, (_, decide) => assert.equal(decide('revisor-arquitetura').decisao, 'deny', 'sem tools = todas as ferramentas'));
});

test('o cabeçalho com fim de linha CRLF é lido igual', () => {
  comPasta((pasta) => {
    const arquivo = join(pasta, 'leitor-docs.md');
    writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n/g, '\r\n'));
  }, (pasta, decide) => {
    assert.deepEqual(decide('leitor-docs'), passa);
    assert.deepEqual(lerCabecalhoDoArquivo('leitor-docs', pasta)?.tools, 'Read, Grep, Glob');
  });
});

test('o hook copiado para uma pasta temporária falha fechado: arquivo ilegível, arquivo estranho e a cópia intacta', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-hook-'));
  try {
    mkdirSync(join(raiz, 'hooks'));
    cpSync(join(AQUI, 'guarda-agentes.mjs'), join(raiz, 'hooks', 'guarda-agentes.mjs'));
    cpSync(join(AQUI, 'desenvolvedor.mjs'), join(raiz, 'hooks', 'desenvolvedor.mjs'));
    cpSync(join(AQUI, 'config.mjs'), join(raiz, 'hooks', 'config.mjs'));
    cpSync(join(AQUI, 'papeis.mjs'), join(raiz, 'hooks', 'papeis.mjs'));
    cpSync(ARQUIVO, join(raiz, 'pipeline.json'));
    const hook = (tipo) => {
      const entrada = entradaDoHook({ subagent_type: tipo, description: 'x' });
      const r = spawnSync(process.execPath, [join(raiz, 'hooks', 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8' });
      return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
    };
    cpSync(AGENTES, join(raiz, 'agents'), { recursive: true });
    assert.deepEqual(hook('leitor-docs'), { status: 0, saida: null }, 'cópia intacta');
    mkdirSync(join(raiz, 'agents', 'general-purpose.md'));
    const geral = hook('general-purpose');
    assert.equal(geral.status, 0, 'a pasta general-purpose.md não derruba o hook');
    assert.equal(geral.saida?.permissionDecision, 'deny');
    rmSync(join(raiz, 'agents', 'general-purpose.md'), { recursive: true });
    rmSync(join(raiz, 'agents', 'leitor-docs.md'));
    mkdirSync(join(raiz, 'agents', 'leitor-docs.md'));
    const ilegivel = hook('leitor-docs');
    assert.equal(ilegivel.status, 0, 'o hook não cai com saída 1');
    assert.equal(ilegivel.saida?.permissionDecision, 'deny');
    assert.match(ilegivel.saida?.permissionDecisionReason, /cabeçalho ilegível/);
    rmSync(join(raiz, 'agents', 'leitor-docs.md'), { recursive: true });
    cpSync(join(AGENTES, 'leitor-docs.md'), join(raiz, 'agents', 'leitor-docs.md'));
    writeFileSync(join(raiz, 'agents', 'zz.md'), cabecalhoFalso('revisor-seguranca'));
    assert.equal(hook('revisor-seguranca').saida?.permissionDecision, 'deny', 'arquivo estranho');
    assert.match(hook('revisor-seguranca').saida?.permissionDecisionReason, /zz\.md/);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('com o cabeçalho lido do arquivo de verdade, o agente fixo em minúsculas, sem model nem effort, passa', () => {
  for (const subagent_type of FIXOS_DO_PROJETO) {
    assert.deepEqual(decidirAgente({ subagent_type, description: 'x' }, lerCabecalhoDoArquivo, REAL), passa, subagent_type);
  }
});

test('o revisor-tela passa direto em sonnet high, com as ferramentas do qa, e nega outro modelo, esforço ou ferramentas (D45)', () => {
  assert.deepEqual({ model: P.agentes['revisor-tela'].model, effort: P.agentes['revisor-tela'].effort, tools: P.agentes['revisor-tela'].tools }, { model: 'sonnet', effort: 'high', tools: 'Read, Grep, Glob, Bash' });
  assert.deepEqual(decide({ subagent_type: 'revisor-tela' }), passa, 'pelo cabeçalho');
  assert.deepEqual(decide({ subagent_type: 'revisor-tela', model: 'sonnet', effort: 'high' }), passa, 'explícito');
  for (const [model, effort] of [['opus', 'high'], ['haiku', 'high'], ['sonnet', 'xhigh'], ['sonnet', 'medium']]) {
    assert.equal(decide({ subagent_type: 'revisor-tela', model, effort }).decisao, 'deny', `${model} ${effort}`);
  }
  const cabecalho = (tools) => (tipo) => (tipo === 'revisor-tela' ? { ...cabecalhos['revisor-tela'], tools } : undefined);
  assert.equal(decidirAgente({ subagent_type: 'revisor-tela', description: 'x' }, cabecalho('Read, Grep, Glob')).decisao, 'deny', 'sem o Bash');
  assert.equal(decidirAgente({ subagent_type: 'revisor-tela', description: 'x' }, cabecalho('Read, Grep, Glob, Bash, Edit')).decisao, 'deny', 'com o Edit');
});

// ---------- o chat principal em opus xhigh (D45) ----------

const ESPERADO = `${orquestrador(P).model}:${orquestrador(P).effort}`;
const SEM_PAR = { model: undefined, effort: undefined };

test('decidirOrquestrador: o par esperado vem do papeis.mjs, do nível orquestracao (opus xhigh); esforço ou modelo errado nega com a correção; o que não deu para ler pede confirmação', () => {
  assert.equal(ESPERADO, 'opus:xhigh');
  const d = ({ model, effort, efforts } = {}) => decidirOrquestrador({ model, efforts: efforts ?? (effort === undefined ? [] : [effort]) });
  assert.deepEqual(d({ model: 'claude-opus-5-5', effort: 'xhigh' }), passa);
  assert.deepEqual(d({ model: 'claude-opus-5-5[1m]', effort: 'XHIGH' }), passa, 'caixa e sufixo do modelo não importam');
  for (const effort of ['low', 'medium', 'high', 'max']) {
    const r = d({ model: 'claude-opus-5-5', effort });
    assert.equal(r.decisao, 'deny', effort);
    assert.match(r.motivo, /\/effort xhigh/);
    assert.match(r.motivo, new RegExp(effort));
  }
  for (const model of ['claude-haiku-4-5', 'claude-sonnet-5-5', 'claude-fable-1']) {
    const r = d({ model, effort: 'xhigh' });
    assert.equal(r.decisao, 'deny', model);
    assert.match(r.motivo, /\/model opus/);
  }
  const dois = d({ model: 'claude-haiku-4-5', effort: 'low' });
  assert.equal(dois.decisao, 'deny');
  assert.match(dois.motivo, /\/model opus/);
  assert.match(dois.motivo, /\/effort xhigh/, 'os dois erros na mesma mensagem');
  for (const par of [{}, { effort: 'xhigh' }, { model: 'claude-opus-5-5' }, { model: '', effort: '  ' }, { model: null, effort: null }, undefined]) {
    const r = d(par);
    assert.equal(r.decisao, 'ask', JSON.stringify(par));
    assert.match(r.motivo, /confirme que o chat está em opus xhigh, D45/);
  }
  assert.equal(d({ model: 'claude-haiku-4-5' }).decisao, 'deny', 'modelo errado e esforço desconhecido: o deny vence o ask');
  assert.equal(d({ effort: 'high' }).decisao, 'deny', 'esforço errado e modelo desconhecido: o deny vence o ask');
  assert.equal(d({ model: 'claude-opus-5-5', efforts: ['xhigh', 'low'] }).decisao, 'deny', 'qualquer esforço conhecido que não seja xhigh nega');
  assert.equal(d({ model: 'claude-opus-5-5', efforts: ['low', 'xhigh'] }).decisao, 'deny', 'em qualquer ordem');
  assert.deepEqual(d({ model: 'claude-opus-5-5', efforts: ['xhigh', 'XHIGH '] }), passa, 'todos xhigh');
  assert.equal(decidirOrquestrador({ model: 'claude-opus-5-5' }).decisao, 'ask', 'sem a lista de esforços: desconhecido');
});

test('juntarDecisoes: deny vence ask, que vence passar', () => {
  const nega = { decisao: 'deny', motivo: 'a' };
  const pede = { decisao: 'ask', motivo: 'b' };
  assert.deepEqual(juntarDecisoes(passa, passa), passa);
  assert.deepEqual(juntarDecisoes(passa, pede), pede);
  assert.deepEqual(juntarDecisoes(pede, nega), nega);
  assert.deepEqual(juntarDecisoes(nega, pede), nega);
  assert.deepEqual(juntarDecisoes(nega, { decisao: 'deny', motivo: 'c' }), { decisao: 'deny', motivo: 'a; c' });
  assert.deepEqual(juntarDecisoes(pede, { decisao: 'ask', motivo: 'd' }), { decisao: 'ask', motivo: 'b; d' });
});

const L = linhaDoAssistente;

test('lerParDoRegistro: a última linha do assistente fora de subagente dá o modelo e o esforço; linha quebrada se pula; CRLF vale', () => {
  const texto = (...linhas) => linhas.join('\n');
  const opus = { model: 'claude-opus-5-5', effort: 'xhigh' };
  assert.deepEqual(lerParDoRegistro(texto(L('claude-haiku-4-5', 'low'), L('claude-opus-5-5', 'xhigh'))), opus, 'a última');
  assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', 'xhigh'), L('claude-haiku-4-5', 'low', { isSidechain: true }))), opus, 'subagente não conta');
  assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', 'xhigh', { isSidechain: false }))), opus, 'isSidechain false conta');
  assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', 'xhigh'), JSON.stringify({ type: 'user', message: { role: 'user', content: 'oi' } }), JSON.stringify({ type: 'system', effort: 'low' }))), opus, 'só type assistant');
  assert.deepEqual(lerParDoRegistro(texto('ssistant","message":{"model":"x"}}', L('claude-opus-5-5', 'xhigh'), '{ "type": "assistant", "message": { "model": "claude-haiku')), opus, 'o começo cortado e a última linha pela metade se pulam');
  assert.deepEqual(lerParDoRegistro(`${L('claude-opus-5-5', 'xhigh')}\r\n${L('claude-opus-5-5', 'high')}\r\n`), { model: 'claude-opus-5-5', effort: 'high' }, 'CRLF');
  const dePapelErrado = (type) => JSON.stringify({ type, effort: 'low', message: { model: 'claude-haiku-x', role: 'user', content: 'x' } });
  for (const type of ['user', 'system', 'summary', 'attachment']) {
    assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', 'xhigh'), dePapelErrado(type))), opus, `uma linha type ${type} com message.model depois da linha opus não vale`);
  }
  assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', 'xhigh'), L('<synthetic>', undefined))), opus, 'a mensagem sintética (erro de API) não é o modelo do chat');
  assert.deepEqual(lerParDoRegistro(texto(L('claude-opus-5-5', undefined))), { model: 'claude-opus-5-5', effort: undefined }, 'sem o campo effort, o esforço fica desconhecido');
  for (const vazio of ['', '\n\n', 'não é json', L('claude-opus-5-5', 'xhigh', { isSidechain: true }), JSON.stringify({ type: 'assistant' })]) {
    assert.deepEqual(lerParDoRegistro(vazio), SEM_PAR, JSON.stringify(vazio));
  }
  assert.deepEqual(lerParDoRegistro(undefined), SEM_PAR);
});

test('lerRegistroDoArquivo lê só o fim de um arquivo grande, e o arquivo que falta ou é pasta dá par desconhecido, sem exceção', () => {
  const enchimento = `${JSON.stringify({ type: 'user', message: { content: 'x'.repeat(2000) } })}\n`;
  const arquivo = registro(L('claude-haiku-4-5', 'low'));
  writeFileSync(arquivo, `${L('claude-haiku-4-5', 'low')}\n${enchimento.repeat(3000)}${L('claude-opus-5-5', 'xhigh')}\n`); // ~6 MB: o 1º assistente fica fora da janela
  assert.deepEqual(lerRegistroDoArquivo(arquivo), { model: 'claude-opus-5-5', effort: 'xhigh' });
  assert.deepEqual(lerRegistroDoArquivo(arquivo, 1024), { model: 'claude-opus-5-5', effort: 'xhigh' }, 'janela pequena: pega o fim e pula a linha cortada');
  assert.deepEqual(lerRegistroDoArquivo(join(PASTA_REGISTROS, 'nao-existe.jsonl')), SEM_PAR);
  assert.deepEqual(lerRegistroDoArquivo(PASTA_REGISTROS), SEM_PAR, 'uma pasta');
  for (const ruim of [undefined, null, '', 42]) assert.deepEqual(lerRegistroDoArquivo(ruim), SEM_PAR, String(ruim));
});

test('a janela do registro: a única linha do chat no começo de um arquivo de mais de 4 MB, coberta por linhas que não contam, dá par desconhecido', () => {
  const user = `${JSON.stringify({ type: 'user', message: { content: 'x'.repeat(2000) } })}\n`;
  const subagente = `${L('claude-haiku-4-5', 'low', { isSidechain: true })}\n`;
  const arquivo = registro(L('claude-opus-5-5', 'xhigh'));
  writeFileSync(arquivo, `${L('claude-opus-5-5', 'xhigh')}\n${user.repeat(1500)}${subagente.repeat(1300)}${user.repeat(1500)}`); // ~6,5 MB
  assert.ok(readFileSync(arquivo).length > 4 * 1024 * 1024 + 1024, 'o arquivo passa da janela');
  assert.deepEqual(lerRegistroDoArquivo(arquivo), SEM_PAR, 'a linha do chat ficou fora da janela de 4 MB: o par é desconhecido');
  assert.deepEqual(lerRegistroDoArquivo(arquivo, Number.POSITIVE_INFINITY), { model: 'claude-opus-5-5', effort: 'xhigh' }, 'sem janela o mesmo arquivo dá o par: é a janela que corta');
});

test('o hook de ponta a ponta, sem neto no pipeline.json: o subagente não abre subagente e só o chat principal (sem agent_id, agent_type ausente ou que não é agente do pipeline.json) segue (D11)', () => {
  // numa cópia do projeto com o pipeline.json de verdade SEM o neto (o arquivo de verdade pode estar com ele ligado)
  const semONeto = JSON.stringify(semNetoDe(JSON.parse(readFileSync(ARQUIVO, 'utf8'))), null, 2);
  const hook = (entrada) => hookNeto({ pipeline: semONeto, entrada });
  const chamada = { subagent_type: 'leitor-docs', description: 'x' };
  const com = (extra, par) => JSON.stringify({ ...JSON.parse(entradaDoHook(chamada, par)), ...extra });
  const dentro = hook(com({ agent_id: 'abc', agent_type: 'general-purpose' }));
  assert.equal(dentro.status, 0);
  assert.equal(dentro.saida?.permissionDecision, 'deny');
  assert.match(dentro.saida.permissionDecisionReason, /subagente não abre subagente: só o chat principal, o orquestrador, delega \(D11\)/);
  assert.equal(hook(com({ agent_id: 'abc', agent_type: 'orquestrador' })).saida?.permissionDecision, 'deny', 'agent_id vale mesmo com agent_type orquestrador');
  assert.equal(hook(com({ agent_id: 'abc' })).saida?.permissionDecision, 'deny', 'só o agent_id');
  const foraDoPar = hook(com({ agent_id: 'abc', agent_type: 'qa' }, { effort: 'low' }));
  assert.match(foraDoPar.saida.permissionDecisionReason, /subagente não abre subagente/);
  assert.doesNotMatch(foraDoPar.saida.permissionDecisionReason, /effort/, 'a checagem do par não roda');
  assert.deepEqual(hook(com({ agent_type: 'orquestrador' })), { status: 0, saida: null }, 'orquestrador no par certo passa');
  assert.equal(hook(com({ agent_type: 'orquestrador' }, { effort: 'low' })).saida?.permissionDecision, 'deny', 'e no par errado nega pelo par');
  assert.deepEqual(hook(com({})), { status: 0, saida: null }, 'sem agent_type (o chat principal sem --agent) segue');
  assert.deepEqual(hook(com({ agent_type: 'claude' })), { status: 0, saida: null }, 'agent_type que não é agente do pipeline.json (a sessão em segundo plano) é o chat principal');
  for (const extra of [{ agent_type: 'qa' }, { agent_type: 'revisor-seguranca' }, { agent_type: 'leitor-docs' }]) {
    const r = hook(com(extra));
    assert.equal(r.saida?.permissionDecision, 'deny', `agent_type ${extra.agent_type} (agente do pipeline.json) sem agent_id não é o chat principal`);
    assert.match(r.saida.permissionDecisionReason, /subagente não abre subagente/);
  }
  for (const agent_id of ['', '  ', null]) assert.deepEqual(hook(com({ agent_id })), { status: 0, saida: null }, `agent_id ${JSON.stringify(agent_id)} é sem agent_id`);
  assert.equal(hook(com({ agent_id: 7 })).saida?.permissionDecision, 'deny', 'agent_id que não é texto conta como subagente');
});

test('parDoChat: com effort.level na entrada só ele vale; sem ele valem CLAUDE_EFFORT e o registro, todos os que existem; o modelo vem do registro', () => {
  const doRegistro = () => ({ model: 'claude-opus-5-5', effort: 'high' });
  const opus = (efforts) => ({ model: 'claude-opus-5-5', efforts });
  assert.deepEqual(parDoChat({ effort: { level: 'xhigh' } }, { CLAUDE_EFFORT: 'low' }, doRegistro), opus(['xhigh']), 'a entrada vence e é a única');
  assert.deepEqual(parDoChat({}, { CLAUDE_EFFORT: 'xhigh' }, doRegistro), opus(['xhigh', 'high']), 'sem a entrada, a variável e o registro');
  assert.deepEqual(parDoChat({}, {}, doRegistro), opus(['high']), 'só o registro');
  assert.deepEqual(parDoChat({}, { CLAUDE_EFFORT: 'high' }, doRegistro), opus(['high']), 'iguais: uma vez só');
  assert.deepEqual(parDoChat({ effort: { level: '  ' } }, { CLAUDE_EFFORT: '' }, doRegistro), opus(['high']), 'vazio não conta');
  assert.deepEqual(parDoChat({}, { CLAUDE_EFFORT: ' XHIGH ' }, () => SEM_PAR), { model: undefined, efforts: ['xhigh'] }, 'normaliza');
  assert.deepEqual(parDoChat({ effort: 'xhigh' }, {}, () => SEM_PAR), { model: undefined, efforts: [] }, 'effort que não é objeto com level não vale');
  assert.deepEqual(parDoChat({ transcript_path: 'x' }, {}, (caminho) => ({ model: caminho, effort: undefined })), { model: 'x', efforts: [] }, 'o registro recebe o transcript_path');
  assert.deepEqual(parDoChat(undefined, undefined, () => SEM_PAR), { model: undefined, efforts: [] });
  assert.deepEqual(parDoChat({}, {}, () => { throw new Error('quebrou'); }), { model: undefined, efforts: [] }, 'erro ao ler o registro: desconhecido, nunca exceção');
  // a regra que importa (segurança): sem effort.level, CLAUDE_EFFORT xhigh não cobre um registro em low
  assert.equal(decidirOrquestrador(parDoChat({}, { CLAUDE_EFFORT: 'xhigh' }, () => ({ model: 'claude-opus-5-5', effort: 'low' }))).decisao, 'deny');
  assert.deepEqual(decidirOrquestrador(parDoChat({ effort: { level: 'xhigh' } }, { CLAUDE_EFFORT: 'low' }, () => ({ model: 'claude-opus-5-5', effort: 'low' }))), passa, 'com effort.level só ele vale');
});

test('ehChatPrincipal: sem agent_id e com agent_type ausente ou que não é agente do pipeline.json (D11)', () => {
  const p = P;
  const nomes = Object.keys(P.agentes);
  for (const entrada of [{}, undefined, null, { agent_type: 'orquestrador' }, { agent_id: '' }, { agent_id: '  ', agent_type: 'orquestrador' }, { agent_id: null }, { agent_type: '' }, { agent_type: null }, { agent_type: 'claude' }, { agent_type: 'outro' }, { agent_type: 'Orquestrador' }]) {
    assert.equal(ehChatPrincipal(entrada, p), true, JSON.stringify(entrada));
  }
  for (const entrada of [{ agent_id: 'a1' }, { agent_id: 'a1', agent_type: 'orquestrador' }, { agent_id: ' a1 ', agent_type: 'Explore' }, ...nomes.map((nome) => ({ agent_type: nome })), { agent_id: 7 }, { agent_id: {}, agent_type: 'outro' }, { agent_type: 7 }]) {
    assert.equal(ehChatPrincipal(entrada, p), false, JSON.stringify(entrada));
  }
});

test('decidirChamador sem neto: o chat principal segue (null) e a chamada de subagente nega com a mensagem da D11', () => {
  const motivo = 'subagente não abre subagente: só o chat principal, o orquestrador, delega (D11)';
  const chamada = { subagent_type: 'leitor-docs', description: 'x' };
  for (const entrada of [{ agent_id: 'a1' }, { agent_id: 'a1', agent_type: 'orquestrador' }, { agent_id: 'a1', agent_type: 'general-purpose' }, { agent_type: 'qa' }]) {
    assert.deepEqual(decidirChamador(entrada, chamada, P, ler), { decisao: 'deny', motivo }, JSON.stringify(entrada));
  }
  for (const entrada of [{}, undefined, { agent_type: 'orquestrador' }, { agent_type: 'claude' }, { agent_id: '' }]) assert.equal(decidirChamador(entrada, chamada, P, ler), null, JSON.stringify(entrada));
});

test('o hook de ponta a ponta confere o chat principal: o par do nível orquestracao passa; outro esforço ou modelo nega; o que não deu para ler pede confirmação; vale para toda chamada de Agent', () => {
  const hook = (entrada, env = {}) => {
    const { CLAUDE_EFFORT, ...resto } = process.env;
    const r = spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8', env: { PIPELINE_ESFORCO: 'alto', ...resto, ...env } });
    return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
  };
  const leitor = { subagent_type: 'leitor-docs', description: 'x' };
  const sonnet = { subagent_type: 'general-purpose', model: 'sonnet', effort: 'low', description: 'x' };
  assert.deepEqual(hook(entradaDoHook(leitor)), { status: 0, saida: null }, 'o par do nível orquestracao');
  for (const chamada of [leitor, sonnet]) {
    const alto = hook(entradaDoHook(chamada, { effort: OUTRO_ESFORCO }));
    assert.equal(alto.saida?.permissionDecision, 'deny', 'effort high');
    assert.match(alto.saida.permissionDecisionReason, new RegExp(`/effort ${ESFORCO_DO_CHAT}`));
    const haiku = hook(entradaDoHook(chamada, { model: 'claude-haiku-4-5' }));
    assert.equal(haiku.saida?.permissionDecision, 'deny', 'modelo haiku');
    assert.match(haiku.saida.permissionDecisionReason, /\/model opus/);
    assert.equal(hook(entradaDoHook(chamada, { model: null })).saida?.permissionDecision, 'ask', 'sem registro');
    assert.equal(hook(entradaDoHook(chamada, { nivelNaEntrada: false })).saida?.permissionDecision, 'ask', 'esforço só no registro, sem o campo effort na linha: desconhecido');
  }
  const semNivel = entradaDoHook(leitor, { nivelNaEntrada: false });
  assert.deepEqual(hook(semNivel, { CLAUDE_EFFORT: ESFORCO_DO_CHAT }), { status: 0, saida: null }, 'o esforço pela variável de ambiente');
  assert.equal(hook(semNivel, { CLAUDE_EFFORT: OUTRO_ESFORCO }).saida?.permissionDecision, 'deny');
  const registroLow = JSON.parse(semNivel);
  registroLow.transcript_path = registro(L('claude-opus-5-5', 'low'));
  const baixo = hook(JSON.stringify(registroLow), { CLAUDE_EFFORT: ESFORCO_DO_CHAT });
  assert.equal(baixo.saida?.permissionDecision, 'deny', 'sem effort.level, CLAUDE_EFFORT certo não cobre o registro em low');
  assert.match(baixo.saida.permissionDecisionReason, new RegExp(`/effort ${ESFORCO_DO_CHAT}`));
  registroLow.effort = { level: ESFORCO_DO_CHAT };
  assert.deepEqual(hook(JSON.stringify(registroLow), { CLAUDE_EFFORT: 'low' }), { status: 0, saida: null }, 'com effort.level só ele vale');
  const noRegistro = JSON.parse(semNivel);
  noRegistro.transcript_path = registro(L('claude-opus-5-5', ESFORCO_DO_CHAT), L('claude-haiku-4-5', 'low', { isSidechain: true }));
  assert.deepEqual(hook(JSON.stringify(noRegistro)), { status: 0, saida: null }, 'o par todo pelo registro, ignorando a linha de subagente');
  noRegistro.transcript_path = join(PASTA_REGISTROS, 'nao-existe.jsonl');
  const faltando = hook(JSON.stringify(noRegistro));
  assert.equal(faltando.status, 0, 'registro ilegível: o hook decide, não cai');
  assert.equal(faltando.saida?.permissionDecision, 'ask');
  assert.match(faltando.saida.permissionDecisionReason, new RegExp(`confirme que o chat está em opus ${ESFORCO_DO_CHAT}, D45`));
  const negado = hook(entradaDoHook({ subagent_type: 'fork', prompt: 'x' }, { effort: OUTRO_ESFORCO }));
  assert.equal(negado.saida?.permissionDecision, 'deny', 'deny com deny');
  assert.match(negado.saida.permissionDecisionReason, /fork herda/);
  assert.match(negado.saida.permissionDecisionReason, new RegExp(`/effort ${ESFORCO_DO_CHAT}`), 'os dois motivos');
  const opus = hook(entradaDoHook({ subagent_type: 'general-purpose', model: 'opus', effort: 'high', description: 'x' }, { model: null }));
  assert.equal(opus.saida?.permissionDecision, 'ask', 'ask com ask');
});

// ---------- o teto de 50 mil tokens (D60) ----------

const LIMITE = TETO_TOKENS * 3; // caracteres (ou bytes) que cabem no teto
const grande = (bytes) => 'a'.repeat(bytes);
/** Um leitor de tamanho de mentira: `{ caminho: bytes }`; o que não está na tabela não existe. */
const tamanhos = (tabela) => (caminho) => (Object.hasOwn(tabela, caminho) ? { real: caminho, bytes: tabela[caminho] } : null);
const doTeto = (prompt, tabela = {}, tipo = {}) => decidirAgente({ description: 'revisar', subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', prompt, ...tipo }, ler, P, tamanhos(tabela));

test('teto da D60: o pedido até 50 mil tokens passa; um caractere acima nega, com a estimativa, o teto e a D60', () => {
  assert.deepEqual(doTeto(grande(LIMITE)), passa);
  const r = doTeto(grande(LIMITE + 1));
  assert.equal(r.decisao, 'deny');
  assert.match(r.motivo, /50000/);
  assert.match(r.motivo, /50001/);
  assert.match(r.motivo, /D60/);
  assert.match(r.motivo, /Resuma para a função deste agente/);
  assert.match(r.motivo, /mapa \(arquivos, linhas, o que mudou\)/);
});

test('teto da D60: arquivo grande fora do repositório citado por caminho soma ao pedido, mesmo com o pedido pequeno', () => {
  const pacote = '/tmp/fora/pacote.md';
  assert.deepEqual(doTeto(`leia ${pacote}`, { [pacote]: 1000 }), passa);
  assert.equal(doTeto(`leia ${pacote}`, { [pacote]: LIMITE }).decisao, 'deny');
  assert.equal(doTeto(`leia ${pacote}:12-40.`, { [pacote]: LIMITE }).decisao, 'deny', ':linha e ponto final não escondem o arquivo');
  assert.equal(doTeto(`leia ${pacote}`, { '/outro/arquivo.md': LIMITE }).decisao, null, 'o que o pedido não cita não conta');
  const acentuado = '/tmp/fora/relatório-final.md';
  assert.equal(doTeto(`leia ${acentuado}:12.`, { [acentuado]: LIMITE }).decisao, 'deny', 'o acento no nome não esconde o arquivo');
});

test('teto da D60: o arquivo que não existe, a pasta e o do repositório não contam (o leitor devolve nada)', () => {
  assert.deepEqual(doTeto('leia /tmp/fora/nao-existe.md e /tmp/fora e /raiz/repo/app/x.js', {}), passa);
});

test('teto da D60: o mesmo arquivo citado duas vezes conta uma só, e dois arquivos somam', () => {
  const a = '/tmp/fora/a.md';
  const b = '/tmp/fora/b.md';
  const metade = Math.floor(LIMITE * 0.6);
  assert.deepEqual(doTeto(`${a} ${a} ${a}`, { [a]: metade }), passa);
  assert.equal(doTeto(`${a} ${b}`, { [a]: metade, [b]: metade }).decisao, 'deny');
  const duasEntradas = (caminho) => (caminho === '/link/a.md' || caminho === a ? { real: a, bytes: metade } : null);
  assert.deepEqual(decidirTeto({ prompt: `${a} /link/a.md` }, duasEntradas), passa, 'dois nomes do mesmo arquivo (o realpath) contam uma vez');
});

test('teto da D60: vale para o agente fixo, o deny vence o ask e a regra do tipo continua mandando', () => {
  const longo = grande(LIMITE + 1);
  assert.equal(decidirAgente({ subagent_type: 'revisor-arquitetura', prompt: longo }, ler, P, tamanhos({})).decisao, 'deny');
  assert.deepEqual(decidirAgente({ subagent_type: 'revisor-arquitetura', prompt: 'curto' }, ler, P, tamanhos({})), passa);
  assert.equal(doTeto(longo, {}, { model: 'opus' }).decisao, 'deny', 'o ask do opus perde para o deny do teto');
  assert.equal(doTeto('curto', {}, { model: 'opus' }).decisao, 'ask', 'sem passar do teto o ask fica');
  assert.match(doTeto(longo, {}, { model: 'haiku' }).motivo, /haiku só vale no leitor-docs/, 'a negativa do tipo vem primeiro');
});

test('caminhosCitados: só caminho absoluto, sem relativo, sem repetir, sem o ponto e o :linha do fim', () => {
  assert.deepEqual(caminhosCitados('veja /tmp/a/b.md:10-20, /tmp/a/b.md e docs/decisoes.md, ../x/y e src/(app)/z.jsx. Fim /tmp/c.'), ['/tmp/a/b.md', '/tmp/c']);
  assert.deepEqual(caminhosCitados('sem caminho nenhum, só e/ou'), []);
  assert.deepEqual(caminhosCitados('leia /tmp/pacotes/relatório-final.md e /tmp/ação/x.md:12'), ['/tmp/pacotes/relatório-final.md', '/tmp/ação/x.md'], 'o acento não corta o caminho, e o :12 do fim sai');
  assert.deepEqual(caminhosCitados('veja /tmp/a.md:3-9; depois (/tmp/b.md), "/tmp/c.md" e `/tmp/d.md`:'), ['/tmp/a.md', '/tmp/b.md', '/tmp/c.md', '/tmp/d.md']);
  assert.deepEqual(caminhosCitados('o caminho /tmp/com espaço/x.md'), ['/tmp/com'], 'limite: o caminho com espaço se corta no espaço');
});

test('tamanhoDoArquivo (o fs de verdade): conta o arquivo fora da raiz pelo realpath; ignora pasta, o que falta e o de dentro da raiz', () => {
  const base = mkdtempSync(join(tmpdir(), 'teto-'));
  try {
    const raiz = join(base, 'repo');
    const fora = join(base, 'fora');
    mkdirSync(join(raiz, 'app'), { recursive: true });
    mkdirSync(fora);
    writeFileSync(join(raiz, 'app', 'x.js'), grande(500));
    writeFileSync(join(fora, 'pacote.md'), grande(700));
    symlinkSync(join(fora, 'pacote.md'), join(base, 'atalho.md'));
    symlinkSync(raiz, join(base, 'raiz-por-link'));
    assert.equal(tamanhoDoArquivo(join(fora, 'pacote.md'), raiz).bytes, 700);
    assert.equal(tamanhoDoArquivo(join(base, 'atalho.md'), raiz).real, tamanhoDoArquivo(join(fora, 'pacote.md'), raiz).real, 'o link e o alvo dão o mesmo realpath');
    assert.equal(tamanhoDoArquivo(join(raiz, 'app', 'x.js'), raiz), null, 'o arquivo do repositório não conta');
    assert.equal(tamanhoDoArquivo(join(base, 'raiz-por-link', 'app', 'x.js'), raiz), null, 'o do repositório por link também não');
    assert.equal(tamanhoDoArquivo(fora, raiz), null, 'pasta');
    assert.equal(tamanhoDoArquivo(join(fora, 'nao-existe.md'), raiz), null);
    const l = decidirTeto({ prompt: `${join(fora, 'pacote.md')} ${join(base, 'atalho.md')}` }, (c) => tamanhoDoArquivo(c, raiz));
    assert.deepEqual(l, passa);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('o hook de ponta a ponta nega o pedido acima do teto e deixa passar o pequeno', () => {
  const rodar = (prompt) => spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], { input: entradaDoHook({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', description: 'x', prompt }), encoding: 'utf8', env: { ...process.env, PIPELINE_ESFORCO: 'alto' } });
  assert.equal(rodar('curto').stdout, '');
  const r = JSON.parse(rodar(grande(LIMITE + 1)).stdout);
  assert.equal(r.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(r.hookSpecificOutput.permissionDecisionReason, /D60/);
});

// ---------- o worktree pede o branch de partida (D63) ----------

const doWorktree = (prompt, { tabela = {}, textos = {}, isolation = 'worktree' } = {}) => decidirAgente(
  { description: 'codigo', subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'high', prompt, ...(isolation === null ? {} : { isolation }) },
  ler, P, tamanhos(tabela), (caminho) => textos[caminho] ?? '', undefined, fontesDoModelo,
);

test('worktree (D63): sem git switch -c nem git checkout -b no pedido ou no pacote nega, com a D63 e o que dizer', () => {
  const r = doWorktree('escreva o código da pasta .claude/hooks');
  assert.equal(r.decisao, 'deny');
  assert.match(r.motivo, /o worktree do agente nasce da main \(D63\)/);
  assert.match(r.motivo, /git switch -c <branch> <branch da tarefa>/);
  const pacote = '/tmp/fora/pacote.md';
  assert.equal(doWorktree(`siga ${pacote}`, { tabela: { [pacote]: 100 }, textos: { [pacote]: 'faça tudo certo\n' } }).decisao, 'deny', 'o pacote sem a frase também nega');
});

test('worktree (D63): a frase no pedido, ou só no pacote (fora do repositório), passa; git checkout -b vale; o de dentro do repositório não é lido', () => {
  assert.deepEqual(doWorktree('1º passo: `git switch -c PedroBra12/x main`'), passa);
  assert.deepEqual(doWorktree('1º passo: git checkout -b PedroBra12/x origin/main'), passa);
  const pacote = '/tmp/fora/pacote.md';
  assert.deepEqual(doWorktree(`siga ${pacote}`, { tabela: { [pacote]: 100 }, textos: { [pacote]: 'o 1º passo é git switch -c PedroBra12/x PedroBra12/y\n' } }), passa);
  const dentro = '/raiz/repo/docs/x.md';
  assert.equal(doWorktree(`siga ${dentro}`, { textos: { [dentro]: 'git switch -c a b' } }).decisao, 'deny', 'arquivo que o leitor de tamanho não conta (repositório) não vale');
});

test('worktree (D63): sem isolation, ou com outro valor, a regra do git switch -c não se aplica (o general-purpose segue como antes)', () => {
  const geral = (isolation) => decidirAgente({ description: 'codigo', subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', prompt: 'escreva o código', ...(isolation === null ? {} : { isolation }) }, ler, P, tamanhos({}), () => '', undefined, fontesDoModelo);
  assert.deepEqual(geral(null), passa);
  assert.deepEqual(geral('remote'), passa);
});

test('worktree (D63): o hook de ponta a ponta nega o subagente isolado sem a frase e deixa passar com ela', () => {
  const rodar = (prompt) => spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], { input: entradaDoHook({ subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'high', description: 'x', isolation: 'worktree', prompt }), encoding: 'utf8', env: { ...process.env, PIPELINE_ESFORCO: 'alto' } });
  const r = JSON.parse(rodar('escreva o código').stdout);
  assert.equal(r.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(r.hookSpecificOutput.permissionDecisionReason, /D63/);
  assert.equal(rodar('git switch -c a/b main').stdout, '');
});

// ---------- o esforço do pipeline em .claude/estado/esforco (D64) ----------

test('esforço do pipeline (D64): ausente só permite leitor-docs; rapido nega todos os revisores (fixos e ponytail-review) e o qa; medio nega arquitetura; alto e undefined deixam passar; inválido nega fechado', () => {
  assert.deepEqual(decidirEsforcoPipeline({ subagent_type: 'leitor-docs' }, '<ausente>'), passa, 'ausente deixa leitor-docs');
  for (const tipo of ['general-purpose', 'qa', 'revisor-seguranca', 'revisor-arquitetura', 'revisor-tela', 'designer-ui']) {
    const r = decidirEsforcoPipeline({ subagent_type: tipo, model: 'sonnet', effort: 'high' }, '<ausente>');
    assert.equal(r.decisao, 'deny', `ausente nega ${tipo}`);
    assert.match(r.motivo, /defina primeiro o esforço do pipeline em \.claude\/estado\/esforco/);
  }
  for (const tipo of ['revisor-seguranca', 'revisor-arquitetura', 'revisor-tela', 'qa']) {
    const r = decidirEsforcoPipeline({ subagent_type: tipo }, 'rapido');
    assert.equal(r.decisao, 'deny', `rapido nega ${tipo}`);
    assert.match(r.motivo, /esforço rapido \(D64\)/);
  }
  assert.equal(decidirEsforcoPipeline({ subagent_type: 'general-purpose', prompt: 'aplique a skill ponytail-review a lib/x.js' }, 'rapido').decisao, 'deny', 'rapido nega ponytail-review no prompt');
  assert.equal(decidirEsforcoPipeline({ subagent_type: 'general-purpose', description: 'ponytail-review da pasta' }, 'rapido').decisao, 'deny', 'rapido nega ponytail-review na description');
  assert.deepEqual(decidirEsforcoPipeline({ subagent_type: 'leitor-docs' }, 'rapido'), passa, 'rapido deixa leitor-docs');
  assert.deepEqual(decidirEsforcoPipeline({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', prompt: 'escreva o código' }, 'rapido'), passa, 'rapido deixa agente de código');
  assert.deepEqual(decidirEsforcoPipeline({ subagent_type: 'designer-ui' }, 'rapido'), passa, 'rapido deixa designer-ui');

  for (const tipo of ['revisor-arquitetura']) {
    const r = decidirEsforcoPipeline({ subagent_type: tipo }, 'medio');
    assert.equal(r.decisao, 'deny', `medio nega ${tipo}`);
    assert.match(r.motivo, /esforço medio \(D64\)/);
  }
  for (const tipo of ['revisor-seguranca', 'revisor-tela', 'qa', 'leitor-docs', 'designer-ui']) {
    assert.deepEqual(decidirEsforcoPipeline({ subagent_type: tipo }, 'medio'), passa, `medio deixa ${tipo}`);
  }
  assert.deepEqual(decidirEsforcoPipeline({ subagent_type: 'general-purpose', prompt: 'aplique ponytail-review' }, 'medio'), passa, 'medio deixa ponytail-review');

  for (const tipo of FIXOS_DO_PROJETO) {
    assert.deepEqual(decidirEsforcoPipeline({ subagent_type: tipo }, 'alto'), passa, `alto deixa ${tipo}`);
    assert.deepEqual(decidirEsforcoPipeline({ subagent_type: tipo }, undefined), passa, `undefined deixa ${tipo}`);
  }
  assert.equal(decidirEsforcoPipeline({ subagent_type: 'qa' }, 'invalido').decisao, 'deny', 'valor inválido nega fechado');
});

test('esforço do pipeline (D64): lerEsforcoDoEstado e o hook de ponta a ponta respeitam .claude/estado/esforco e PIPELINE_ESFORCO', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'esforco-estado-'));
  try {
    assert.equal(lerEsforcoDoEstado(raiz, {}), '<ausente>', 'sem arquivo e sem env');
    const semEstado = (tool_input) => {
      const { PIPELINE_ESFORCO, ...resto } = process.env;
      const r = spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], {
        input: entradaDoHook(tool_input),
        encoding: 'utf8',
        env: { ...resto, CLAUDE_PROJECT_DIR: raiz },
      });
      return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput;
    };
    assert.equal(semEstado({ subagent_type: 'leitor-docs', description: 'x' }), null, 'sem estado: leitor-docs passa');
    assert.equal(semEstado({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', description: 'x' })?.permissionDecision, 'deny', 'sem estado: general-purpose nega');
    assert.match(semEstado({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', description: 'x' }).permissionDecisionReason, /defina primeiro o esforço do pipeline/);

    mkdirSync(join(raiz, '.claude', 'estado'), { recursive: true });
    writeFileSync(join(raiz, '.claude', 'estado', 'esforco'), '   \n');
    assert.equal(lerEsforcoDoEstado(raiz, {}), '<ausente>', 'arquivo vazio também é ausente');
    writeFileSync(join(raiz, '.claude', 'estado', 'esforco'), '  MEDIO \n');
    assert.equal(lerEsforcoDoEstado(raiz, {}), 'medio');
    assert.equal(lerEsforcoDoEstado(raiz, { PIPELINE_ESFORCO: 'rapido' }), 'rapido', 'env vence o arquivo');

    const rodar = (tool_input, esforco) => {
      writeFileSync(join(raiz, '.claude', 'estado', 'esforco'), `${esforco}\n`);
      const r = spawnSync(process.execPath, [join(AQUI, 'guarda-agentes.mjs')], {
        input: entradaDoHook(tool_input),
        encoding: 'utf8',
        env: { ...process.env, CLAUDE_PROJECT_DIR: raiz },
      });
      return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput;
    };
    assert.equal(rodar({ subagent_type: 'revisor-arquitetura', description: 'x' }, 'medio')?.permissionDecision, 'deny');
    assert.equal(rodar({ subagent_type: 'revisor-lgpd', description: 'x' }, 'medio')?.permissionDecision, 'deny');
    assert.equal(rodar({ subagent_type: 'revisor-seguranca', description: 'x' }, 'medio'), null);
    assert.equal(rodar({ subagent_type: 'qa', description: 'x' }, 'medio'), null);
    assert.equal(rodar({ subagent_type: 'qa', description: 'x' }, 'rapido')?.permissionDecision, 'deny');
    assert.equal(rodar({ subagent_type: 'revisor-seguranca', description: 'x' }, 'rapido')?.permissionDecision, 'deny');
    assert.equal(rodar({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', description: 'x', prompt: 'código' }, 'rapido'), null);
    assert.equal(rodar({ subagent_type: 'revisor-arquitetura', description: 'x' }, 'alto'), null);
    assert.equal(rodar({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'high', description: 'x', prompt: 'código' }, 'lixo')?.permissionDecision, 'deny');
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

// ---------- o agente desenvolvedor e o worktree só dele (D8) ----------

const dev = (entrada = {}, lerFontes = fontesDoModelo, esforco = undefined) => decidirAgente(
  { description: 'codigo', subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'medium', isolation: 'worktree', prompt: '1º passo: `git switch -c pr/x pr/y`', ...entrada },
  ler, P, undefined, undefined, esforco, lerFontes,
);
const REGRAS_DO_MODELO = '## Regras que não se negociam\n\n2. **Um `AGENTS.md` por pasta de trabalho** a.\n4. **Dado inventado** b.\n5. **Local primeiro:** c.\n6. **Segredos** d.\n7. **Recurso pago** e.\n';
const comItem = (item) => sincronizar(AGENTE, '# <Nome do projeto>\n\n## Regras que não se negociam\n\n2. **Um `AGENTS.md` por pasta de trabalho** a.\n4. **Dado inventado** b.\n5. **Local primeiro:** c.\n6. **Segredos** d.\n7. **Recurso pago** e.\n').replace('<!-- projeto:inicio -->', `<!-- projeto:inicio -->\n${item}\n`);

test('desenvolvedor (D8): passa com effort low, medium ou high e model ausente ou sonnet', () => {
  for (const effort of ['low', 'medium', 'high']) {
    assert.deepEqual(dev({ effort }), passa, effort);
    assert.deepEqual(dev({ effort, model: undefined }), passa, `${effort} sem model`);
    assert.deepEqual(dev({ effort, model: 'sonnet' }), passa, `${effort} sonnet`);
  }
});

test('desenvolvedor (D11): o esforço e o modelo da chamada vêm do piso, do teto e do model da entrada no pipeline.json', () => {
  const comEntrada = (campos) => ({ ...P, agentes: { ...P.agentes, [CODIGO]: { ...P.agentes[CODIGO], ...campos } } });
  // o agente de verdade com o cabeçalho gerado da entrada de `p`: a guarda compara os dois byte a byte
  const agenteDe = (p) => AGENTE.replace(/^---\n[\s\S]*?\n---\n/, cabecalho(p.agentes[CODIGO] ?? P.agentes[CODIGO]));
  const chama = (p, entrada = {}) => decidirAgente({ description: 'codigo', subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'medium', isolation: 'worktree', prompt: '1º passo: `git switch -c pr/x pr/y`', ...entrada },
    ler, p, undefined, undefined, undefined, fontesDe({ agente: agenteDe(p) }));
  const doProjeto = comEntrada({ piso: 'sonnet:medium', teto: 'sonnet:medium' });
  assert.deepEqual(chama(P, { effort: 'low' }), passa, 'a entrada do projeto vai de low a high');
  assert.deepEqual(chama(doProjeto, { effort: 'medium' }), passa);
  const abaixo = chama(doProjeto, { effort: 'low' });
  assert.equal(abaixo.decisao, 'deny');
  assert.match(abaixo.motivo, /passe effort medium na chamada \(o do cabeçalho não vale; low, high, xhigh e max não, D8\)/);
  const estreito = comEntrada({ piso: 'sonnet:medium', teto: 'sonnet:high' });
  assert.match(chama(estreito, { effort: 'low' }).motivo, /passe effort medium ou high na chamada/);
  assert.equal(chama(estreito, { effort: 'xhigh' }).decisao, 'deny');
  assert.match(chama(comEntrada({ model: 'opus', effort: 'high', piso: 'opus:medium', teto: 'opus:high' }), { model: 'sonnet', effort: 'high' }).motivo, /roda só em opus: tire o model "sonnet"/, 'o model vem da entrada');
  assert.match(chama({ ...P, agentes: { ...P.agentes, [CODIGO]: undefined } }).motivo, /falta em agentes/, 'sem a entrada no pipeline.json');
  const outroCabecalho = comEntrada({ tools: 'Read, Edit, Write, Bash, Grep' });
  assert.deepEqual(chama(outroCabecalho), passa, 'o cabeçalho acompanha a entrada: tools novas, agente com o cabeçalho novo');
  assert.match(decidirAgente({ description: 'codigo', subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'medium', isolation: 'worktree', prompt: '1º passo: `git switch -c pr/x pr/y`' }, ler, outroCabecalho, undefined, undefined, undefined, fontesDoModelo).motivo, /cabeçalho não é o do modelo/, 'o arquivo com o cabeçalho antigo nega');
});

test('chamada comum (D11): esforços, o que passa e o que pede confirmação vêm de `comum` no pipeline.json', () => {
  const com = (campos) => ({ ...P, comum: { ...P.comum, ...campos } });
  const chama = (p, entrada) => decidirAgente({ subagent_type: 'general-purpose', description: 'buscar', prompt: 'x', ...entrada }, ler, p);
  assert.deepEqual(chama(P, { model: 'sonnet', effort: 'high' }), passa);
  assert.match(chama(P, { model: 'sonnet', effort: 'xhigh' }).motivo, /effort "xhigh" não vale: use low, medium ou high \(xhigh e max não\)/);
  assert.match(chama(P, { model: 'sonnet' }).motivo, /passe model e effort; o padrão é sonnet/);
  assert.match(chama(P, { model: 'fable', effort: 'low', description: 'por quê' }).motivo, /^subagente em fable: um sonnet não resolveria\? Motivo dado: por quê$/);
  assert.match(chama(P, { model: 'haiku', effort: 'low' }).motivo, /haiku só vale no leitor-docs/);
  assert.match(chama(P, { model: 'gpt-9', effort: 'low' }).motivo, /model "gpt-9" desconhecido: passe sonnet/);
  assert.equal(chama(com({ esforcos: ['low'] }), { model: 'sonnet', effort: 'medium' }).decisao, 'deny', 'o esforço fora de `esforcos` nega');
  assert.match(chama(com({ esforcos: ['low'] }), { model: 'sonnet', effort: 'medium' }).motivo, /use low \(medium, high, xhigh e max não\)/);
  assert.deepEqual(chama(com({ passa: ['sonnet', 'haiku'] }), { model: 'haiku', effort: 'low' }), passa, 'o que está em `passa` passa');
  assert.equal(chama(com({ confirma: ['opus'] }), { model: 'fable', effort: 'low' }).decisao, 'deny', 'fable fora de `confirma` e de `passa`: desconhecido');
  assert.equal(chama(com({ confirma: ['opus', 'haiku'], passa: ['sonnet'] }), { model: 'haiku', effort: 'low' }).decisao, 'ask', 'o que está em `confirma` pede a confirmação');
});

test('desenvolvedor (D8): nega sem effort (sem cair no do cabeçalho), com xhigh ou max, com opus ou haiku, com a caixa trocada e sem worktree', () => {
  assert.match(dev({ effort: undefined }).motivo, /effort/);
  for (const effort of ['xhigh', 'max', '']) assert.equal(dev({ effort }).decisao, 'deny', `effort "${effort}"`);
  for (const model of ['opus', 'haiku', 'fable', 'claude-opus-5']) assert.deepEqual(dev({ model }).decisao, 'deny', `${model}: nega, sem ask`);
  for (const subagent_type of ['Desenvolvedor', 'DESENVOLVEDOR']) assert.equal(dev({ subagent_type }).decisao, 'deny', subagent_type);
  for (const isolation of [undefined, 'remote', '']) assert.match(dev({ isolation }).motivo, /worktree/, `isolation ${isolation}`);
});

test('desenvolvedor (D8): nega o agente com problema no corpo ou no cabeçalho, e o arquivo que não lê (falha fechado)', () => {
  const r = dev({}, fontesDe({ agente: AGENTE.replace('<!-- projeto:fim -->', 'uma frase solta\n<!-- projeto:fim -->') }));
  assert.equal(r.decisao, 'deny');
  assert.match(r.motivo, /uma frase solta/);
  assert.equal(dev({}, fontesDe({ agente: AGENTE.replace('model: sonnet', 'model: opus') })).decisao, 'deny', 'o cabeçalho tem de ser o do modelo');
  assert.equal(dev({}, fontesDe({ agente: AGENTE.replace('<!-- regras:fim -->', '') })).decisao, 'deny', 'marcador que falta');
  assert.match(dev({}, () => { throw new Error('ENOENT: CLAUDE.md'); }).motivo, /ENOENT/);
});

test('desenvolvedor (D8, Q9): adotado e vazio nega e manda preencher; os outros três estados passam', () => {
  const cheio = comItem(`- ${ITEM_DO_AJUSTE} [ajuste 2026-01-01]`);
  const negou = dev({}, fontesDe({ adotado: true }));
  assert.equal(negou.decisao, 'deny');
  assert.match(negou.motivo, /preencha a parte do projeto \(skill `pipeline`, seção 2; `node \.claude\/hooks\/ajusta-pipeline\.mjs --sincronizar-desenvolvedor`\)/);
  assert.deepEqual(dev({}, fontesDe({ adotado: true, agente: cheio })), passa, 'adotado e preenchido');
  assert.deepEqual(dev({}, fontesDe({ adotado: false })), passa, 'não adotado e vazio');
  assert.deepEqual(dev({}, fontesDe({ adotado: false, agente: cheio })), passa, 'não adotado e preenchido');
});

test('desenvolvedor (D8): o item sem fonte, ou com fonte que não confere, nega com o item no motivo (CLAUDE.md, arquitetura e ajuste)', () => {
  const projeto = (linha) => dev({}, fontesDe({ adotado: true, agente: comItem(linha) }));
  assert.deepEqual(projeto(`- ${ITEM_DO_AJUSTE} [ajuste 2026-01-01]`), passa);
  for (const [rotulo, linha, motivo] of [
    ['sem marca', '- um item que ninguém mandou', /item sem fonte.*um item que ninguém/],
    ['ajuste com data sem registro', `- ${ITEM_DO_AJUSTE} [ajuste 2026-02-02]`, /fonte não confere.*2026-02-02/],
    ['ajuste com outro texto', '- outro texto [ajuste 2026-01-01]', /fonte não confere.*outro texto/],
    ['arquitetura sem a linha', '- Linguagem: Java. [docs/arquitetura.md]', /fonte não confere.*arquitetura/],
  ]) {
    const r = projeto(linha);
    assert.equal(r.decisao, 'deny', rotulo);
    assert.match(r.motivo, motivo, rotulo);
  }
});

test('desenvolvedor (D8): adotado com regra do domínio no CLAUDE.md e sem o bloco dominio no agente nega e manda sincronizar', () => {
  const claude = `# Projeto Ficticio\n\n${REGRAS_DO_MODELO}8. **Isolamento** entre donos de dado.\n\n## Como rodar\n`;
  const semBloco = comItem(`- ${ITEM_DO_AJUSTE} [ajuste 2026-01-01]`);
  const negou = dev({}, fontesDe({ claude, agente: semBloco }));
  assert.equal(negou.decisao, 'deny');
  assert.match(negou.motivo, /falta o bloco das regras do domínio: rode `node \.claude\/hooks\/ajusta-pipeline\.mjs --sincronizar-desenvolvedor`/);
  assert.deepEqual(dev({}, fontesDe({ claude, agente: sincronizar(semBloco, claude) })), passa, 'com o bloco');
  assert.deepEqual(dev({}, fontesDe({ claude: claude.replace('8. **Isolamento** entre donos de dado.\n', ''), agente: semBloco })), passa, 'sem regra do domínio');
});

test('desenvolvedor (D8): adotado, a regra 8 com subitem de 2 espaços (extração em erro) e sem o bloco dominio, a guarda nega com a frase do erro', () => {
  const claude = `# Projeto Ficticio\n\n${REGRAS_DO_MODELO}8. **Isolamento** entre donos de dado.\n  - subitem com 2 espaços.\n\n## Como rodar\n`;
  const r = dev({}, fontesDe({ claude, agente: comItem(`- ${ITEM_DO_AJUSTE} [ajuste 2026-01-01]`) }));
  assert.equal(r.decisao, 'deny');
  assert.match(r.motivo, /linha solta na seção "## Regras que não se negociam"/);
});

test('lerFontesDoDesenvolvedor: o leitor do ajuste só lê o registro da data citada (AAAA-MM-DD) e devolve null se não lê', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-fontes-'));
  try {
    mkdirSync(join(raiz, 'docs', 'pipeline', 'ajustes'), { recursive: true });
    writeFileSync(join(raiz, 'CLAUDE.md'), '# P\n');
    writeFileSync(join(raiz, 'docs', 'arquitetura.md'), '# A\n');
    writeFileSync(join(raiz, 'docs', 'pipeline', 'ajustes', '2026-03-04-desenvolvedor.md'), '- entra: x\n');
    writeFileSync(join(raiz, 'docs', 'pipeline', 'ajustes', 'outro.md'), 'segredo');
    const { fontes } = lerFontesDoDesenvolvedor(raiz);
    assert.equal(fontes.ajuste('2026-03-04'), '- entra: x\n');
    assert.equal(fontes.ajuste('2026-03-05'), null, 'registro que não existe');
    for (const ruim of ['../ajustes/outro', '2026-3-4', '../../CLAUDE.md', '', undefined]) assert.equal(fontes.ajuste(ruim), null, `${ruim}`);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('desenvolvedor (D8): com worktree só passa o desenvolvedor; general-purpose, tipo ausente, fixo e qualquer tipo com worktree negam; general-purpose sem worktree passa', () => {
  const geral = (entrada) => decidirAgente({ description: 'codigo', model: 'sonnet', effort: 'high', prompt: 'git switch -c a b', ...entrada }, ler, P, undefined, undefined, undefined, fontesDoModelo);
  for (const subagent_type of ['general-purpose', undefined, 'Explore', 'qa', 'revisor-tela', 'leitor-docs']) {
    const r = geral({ subagent_type, isolation: 'worktree' });
    assert.equal(r.decisao, 'deny', String(subagent_type));
    assert.match(r.motivo, /só passa o `desenvolvedor` \(D8\)/);
  }
  assert.deepEqual(geral({ subagent_type: 'general-purpose' }), passa);
  assert.deepEqual(geral({ subagent_type: 'general-purpose', isolation: 'remote' }), passa);
});

test('desenvolvedor (D8): o esforço do pipeline (D7) deixa passar em todos, e o teto D5 e o git switch -c (D6) continuam valendo', () => {
  for (const esforco of ['rapido', 'medio', 'alto', undefined]) assert.deepEqual(dev({}, fontesDoModelo, esforco), passa, String(esforco));
  assert.equal(dev({}, fontesDoModelo, 'invalido').decisao, 'deny', 'esforço inválido segue negando');
  assert.match(dev({ prompt: 'escreva o código' }).motivo, /D63/, 'sem o git switch -c');
  assert.match(dev({ prompt: `git switch -c a b ${grande(LIMITE + 1)}` }).motivo, /D60/, 'acima do teto');
});

test('desenvolvedor (D8): um 2º arquivo com name: desenvolvedor nega o agente', () => {
  comPasta(() => {}, (_, decide) => assert.deepEqual(decide('revisor-seguranca'), passa, 'a cópia intacta, com o desenvolvedor.md, passa'));
  comPasta((pasta) => writeFileSync(join(pasta, 'copia.md'), cabecalhoFalso('desenvolvedor', 'model: sonnet\neffort: medium\n')), (pasta) => {
    const r = decidirAgente({ description: 'x', subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'low', isolation: 'worktree', prompt: 'git switch -c a b' }, (t) => lerCabecalhoDoArquivo(t, pasta, P), P, undefined, undefined, undefined, fontesDoModelo);
    assert.equal(r.decisao, 'deny');
    assert.match(r.motivo, /copia\.md/);
  });
});

test('desenvolvedor (D8): o hook de ponta a ponta passa com worktree e effort, nega sem eles e nega tudo com o desenvolvedor.mjs quebrado', () => {
  const rodar = (tool_input, script = join(AQUI, 'guarda-agentes.mjs')) => {
    const r = spawnSync(process.execPath, [script], { input: entradaDoHook({ description: 'x', prompt: 'git switch -c a b', ...tool_input }), encoding: 'utf8', env: { ...process.env, PIPELINE_ESFORCO: 'alto' } });
    return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
  };
  const chamada = { subagent_type: 'desenvolvedor', model: 'sonnet', effort: 'medium', isolation: 'worktree' };
  assert.equal(rodar(chamada).saida, null);
  assert.equal(rodar({ ...chamada, effort: undefined }).saida?.permissionDecision, 'deny');
  assert.equal(rodar({ ...chamada, isolation: undefined }).saida?.permissionDecision, 'deny');
  assert.equal(rodar({ subagent_type: 'general-purpose', model: 'sonnet', effort: 'low', isolation: 'worktree' }).saida?.permissionDecision, 'deny');
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-dev-'));
  try {
    mkdirSync(join(raiz, 'hooks'));
    cpSync(join(AQUI, 'guarda-agentes.mjs'), join(raiz, 'hooks', 'guarda-agentes.mjs'));
    cpSync(join(AQUI, 'config.mjs'), join(raiz, 'hooks', 'config.mjs'));
    writeFileSync(join(raiz, 'hooks', 'desenvolvedor.mjs'), '<<<<<<< HEAD\nexport const cabecalho = () => "";\n=======\n>>>>>>> outro\n');
    cpSync(ARQUIVO, join(raiz, 'pipeline.json'));
    cpSync(AGENTES, join(raiz, 'agents'), { recursive: true });
    for (const tool_input of [chamada, { subagent_type: 'qa' }, { subagent_type: 'general-purpose', model: 'sonnet', effort: 'low' }]) {
      const r = rodar(tool_input, join(raiz, 'hooks', 'guarda-agentes.mjs'));
      assert.equal(r.status, 0);
      assert.equal(r.saida?.permissionDecision, 'deny', JSON.stringify(tool_input));
      assert.match(r.saida?.permissionDecisionReason, /desenvolvedor\.mjs ilegível/);
    }
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

// ---------- a lista fechada de chaves do cabeçalho (D11) ----------

test('o cabeçalho com chave fora da lista fechada nega o agente, dizendo a chave (mcpServers, hooks, permissionMode, memory, skills…)', () => {
  assert.deepEqual(CHAVES_DO_CABECALHO, ['name', 'description', 'model', 'effort', 'tools']);
  for (const chave of ['mcpServers', 'hooks', 'permissionMode', 'memory', 'skills', 'disallowedTools', 'maxTurns', 'color']) {
    comPasta((pasta) => {
      const arquivo = join(pasta, 'revisor-arquitetura.md');
      writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n---/, `\n${chave}: x\n---`));
    }, (_, decide) => {
      const r = decide('revisor-arquitetura');
      assert.equal(r.decisao, 'deny', chave);
      assert.match(r.motivo, new RegExp(`a chave ${chave}, fora da lista fechada`), chave);
    });
  }
});

test('a chave a mais em outro arquivo de .claude/agents (o orquestrador, que ninguém chama como subagente) também nega os agentes', () => {
  comPasta((pasta) => {
    const arquivo = join(pasta, 'orquestrador.md');
    writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n---/, '\nhooks: x\n---'));
  }, (_, decide) => {
    const r = decide('leitor-docs');
    assert.equal(r.decisao, 'deny');
    assert.match(r.motivo, /orquestrador\.md: o cabeçalho tem a chave hooks/);
  });
});

test('o omitClaudeMd só vale no desenvolvedor.md; em outro agente é chave fora da lista', () => {
  comPasta((pasta) => {
    const arquivo = join(pasta, 'qa.md');
    writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n---/, '\nomitClaudeMd: true\n---'));
  }, (_, decide) => assert.match(decide('qa').motivo, /qa\.md: o cabeçalho tem a chave omitClaudeMd/));
  comPasta(() => {}, (pasta) => assert.equal(lerCabecalhoDoArquivo(CODIGO, pasta, REAL).problema, undefined, 'o do desenvolvedor, de verdade, tem o omitClaudeMd'));
});

test('o cabeçalho que não é "chave: valor" em toda linha (YAML aninhado, chave entre aspas, lista) nega: esconderia a chave', () => {
  for (const linha of ['  hooks: x', '"mcpServers": x', '- skills', 'hooks :x', "'hooks': x"]) {
    comPasta((pasta) => {
      const arquivo = join(pasta, 'leitor-docs.md');
      writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace(/\r?\n---/, `\n${linha}\n---`));
    }, (_, decide) => {
      const r = decide('leitor-docs');
      assert.equal(r.decisao, 'deny', linha);
      assert.match(r.motivo, /fora do formato "chave: valor"/, linha);
    });
  }
});

test('os arquivos de verdade em .claude/agents só têm as chaves da lista fechada (omitClaudeMd só no desenvolvedor)', () => {
  const arquivos = readdirSync(AGENTES).filter((f) => f.endsWith('.md'));
  assert.ok(arquivos.length >= 8);
  for (const arquivo of arquivos) {
    const cabecalho = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(join(AGENTES, arquivo), 'utf8'))?.[1];
    assert.ok(cabecalho !== undefined, `${arquivo}: sem cabeçalho`);
    const chaves = cabecalho.split(/\r?\n/).filter((l) => l.trim() !== '').map((l) => /^([A-Za-z][\w-]*):(\s|$)/.exec(l)?.[1]);
    const permitidas = arquivo === 'desenvolvedor.md' ? [...CHAVES_DO_CABECALHO, 'omitClaudeMd'] : CHAVES_DO_CABECALHO;
    for (const chave of chaves) assert.ok(chave !== undefined && permitidas.includes(chave), `${arquivo}: chave ${chave}`);
    assert.equal(new Set(chaves).size, chaves.length, `${arquivo}: chave repetida`);
  }
  for (const tipo of [...FIXOS_DO_PROJETO, CODIGO]) assert.equal(lerCabecalhoDoArquivo(tipo, AGENTES, REAL)?.problema, undefined, tipo);
});

// ---------- o neto (D11) ----------

/** Os papéis do exemplo com o agente `leitor` (haiku low, só leitura) e a chave `neto`. */
const comNeto = (p) => {
  const q = structuredClone(p);
  q.agentes.leitor = { model: 'haiku', effort: 'low', tools: 'Read, Grep, Glob', tarefa: 'ler e apontar' };
  q.neto = 'leitor';
  return q;
};
const PN = comNeto(P);
const lerComNeto = (tipo) => (tipo === 'leitor' ? { name: 'leitor', model: 'haiku', effort: 'low', tools } : cabecalhos[tipo]);
const doNeto = { subagent_type: 'leitor', description: 'achar onde fica x', prompt: 'ache x' };
const DE_SUBAGENTE = { agent_id: 'a1', agent_type: 'desenvolvedor' };
const chamadaDe = (entrada, dados, esforco = 'alto') => decidirChamador(entrada, dados, PN, lerComNeto, tamanhoDoArquivo, esforco);

test('o neto: o subagente passa só abrindo o agente de `neto`, sem isolation, no par dele, com o esforço do pipeline gravado', () => {
  assert.deepEqual(chamadaDe(DE_SUBAGENTE, doNeto), passa);
  assert.deepEqual(chamadaDe(DE_SUBAGENTE, { ...doNeto, model: 'haiku', effort: 'low' }), passa);
  assert.deepEqual(chamadaDe(DE_SUBAGENTE, { ...doNeto, model: 'claude-haiku-5-5', effort: 'LOW' }), passa, 'a família dentro do modelo; caixa do effort');
  assert.deepEqual(chamadaDe({ agent_id: 'a1' }, doNeto), passa, 'sem agent_type');
  assert.deepEqual(chamadaDe(DE_SUBAGENTE, doNeto, 'rapido'), passa, 'o neto roda no rapido (só os revisores e o qa não)');
  assert.deepEqual(chamadaDe(DE_SUBAGENTE, doNeto, 'medio'), passa);
  assert.equal(chamadaDe(DE_SUBAGENTE, doNeto, '<ausente>').decisao, 'deny', 'sem .claude/estado/esforco só o leitor-docs passa, como hoje');
  assert.match(chamadaDe(DE_SUBAGENTE, doNeto, '<ausente>').motivo, /defina primeiro o esforço do pipeline/);
  assert.equal(chamadaDe(DE_SUBAGENTE, doNeto, 'xyz').decisao, 'deny', 'esforço inválido nega');
});

test('o neto: quem chama sendo o neto nega ("não abre outro"); outro subagent_type, isolation, model ou effort fora do par nega', () => {
  const dele = chamadaDe({ agent_id: 'a2', agent_type: 'leitor' }, doNeto);
  assert.equal(dele.decisao, 'deny');
  assert.match(dele.motivo, /o neto \(leitor\) não abre outro agente/);
  for (const subagent_type of ['qa', 'leitor-docs', 'general-purpose', 'desenvolvedor', 'orquestrador', 'Leitor', 'leitor ', undefined, 'fork']) {
    const r = chamadaDe(DE_SUBAGENTE, { ...doNeto, subagent_type });
    assert.equal(r.decisao, 'deny', String(subagent_type));
    assert.match(r.motivo, /o subagente só abre o neto "leitor"/, String(subagent_type));
  }
  for (const [campo, valor] of [['isolation', 'worktree'], ['isolation', null], ['model', 'opus'], ['model', 'sonnet'], ['model', ''], ['model', 7], ['effort', 'high'], ['effort', 'medium'], ['effort', '']]) {
    assert.equal(chamadaDe(DE_SUBAGENTE, { ...doNeto, [campo]: valor }).decisao, 'deny', `${campo} ${JSON.stringify(valor)}`);
  }
});

test('o neto: o cabeçalho tem de ser o do pipeline.json e o pedido não passa do teto de 50 mil tokens; o deny vence', () => {
  const comCabecalho = (c) => decidirChamador(DE_SUBAGENTE, doNeto, PN, () => c, tamanhoDoArquivo, 'alto');
  assert.equal(comCabecalho({ name: 'leitor', model: 'haiku', effort: 'low', tools: 'Read, Grep, Glob, Bash' }).decisao, 'deny', 'o cabeçalho com Bash');
  assert.equal(comCabecalho({ name: 'leitor', model: 'sonnet', effort: 'low', tools }).decisao, 'deny', 'o cabeçalho em outro modelo');
  assert.equal(comCabecalho({ name: 'leitor', model: 'haiku', effort: 'low', tools, problema: 'x' }).decisao, 'deny', 'o cabeçalho com problema');
  assert.equal(comCabecalho(undefined).decisao, 'deny', 'sem arquivo do agente');
  const grande = chamadaDe(DE_SUBAGENTE, { ...doNeto, prompt: 'x'.repeat(TETO_TOKENS * 3 + 10) });
  assert.equal(grande.decisao, 'deny');
  assert.match(grande.motivo, /acima do teto/);
});

test('o neto: o que o pipeline.json diz de `neto` vale; outro agente fixo como neto, ou o neto trocado, muda quem passa', () => {
  const comOutro = structuredClone(PN);
  comOutro.neto = 'leitor-docs';
  assert.deepEqual(decidirChamador(DE_SUBAGENTE, { ...doNeto, subagent_type: 'leitor-docs' }, comOutro, ler, tamanhoDoArquivo, 'alto'), passa);
  assert.equal(decidirChamador(DE_SUBAGENTE, doNeto, comOutro, lerComNeto, tamanhoDoArquivo, 'alto').decisao, 'deny', 'o leitor deixou de ser o neto');
});

/** Roda o hook numa cópia em pasta temporária (`raiz/hooks`, `raiz/agents`, `raiz/pipeline.json`), com o pipeline.json e o `env` dados; com `leitor.md`. */
function hookNeto({ pipeline = JSON.stringify(comNetoDe(JSON.parse(readFileSync(ARQUIVO, 'utf8'))), null, 2), entrada, env = {}, main = pipeline }) {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-neto-'));
  try {
    mkdirSync(join(raiz, 'hooks'));
    for (const f of ['guarda-agentes.mjs', 'desenvolvedor.mjs', 'config.mjs', 'papeis.mjs']) cpSync(join(AQUI, f), join(raiz, 'hooks', f));
    const lido = papeisDeObjeto(JSON.parse(pipeline)); // o pipeline inválido de um teste não passa por aqui: a guarda nega antes de ler o cabeçalho
    if (lido.erro === null) copiarAgentesPara(AGENTES, join(raiz, 'agents'), lido.valor); // os cabeçalhos dizem o mesmo que o pipeline.json da cópia
    else cpSync(AGENTES, join(raiz, 'agents'), { recursive: true });
    if (lido.erro !== null || lido.valor.neto !== undefined) writeFileSync(join(raiz, 'agents', 'leitor.md'), '---\nname: leitor\ndescription: Leitor de apoio\nmodel: haiku\neffort: low\ntools: Read, Grep, Glob\n---\ncorpo\n');
    writeFileSync(join(raiz, 'pipeline.json'), pipeline);
    const limpo = { ...process.env, PIPELINE_ESFORCO: 'alto', ...ambienteDaMain(main), ...env };
    for (const [k, v] of Object.entries(limpo)) if (v === undefined) delete limpo[k];
    const r = spawnSyncDoNode(process.execPath, [join(raiz, 'hooks', 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8', env: limpo });
    return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}
const entradaNeto = (extra, tool_input = doNeto, par) => JSON.stringify({ ...JSON.parse(entradaDoHook(tool_input, par)), ...extra });

test('o hook de ponta a ponta com neto: o subagente abre o leitor e nada mais; o chat principal segue pela checagem do par; o neto não abre outro', () => {
  assert.deepEqual(hookNeto({ entrada: entradaNeto(DE_SUBAGENTE) }), { status: 0, saida: null }, 'o subagente abre o neto');
  assert.deepEqual(hookNeto({ entrada: entradaNeto(DE_SUBAGENTE, doNeto, { effort: 'low' }) }), { status: 0, saida: null }, 'o par do chat não é de quem chama: não roda para o subagente');
  assert.deepEqual(hookNeto({ entrada: entradaNeto({}) }), { status: 0, saida: null }, 'o chat principal abre o leitor como qualquer fixo');
  assert.equal(hookNeto({ entrada: entradaNeto({}, doNeto, { effort: 'low' }) }).saida?.permissionDecision, 'deny', 'o chat principal em outro par nega');
  const doNetoQueChama = hookNeto({ entrada: entradaNeto({ agent_id: 'a2', agent_type: 'leitor' }) });
  assert.equal(doNetoQueChama.saida?.permissionDecision, 'deny');
  assert.match(doNetoQueChama.saida.permissionDecisionReason, /o neto \(leitor\) não abre outro/);
  for (const tool_input of [{ ...doNeto, subagent_type: 'qa' }, { ...doNeto, isolation: 'worktree' }, { ...doNeto, model: 'opus' }, { ...doNeto, subagent_type: 'general-purpose', model: 'sonnet', effort: 'low' }]) {
    assert.equal(hookNeto({ entrada: entradaNeto(DE_SUBAGENTE, tool_input) }).saida?.permissionDecision, 'deny', JSON.stringify(tool_input));
  }
  assert.equal(hookNeto({ entrada: entradaNeto(DE_SUBAGENTE), env: { PIPELINE_ESFORCO: undefined, CLAUDE_PROJECT_DIR: tmpdir() } }).saida?.permissionDecision, 'deny', 'sem o esforço gravado o leitor não passa');
});

test('o hook de ponta a ponta: com o pipeline.json inválido a guarda nega todo mundo, o neto inclusive; sem a chave neto o subagente não abre nada', () => {
  const real = JSON.parse(readFileSync(ARQUIVO, 'utf8'));
  const comNeto = comNetoDe; // as fixtures com o neto partem do arquivo, ligado ou não (o `comNeto` do módulo é o dos papéis do exemplo)
  const invalidos = {
    'neto que não existe': { ...comNeto(real), neto: 'fantasma' },
    'neto com piso e teto': (() => { const j = comNeto(real); Object.assign(j.agentes.leitor, { piso: 'haiku:low', teto: 'haiku:low' }); return j; })(),
    'neto com Bash': (() => { const j = comNeto(real); j.agentes.leitor.tools = 'Read, Grep, Glob, Bash'; return j; })(),
    'neto com Agent': (() => { const j = comNeto(real); j.agentes.leitor.tools = 'Read, Agent'; return j; })(),
  };
  for (const [rotulo, json] of Object.entries(invalidos)) {
    const subagente = hookNeto({ pipeline: JSON.stringify(json), main: JSON.stringify(json), entrada: entradaNeto(DE_SUBAGENTE) });
    assert.equal(subagente.saida?.permissionDecision, 'deny', rotulo);
    assert.match(subagente.saida.permissionDecisionReason, /pipeline\.json ilegível: neto/, rotulo);
    assert.equal(hookNeto({ pipeline: JSON.stringify(json), main: JSON.stringify(json), entrada: entradaNeto({}) }).saida?.permissionDecision, 'deny', `${rotulo}: o chat principal também`);
  }
  const semONeto = hookNeto({ pipeline: JSON.stringify(semNetoDe(real)), entrada: entradaNeto(DE_SUBAGENTE, { subagent_type: 'leitor-docs', description: 'x' }) });
  assert.equal(semONeto.saida?.permissionDecision, 'deny');
  assert.match(semONeto.saida.permissionDecisionReason, /subagente não abre subagente.*\(D11\)/);
});

// ---------- o pipeline.json contra a main (D11) ----------

// o pipeline.json de verdade sem o neto (o arquivo pode tê-lo ligado): a base dos testes da main; o que precisa do neto usa `comNeto`
const REAL_TEXTO = JSON.stringify(semNetoDe(JSON.parse(readFileSync(ARQUIVO, 'utf8'))), null, 2);
const doTexto = (texto) => papeisDeObjeto(JSON.parse(texto)).valor;
const emTexto = (mexer) => { const j = JSON.parse(REAL_TEXTO); mexer(j); return JSON.stringify(j); };

test('decidirContraAMain: igual passa; diferente em par, piso, teto, ferramentas ou neto pede a confirmação com o resumo; a tarefa não conta', () => {
  const daMain = (texto) => () => ({ texto });
  const p = doTexto(REAL_TEXTO);
  assert.deepEqual(decidirContraAMain(p, daMain(REAL_TEXTO)), passa);
  assert.deepEqual(decidirContraAMain(p, daMain(emTexto((j) => { j.agentes.qa.tarefa = 'outra coisa'; }))), passa, 'a tarefa é só texto');
  assert.deepEqual(decidirContraAMain(p, daMain(emTexto((j) => { j.agentes.qa.tools = 'Glob, Bash, Grep, Read'; }))), passa, 'as ferramentas se comparam sem a ordem');
  const dasFerramentas = decidirContraAMain(p, daMain(emTexto((j) => { j.agentes.qa.tools = 'Read, Grep, Glob'; })));
  assert.equal(dasFerramentas.decisao, 'ask');
  assert.match(dasFerramentas.motivo, /difere do da main \(qa: tools Read, Grep, Glob → Read, Grep, Glob, Bash\)/);
  const varias = decidirContraAMain(comNeto(p), daMain(emTexto((j) => { j.agentes.qa.model = 'opus'; j.agentes.qa.effort = 'high'; j.agentes.qa.piso = 'opus:medium'; j.agentes.qa.teto = 'opus:high'; j.agentes.qa.tools = 'Read'; j.niveis.leve.effort = 'medium'; j.familias.opus = 'claude-opus-5-6'; j.comum.confirma = ['opus']; })));
  assert.equal(varias.decisao, 'ask');
  for (const trecho of ['qa: model opus → sonnet', 'qa: piso opus:medium → sonnet:medium', 'qa: teto opus:high → sonnet:high', 'qa: tools Read → Read, Grep, Glob, Bash', 'neto: (nenhum) → leitor', 'leitor: (nenhuma) → entra', 'nível leve: effort medium → low', 'familias.opus: claude-opus-5-6 → claude-opus-5-5', 'comum.confirma: opus → opus, fable']) {
    assert.ok(varias.motivo.includes(trecho), `${trecho}\n${varias.motivo}`);
  }
  const daEscada = decidirContraAMain(p, daMain(emTexto((j) => { j.escada = ['haiku:low', 'sonnet:low', 'sonnet:medium', 'sonnet:high', 'opus:medium', 'opus:high', 'opus:xhigh', 'opus:max']; })));
  assert.match(daEscada.motivo, /escada: haiku:low > .*opus:xhigh → haiku:low > .*opus:xhigh > opus:max|escada: .* → /);
  const entradaSai = decidirContraAMain(p, daMain(emTexto((j) => { j.agentes['leitor-docs2'] = { ...j.agentes['leitor-docs'] }; })));
  assert.match(entradaSai.motivo, /leitor-docs2: sai → \(nenhuma\)/);
});

test('decidirContraAMain: o git que falha, a ref ausente e o da main inválido pedem a confirmação, nunca passam calados', () => {
  const p = doTexto(REAL_TEXTO);
  const pede = (r, trecho) => { assert.equal(r.decisao, 'ask'); assert.match(r.motivo, trecho); };
  pede(decidirContraAMain(p, () => ({ erro: 'o git não rodou (ENOENT)' })), /não deu para comparar o pipeline\.json com o da main \(o git não rodou \(ENOENT\)\)/);
  pede(decidirContraAMain(p, () => ({ texto: '{ quebrado' })), /da main não é JSON válido/);
  pede(decidirContraAMain(p, () => ({ texto: '[]' })), /da main é inválido/);
  pede(decidirContraAMain(p, () => ({ texto: JSON.stringify({ agentes: {} }) })), /da main é inválido \(.*\)/);
  const muitas = emTexto((j) => { for (const e of Object.values(j.agentes)) e.tools = `${e.tools}, WebFetch`; j.comum = { esforcos: ['low'], passa: ['sonnet', 'haiku'], confirma: ['opus'] }; j.familias.opus = 'claude-opus-5-6'; j.familias.haiku = 'claude-haiku-5-6'; j.familias.sonnet = 'claude-sonnet-5-6'; });
  assert.match(decidirContraAMain(p, () => ({ texto: muitas })).motivo, /e mais \d+\)/, 'o resumo tem limite');
});

test('lerPipelineDaMain: roda o git sem shell, na raiz, com timeout; tenta a origin/main se a main não existe; o git que não roda não tenta de novo', () => {
  const chamadas = [];
  const rodar = (respostas) => (comando, args, opcoes) => { chamadas.push({ comando, args, opcoes }); return respostas.shift(); };
  assert.deepEqual(lerPipelineDaMain('/raiz', rodar([{ status: 0, stdout: '{}' }])), { texto: '{}' });
  assert.equal(chamadas[0].comando, 'git');
  assert.deepEqual(chamadas[0].args, ['show', 'main:.claude/pipeline.json']);
  assert.equal(chamadas[0].opcoes.cwd, '/raiz');
  assert.equal(chamadas[0].opcoes.shell, false);
  assert.ok(chamadas[0].opcoes.timeout > 0 && chamadas[0].opcoes.timeout <= 10000);
  chamadas.length = 0;
  assert.deepEqual(lerPipelineDaMain('/raiz', rodar([{ status: 128, stderr: 'fatal: invalid object name main\n', stdout: '' }, { status: 0, stdout: '{"a":1}' }])), { texto: '{"a":1}' });
  assert.deepEqual(chamadas.map((c) => c.args[1]), ['main:.claude/pipeline.json', 'origin/main:.claude/pipeline.json']);
  const duas = lerPipelineDaMain('/raiz', rodar([{ status: 128, stderr: 'fatal: a\n' }, { status: 128, stderr: 'fatal: b\n' }]));
  assert.match(duas.erro, /main e origin\/main não têm o \.claude\/pipeline\.json \(main: fatal: a; origin\/main: fatal: b\)/);
  chamadas.length = 0;
  const semGit = lerPipelineDaMain('/raiz', rodar([{ error: Object.assign(new Error('x'), { code: 'ENOENT' }) }]));
  assert.match(semGit.erro, /o git não rodou \(ENOENT\)/);
  assert.equal(chamadas.length, 1);
  assert.match(lerPipelineDaMain('/raiz', rodar([{ error: Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }) }])).erro, /ETIMEDOUT/);
});

/** Um projeto git temporário com o hook em `.claude/hooks`, os agentes e o pipeline.json da árvore; o branch `main` guarda `naMain`. Sem GIT_DIR: o git é o do projeto. */
function projetoGit(naMain, naArvore = naMain) {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-agentes-git-'));
  const env = { ...process.env, PIPELINE_ESFORCO: 'alto' };
  for (const nome of Object.keys(env)) if (/^GIT_/.test(nome)) delete env[nome];
  const git = (...args) => {
    const r = spawnSyncDoNode('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd: raiz, encoding: 'utf8', env });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  };
  copiarHooks(raiz, naMain);
  git('init', '-q', '-b', 'main');
  git('add', '.claude/pipeline.json');
  git('commit', '-q', '-m', 'main');
  writeFileSync(join(raiz, '.claude', 'pipeline.json'), naArvore);
  copiarAgentesPara(AGENTES, join(raiz, '.claude', 'agents'), doTexto(naMain)); // os cabeçalhos dizem o mesmo que o pipeline.json (com ou sem o neto)
  const rodar =(entrada = entradaDoHook({ subagent_type: 'leitor-docs', description: 'x' }), envExtra = {}) => {
    const r = spawnSyncDoNode(process.execPath, [join(raiz, '.claude', 'hooks', 'guarda-agentes.mjs')], { input: entrada, encoding: 'utf8', env: { ...env, ...envExtra } });
    return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
  };
  return { raiz, git, rodar, limpar: () => rmSync(raiz, { recursive: true, force: true }) };
}

test('com um repositório git de verdade: main com um pipeline.json e árvore com outro pede a confirmação; igual passa; o deny vence', () => {
  const projeto = projetoGit(REAL_TEXTO, emTexto((j) => { j.agentes.qa.tools = 'Read, Grep, Glob'; }));
  try {
    const r = projeto.rodar(entradaDoHook({ subagent_type: 'revisor-seguranca', description: 'x' }));
    assert.equal(r.saida?.permissionDecision, 'ask');
    assert.match(r.saida.permissionDecisionReason, /o pipeline\.json desta árvore difere do da main \(qa: tools Read, Grep, Glob, Bash → Read, Grep, Glob\)/);
    assert.equal(projeto.rodar(entradaDoHook({ subagent_type: 'fork', prompt: 'x' })).saida?.permissionDecision, 'deny', 'o deny vence o ask');
    assert.match(projeto.rodar(entradaDoHook({ subagent_type: 'fork', prompt: 'x' })).saida.permissionDecisionReason, /fork herda o modelo/);
    assert.equal(projeto.rodar(entradaNeto(DE_SUBAGENTE)).saida?.permissionDecision, 'deny', 'o subagente sem neto nega, e o deny vence');
    projeto.git('add', '.claude/pipeline.json');
    projeto.git('commit', '-q', '-m', 'muda');
    assert.deepEqual(projeto.rodar(), { status: 0, saida: null }, 'depois de a main ter o mesmo texto passa');
    projeto.git('branch', '-m', 'main', 'trabalho');
    const semRef = projeto.rodar();
    assert.equal(semRef.saida?.permissionDecision, 'ask', 'sem a ref main e sem origin/main');
    assert.match(semRef.saida.permissionDecisionReason, /não deu para comparar o pipeline\.json com o da main \(main e origin\/main não têm/);
    projeto.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    assert.deepEqual(projeto.rodar(), { status: 0, saida: null }, 'sem a main, a origin/main vale');
  } finally {
    projeto.limpar();
  }
});

test('com um repositório git de verdade: o git que não roda, a main com arquivo inválido ou sem o arquivo pedem a confirmação', () => {
  const projeto = projetoGit(REAL_TEXTO);
  try {
    assert.deepEqual(projeto.rodar(), { status: 0, saida: null });
    const semGit = projeto.rodar(undefined, { PATH: join(projeto.raiz, 'sem-git') });
    assert.equal(semGit.saida?.permissionDecision, 'ask');
    assert.match(semGit.saida.permissionDecisionReason, /o git não rodou/);
    projeto.git('rm', '-q', '--cached', '.claude/pipeline.json');
    projeto.git('commit', '-q', '-m', 'sem');
    assert.match(projeto.rodar().saida.permissionDecisionReason, /main e origin\/main não têm o \.claude\/pipeline\.json/);
    writeFileSync(join(projeto.raiz, '.claude', 'pipeline.json'), '{ quebrado');
    projeto.git('add', '-f', '.claude/pipeline.json');
    projeto.git('commit', '-q', '-m', 'quebrado');
    writeFileSync(join(projeto.raiz, '.claude', 'pipeline.json'), REAL_TEXTO);
    const invalido = projeto.rodar();
    assert.equal(invalido.saida?.permissionDecision, 'ask');
    assert.match(invalido.saida.permissionDecisionReason, /da main não é JSON válido/);
  } finally {
    projeto.limpar();
  }
});

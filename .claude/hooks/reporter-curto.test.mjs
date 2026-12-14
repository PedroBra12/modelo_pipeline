// A saída curta dos testes do pipeline (14/12): o reporter mostra só a falha com a causa e os totais, o arquivo guarda a saída
// inteira, o --completo volta à de hoje e o código de saída é o do node --test. Os casos que a 1ª versão do crm-texas errou têm teste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import reporterCurto, { falhaDe, totaisDe } from './reporter-curto.mjs';
import { lerCompleto, limparAntigos, nomeDaSaida, reportersDoTeste } from './testes-pipeline.mjs';

const HOOKS = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(HOOKS, '..', '..');
const SCRIPT = join(HOOKS, 'testes-pipeline.mjs');
// o filho roda fora do contexto de teste deste arquivo (o NODE_TEST_CONTEXT faria o node --test de dentro não rodar nada)
const AMBIENTE = { PATH: process.env.PATH ?? '' };

async function* eventos(lista) {
  await Promise.resolve();
  yield* lista;
}
const coletar = async (lista) => {
  let s = '';
  for await (const parte of reporterCurto(eventos(lista))) s += parte;
  return s;
};
const resumo = { counts: { tests: 3, passed: 2, failed: 1, skipped: 0, cancelled: 0 }, duration_ms: 1500 };
const rodarTeste = (pasta, alvo, completo = false) =>
  spawnSync(process.execPath, ['--test', ...(completo ? [] : reportersDoTeste(join(pasta, 'spec.log'))), alvo], { cwd: RAIZ, encoding: 'utf8', env: AMBIENTE });

test('o reporter mostra só a falha com o erro, o arquivo e a linha, e os totais; o pai que só falhou pelo filho e o filho cancelado somem', async () => {
  const saida = await coletar([
    { type: 'test:pass', data: { name: 'verde' } },
    { type: 'test:fail', data: { name: 'quebra', file: '/r/a.test.mjs', line: 7, details: { error: { message: 'envelope', failureType: 'testCodeFailure', cause: { message: 'esperava 1, veio 2' } } } } },
    { type: 'test:fail', data: { name: 'pai', details: { error: { message: '1 subtest failed', failureType: 'subtestsFailed' } } } },
    { type: 'test:fail', data: { name: 'filho', details: { error: { message: 'cancelado', failureType: 'cancelledByParent' } } } },
    { type: 'test:fail', data: { name: 'tarde', details: { error: { message: 'x', failureType: 'parentAlreadyFinished' } } } },
    { type: 'test:summary', data: { file: '/r/a.test.mjs', ...resumo } },
    { type: 'test:summary', data: resumo },
  ]);
  assert.match(saida, /✗ quebra \(\/r\/a\.test\.mjs:7\)\n {4}esperava 1, veio 2/);
  assert.doesNotMatch(saida, /pai|verde|envelope|filho|tarde/);
  assert.equal(saida.match(/tests 3/g)?.length, 1);
  assert.match(saida, /tests 3, pass 2, fail 1, skipped 0, cancelled 0, duração 1\.5 s\n$/);
  assert.equal(falhaDe({ name: 'x', details: { error: { failureType: 'subtestsFailed' } } }), undefined);
  assert.match(totaisDe(resumo), /^tests 3, /);
});

test('a falha mostra o 1º quadro da pilha que é do repositório, não o do node', async () => {
  const saida = await coletar([{ type: 'test:fail', data: { name: 'cai', file: '/r/a.test.mjs', line: 3, details: { error: {
    message: 'm', failureType: 'testCodeFailure', cause: { message: 'diff', stack: 'Error: diff\n    at ok (node:assert:1:1)\n    at fn (file:///r/a.test.mjs:9:5)' },
  } } } }]);
  assert.match(saida, /✗ cai \(\/r\/a\.test\.mjs:3\) em \/r\/a\.test\.mjs:9:5/);
});

test('o --completo sai dos argumentos (e a variável o liga); os reporters; o nome da rodada', () => {
  assert.deepEqual(lerCompleto(['--completo', 'a'], {}), { completo: true, resto: ['a'] });
  assert.deepEqual(lerCompleto(['a'], { PIPELINE_TESTES_COMPLETO: '1' }), { completo: true, resto: ['a'] });
  assert.deepEqual(lerCompleto(['a'], {}), { completo: false, resto: ['a'] });
  assert.equal(reportersDoTeste('/t/x.log').length, 4);
  assert.equal(nomeDaSaida(42, new Date('2026-12-14T10:00:00Z')), 'pipeline-testes-42-20261214T100000000Z');
});

test('o node --test de verdade: a tela traz a falha e os totais, o arquivo a saída inteira, e o --completo a de hoje', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'saida-curta-'));
  try {
    const alvo = join(pasta, 'amostra.mjs');
    writeFileSync(alvo, "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('um verde', () => {});\ntest('um vermelho', () => { assert.equal(1, 2); });\n");
    const curto = rodarTeste(pasta, alvo);
    assert.equal(curto.status, 1);
    assert.match(curto.stdout, /✗ um vermelho \(.*amostra\.mjs:4\)/);
    assert.match(curto.stdout, /tests 2, pass 1, fail 1, skipped 0, cancelled 0, duração /);
    assert.doesNotMatch(curto.stdout, /um verde/);
    assert.ok(curto.stdout.split('\n').length < 20);
    const inteiro = readFileSync(join(pasta, 'spec.log'), 'utf8');
    assert.match(inteiro, /um verde/);
    assert.match(inteiro, /um vermelho/);
    const ok = join(pasta, 'ok.mjs');
    writeFileSync(ok, "import { test } from 'node:test';\ntest('so verde', () => {});\n");
    const verde = rodarTeste(pasta, ok);
    assert.equal(verde.status, 0);
    assert.match(verde.stdout, /^tests 1, pass 1, fail 0, skipped 0, cancelled 0, duração .* s\n$/);
    assert.match(rodarTeste(pasta, alvo, true).stdout, /um verde/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('o arquivo de teste que quebra inteiro (sintaxe, import que falta, console.error com exit) mostra a causa; o stderr de quem passa fica calado', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'saida-curta-'));
  try {
    for (const [nome, corpo, esperado] of [
      ['sintaxe.mjs', 'const = ;\n', /SyntaxError/],
      ['sai.mjs', "console.error('CAUSA-DO-ARQUIVO-AQUI');\nprocess.exit(3);\n", /CAUSA-DO-ARQUIVO-AQUI/],
      ['importa.mjs', "import './nao-existe.mjs';\n", /nao-existe/],
    ]) {
      const alvo = join(pasta, nome);
      writeFileSync(alvo, corpo);
      const r = rodarTeste(pasta, alvo);
      assert.equal(r.status, 1, nome);
      assert.match(r.stdout, esperado, nome);
    }
    const calado = join(pasta, 'calado.mjs');
    writeFileSync(calado, "import { test } from 'node:test';\nconsole.error('RUIDO-DO-STDERR');\ntest('ok', () => {});\n");
    const v = rodarTeste(pasta, calado);
    assert.equal(v.status, 0);
    assert.doesNotMatch(v.stdout, /RUIDO/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('o pai que estoura o tempo aparece uma vez, sem os filhos cancelados; o erro solto fora de teste aponta o arquivo da saída inteira', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'saida-curta-'));
  try {
    const pai = join(pasta, 'pai.mjs');
    writeFileSync(pai, "import { test } from 'node:test';\ntest('PAI-LENTO', { timeout: 200 }, async (t) => {\n  for (const n of ['F1', 'F2', 'F3', 'F4']) await t.test('FILHO-' + n, () => new Promise((r) => setTimeout(r, 400)));\n});\n");
    const r = rodarTeste(pasta, pai);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /PAI-LENTO/);
    assert.doesNotMatch(r.stdout, /FILHO-F[234]/);
    assert.equal(r.stdout.match(/✗ /g)?.length, 1);
    const solto = join(pasta, 'solto.mjs');
    writeFileSync(solto, "import { test } from 'node:test';\ntest('ok', () => {});\nsetTimeout(() => { throw new Error('ERRO-SOLTO'); }, 20);\n");
    const s = rodarTeste(pasta, solto);
    assert.equal(s.status, 1);
    assert.match(s.stdout, /✗ /);
    assert.match(s.stdout, /a causa não veio pelo Node: está na saída inteira, nos arquivos da 1ª linha "saída inteira:"/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('a limpeza tira só os arquivos de rodada de mais de 1 dia', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'saida-curta-'));
  try {
    const velho = join(pasta, 'pipeline-testes-1-20200101T000000000Z.log');
    const velhoErr = join(pasta, 'pipeline-testes-1-20200101T000000000Z-stderr.log');
    const novo = join(pasta, 'pipeline-testes-2-20261214T000000000Z.log');
    const alheio = join(pasta, 'outro.log');
    for (const a of [velho, velhoErr, novo, alheio]) writeFileSync(a, '');
    const antigo = new Date('2020-01-01T00:00:00Z');
    for (const a of [velho, velhoErr, alheio]) utimesSync(a, antigo, antigo);
    limparAntigos(pasta, new Date());
    assert.deepEqual(readdirSync(pasta).sort(), ['outro.log', 'pipeline-testes-2-20261214T000000000Z.log']);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('testes-pipeline.mjs: a 1ª linha diz os arquivos, o código de saída é o do node --test, e o --completo não cria arquivo', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'saida-curta-'));
  try {
    const verde = join(pasta, 'v.test.mjs');
    const vermelho = join(pasta, 'x.test.mjs');
    writeFileSync(verde, "import { test } from 'node:test';\ntest('a', () => {});\n");
    writeFileSync(vermelho, "import { test } from 'node:test';\ntest('b', () => { throw new Error('QUEBROU'); });\n");
    const env = { ...AMBIENTE, TMPDIR: pasta };
    const ok = spawnSync(process.execPath, [SCRIPT, verde], { encoding: 'utf8', env });
    assert.equal(ok.status, 0);
    const [primeira, ...resto] = ok.stdout.trimEnd().split('\n');
    assert.match(primeira, /^saída inteira: .*pipeline-testes-\d+-\d{8}T\d+Z\.log e .*-stderr\.log$/);
    assert.equal(resto.length, 1, 'verde: só a linha dos totais');
    const inteira = primeira.slice('saída inteira: '.length).split(' e ')[0];
    assert.ok(existsSync(inteira));
    const ruim = spawnSync(process.execPath, [SCRIPT, verde, vermelho], { encoding: 'utf8', env });
    assert.equal(ruim.status, 1);
    assert.match(ruim.stdout, /✗ b .*\n {4}QUEBROU/);
    assert.match(ruim.stdout, /\(falhou: a saída inteira está em .*pipeline-testes-.*\.log e o stderr dos arquivos de teste em .*-stderr\.log\)\n$/);
    assert.doesNotMatch(ok.stdout, /falhou:/);
    const antes = readdirSync(pasta).length;
    const completo = spawnSync(process.execPath, [SCRIPT, '--completo', verde], { encoding: 'utf8', env });
    assert.equal(completo.status, 0);
    assert.doesNotMatch(completo.stdout, /saída inteira/);
    assert.equal(readdirSync(pasta).length, antes, 'o --completo não cria arquivo');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

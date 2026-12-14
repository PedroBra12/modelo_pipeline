// Os testes do pipeline com a saída curta (14/12): `node .claude/hooks/testes-pipeline.mjs [--completo] [arquivos...]`. Não é hook; o
// pre-commit o chama. Na tela, a 1ª linha diz onde ficou a saída inteira, e depois só o que falhou e os totais (o `reporter-curto.mjs`);
// a saída inteira (o reporter `spec`, uma linha por teste) e o stderr dos filhos vão para dois arquivos em `os.tmpdir()`, e os de mais
// de 1 dia saem quando uma rodada nova começa. Na falha, a última linha repete os dois arquivos (a causa pode estar só no do stderr,
// quando o próprio reporter quebra). `--completo` (ou `PIPELINE_TESTES_COMPLETO=1`) volta à saída inteira na tela, sem arquivo.
// Sem arquivos, roda os `.claude/hooks/*.test.mjs`. O código de saída é o do `node --test`, sem tirar nem pôr.
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOKS = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(HOOKS, '..', '..');
const NOME = /^pipeline-testes-\d+-\d{8}T\d+Z(-stderr)?\.log$/;

/** O pedido da saída inteira na tela: o `--completo` (que sai dos argumentos) ou a variável. */
export function lerCompleto(argumentos, env = process.env) {
  return { completo: argumentos.includes('--completo') || env.PIPELINE_TESTES_COMPLETO === '1', resto: argumentos.filter((a) => a !== '--completo') };
}

/** O nome base dos arquivos da rodada: o pid e a hora (só letras, números e hífen). */
export const nomeDaSaida = (pid, agora) => `pipeline-testes-${pid}-${agora.toISOString().replace(/[^0-9A-Za-z]/g, '')}`;

/** Os arquivos de rodada de mais de 1 dia saem; os de outro nome ficam. */
export function limparAntigos(pasta, agora = new Date()) {
  const limite = agora.getTime() - 24 * 60 * 60 * 1000;
  try {
    for (const nome of readdirSync(pasta)) {
      if (!NOME.test(nome)) continue;
      const caminho = join(pasta, nome);
      if (statSync(caminho).mtimeMs < limite) rmSync(caminho, { force: true });
    }
  } catch {
    // a limpeza é de cortesia: pasta ilegível ou arquivo de outro dono não param os testes
  }
}

/** Os argumentos do `node --test` que levam o `spec` para `arquivo` e o curto para a tela. */
export function reportersDoTeste(arquivo) {
  return ['--test-reporter=spec', `--test-reporter-destination=${arquivo}`, `--test-reporter=./${relative(RAIZ, join(HOOKS, 'reporter-curto.mjs')).split('\\').join('/')}`, '--test-reporter-destination=stdout'];
}

/** Roda os testes; devolve o código de saída do `node --test` (1 se ele nem fechou). `escrever` recebe a 1ª linha. */
export function rodar(argumentos, { env = process.env, pasta = tmpdir(), agora = new Date(), escrever = (t) => process.stdout.write(t) } = {}) {
  const { completo, resto } = lerCompleto(argumentos, env);
  const arquivos = resto.length > 0 ? resto : readdirSync(HOOKS).filter((n) => n.endsWith('.test.mjs')).sort().map((n) => `.claude/hooks/${n}`);
  if (completo) return spawnSync(process.execPath, ['--test', ...arquivos], { cwd: RAIZ, stdio: 'inherit', env }).status ?? 1;
  limparAntigos(pasta, agora);
  const base = join(pasta, nomeDaSaida(process.pid, agora));
  const [inteira, doStderr] = [`${base}.log`, `${base}-stderr.log`];
  writeFileSync(inteira, '');
  const fd = openSync(doStderr, 'w');
  escrever(`saída inteira: ${inteira} e ${doStderr}\n`);
  let codigo = 1;
  try {
    codigo = spawnSync(process.execPath, ['--test', ...reportersDoTeste(inteira), ...arquivos], { cwd: RAIZ, stdio: ['ignore', 'inherit', fd], env }).status ?? 1;
  } finally {
    closeSync(fd);
  }
  if (codigo !== 0) escrever(`(falhou: a saída inteira está em ${inteira} e o stderr dos arquivos de teste em ${doStderr})\n`);
  return codigo;
}

const chamadoDireto = () => {
  try {
    return process.argv[1] !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
};
if (chamadoDireto()) process.exit(rodar(process.argv.slice(2)));

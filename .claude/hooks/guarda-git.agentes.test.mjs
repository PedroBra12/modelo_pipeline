// A guarda-git e o subagente (D8.7): com agent_id na entrada, toda menção a `.claude/agents` (sem diferença de caixa) fora de um
// segmento que só lê nega. Sem agent_id nada muda. Mesmo projeto temporário do guarda-git.test.mjs (a guarda acha o PROJETO pela pasta dela).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIG_PADRAO, copiarHooks } from './teste-apoio.mjs';

const PROJETO = realpathSync(mkdtempSync(join(tmpdir(), 'guarda-git-agentes-')));
const HOOKS = copiarHooks(PROJETO, CONFIG_PADRAO);
mkdirSync(join(PROJETO, '.git'));
process.on('exit', () => rmSync(PROJETO, { recursive: true, force: true }));
const { analisar, avaliarEntrada, decisao } = await import(pathToFileURL(join(HOOKS, 'guarda-git.mjs')).href);

const NEGA = [
  'echo x > .claude/agents/desenvolvedor.md',
  "sed -i 's/a/b/' .claude/agents/qa.md",
  'sed --in-place s/a/b/ .claude/agents/qa.md',
  'cp /tmp/x .claude/agents/desenvolvedor.md',
  'mv x .CLAUDE/AGENTS/y.md',
  'rm .claude/agents/qa.md',
  'git checkout main -- .claude/agents/qa.md',
  'git --shallow-file log checkout main -- .claude/agents/qa.md',
  'git --attr-source log checkout main -- .claude/agents/qa.md',
  'git restore --source=main .claude/agents/qa.md',
  'git add .claude/agents/qa.md',
  'git commit -m x .claude/agents/qa.md',
  'git rm -q .claude/agents/qa.md',
  'ls .claude/agents',
  'tee .claude/agents/x.md < y',
  'cat y | tee .claude/agents/x.md',
  'cat .claude/agents/qa.md > x.md',
  'cat .claude/agents/qa.md | sh',
  'cat .claude/agents/qa.md; touch .claude/agents/x.md',
  "cat <<'EOF' > .claude/agents/x.md\nx\nEOF",
  'bash -c "echo x > .claude/agents/y"',
  "python -c \"open('.claude/agents/x.md','w')\"",
  'echo $(cat .claude/agents/qa.md)',
  'node -e "fs.writeFileSync(\'.claude\\\\agents\\\\x.md\', \'x\')"',
  'cp x .claude/./agents/y.md',
  'cp x .claude//agents/y.md',
  'cp x .claude/worktrees/agent-a/.claude/agents/y.md',
  'Set-Content -Path .claude\\agents\\x.md -Value x',
  'git config user.name .claude/agents/z.md',
  // o corpo do heredoc que vai para um interpretador: a menção no corpo vale
  "bash <<'EOF'\necho x > .claude/agents/desenvolvedor.md\nEOF",
  "sh <<EOF\nrm .claude/agents/qa.md\nEOF",
  "node - <<'EOF'\nrequire('fs').writeFileSync('.claude/agents/x.md', 'x')\nEOF",
  "python3 - <<'EOF'\nopen('.claude/agents/x.md', 'w')\nEOF",
  "cat > x.sh <<'EOF'\ncp y .claude/agents/z.md\nEOF",
  // a troca de pasta antes: o caminho relativo da pasta de agentes
  'cd .claude && sed -i s/a/b/ agents/qa.md',
  'git -C .claude checkout main -- agents/qa.md',
  // o ajusta-pipeline grava o agente sem citar a pasta
  'node .claude/hooks/ajusta-pipeline.mjs --sincronizar-desenvolvedor --raiz /tmp/principal',
  'node .claude/hooks/ajusta-pipeline.mjs --aplicar-menos',
  'node .claude/hooks/ajusta-pipeline.mjs --aplicar-mais docs/pipeline/ajustes/x.md',
  'node .claude/hooks/ajusta-pipeline.mjs --raiz /tmp/principal --aplicar-mais=x',
  'node .claude/hooks/ajusta-pipeline.mjs --sincronizar-desenvolvedor && node .claude/hooks/ajusta-pipeline.mjs --aplicar-menos',
  // o gerador dos pares (D11) grava o cabeçalho dos agentes sem citar a pasta: com ou sem .mjs, com qualquer argumento, menos o --conferir
  'node .claude/hooks/sincroniza-pares.mjs',
  'node .claude/hooks/sincroniza-pares',
  'node .claude/hooks/sincroniza-pares.mjs --raiz /tmp/principal',
  'node ./.claude/hooks/SINCRONIZA-PARES.MJS',
  'node "$CLAUDE_PROJECT_DIR/.claude/hooks/sincroniza-pares.mjs"',
  'cd .claude/hooks && node sincroniza-pares.mjs',
  'node .claude/hooks/sincroniza-pares.mjs --conferir; node .claude/hooks/sincroniza-pares.mjs',
  'node .claude/hooks/sincroniza-pares.mjs --conferir && node .claude/hooks/sincroniza-pares.mjs --raiz x',
  'node .claude/hooks/sincroniza-pares.mjs --raiz x --conferir=0',
  "bash -c 'node .claude/hooks/sincroniza-pares.mjs'",
  "cat <<'EOF' | sh\nnode .claude/hooks/sincroniza-pares.mjs\nEOF",
  'cat > x.sh <<EOF\nnode .claude/hooks/sincroniza-pares.mjs\nEOF',
  // D11: o pipeline.json, os settings*.json e a pasta .claude/estado/ valem como a pasta de agentes
  'echo x > .claude/pipeline.json',
  "sed -i 's/a/b/' .claude/pipeline.json",
  'cp x .claude/settings.json',
  'cp x .claude/settings.local.json',
  'mv x .CLAUDE/Pipeline.JSON',
  'cp x .claude/./pipeline.json',
  'cp x .claude//settings.json',
  'rm .claude/estado/esforco',
  'printf medio > .claude/estado/esforco',
  'echo alto > .claude/estado/esforco',
  'mkdir -p .claude/estado && echo alto > .claude/estado/esforco',
  'ls .claude/estado',
  'git checkout main -- .claude/pipeline.json',
  'git restore --source=main .claude/settings.json',
  'git add .claude/pipeline.json',
  'tee .claude/settings.json < y',
  'cat .claude/pipeline.json > x.json',
  'cat .claude/pipeline.json | sh',
  'cat .claude/pipeline.json; touch .claude/settings.json',
  'cd .claude && sed -i s/a/b/ pipeline.json',
  'cd .claude && echo x > settings.local.json',
  'cd .claude && echo alto > estado/esforco',
  'git -C .claude checkout main -- pipeline.json',
  "cat <<'EOF' > .claude/pipeline.json\nx\nEOF",
  'bash -c "echo x > .claude/pipeline.json"',
  'node -e "fs.writeFileSync(\'.claude/pipeline.json\', \'x\')"',
  "bash <<'EOF'\necho x > .claude/pipeline.json\nEOF",
  "node - <<'EOF'\nrequire('fs').writeFileSync('.claude/settings.json', 'x')\nEOF",
  'Set-Content -Path .claude\\pipeline.json -Value x',
  'git config user.name .claude/pipeline.json',
  'cp x .claude/worktrees/agent-a/.claude/pipeline.json',
];
const LIBERA = [
  'cat .claude/agents/qa.md',
  "cat <<'EOF'\nrelata .claude/agents/qa.md\nEOF",
  'cat .CLAUDE/AGENTS/qa.md',
  'grep -n x .claude/agents/qa.md',
  'grep -rn x .claude/agents/',
  'rg x .claude/agents',
  'head -n 5 .claude/agents/qa.md',
  'tail -n 5 .claude/agents/qa.md',
  'wc -l .claude/agents/qa.md',
  'echo .claude/agents',
  'echo "relate: .claude/agents/qa.md"',
  'git log --oneline -- .claude/agents',
  'git diff main -- .claude/agents/qa.md',
  'git show main:.claude/agents/qa.md',
  'git --no-pager show HEAD:.claude/agents/qa.md | grep model',
  'git grep -n model -- .claude/agents',
  'git commit -m "docs: relata o que falta em .claude/agents/x.md"',
  "git commit -m 'relata .claude/agents'",
  'git commit -m "$(cat <<\'EOF\'\nrelata o .claude/agents/x.md\nEOF\n)"',
  // o que não é a pasta de agentes do projeto
  'node .claude/hooks/confere-lgpd.mjs apps/agents/x',
  'git add apps/agents/x.ts',
  'ls apps/agents',
  'cp x src/agents/y.ts',
  'echo x > docs/agents/y.md',
  'sed -i s/a/b/ .claude/hooks/guarda-git.mjs',
  'cp x .claude/agents-antigos/y.md',
  'npm test',
  'git status',
  // o ajusta-pipeline que não grava agente, e a opção só citada (lida ou em mensagem)
  'node .claude/hooks/ajusta-pipeline.mjs --relatorio',
  // o gerador só conferindo (--conferir não grava) e o nome só citado
  'node .claude/hooks/sincroniza-pares.mjs --conferir',
  'node .claude/hooks/sincroniza-pares --conferir --raiz /tmp/principal',
  'node .claude/hooks/sincroniza-pares.mjs --conferir && echo ok',
  'git commit -m "docs: o sincroniza-pares.mjs regrava os cabeçalhos"',
  'grep -n x .claude/hooks/sincroniza-pares.mjs',
  'cat .claude/hooks/sincroniza-pares.mjs',
  'node .claude/hooks/ajusta-pipeline.mjs --repetidas docs/pipeline --json',
  'git commit -m "docs: explica o --aplicar-menos e o --sincronizar-desenvolvedor"',
  'grep -n aplicar-mais .claude/hooks/ajusta-pipeline.mjs',
  // D11: ler o pipeline.json, os settings*.json e .claude/estado/ continua livre; o que não é deles também
  'cat .claude/pipeline.json',
  'grep -n teto .claude/pipeline.json',
  'rg niveis .claude/pipeline.json',
  'head -n 5 .claude/settings.json',
  'tail -n 5 .claude/settings.local.json',
  'cat .claude/estado/esforco',
  'echo .claude/estado',
  'wc -l .claude/pipeline.json',
  'git diff main -- .claude/pipeline.json',
  'git show main:.claude/pipeline.json',
  'git log --oneline -- .claude/pipeline.json',
  'git grep -n teto -- .claude/pipeline.json',
  'git commit -m "docs: relata o .claude/pipeline.json e o .claude/estado/esforco"',
  'cd .claude && cat pipeline.json',
  'cp x .claude/estados-antigos/y',
  'cp x .claude/settings-antigos/y',
  'cp x .claude/pipeline-antigo.txt',
  'cp x docs/estado/y.md',
  'echo x > apps/web/src/estado/y.ts',
  'cp x apps/api/pipeline.json',
  'node .claude/hooks/confere-lgpd.mjs .claude/hooks',
  'node --test ".claude/hooks/*.test.mjs"',
  'node .claude/hooks/sincroniza-pares.mjs --conferir',
];

for (const c of NEGA) test(`subagente (agent_id) nega: ${c}`, () => assert.notEqual(avaliarEntrada(c, PROJETO, true), null));
for (const c of LIBERA) test(`subagente (agent_id) libera: ${c}`, () => assert.equal(avaliarEntrada(c, PROJETO, true), null));
for (const c of NEGA) test(`sem agent_id (o orquestrador) nada muda: ${c}`, () => assert.equal(avaliarEntrada(c, PROJETO), null));

test('o motivo cita .claude/agents, o pipeline.json, os settings, o estado e D8 e D11; analisar e decisao levam o mesmo sinal', () => {
  assert.match(avaliarEntrada('echo x > .claude/agents/qa.md', PROJETO, true), /\.claude\/agents.*D8/);
  for (const c of ['echo x > .claude/pipeline.json', 'cp x .claude/settings.json', 'echo alto > .claude/estado/esforco']) {
    assert.match(avaliarEntrada(c, PROJETO, true), /`\.claude\/pipeline\.json`, `\.claude\/settings\*\.json` nem `\.claude\/estado\/`.*D11/, c);
    assert.equal(decisao(c, PROJETO, true).decisao, 'deny', c);
  }
  assert.deepEqual(decisao('cat .claude/estado/esforco', PROJETO, true), { decisao: null, motivo: null });
  assert.equal(analisar('echo x > .claude/pipeline.json').proibido, null, 'sem agent_id nada muda');
  assert.match(analisar('echo x > .claude/agents/qa.md', undefined, true).proibido, /\.claude\/agents.*D8/);
  assert.equal(analisar('echo x > .claude/agents/qa.md').proibido, null);
  assert.equal(decisao('cp x .claude/agents/y.md', PROJETO, true).decisao, 'deny');
  assert.deepEqual(decisao('cp x .claude/agents/y.md', PROJETO), { decisao: null, motivo: null });
  assert.deepEqual(decisao('cat .claude/agents/qa.md', PROJETO, true), { decisao: null, motivo: null });
});

test('o hook de ponta a ponta: o agent_id da entrada liga a regra, que vale também no modo perguntar; sem ele, o mesmo comando passa', () => {
  const hook = (entrada, ambiente = {}) => {
    const r = spawnSync(process.execPath, [join(HOOKS, 'guarda-git.mjs')], {
      input: JSON.stringify({ tool_name: 'Bash', cwd: PROJETO, ...entrada }),
      encoding: 'utf8',
      env: { ...process.env, ...ambiente },
    });
    return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput;
  };
  const tool_input = { command: 'cp /tmp/x .claude/agents/desenvolvedor.md' };
  const negado = hook({ tool_input, agent_id: 'a1' });
  assert.equal(negado?.permissionDecision, 'deny');
  assert.match(negado.permissionDecisionReason, /\.claude\/agents/);
  assert.equal(hook({ tool_input }), null, 'sem agent_id');
  assert.equal(hook({ tool_input, agent_id: '' }), null, 'agent_id vazio não é subagente');
  assert.equal(hook({ tool_input, agent_id: '  ' }), null, 'agent_id em branco não é subagente');
  assert.equal(hook({ tool_input, agent_id: 'a1', agent_type: 'desenvolvedor' }, { PIPELINE_GUARDA_GIT: 'perguntar' })?.permissionDecision, 'deny', 'o modo perguntar não afrouxa a trava dos agentes');
  assert.equal(hook({ tool_input, agent_id: 'a1' }, { PIPELINE_GUARDA_GIT: 'desligado' })?.permissionDecision, 'deny', 'o modo desligado não desliga a trava dos agentes');
  assert.equal(hook({ tool_input, agent_id: 'a1' }, { PIPELINE_GUARDA_GIT: 'perguntar' }).permissionDecisionReason.includes('subagente'), true);
  assert.equal(hook({ tool_input: { command: 'cat .claude/agents/qa.md' }, agent_id: 'a1' }), null);
});

test('o hook de ponta a ponta: cada comando da lista NEGA é negado (deny) para o subagente em todos os modos, e o heredoc também', () => {
  const hook = (command, modo) => {
    const r = spawnSync(process.execPath, [join(HOOKS, 'guarda-git.mjs')], {
      input: JSON.stringify({ tool_name: 'Bash', cwd: PROJETO, tool_input: { command }, agent_id: 'a1' }),
      encoding: 'utf8',
      env: { ...process.env, PIPELINE_GUARDA_GIT: modo },
    });
    return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput?.permissionDecision;
  };
  for (const modo of ['negar', 'perguntar', 'desligado']) {
    for (const c of NEGA) assert.equal(hook(c, modo), 'deny', `${modo}: ${c}`);
  }
  for (const modo of ['negar', 'perguntar', 'desligado']) assert.equal(hook("cat <<'EOF'\nrelata .claude/agents/qa.md\nEOF", modo) === 'deny', false, `a leitura em heredoc passa (${modo})`);
});

test('os modos perguntar e desligado seguem valendo para o resto: sem agent_id, e para o subagente fora da pasta de agentes', () => {
  const hook = (entrada, ambiente) => {
    const r = spawnSync(process.execPath, [join(HOOKS, 'guarda-git.mjs')], { input: JSON.stringify({ tool_name: 'Bash', cwd: PROJETO, ...entrada }), encoding: 'utf8', env: { ...process.env, ...ambiente } });
    return r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput;
  };
  const tool_input = { command: 'cp /tmp/x .claude/agents/desenvolvedor.md' };
  assert.equal(hook({ tool_input }, { PIPELINE_GUARDA_GIT: 'desligado' }), null, 'sem agent_id, desligado');
  assert.equal(hook({ tool_input, agent_id: '' }, { PIPELINE_GUARDA_GIT: 'desligado' }), null, 'agent_id vazio, desligado');
  const forca = { command: 'git push --force' };
  assert.equal(hook({ tool_input: forca, agent_id: 'a1' }, { PIPELINE_GUARDA_GIT: 'desligado' }), null, 'o subagente com o desligado: o que não é da pasta de agentes se desliga');
  assert.equal(hook({ tool_input: forca, agent_id: 'a1' }, { PIPELINE_GUARDA_GIT: 'perguntar' })?.permissionDecision, 'ask', 'o subagente com o perguntar: o resto pergunta');
});

test('a guarda-pasta-agentes que não carrega: com ou sem agent_id, em qualquer modo, a guarda-git nega tudo (o import não derruba o hook)', () => {
  const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'guarda-git-sem-pasta-')));
  try {
    const hooks = copiarHooks(raiz, CONFIG_PADRAO);
    mkdirSync(join(raiz, '.git'));
    writeFileSync(join(hooks, 'guarda-pasta-agentes.mjs'), 'export const quebrado = ;\n');
    const roda = (entrada, ambiente = {}) => {
      const r = spawnSync(process.execPath, [join(hooks, 'guarda-git.mjs')], { input: JSON.stringify({ tool_name: 'Bash', cwd: raiz, ...entrada }), encoding: 'utf8', env: { ...process.env, ...ambiente } });
      return { status: r.status, saida: r.stdout === '' ? null : JSON.parse(r.stdout).hookSpecificOutput };
    };
    for (const agent_id of [undefined, 'a1']) {
      for (const modo of [undefined, 'perguntar', 'desligado']) {
        const r = roda({ tool_input: { command: 'git status' }, agent_id }, modo === undefined ? {} : { PIPELINE_GUARDA_GIT: modo });
        assert.equal(r.status, 0);
        assert.equal(r.saida?.permissionDecision, 'deny', `${agent_id}/${modo}`);
        assert.match(r.saida.permissionDecisionReason, /guarda-pasta-agentes\.mjs/);
      }
    }
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

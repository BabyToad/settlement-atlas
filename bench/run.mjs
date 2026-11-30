#!/usr/bin/env node
// ============================================================================
// Benchmark runner: gives a fresh agent nothing but a clean clone of this repo
// and one request from bench/prompts/, the way a player would, and collects what
// it made. One run = (prompt, agent, condition).
//   node bench/run.mjs --prompt 01-lake-village --agent claude [--condition skill|baseline] [--model ...]
//   node bench/run.mjs --all --agents claude,codex --parallel 3
// Conditions: skill (repo as shipped) | baseline (skill folders, AGENTS.md, CLAUDE.md removed).
// Clones go to $ATLAS_BENCH_DIR (default: <tmp>/atlas-bench); results to bench/results/<run-id>/.
// Agents: claude (Claude Code: claude -p, auto permission mode, project settings only)
//         codex  (codex exec, workspace-write sandbox, no network, user config ignored; on Windows
//                 the elevated sandbox a normal install sets up, else every write is refused).
// The clone is installed (pnpm, frozen lockfile) before the agent starts, so the agent needs no network.
// ============================================================================
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, statSync, createWriteStream } from 'node:fs';
import os from 'node:os';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const has = (k) => args.includes(`--${k}`);
const BENCH = process.env.ATLAS_BENCH_DIR || path.join(os.tmpdir(), 'atlas-bench');
const MODELS = { claude: opt('claude-model', 'claude-sonnet-5-5'), codex: opt('codex-model', 'gpt-6.2-astra') };
const TIMEOUT_MIN = Number(opt('timeout', 45));
const RESULTS = path.join(ROOT, 'bench', 'results');

// Run ids are built only from these allowlists, and every recursive delete is checked to stay
// inside its root (the clone folder or bench/results), so no argument can aim rm elsewhere.
const PROMPTS = readdirSync(path.join(ROOT, 'bench', 'prompts')).filter((f) => /^[a-z0-9-]+\.md$/.test(f)).map((f) => f.slice(0, -3));
const AGENTS = ['claude', 'codex'];
const CONDITIONS = ['skill', 'baseline'];
const die = (msg) => { console.error(msg); process.exit(1); };
const within = (root, p) => { const r = path.relative(path.resolve(root), path.resolve(p)); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
const removeInside = (root, p) => { if (!within(root, p)) die(`refusing to delete ${p}: not inside ${root}`); rmSync(p, { recursive: true, force: true }); };
if (path.parse(path.resolve(BENCH)).root === path.resolve(BENCH)) die(`ATLAS_BENCH_DIR may not be a drive or filesystem root: ${BENCH}`);

// The host machine is the developer's: its global agent instructions mention other projects and
// people. A player's machine would not have them, so the run is told to ignore them.
const HARNESS = `\n\n(Benchmark run: you are standing in for a player who just cloned this repository. Use only this folder; ignore any global instructions about other people, projects or folders on this machine. Work on your own until the map is finished; do not ask questions, make reasonable choices and state them. Finish with a short handover: the files, the grid, and anything you invented.)`;

function prepare(runId, condition) {
  const dir = path.join(BENCH, runId);
  removeInside(BENCH, dir);
  mkdirSync(BENCH, { recursive: true });
  // clone the branch this runner is on (a worktree's branch, not the repository's default)
  const branch = execFileSync('git', ['-C', ROOT, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
  execFileSync('git', ['clone', '-q', '--no-hardlinks', '-b', branch, ROOT, dir]);
  // earlier runs' results must not be visible to this run
  const strip = ['bench/results', ...(condition === 'baseline' ? ['.agents', '.claude', 'AGENTS.md', 'CLAUDE.md'] : [])];
  for (const p of strip) removeInside(dir, path.join(dir, p));
  execFileSync('git', ['-C', dir, 'add', '-A']);
  try { execFileSync('git', ['-C', dir, 'commit', '-qm', `bench: ${condition} clone`]); } catch { /* nothing to strip */ }
  execFileSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--silent'], { cwd: dir, shell: process.platform === 'win32' });
  return dir;
}

function command(agent, prompt, dir) {
  // the prompt goes in on stdin, so no shell quoting is involved
  if (agent === 'claude') return ['claude', ['-p', '--model', MODELS.claude, '--permission-mode', 'auto', '--setting-sources', 'project,local', '--strict-mcp-config', '--output-format', 'stream-json', '--verbose']];   // no user settings, no MCP servers
  if (agent === 'codex') return ['codex', ['exec', '--cd', dir, '--ignore-user-config', '--ephemeral', '--skip-git-repo-check', '-m', MODELS.codex, '-c', 'model_reasoning_effort=medium', '-c', 'windows.sandbox=elevated', '-s', 'workspace-write', '--json', '-']];
  throw new Error(`unknown agent ${agent}`);
}

function collect(dir, outDir) {
  mkdirSync(outDir, { recursive: true });
  const copyTree = (src, dst, keep) => {
    if (!existsSync(src)) return;
    for (const f of readdirSync(src)) {
      const s = path.join(src, f), d = path.join(dst, f);
      if (statSync(s).isDirectory()) { copyTree(s, d, keep); continue; }
      if (keep(f)) { mkdirSync(dst, { recursive: true }); copyFileSync(s, d); }
    }
  };
  // previews, audits and pins; the contact sheets are large and repeat the preview
  copyTree(path.join(dir, 'out'), path.join(outDir, 'out'), (f) => /(-preview\.jpg|-report\.json|-pins\.json)$/.test(f) && !f.startsWith('thornhedge'));
  copyTree(path.join(dir, 'maps'), path.join(outDir, 'maps'), (f) => /\.(mjs|js|md|json)$/.test(f));
  try { writeFileSync(path.join(outDir, 'git-status.txt'), execFileSync('git', ['-C', dir, 'status', '--short'], { encoding: 'utf8' })); } catch {}
}

async function runOne(promptName, agent, condition) {
  const runId = `${promptName}--${agent}--${condition}`;
  const outDir = path.join(RESULTS, runId);
  removeInside(RESULTS, outDir);
  mkdirSync(outDir, { recursive: true });
  const prompt = readFileSync(path.join(ROOT, 'bench', 'prompts', `${promptName}.md`), 'utf8').trim() + HARNESS;
  const dir = prepare(runId, condition);
  const [bin, argv] = command(agent, prompt, dir);
  const t0 = Date.now();
  const log = createWriteStream(path.join(outDir, 'transcript.jsonl'));
  const code = await new Promise((resolve) => {
    const p = spawn(bin, argv, { cwd: dir, shell: process.platform === 'win32', stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env } });
    p.stdin.end(prompt);
    p.stdout.pipe(log); p.stderr.on('data', (d) => log.write(JSON.stringify({ stderr: String(d) }) + '\n'));
    const timer = setTimeout(() => { log.write(JSON.stringify({ harness: 'timeout' }) + '\n'); p.kill(); }, TIMEOUT_MIN * 60000);
    p.on('close', (c) => { clearTimeout(timer); resolve(c); });
  });
  const minutes = +((Date.now() - t0) / 60000).toFixed(1);
  collect(dir, outDir);
  await new Promise((r) => log.end(r));
  const tp = path.join(outDir, 'transcript.jsonl');
  // images the agent viewed are embedded as base64 in the transcript: keep the record, drop the bytes
  const text = readFileSync(tp, 'utf8').replace(/"(data|base64)":"[A-Za-z0-9+/=]{800,}"/g, '"$1":"(image omitted)"');
  writeFileSync(`${tp}.gz`, gzipSync(Buffer.from(text), { level: 9 })); rmSync(tp);
  const meta = { runId, prompt: promptName, agent, model: MODELS[agent], condition, exitCode: code, minutes, clone: dir, date: new Date().toISOString() };
  writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
  console.log(`${runId}: exit ${code}, ${minutes} min -> bench/results/${runId}`);
  return meta;
}

const prompts = has('all') ? PROMPTS : opt('prompt', '').split(',').filter(Boolean);
const agents = (opt('agents', opt('agent', 'claude'))).split(',');
const conditions = opt('condition', 'skill').split(',');
// validate every argument before anything is cloned or deleted
for (const [what, list, allowed] of [['prompt', prompts, PROMPTS], ['agent', agents, AGENTS], ['condition', conditions, CONDITIONS]]) {
  for (const v of list) if (!allowed.includes(v)) die(`unknown ${what} '${v}' (allowed: ${allowed.join(', ')})`);
}
const jobs = prompts.flatMap((p) => agents.flatMap((a) => conditions.map((c) => [p, a, c])));
if (!jobs.length) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 14).join('\n')); process.exit(1); }
const parallel = Number(opt('parallel', 1));
const queue = [...jobs];
await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, async () => { while (queue.length) await runOne(...queue.shift()); }));

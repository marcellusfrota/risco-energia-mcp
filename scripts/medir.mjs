// Mede o primeiro pedido num servidor recém-aberto, no motor do Cloudflare (workerd), contra um
// servidor vazio. A diferença entre os dois é o custo do nosso código, com ruído de alguns ms: serve
// de alerta contra os 10 ms de CPU por pedido do plano gratuito. A medida que vale é a do painel do
// Cloudflare. Uso: npm run medir [-- <rodadas>]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';

const RUNS = Number(process.argv[2] ?? 9);
const PORT = 8799;
const ROOT = join('.wrangler', 'medida');
const EXE = join('node_modules', '@cloudflare', 'workerd-windows-64', 'bin', 'workerd.exe');
const EMPTY = 'export default { async fetch(r) { return Response.json(await r.json()); } };';
const HEADERS = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
const BODY = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });

function bundle() {
  const args = ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--dry-run', '--outdir', join(ROOT, 'servidor')];
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  mkdirSync(join(ROOT, 'vazio'), { recursive: true });
  writeFileSync(join(ROOT, 'vazio', 'index.js'), EMPTY);
}

function writeConfig(name) {
  const dir = join(ROOT, name);
  const file = readdirSync(dir).find((entry) => entry.endsWith('.js'));
  writeFileSync(join(dir, 'config.capnp'), [
    'using Workerd = import "/workerd/workerd.capnp";',
    `const config :Workerd.Config = (services = [(name = "main", worker = .w)], sockets = [(name = "http", address = "127.0.0.1:${PORT}", http = (), service = "main")]);`,
    `const w :Workerd.Worker = (modules = [(name = "${file}", esModule = embed "${file}")], compatibilityDate = "2026-12-17");`,
  ].join('\n'));
  return join(dir, 'config.capnp');
}

const isOpen = () => new Promise((resolve) => {
  const socket = net.connect(PORT, '127.0.0.1', () => { socket.destroy(); resolve(true); });
  socket.on('error', () => resolve(false));
});
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Tempo do primeiro pedido de um processo novo, em ms. */
async function firstRequest(config) {
  const child = spawn(EXE, ['serve', config], { stdio: 'ignore' });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  try {
    for (let i = 0; i < 200 && !(await isOpen()); i++) await wait(25);
    await wait(150);
    const start = performance.now();
    const response = await fetch(`http://127.0.0.1:${PORT}/mcp`, { method: 'POST', headers: HEADERS, body: BODY });
    await response.text();
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
    return performance.now() - start;
  } finally {
    child.kill();
    await exited;
  }
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

bundle();
const configs = { vazio: writeConfig('vazio'), servidor: writeConfig('servidor') };
await fetch('http://127.0.0.1:1').catch(() => {}); // o primeiro fetch do Node é lento; não conta
const times = { vazio: [], servidor: [] };
// Alternado, para uma oscilação do computador pesar igual nos dois.
for (let i = 0; i < RUNS; i++) for (const name of ['vazio', 'servidor']) times[name].push(await firstRequest(configs[name]));
const [empty, server] = [median(times.vazio), median(times.servidor)];
console.log(`Primeiro pedido, mediana de ${RUNS}: vazio ${empty.toFixed(1)} ms, servidor ${server.toFixed(1)} ms, diferença ${(server - empty).toFixed(1)} ms.`);

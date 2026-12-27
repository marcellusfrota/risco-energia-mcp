// Duas medidas contra os 10 ms de CPU por pedido do plano gratuito do Cloudflare:
// 1. o primeiro pedido num servidor recém-aberto, no motor do Cloudflare (workerd), contra um servidor
//    vazio. É a pior consulta sem a API: lê o arquivo do site e procura um nome que não existe. A
//    diferença inclui buscar o arquivo na rede local, então é um teto, com ruído de alguns ms;
// 2. a CPU, no Node, de comparar quatro cidades grandes, com respostas reais da API.
// A medida que vale é a do painel do Cloudflare. Uso: npm run medir [-- <rodadas>]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import net from 'node:net';
import { join } from 'node:path';
import { httpSources } from '../src/infrastructure/httpSources.ts';
import { createLuzometroEndpoint } from '../src/server/server.ts';

const RUNS = Number(process.argv[2] ?? 9);
const PORT = 8799;
const SITE_PORT = 8798;
const API = 'https://api.luzometro.com.br';
const FILE = readFileSync(join('src', 'test', 'assistentes.json'), 'utf8');
const ROOT = join('.wrangler', 'medida');
const EXE = join('node_modules', '@cloudflare', 'workerd-windows-64', 'bin', 'workerd.exe');
const EMPTY = 'export default { async fetch(r) { return Response.json(await r.json()); } };';
const HEADERS = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
const call = (name, args) => JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
const BODY = call('city_outages', { city: 'Xyzabcdefgh' });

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
    `const config :Workerd.Config = (services = [(name = "main", worker = .w), (name = "internet", network = (allow = ["public", "private"]))], sockets = [(name = "http", address = "127.0.0.1:${PORT}", http = (), service = "main")]);`,
    `const w :Workerd.Worker = (modules = [(name = "${file}", esModule = embed "${file}")], compatibilityDate = "2026-12-17", bindings = [(name = "SITE_URL", text = "http://127.0.0.1:${SITE_PORT}")]);`,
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
    const text = await response.text();
    const time = performance.now() - start;
    if (response.status !== 200 || text.includes('"isError"')) throw new Error(`HTTP ${response.status}: ${text}`);
    return time;
  } finally {
    child.kill();
    await exited;
  }
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** CPU média de comparar quatro cidades grandes com a cópia guardada, o caso comum; a primeira da hora custa mais. */
async function compareCost() {
  const replies = new Map([[`${API}/dados/assistentes.json`, { text: FILE, status: 200 }]]);
  const fetchOnce = async (url) => {
    if (!replies.has(url)) {
      const response = await fetch(url, { headers: { 'user-agent': 'luzometro-mcp' } });
      replies.set(url, { text: await response.text(), status: response.status });
    }
    const { text, status } = replies.get(url);
    return new Response(text, { status });
  };
  const copies = new Map();
  const cache = {
    match: async (url) => copies.get(url)?.clone(),
    put: async (url, response) => { copies.set(url, response); },
  };
  const deps = { fetch: fetchOnce, cache, now: () => Date.now(), waitUntil: () => {} };
  const endpoint = createLuzometroEndpoint(httpSources(deps, { api: API, site: API }));
  const body = call('compare_cities', { cities: ['São Paulo', 'Fortaleza', 'Guarulhos', 'Ribeirão Preto'] });
  const ask = async () => (await endpoint(new Request('https://mcp.test/mcp', { method: 'POST', headers: HEADERS, body }))).text();
  if ((await ask()).includes('"isError"')) throw new Error('A comparação falhou.');
  const start = process.cpuUsage();
  for (let i = 0; i < 200; i++) await ask();
  const { user, system } = process.cpuUsage(start);
  return (user + system) / 1000 / 200;
}

bundle();
const site = createServer((_, response) => response.setHeader('content-type', 'application/json').end(FILE)).listen(SITE_PORT, '127.0.0.1');
const configs = { vazio: writeConfig('vazio'), servidor: writeConfig('servidor') };
await fetch('http://127.0.0.1:1').catch(() => {}); // o primeiro fetch do Node é lento; não conta
const times = { vazio: [], servidor: [] };
// Alternado, para uma oscilação do computador pesar igual nos dois.
for (let i = 0; i < RUNS; i++) for (const name of ['vazio', 'servidor']) times[name].push(await firstRequest(configs[name]));
const [empty, server] = [median(times.vazio), median(times.servidor)];
console.log(`Primeiro pedido, mediana de ${RUNS}: vazio ${empty.toFixed(1)} ms, servidor ${server.toFixed(1)} ms, diferença ${(server - empty).toFixed(1)} ms.`);
site.close();
console.log(`Comparar quatro cidades grandes: ${(await compareCost()).toFixed(1)} ms de CPU no Node, em média de 200.`);

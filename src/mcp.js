#!/usr/bin/env node
// MCP wrapper around the explainroo live-first CLI.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import * as z from 'zod/v4';
import { writeProject } from './compose.js';
import { writeDocument } from './compose3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'bin', 'explainroo.js');
const live = new Map(); // port -> { child, url, project, log }

const projectPath = value => (path.isAbsolute(value) ? value : path.resolve(ROOT, value));
const text = value => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });
const fail = message => ({ content: [{ type: 'text', text: message }], isError: true });

function run(args, { timeout = 30 * 60 * 1000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd: ROOT,
      env: { ...process.env, EXPLAINROO_ROOT: ROOT },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`explainroo ${args[0]} timed out after ${Math.round(timeout / 1000)}s`));
    }, timeout);
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr, code });
      else reject(Object.assign(new Error((stderr || stdout || `exit ${code}`).trim()), { code, stdout, stderr }));
    });
  });
}

function parseJson(result) {
  const start = result.stdout.indexOf('{');
  if (start < 0) return result.stdout.trim();
  try { return JSON.parse(result.stdout.slice(start)); } catch { return result.stdout.trim(); }
}

async function startLive(project, port = 4400) {
  const existing = live.get(port);
  if (existing) return { url: existing.url, port, pid: existing.child.pid, reused: true };
  const dir = projectPath(project);
  const child = spawn(process.execPath, [CLI, 'live', dir, '--port', String(port)], {
    cwd: ROOT,
    env: { ...process.env, EXPLAINROO_ROOT: ROOT },
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`preview did not start:\n${log.slice(-4000)}`)), 10 * 60 * 1000);
    const onData = chunk => {
      log += chunk;
      const match = log.match(/preview:\s+(http:\/\/\S+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => {
      if (!log.match(/preview:\s+http/)) {
        clearTimeout(timer);
        reject(new Error(`preview exited (${code}):\n${log.slice(-4000)}`));
      }
    });
  });
  live.set(port, { child, url, project: dir, log });
  return { url, port, pid: child.pid };
}

const mcp = new McpServer({ name: 'explainroo-live', version: '0.1.0' });

mcp.registerTool('explainroo_compose', {
  description: 'Compile a semantic explanation spec into script.md + scenes.js. The compiler owns layout and cue markers.',
  inputSchema: {
    spec: z.object({}).passthrough().describe('Explanation spec with title and beats'),
    project: z.string().optional(),
  },
}, async ({ spec, project }) => {
  try {
    const result = writeProject(spec, project);
    return text({ project: result.dir, script: result.script, scenes: result.scenes });
  } catch (error) { return fail(error.message); }
});

mcp.registerTool('explainroo_compose3d', {
  description: 'Compile a semantic explanation spec into a Three.js motion document.',
  inputSchema: { spec: z.object({}).passthrough(), out: z.string() },
}, async ({ spec, out }) => {
  try { return text({ document: writeDocument(spec, out) }); }
  catch (error) { return fail(error.message); }
});

mcp.registerTool('explainroo_docs', {
  description: 'Print explainroo documentation for one topic, or list the topics.',
  inputSchema: { topic: z.string().optional(), sections: z.boolean().optional() },
}, async ({ topic, sections }) => {
  const args = ['docs'];
  if (topic) args.push(topic);
  if (sections) args.push('--sections');
  return text((await run(args)).stdout);
});

mcp.registerTool('explainroo_init', {
  description: 'Create a live explainroo project from a format.',
  inputSchema: {
    project: z.string().describe('Project folder, for example videos/attention'),
    format: z.string().optional(),
    title: z.string().optional(),
    theme: z.string().optional(),
    size: z.string().optional(),
    voice: z.string().optional(),
    lang: z.string().optional(),
  },
}, async input => {
  const args = ['init', projectPath(input.project)];
  for (const [key, flag] of [['format', '--format'], ['title', '--title'], ['theme', '--theme'], ['size', '--size'], ['voice', '--voice'], ['lang', '--language']]) {
    if (input[key]) args.push(flag, input[key]);
  }
  return text((await run(args)).stdout);
});

mcp.registerTool('explainroo_read_project', {
  description: 'Read video.json, script.md, and scenes.js so the agent can edit the project.',
  inputSchema: { project: z.string() },
}, async ({ project }) => {
  const dir = projectPath(project);
  const files = ['video.json', 'script.md', 'scenes.js'];
  const out = {};
  for (const file of files) {
    try {
      const { readFile } = await import('node:fs/promises');
      out[file] = await readFile(path.join(dir, file), 'utf8');
    } catch { out[file] = null; }
  }
  return text(out);
});

mcp.registerTool('explainroo_voice', {
  description: 'Make narration and word timings for a project, or estimate its length.',
  inputSchema: {
    project: z.string(),
    force: z.boolean().optional(),
    estimate: z.boolean().optional(),
    lang: z.string().optional(),
    size: z.string().optional(),
  },
}, async input => {
  const args = ['voice', projectPath(input.project)];
  if (input.force) args.push('--force');
  if (input.estimate) args.push('--estimate');
  if (input.lang) args.push('--lang', input.lang);
  if (input.size) args.push('--size', input.size);
  const result = await run(args);
  return text(result.stdout || result.stderr);
});

mcp.registerTool('explainroo_words', {
  description: 'List spoken words and their scene times.',
  inputSchema: { project: z.string(), scenes: z.array(z.string()).optional(), lang: z.string().optional() },
}, async input => {
  const args = ['words', projectPath(input.project), ...(input.scenes ?? []), '--json'];
  if (input.lang) args.push('--lang', input.lang);
  return text(parseJson(await run(args)));
});

mcp.registerTool('explainroo_check', {
  description: 'Check layout, timing, formulas, and pronunciation. Returns JSON when --json is available.',
  inputSchema: { project: z.string(), viewWidth: z.number().optional(), size: z.string().optional() },
}, async input => {
  const args = ['check', projectPath(input.project), '--json'];
  if (input.viewWidth) args.push('--view-width', String(input.viewWidth));
  if (input.size) args.push('--size', input.size);
  try { return text(parseJson(await run(args))); }
  catch (error) { return fail(error.message); }
});

mcp.registerTool('explainroo_still', {
  description: 'Render PNG stills at times or scene cues.',
  inputSchema: { project: z.string(), times: z.array(z.string()).optional(), size: z.string().optional(), scale: z.number().optional() },
}, async input => {
  const args = ['still', projectPath(input.project), ...(input.times ?? []), '--json'];
  if (input.size) args.push('--size', input.size);
  if (input.scale) args.push('--scale', String(input.scale));
  return text(parseJson(await run(args)));
});

mcp.registerTool('explainroo_export', {
  description: 'Export a self-contained static canvas player folder (no MP4).',
  inputSchema: { project: z.string(), out: z.string().optional(), size: z.string().optional() },
}, async input => {
  const args = ['export', projectPath(input.project)];
  if (input.out) args.push('--out', projectPath(input.out));
  if (input.size) args.push('--size', input.size);
  try { return text((await run(args)).stdout); }
  catch (error) { return fail(error.message); }
});

mcp.registerTool('explainroo_live', {
  description: 'Start the live canvas player and return its URL. Preview is the product; no MP4 is rendered.',
  inputSchema: { project: z.string(), port: z.number().optional(), spec: z.object({}).passthrough().optional() },
}, async ({ project, port, spec }) => {
  try {
    if (spec) writeProject(spec, project);
    return text(await startLive(project, port ?? 4400));
  }
  catch (error) { return fail(error.message); }
});

mcp.registerTool('explainroo_live_status', {
  description: 'List live explainroo preview servers started by this MCP session.',
  inputSchema: {},
}, async () => text([...live.entries()].map(([port, entry]) => ({ port, url: entry.url, project: entry.project, pid: entry.child.pid }))));

mcp.registerTool('explainroo_stop', {
  description: 'Stop a live explainroo preview server by port.',
  inputSchema: { port: z.number() },
}, async ({ port }) => {
  const entry = live.get(port);
  if (!entry) return text({ stopped: false, reason: 'no preview on that port' });
  try {
    if (process.platform === 'win32') entry.child.kill();
    else process.kill(-entry.child.pid, 'SIGTERM');
  } catch {}
  live.delete(port);
  return text({ stopped: true, port, url: entry.url });
});

process.on('exit', () => {
  for (const { child } of live.values()) {
    try {
      if (process.platform === 'win32') child.kill();
      else process.kill(-child.pid, 'SIGTERM');
    } catch {}
  }
});

await mcp.connect(new StdioServerTransport());
process.stderr.write('explainroo-live MCP ready\n');

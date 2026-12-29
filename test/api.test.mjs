import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('Isolierte API: Analyse, Korrektur, zweite Prüfung und Gespräch', { timeout: 20000 }, async context => {
  const folder = await mkdtemp(join(tmpdir(), 'bewerbung-test-'));
  const prompts = [];
  const provider = createServer(async (request, response) => {
    let payload = '';
    for await (const chunk of request) payload += chunk;
    prompts.push(JSON.parse(payload).prompt);
    const answers = [
      JSON.stringify({ title: 'Estimator', requirements: [{ requirement: 'Kostenplanung', matches: [] }] }),
      'Entwurf zur Prüfung',
      'Bewerbung als Estimator\n\nSehr geehrte Damen und Herren,\n\nKostenplanung verlangt Genauigkeit. ' + 'Ein Beispiel aus der Praxis. '.repeat(48) + '\n\nMit freundlichen Grüßen\n\nTest',
      'Frage zur Kostenschätzung',
    ];
    response.end(JSON.stringify({ response: answers[prompts.length - 1] }));
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const app = spawn(process.execPath, ['server/index.mjs'], {
    env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '0',
      STORAGE_DIR: folder, OLLAMA_URL: 'http://127.0.0.1:' + provider.address().port },
  });
  context.after(async () => {
    provider.close();
    if (app.exitCode === null) { app.kill(); await once(app, 'exit'); }
    await rm(folder, { recursive: true, force: true });
  });
  app.stderr.pipe(process.stderr);
  const output = await Promise.race([once(app.stdout, 'data'), once(app, 'exit')]);
  const port = String(output[0]).match(/localhost:(\d+)/)?.[1];
  assert.ok(port);
  const input = { provider: 'Llama lokal', jobInput: 'MEP Estimator – Data Centre Construction. Prepare cost estimates for data centres, check budgets and coordinate with engineering teams.', personalData: { name: 'Test' } };
  async function post(path, data) {
    const response = await fetch('http://127.0.0.1:' + port + '/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json();
    assert.ok(response.ok, result.error);
    return result;
  }
  const analysis = await post('analyze-job', input);
  assert.equal(analysis.title, 'Estimator');
  const letter = await post('generate-letter', { ...input, jobDetails: { title: 'MEP Estimator' } });
  assert.match(letter.text, /Bewerbung als MEP Estimator/);
  assert.match(letter.text, /Kostenplanung verlangt Genauigkeit/);
  assert.match(prompts[2], /Entwurf zur Prüfung/);
  assert.match((await post('interview', input)).text, /Kostenschätzung/);
  assert.equal(prompts.length, 4);
});

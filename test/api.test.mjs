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
  const models = [];
  const provider = createServer(async (request, response) => {
    if (request.url === '/api/tags') return response.end(JSON.stringify({ models: [{ name: 'test:local' }] }));
    let payload = '';
    for await (const chunk of request) payload += chunk;
    prompts.push(JSON.parse(payload).prompt);
    models.push(JSON.parse(payload).model);
    const answers = [
      JSON.stringify({ title: 'Estimator', requirements: [{ requirement: 'Kostenplanung', matches: [] }] }),
      'Entwurf zur Prüfung',
      'Bewerbung als Estimator\n\nSehr geehrte Damen und Herren,\n\nKostenplanung verlangt Genauigkeit. ' + 'Ein Beispiel aus der Praxis. '.repeat(48) + '\n\nMit freundlichen Grüßen\n\nTest',
      'Frage zur Kostenschätzung',
      'Entwurf Qualitätsmanagement',
      'Bewerbung als Leitung Qualitätsmanagement\n\nSehr geehrte Damen und Herren,\n\nAls Qualitätsmanagementbeauftragter ' + 'Ein Beispiel aus der Praxis. '.repeat(48) + '\n\nMit freundlichen Grüßen\n\nTest',
    ];
    response.end(JSON.stringify({ response: answers[prompts.length - 1] }));
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const app = spawn(process.execPath, ['server/index.mjs'], {
    env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '0',
      STORAGE_DIR: folder, UPDATE_PASSWORD: 'test', OLLAMA_URL: 'http://127.0.0.1:' + provider.address().port + '/api/generate' },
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
  async function post(path, data, method = 'POST') {
    const response = await fetch('http://127.0.0.1:' + port + '/api/' + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json();
    assert.ok(response.ok, result.error);
    return result;
  }
  const legacy = await fetch('http://127.0.0.1:' + port + '/api/update', { method: 'POST' });
  assert.equal(legacy.status, 415);
  assert.match((await legacy.json()).error, /Veraltete Oberfläche/);
  await assert.rejects(post('update', {}), /Passwort falsch/);
  const catalog = await post('models', input);
  assert.equal(catalog.models[0].id, 'test:local');
  await post('models', { provider: input.provider, model: 'test:local' }, 'PUT');
  await post('models', { provider: 'OpenAI', model: 'test-cloud' }, 'PUT');
  assert.equal((await post('models', input)).selected, 'test:local');
  const analysis = await post('analyze-job', input);
  assert.equal(analysis.title, 'Estimator');
  const letter = await post('generate-letter', { ...input, jobDetails: { title: 'MEP Estimator' } });
  assert.match(letter.text, /Bewerbung als MEP Estimator/);
  assert.match(letter.text, /Kostenplanung verlangt Genauigkeit/);
  assert.match(prompts[2], /Entwurf zur Prüfung/);
  assert.match((await post('interview', input)).text, /Kostenschätzung/);
  assert.equal(prompts.length, 4);
  assert.deepEqual(models, Array(4).fill('test:local'));
  await post('generate-letter', { ...input, jobInput: 'Leitung Qualitätsmanagement und Qualitätssicherung. Sie koordinieren interne Audits und arbeiten mit der Produktion an der Ursachenanalyse.', jobDetails: { title: 'Leitung Qualitätsmanagement' } });
  await post('rewrite-letter', { ...input, text: letter.text, mode: 'modern', jobDetails: { title: 'MEP Estimator' } });
  assert.match(prompts[6], /Prepare cost estimates/);
  for (const prompt of [prompts[1], prompts[2], ...prompts.slice(4)]) {
    assert.match(prompt, /Gewichte die Kernaufgaben/);
    assert.doesNotMatch(prompt, /QMB\) in den ersten Satz|Betriebsleitung erst|vor allgemeine Führungserfahrung/);
  }
});

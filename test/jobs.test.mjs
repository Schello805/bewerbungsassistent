import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, confirmedDetails, parsePosting, requirePosting, fetchPosting, reviewedLetter } from '../server/jobs.mjs';

const indeed = 'https://de.indeed.com/viewjob?jk=823121e1e0e5ac5d&from=appshareios';
const title = 'MEP Estimator – Data Centre Construction';
const body = 'Prepare mechanical and electrical cost estimates for data centres. Compare supplier bids and verify quantities against construction drawings.';

test('Indeed iOS: HTTP 403 stoppt den Import, kein Viewjob aus der URL', async () => {
  await assert.rejects(fetchPosting(indeed, async () => new Response('', { status: 403 })), /403.*Anzeigentext/);
  assert.throws(() => requirePosting(title + '\n' + indeed), /Anzeigentext/);
  assert.throws(() => confirmedDetails({ title: 'Viewjob' }), /Position/);
  assert.throws(() => parsePosting('<title>Blocked - Indeed.com</title><main>' + body + '</main>'));
});

test('JobPosting aus Graph bevorzugt Hauptanzeige vor Empfehlungen', () => {
  const posting = { '@type': 'JobPosting', title, description: '<p>' + body + '</p>', hiringOrganization: { name: 'Beispiel GmbH' } };
  const page = '<script type="application/ld+json">' + JSON.stringify({ '@graph': [posting] }) + '</script><main>Head of Operative Quality</main>';
  assert.equal(parsePosting(page).text, [title, 'Beispiel GmbH', body].join('\n'));
});

for (const selector of ['id="jobDescriptionText"', 'class="show-more-less-html__markup"', 'data-at="jobad-description"', 'itemprop="description"']) {
  test('Anzeigenbereich isolieren: ' + selector, () => {
    const page = '<h1>' + title + '</h1><main><div ' + selector + '>' + body + '</div>Weitere Jobs</main>';
    assert.equal(parsePosting(page).text, title + '\n' + body);
  });
}

test('Anonymisierter XING-Fall: Senior bleibt, unbelegte Fähigkeiten zählen nicht', async () => {
  const role = 'Senior Qualitätsingenieur';
  const input = role + ' (m/w/d) | XING Jobs\n' + 'Bearbeiten Sie Reklamationen und führen Sie interne Audits nach ISO 9001 durch. Sie koordinieren die Ursachenanalyse mit der Fertigung.';
  const result = await analyze(input, ['ISO 9001'], async () => JSON.stringify({ title: role, requirements: [{ requirement: 'Audits', matches: ['ISO 9001', 'VDA'] }] }));
  assert.deepEqual(result.requirements[0].matches, ['ISO 9001']);
  assert.equal(confirmedDetails(result).subject, 'Bewerbung als ' + role);
});

test('Fehler und zu kurze Antworten erzeugen keinen Ersatzbrief', async () => {
  await assert.rejects(analyze(body, [], async () => 'Fehler'), /unlesbar/);
  await assert.rejects(reviewedLetter(body, async () => 'kurz'), /vollständiges/);
  await assert.rejects(reviewedLetter(body, async () => { throw new Error('offline'); }), /offline/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../server/models.mjs';

for (const provider of ['OpenAI', 'Mistral AI', 'OpenRouter', 'Anthropic', 'Google Gemini']) {
  test(provider + ': Modellkatalog und Folgeseiten', async () => {
    const models = await listModels(provider, 'dummy', async (url, { headers }) => {
      assert.ok(!url.includes('dummy'));
      if (provider === 'Google Gemini') {
        assert.equal(headers['x-goog-api-key'], 'dummy');
        return Response.json(url.includes('pageToken=next')
          ? { models: [{ name: 'models/b' }] }
          : { models: [{ name: 'models/a' }], nextPageToken: 'next' });
      }
      if (provider === 'Anthropic') {
        assert.equal(headers['x-api-key'], 'dummy');
        return Response.json(url.includes('after_id=a')
          ? { data: [{ id: 'b' }] }
          : { data: [{ id: 'a' }], has_more: true, last_id: 'a' });
      }
      assert.equal(headers.authorization, 'Bearer dummy');
      return Response.json({ data: [{ id: 'b' }, { id: 'a' }] });
    });
    assert.deepEqual(models.map(item => item.id), ['a', 'b']);
  });
}

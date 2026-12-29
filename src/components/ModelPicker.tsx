import { useEffect, useState } from 'react';

type Model = { id: string; name: string; supported?: boolean };
type Catalog = { models: Model[]; selected: string; defaultModel: string };

export function ModelPicker({ provider, apiKey, enabled }: { provider: string; apiKey: string; enabled: boolean }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/models', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider, apiKey }), signal: controller.signal,
        });
        if (response.status === 404) throw new Error('Modell-API fehlt. Bitte Server aktualisieren und neu starten.');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (controller.signal.aborted) return;
        setCatalog(result);
        setMessage(result.models.length ? '' : 'Keine Modelle gefunden.');
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Modelle nicht erreichbar.');
      }
    }
    void load();
    return () => controller.abort();
  }, [provider, apiKey, refresh, enabled]);

  async function save(model: string) {
    if (!catalog) return;
    setSaving(true);
    try {
      const response = await fetch('/api/models', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, model }),
      });
      if (!response.ok) throw new Error();
      setCatalog({ ...catalog, selected: model });
      setMessage('Modell gespeichert.');
    } catch {
      setMessage('Modell konnte nicht gespeichert werden.');
    } finally { setSaving(false); }
  }

  const missing = catalog?.selected && !catalog.models.some(item => item.id === catalog.selected);
  return <section className="model-picker" aria-label="Modellauswahl">
    <label>KI-Modell · {provider}
      <select style={{ width: '100%', minWidth: 0 }} disabled={!enabled || !catalog || saving}
        value={catalog?.selected ?? ''} onChange={event => save(event.target.value)}>
        <option value="">{!enabled ? 'Bitte API-Key speichern' : catalog ? 'Standard · ' + catalog.defaultModel : message ? 'Nicht geladen' : 'Lade Modelle …'}</option>
        {missing && <option value={catalog.selected}>{catalog.selected} (nicht gelistet)</option>}
        {catalog?.models.map(item => <option key={item.id} value={item.id} disabled={item.supported === false}>
          {item.name === item.id ? item.id : item.name + ' · ' + item.id}
        </option>)}
      </select>
    </label>
    <button className="text-button" type="button" disabled={!enabled || saving} onClick={() => {
      setCatalog(null); setMessage(''); setRefresh(current => current + 1);
    }}>Modelle aktualisieren</button>
    <small role="status">{saving ? 'Speichere …' : message}</small>
    <p className="field-note">Bitte ein Textmodell wählen. Kosten und Verfügbarkeit hängen vom Modell ab.</p>
  </section>;
}

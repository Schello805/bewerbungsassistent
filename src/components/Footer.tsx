import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const githubUrl = 'https://github.com/Schello805/bewerbungsassistent';
const pendingUpdateKey = 'bewerbungsassistent.pendingUpdateRevision';
const legacyPendingBootKey = 'bewerbungsassistent.pendingUpdateBootId';

type AppInfo = {
  updateError?: string;
  revision?: string | null;
  version?: string | null;
  bootId?: string | null;
};

async function readUpdateResponse(response: Response) {
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Keine gültige Antwort vom Update-Dienst (HTTP ${response.status}). Bitte die Seite neu laden und den Server prüfen.`);
  }
  return data;
}

export function Footer() {
  const [notice, setNotice] = useState('');
  const [passwordRequired, setPasswordRequired] = useState(false);
  const confirmation = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState('Update prüfen');
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [maintenanceVisible, setMaintenanceVisible] = useState(() => Boolean(getPendingUpdateRevision()));
  const [maintenanceMessage, setMaintenanceMessage] = useState(() => getPendingUpdateRevision()
    ? 'Update läuft noch. Ich verbinde automatisch wieder ...'
    : 'Update wird installiert ...');
  const [revision, setRevision] = useState(__APP_REVISION__);
  const [version, setVersion] = useState(__APP_VERSION__);
  const outdatedUi = __APP_REVISION__ !== 'r0-dev' && revision !== __APP_REVISION__;
  const reconnectStarted = useRef(false);

  const waitForRestart = useCallback((targetRevision?: string | null) => {
    if (reconnectStarted.current) return;
    reconnectStarted.current = true;
    if (targetRevision) setPendingUpdateRevision(targetRevision);
    logUpdateFlow('wait-start', { targetRevision });
    const startedAt = Date.now();

    window.setTimeout(() => {
      const poll = async () => {
        const stop = (message: string) => {
          clearPendingUpdateRevision();
          reconnectStarted.current = false;
          setMaintenanceVisible(false);
          setNotice(message);
          setStatus('Update prüfen');
          setUpdateAvailable(false);
        };
        if (Date.now() - startedAt > 310000) return stop('Neustart nicht bestätigt. Bitte Deployment-Logs prüfen.');
        try {
          const response = await fetch('/api/app-info', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
          logUpdateFlow('poll-response', { ok: response.ok, status: response.status, targetRevision });
          if (response.ok) {
            const data = await response.json() as AppInfo;
            logUpdateFlow('app-info', data);
            if (data.revision) setRevision(data.revision);
            if (data.version) setVersion(data.version);

            if (data.updateError) return stop(data.updateError);
            const targetReached = targetRevision && data.revision === targetRevision;

            if (targetReached) {
              clearPendingUpdateRevision();
              logUpdateFlow('target-reached', { targetRevision, revision: data.revision });
              setMaintenanceMessage('Update ist fertig. Seite wird neu geladen ...');
              window.setTimeout(() => window.location.replace(`${window.location.pathname}${window.location.search}`), 700);
              return;
            }

            setMaintenanceMessage(targetRevision
              ? `Update läuft noch. Aktuell ${data.revision || 'unbekannt'}, Ziel ${targetRevision} ...`
              : 'Update läuft noch. Ich prüfe die App-Erreichbarkeit ...');
          }
        } catch (error) {
          logUpdateFlow('poll-error', error);
          setMaintenanceMessage('Dienst ist während des Updates kurz nicht erreichbar. Ich warte weiter ...');
        }

        if (Date.now() - startedAt > 240000) {
          setMaintenanceMessage('Update dauert ungewöhnlich lange. Bitte Server-Logs prüfen, falls gleich nichts passiert.');
        }

        window.setTimeout(poll, 1600);
      };

      poll();
    }, 1600);
  }, []);

  const checkUpdate = useCallback(async function check(showStatus = true): Promise<void> {
    if (showStatus) setStatus('Prüfe Update ...');
    try {
      const response = await fetch('/api/update-status', { cache: 'no-store' });
      const data = await readUpdateResponse(response) as {
        passwordRequired?: boolean;
        updateAvailable?: boolean;
        behind?: number;
        updating?: boolean;
        targetRevision?: string | null;
        error?: string;
      };
      logUpdateFlow('update-status', data);
      if (!response.ok || data.error) {
        setNotice(data.error || 'Updateprüfung fehlgeschlagen.');
        setStatus('Erneut prüfen');
        setUpdateAvailable(false);
        return;
      }
      setPasswordRequired(Boolean(data.passwordRequired));
      setNotice('');
      if (data.updating) {
        if (data.targetRevision && data.targetRevision === revision && !getPendingUpdateRevision()) {
          setStatus('Aktuell');
          setUpdateAvailable(false);
          setMaintenanceVisible(false);
          clearPendingUpdateRevision();
          reconnectStarted.current = false;
          return;
        }
        if (data.targetRevision) setPendingUpdateRevision(data.targetRevision);
        setStatus('Update läuft ...');
        setMaintenanceVisible(true);
        setMaintenanceMessage(data.targetRevision
          ? `Update läuft bereits. Ich warte auf Rev. ${data.targetRevision} ...`
          : 'Update läuft bereits. Ich warte, bis der Dienst neu gestartet ist ...');
        if (data.targetRevision) waitForRestart(data.targetRevision);
        else window.setTimeout(() => void check(false), 2000);
        return;
      }
      setUpdateAvailable(Boolean(data.updateAvailable));
      setStatus(data.updateAvailable ? 'Update installieren' : 'Aktuell · Prüfen');
    } catch (error) {
      setUpdateAvailable(false);
      setNotice(error instanceof Error ? error.message : 'Updateprüfung nicht möglich.');
      setStatus('Erneut prüfen');
    }
  }, [revision, waitForRestart]);

  const loadAppInfo = useCallback(async () => {
    try {
      const response = await fetch('/api/app-info', { cache: 'no-store' });
      const data = await response.json() as AppInfo;
      const pendingRevision = getPendingUpdateRevision();
      logUpdateFlow('load-app-info', { data, pendingRevision });
      if (data.version) setVersion(data.version);
      if (data.revision) {
        setRevision(data.revision);
        if (pendingRevision && data.revision === pendingRevision) {
          logUpdateFlow('clear-pending-on-load', { pendingRevision, revision: data.revision });
          clearPendingUpdateRevision();
          setMaintenanceVisible(false);
          reconnectStarted.current = false;
        }
      }
    } catch (error) {
      logUpdateFlow('load-app-info-error', error);
      // Build-time values remain visible as fallback.
    }
  }, []);

  useEffect(() => {
    clearLegacyPendingBootId();
    const pendingRevision = getPendingUpdateRevision();
    if (pendingRevision) {
      logUpdateFlow('pending-found-on-mount', { pendingRevision });
      setMaintenanceVisible(true);
      setMaintenanceMessage(`Update läuft noch. Warte auf Rev. ${pendingRevision} ...`);
      waitForRestart(pendingRevision);
    }
    loadAppInfo();
    checkUpdate(false);
  }, [checkUpdate, loadAppInfo, waitForRestart]);

  async function runUpdate(password: string) {
    setNotice('');
    setIsUpdating(true);
    setStatus('Update läuft ...');
    setMaintenanceVisible(true);
    setMaintenanceMessage('Update wird vorbereitet. Bitte diese Seite offen lassen ...');
    try {
      logUpdateFlow('update-start-click', { revision, version });
      const response = await fetch('/api/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      const data = await readUpdateResponse(response) as {
        message?: string;
        error?: string;
        updated?: boolean;
        targetRevision?: string | null;
      };
      logUpdateFlow('update-response', { ok: response.ok, status: response.status, data });
      if (!response.ok) throw new Error(data.error || 'Update fehlgeschlagen.');
      setStatus(data.message || 'Update abgeschlossen.');
      if (data.updated) {
        if (data.targetRevision) setPendingUpdateRevision(data.targetRevision);
        setMaintenanceMessage(data.targetRevision
          ? `Update wird installiert. Ziel ist Rev. ${data.targetRevision} ...`
          : 'Update wird installiert. Der Dienst startet gleich neu ...');
        waitForRestart(data.targetRevision);
      } else {
        setUpdateAvailable(false);
        setMaintenanceVisible(false);
        clearPendingUpdateRevision();
        reconnectStarted.current = false;
      }
    } catch (error) {
      logUpdateFlow('update-error', error);
      setMaintenanceVisible(false);
      clearPendingUpdateRevision();
      reconnectStarted.current = false;
      setNotice(error instanceof Error ? error.message : 'Update fehlgeschlagen.');
      setStatus('Update installieren');
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <>
      <footer className="app-footer">
        <div>
          <strong>Bewerbungsassistent</strong>
          <p>
            Open Source · {outdatedUi ? 'Server' : 'Version'} v{version} · Rev. {revision}
          </p>
          {outdatedUi && <p role="alert">Oberfläche: v{__APP_VERSION__}. Versionen weichen ab. Bitte neu laden oder den Server-Build erneuern.</p>}
          {notice && <p role="alert" style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{notice}</p>}
        </div>
        <nav aria-label="Rechtliche Links">
          <button type="button" className={updateAvailable ? 'footer-update has-update' : 'footer-update'} onClick={() => updateAvailable ? confirmation.current?.showModal() : checkUpdate(true)} disabled={isUpdating}>
            <RefreshCw size={15} /> {isUpdating ? 'Update läuft ...' : status}
          </button>
          <a href="/aenderungen.html" target="_blank" rel="noreferrer">Änderungen</a>
          <a href="/datenschutz">Datenschutz</a>
          <a href={githubUrl} target="_blank" rel="noreferrer" className="github-link">
            <GithubIcon /> GitHub
          </a>
        </nav>
      </footer>
      <dialog ref={confirmation} className="interview-guide" aria-label="Update installieren" onClose={event => event.currentTarget.querySelector('form')?.reset()}>
        <form onSubmit={event => {
          event.preventDefault();
          const password = String(new FormData(event.currentTarget).get('password') || '');
          confirmation.current?.close();
          void runUpdate(password);
        }}>
          <h2>Update installieren?</h2>
          <p>Die App startet neu. Bitte vorher alle offenen Entwürfe speichern.</p>
          {passwordRequired && <label>Update-Passwort<input type="password" name="password" required autoComplete="off" /></label>}
          <div className="job-tools">
            <button type="button" className="button secondary" onClick={() => confirmation.current?.close()}>Abbrechen</button>
            <button className="button primary">Jetzt installieren</button>
          </div>
        </form>
      </dialog>

      {maintenanceVisible ? (
        <div className="update-maintenance-backdrop" role="status" aria-live="polite">
          <div className="update-maintenance-card">
            <div className="update-maintenance-spinner" aria-hidden="true" />
            <p className="eyebrow">Update läuft</p>
            <h2>Die App wird gerade aktualisiert</h2>
            <p>{maintenanceMessage}</p>
            <small>Bitte diese Seite offen lassen. Sie lädt automatisch neu, sobald alles fertig ist.</small>
          </div>
        </div>
      ) : null}
    </>
  );
}

function getPendingUpdateRevision() {
  try {
    return window.localStorage.getItem(pendingUpdateKey);
  } catch {
    return null;
  }
}

function setPendingUpdateRevision(revision: string) {
  try {
    window.localStorage.setItem(pendingUpdateKey, revision);
  } catch {
    // localStorage may be unavailable in private/browser-restricted contexts.
  }
}

function clearPendingUpdateRevision() {
  try {
    window.localStorage.removeItem(pendingUpdateKey);
  } catch {
    // localStorage may be unavailable in private/browser-restricted contexts.
  }
}

function clearLegacyPendingBootId() {
  try {
    window.localStorage.removeItem(legacyPendingBootKey);
  } catch {
    // localStorage may be unavailable in private/browser-restricted contexts.
  }
}

function logUpdateFlow(event: string, payload?: unknown) {
  console.log(`[UpdateFlow] ${event}`, payload ?? '');
}

function GithubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" role="img">
      <path
        fill="currentColor"
        d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.38-3.37-1.38-.45-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.33 9.33 0 0 1 12 6.98c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.59.69.49A10.1 10.1 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z"
      />
    </svg>
  );
}

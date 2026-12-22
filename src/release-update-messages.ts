// Updating the whole installation to a newer release (ui#438).
export const releaseUpdateEn = {
  maintenanceTitle: 'Manual maintenance',
  maintenanceHelp:
    'Pause work for a restore or migration. Release updates start and end maintenance automatically.',
  maintenanceReason: 'Reason shown to everyone',
  maintenanceStart: 'Start maintenance',
  maintenanceEnd: 'End maintenance',
  maintenanceActive: 'Maintenance in progress:',
  maintenanceKeepInput: 'Keep this tab open to preserve your entries.',
  maintenanceCheck:
    'The change could not be confirmed. Check the current status before trying again.',
  maintenanceViewTitle: 'Maintenance in progress',
  maintenanceViewHelp:
    'Your entries stay as they are. This view closes by itself as soon as everything is ready.',
  maintenanceRollback:
    'The update did not work. The previous version is coming back.',
  maintenanceStepBackup: 'Back up the data',
  maintenanceStepDownload: 'Download the new version',
  maintenanceStepPrevious: 'Load the previous version',
  maintenanceStepServices: 'Restart the services',
  maintenanceWaiting: 'waiting',
  maintenanceStarting: 'starting, checks data',
  maintenanceReady: 'ready',
  maintenanceDatabase: 'Database',
  maintenanceSignIn: 'Sign-in',
  maintenanceMasterData: 'Master data',
  maintenanceUi: 'User interface',
  maintenanceSearch: 'Search and assistant',
  maintenanceOthers: 'Background services',
  maintenanceStarted: 'Maintenance started.',
  maintenanceEnded: 'Access restored.',
  relTitle: 'Release update',
  relAvailable: 'Release {to} is available. This installation runs {from}.',
  relCurrent: 'This installation runs release {release}.',
  relWhatsNew: 'What’s new',
  relUpdate: 'Update to release {release}',
  relHelp:
    'First check what changes. Nothing changes until you confirm. The host agent makes a backup, updates every service and checks that they report ready.',
  relChecking: 'Checking what the update changes …',
  relPlan: 'Updating {from} to {to} changes:',
  relImages: 'Services with a new version: {images}',
  relNoImages: 'No service image changes.',
  relConfiguration:
    'The installation settings (compose and infrastructure files) change.',
  relNoConfiguration: 'The installation settings stay as they are.',
  relNabsctl: 'The nabsctl tool on the host is updated too.',
  relConfirm: 'Confirm update',
  relCancel: 'Cancel',
  relRunning:
    'The update to release {release} is running. It can take up to an hour. The services restart meanwhile; the result appears here.',
  relPause:
    'Work pauses for everyone while the update runs. A backup is made first.',
  relReload: 'Load the new version',
  relOutcomeUpdated:
    'The installation runs release {release}. Every service reports ready.',
  relOutcomeRolledBack:
    'The update did not work, so the host agent returned the installation to the release it ran before. The backup stays on the host.',
  relOutcomeRecovery:
    'The update stopped and the installation could not be fully returned. Follow the recovery steps in the operations guide; the backup stays on the host.',
  relOutcomeSpace:
    'The host does not have enough free disk space for the update. Free space on the server, then check again.',
  relHostAgent:
    'The host agent does not answer. To update from here, nabsctl agent must run as a systemd service on the server.',
  relHistory: 'Release updates',
  relOpUpdate: 'Release update',
  bannerReleaseRunning:
    'The installation is being updated to release {release}. Work may pause for a while.',
};

export const releaseUpdateDe: Record<keyof typeof releaseUpdateEn, string> = {
  maintenanceTitle: 'Manuelle Wartung',
  maintenanceHelp:
    'Pausiere die Arbeit für eine Wiederherstellung oder Datenmigration. Bei Release-Updates beginnt und endet die Wartung automatisch.',
  maintenanceReason: 'Grund (für alle sichtbar)',
  maintenanceStart: 'Wartung starten',
  maintenanceEnd: 'Wartung beenden',
  maintenanceActive: 'Wartung läuft:',
  maintenanceKeepInput:
    'Lass diesen Tab geöffnet, damit deine Eingaben erhalten bleiben.',
  maintenanceCheck:
    'Die Änderung konnte nicht bestätigt werden. Prüfe vor einem erneuten Versuch den aktuellen Stand.',
  maintenanceViewTitle: 'Wartungsarbeiten laufen',
  maintenanceViewHelp:
    'Deine Eingaben bleiben erhalten. Diese Ansicht schließt sich von selbst, sobald alles bereit ist.',
  maintenanceRollback:
    'Das Update hat nicht geklappt. Die vorherige Version wird wiederhergestellt.',
  maintenanceStepBackup: 'Daten sichern',
  maintenanceStepDownload: 'Neue Version laden',
  maintenanceStepPrevious: 'Vorherige Version laden',
  maintenanceStepServices: 'Dienste neu starten',
  maintenanceWaiting: 'wartet',
  maintenanceStarting: 'startet, prüft Daten',
  maintenanceReady: 'bereit',
  maintenanceDatabase: 'Datenbank',
  maintenanceSignIn: 'Anmeldung',
  maintenanceMasterData: 'Stammdaten',
  maintenanceUi: 'Oberfläche',
  maintenanceSearch: 'Suche und Assistent',
  maintenanceOthers: 'Hintergrunddienste',
  maintenanceStarted: 'Wartung gestartet.',
  maintenanceEnded: 'Zugriff wieder freigegeben.',
  relTitle: 'Release-Update',
  relAvailable:
    'Release {to} ist verfügbar. Diese Installation läuft mit {from}.',
  relCurrent: 'Diese Installation läuft mit Release {release}.',
  relWhatsNew: 'Neuerungen',
  relUpdate: 'Auf Release {release} aktualisieren',
  relHelp:
    'Prüfe zuerst, was sich ändert. Vor deiner Bestätigung ändert sich nichts. Der Host-Agent legt eine Sicherung an, aktualisiert alle Dienste und prüft, dass sie bereit melden.',
  relChecking: 'Prüfe, was das Update ändert …',
  relPlan: 'Das Update von {from} auf {to} ändert:',
  relImages: 'Dienste mit neuer Version: {images}',
  relNoImages: 'Kein Dienst-Image ändert sich.',
  relConfiguration:
    'Die Installationseinstellungen (Compose- und Infrastrukturdateien) ändern sich.',
  relNoConfiguration: 'Die Installationseinstellungen bleiben unverändert.',
  relNabsctl:
    'Das Werkzeug nabsctl auf dem Server wird ebenfalls aktualisiert.',
  relConfirm: 'Update bestätigen',
  relCancel: 'Abbrechen',
  relRunning:
    'Das Update auf Release {release} läuft. Es kann bis zu einer Stunde dauern. Die Dienste starten dabei neu, das Ergebnis erscheint hier.',
  relPause:
    'Während des Updates pausiert die Arbeit für alle. Vorher wird eine Sicherung angelegt.',
  relReload: 'Neue Version laden',
  relOutcomeUpdated:
    'Die Installation läuft mit Release {release}. Alle Dienste melden sich bereit.',
  relOutcomeRolledBack:
    'Das Update hat nicht funktioniert, daher hat der Host-Agent die Installation auf das vorherige Release zurückgesetzt. Die Sicherung bleibt auf dem Server.',
  relOutcomeRecovery:
    'Das Update wurde abgebrochen und die Installation konnte nicht vollständig zurückgesetzt werden. Folge den Wiederherstellungsschritten in der Betriebsanleitung; die Sicherung bleibt auf dem Server.',
  relOutcomeSpace:
    'Auf dem Server ist nicht genug freier Speicherplatz für das Update. Schaffe Platz und prüfe erneut.',
  relHostAgent:
    'Der Host-Agent antwortet nicht. Für Updates von hier muss nabsctl agent als systemd-Dienst auf dem Server laufen.',
  relHistory: 'Release-Updates',
  relOpUpdate: 'Release-Update',
  bannerReleaseRunning:
    'Die Installation wird auf Release {release} aktualisiert. Die Arbeit kann eine Weile pausieren.',
};

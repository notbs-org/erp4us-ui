export const stockRunEn = {
  stockRuns: 'Stockable production runs',
  stockRunIntro:
    'Record the measured pieces from a standalone batch, then post its stock in a separate Inventory step.',
  stockRunBrowse: 'Choose a released BOM',
  stockRunBrowseHint:
    'Open an authored, released revision in BOM Explorer and choose Record production actuals. Use the Workspace goal to find a BOM by article no. or name.',
  stockRunLookup: 'Reopen a recorded or attempted run',
  stockRunId: 'Run ID',
  stockRunOpen: 'Open run',
  stockRunSignIn: 'Sign in to open stockable production runs.',
  stockRunReadDenied: 'This scope does not grant access to standalone runs.',
  stockRunDenied: 'The owner denied this operation in the selected scope.',
  stockRunReadOnly:
    'Recording requires the Manufacturing completion, BOM read, stock-unit read and warehouse layout grants.',
  stockRunIneligible:
    'Choose a released authored BOM with 1–32 direct inputs for this whole-EA workflow.',
  stockRunRecord: 'Record production actuals',
  stockRunBin: 'Production bin',
  stockRunWarehouse: 'Production warehouse',
  stockRunMeasuredInputs: 'Measured consumption',
  stockRunPlanned: 'Planned output (EA)',
  stockRunGood: 'Measured good output (EA)',
  stockRunShortfall: 'Unexplained good-output shortfall (EA)',
  stockRunShortfallHint:
    'Enter planned minus good explicitly, including 0. This difference is in expected output pieces and has no stock movement or disposition.',
  stockRunExpected: 'Expected for batch',
  stockRunMeasured: 'Measured input (EA)',
  stockRunUnrevisioned: 'No revision',
  stockRunInvalidActuals:
    'Select an active bin. Enter whole pieces, match the pinned batch requirements, and account for planned minus good in the shortfall field.',
  stockRunReview: 'Review completion',
  stockRunEdit: 'Edit actuals',
  stockRunRecordReviewed: 'Record reviewed completion',
  stockRunRecordBoundary:
    'Manufacturing will save these measurements. Stock remains unchanged until Inventory posts the run.',
  stockRunRecorded: 'Recorded by Manufacturing',
  stockRunPosted: 'Posted by Inventory',
  stockRunCompletion: 'Manufacturing completion',
  stockRunPosting: 'Inventory posting',
  stockRunNoCompletion:
    'Manufacturing returned no completion for this run. The record may be absent or the owner may not support this route.',
  stockRunNoPosting:
    'Inventory returned no posting for this run. Stock posting is not confirmed.',
  stockRunReadFailed: 'The owner did not return usable evidence. Read again.',
  stockRunRecordConflict:
    'Manufacturing rejected the BOM version or run identity. Read the original run and reopen the released BOM before preparing another batch.',
  stockRunRejected:
    'Manufacturing did not accept these actuals. Check the BOM, quantities and whole-EA stock-unit configuration.',
  stockRunUncertain:
    'The write is still unconfirmed. Keep the original run link and check readback. A missing, denied or unavailable read does not resolve it.',
  stockRunOtherActuals:
    'The saved completion differs from the reviewed attempt. Open the saved run to inspect its evidence.',
  stockRunReplay: 'Retry the same reviewed command',
  stockRunReadAgain: 'Read run evidence again',
  stockRunPostReview: 'Review stock posting',
  stockRunPost: 'Post reviewed stock',
  stockRunPostBoundary:
    'Inventory debits measured consumption from free stock and credits measured good output in this one bin.',
  stockRunPostReadOnly:
    'Posting requires the Inventory read and post grants in addition to Manufacturing run read.',
  stockRunPostConflict:
    'Inventory rejected this post. Stock may be insufficient, the bin inactive, stock incompatible, or this run already posted. Read current evidence before reviewing again.',
  stockRunPostRejected:
    'Inventory could not accept this posting. Check the saved completion and its warehouse and bin.',
  stockRunPostingMismatch:
    'Inventory returned posting evidence that does not match the Manufacturing completion. Inspect the owner records before proceeding.',
  stockRunCurrentStock: 'Current bin stock',
  stockRunCurrentHint:
    'Current stock can change after posting. These balances are fresh Inventory reads for this bin.',
  stockRunNoBalance: 'No balance recorded',
  stockRunJournal: 'Warehouse journal readback',
  stockRunJournalPending:
    'Some movement references were not verified in the latest 250 journal entries. Open the full warehouse journal to continue.',
  stockRunJournalLink: 'Open warehouse journal',
  stockRunMovement: 'Movement ID',
  stockRunDelta: 'Physical change (EA)',
  stockRunDebit: 'Consumption',
  stockRunCredit: 'Good output',
  stockRunReferences: 'Owner references',
  stockRunUnitPins: 'Frozen stock-unit role revisions',
  stockRunBinUnknown: 'Warehouse or bin name unavailable',
};

export const stockRunDe: typeof stockRunEn = {
  stockRuns: 'Lagerfähige Fertigungsläufe',
  stockRunIntro:
    'Erfasse die gemessenen Stückzahlen eines eigenständigen Laufs und buche den Bestand anschließend separat.',
  stockRunBrowse: 'Freigegebene Stückliste auswählen',
  stockRunBrowseHint:
    'Öffne eine erstellte und freigegebene Revision im Stücklisten-Explorer und wähle „Fertigungs-Istwerte erfassen“. Suche nach Artikelnummer oder Name über das zentrale Eingabefeld.',
  stockRunLookup: 'Erfassten oder begonnenen Lauf wieder öffnen',
  stockRunId: 'Lauf-ID',
  stockRunOpen: 'Lauf öffnen',
  stockRunSignIn: 'Melde dich an, um lagerfähige Fertigungsläufe zu öffnen.',
  stockRunReadDenied:
    'In diesem Bereich fehlt das Leserecht für eigenständige Fertigungsläufe.',
  stockRunDenied: 'Der Vorgang wurde im ausgewählten Bereich verweigert.',
  stockRunReadOnly:
    'Zum Erfassen sind Rechte für Fertigmeldung, Stücklisten, Bestandseinheiten und Lagerlayout erforderlich.',
  stockRunIneligible:
    'Wähle für diesen Ablauf eine erstellte, freigegebene Stückliste mit 1–32 direkten Komponenten.',
  stockRunRecord: 'Fertigungs-Istwerte erfassen',
  stockRunBin: 'Fertigungsplatz',
  stockRunWarehouse: 'Fertigungslager',
  stockRunMeasuredInputs: 'Gemessener Verbrauch',
  stockRunPlanned: 'Geplante Ausbringung (EA)',
  stockRunGood: 'Gemessene Gutmenge (EA)',
  stockRunShortfall: 'Ungeklärte Abweichung der Gutmenge (EA)',
  stockRunShortfallHint:
    'Gib Plan- minus Gutmenge ausdrücklich ein, auch 0. Die Differenz bezieht sich auf erwartete Stücke und bewirkt keine Bestandsbewegung oder Verwertung.',
  stockRunExpected: 'Für den Lauf erwartet',
  stockRunMeasured: 'Gemessener Einsatz (EA)',
  stockRunUnrevisioned: 'Ohne Revision',
  stockRunInvalidActuals:
    'Wähle einen aktiven Lagerplatz. Gib ganze Stückzahlen passend zum Lauf ein und trage die Differenz zwischen Plan- und Gutmenge ein.',
  stockRunReview: 'Fertigmeldung prüfen',
  stockRunEdit: 'Istwerte bearbeiten',
  stockRunRecordReviewed: 'Geprüfte Fertigmeldung speichern',
  stockRunRecordBoundary:
    'Die Fertigung speichert diese Messwerte. Der Bestand ändert sich erst mit der Lagerbuchung.',
  stockRunRecorded: 'In der Fertigung erfasst',
  stockRunPosted: 'Im Lager gebucht',
  stockRunCompletion: 'Fertigmeldung',
  stockRunPosting: 'Lagerbuchung',
  stockRunNoCompletion:
    'Die Fertigung lieferte keine Fertigmeldung. Der Datensatz kann fehlen.',
  stockRunNoPosting:
    'Das Lager lieferte keine Buchung für diesen Lauf. Die Bestandsbuchung ist nicht bestätigt.',
  stockRunReadFailed:
    'Es kamen keine verwendbaren Daten zurück. Rufe sie erneut ab.',
  stockRunRecordConflict:
    'Die Stücklistenversion oder Lauf-ID wurde abgelehnt. Rufe den ursprünglichen Lauf und die freigegebene Stückliste ab, bevor du einen neuen Lauf vorbereitest.',
  stockRunRejected:
    'Diese Istwerte wurden abgelehnt. Prüfe Stückliste, Mengen und die Konfiguration für ganze Stück.',
  stockRunUncertain:
    'Der Schreibvorgang ist unbestätigt. Behalte den ursprünglichen Lauf-Link und rufe ihn ab. Fehlende, verweigerte oder nicht verfügbare Daten klären das Ergebnis nicht.',
  stockRunOtherActuals:
    'Die gespeicherte Fertigmeldung weicht vom geprüften Versuch ab. Öffne den gespeicherten Lauf zur Prüfung.',
  stockRunReplay: 'Denselben geprüften Auftrag wiederholen',
  stockRunReadAgain: 'Laufdaten erneut abrufen',
  stockRunPostReview: 'Lagerbuchung prüfen',
  stockRunPost: 'Geprüfte Lagerbuchung ausführen',
  stockRunPostBoundary:
    'Das Lager bucht den gemessenen Verbrauch vom freien Bestand ab und die Gutmenge am selben Lagerplatz zu.',
  stockRunPostReadOnly:
    'Die Buchung erfordert Lese- und Buchungsrechte im Lager zusätzlich zum Leserecht für Fertigungsläufe.',
  stockRunPostConflict:
    'Die Buchung wurde abgelehnt. Bestand kann fehlen oder inkompatibel sein, der Platz kann inaktiv oder der Lauf bereits gebucht sein. Rufe aktuelle Daten ab.',
  stockRunPostRejected:
    'Das Lager konnte die Buchung nicht annehmen. Prüfe die Fertigmeldung sowie Lager und Lagerplatz.',
  stockRunPostingMismatch:
    'Die Lagerbuchung passt nicht zur Fertigmeldung. Prüfe Lauf und Lagerbuchung.',
  stockRunCurrentStock: 'Aktueller Lagerplatzbestand',
  stockRunCurrentHint:
    'Der Bestand kann sich nach der Buchung ändern. Diese Bestände stammen aus einem aktuellen Abruf für diesen Lagerplatz.',
  stockRunNoBalance: 'Kein Bestand erfasst',
  stockRunJournal: 'Abruf des Lagerjournals',
  stockRunJournalPending:
    'Einige Bewegungen konnten in den letzten 250 Journaleinträgen nicht bestätigt werden. Öffne das vollständige Lagerjournal.',
  stockRunJournalLink: 'Lagerjournal öffnen',
  stockRunMovement: 'Bewegungs-ID',
  stockRunDelta: 'Physische Änderung (EA)',
  stockRunDebit: 'Verbrauch',
  stockRunCredit: 'Gutmenge',
  stockRunReferences: 'Referenzen',
  stockRunUnitPins: 'Festgehaltene Revisionen der Bestandseinheiten',
  stockRunBinUnknown: 'Lager- oder Lagerplatzname nicht verfügbar',
};

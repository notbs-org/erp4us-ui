import type { Movement } from './warehouse-api';

export const warehouseEn = {
  kanbanReferences: 'Record references',
  warehouseChoose: 'Choose a warehouse',
  warehouseNoneActive: 'There is no active warehouse.',
  warehouseBackToWarehouse: 'Back to warehouse',
  locatedStock: 'Reserve stock in a bin',
  locatedCommitment: 'Located stock commitment',
  locatedIntro:
    'Reserves whole pieces of one article on one location. Nothing is posted in Sales or Manufacturing.',
  locatedChooseBin: 'Choose an active bin',
  locatedNoBins: 'This warehouse has no active location to reserve from.',
  locatedNoBalance:
    'No balance is recorded for this item in this bin. Inventory can still record a request and its shortage.',
  locatedQuantity: 'Requested quantity (whole EA)',
  locatedReviewReserve: 'Review reservation',
  locatedSubmit: 'Submit reviewed reservation',
  locatedPartialHint:
    'Inventory holds up to the free stock in this bin at submission and records any shortage. It does not look in other bins.',
  locatedId: 'Reservation number',
  locatedAllocation: 'Recorded allocation',
  locatedAllocated: 'Originally allocated',
  locatedHeld: 'Held at readback',
  locatedShortage: 'Shortage',
  locatedRecorded: 'Inventory recorded the reviewed decision.',
  locatedReplayed: 'Inventory confirmed the original decision on exact replay.',
  locatedUncertain: 'The result of the original decision is still unconfirmed.',
  locatedReplayHint:
    'Keep this review open in the original company and organization to replay the same decision. Save the reservation link for readback after leaving. A missing readback does not establish that the decision failed.',
  locatedReplay: 'Replay exact decision',
  locatedOpenCommitment: 'Open scoped commitment',
  locatedCheckCommitment: 'Read saved commitment',
  locatedStartAnother: 'Prepare another reservation',
  locatedMissing:
    'Inventory did not return this reservation operation or record in the selected scope. An older owner may support only the existing stock, placement and movement views.',
  locatedNoReadback:
    'Current hold status is unknown without a saved commitment read.',
  locatedOwnerDetails: 'Reservation details',
  locatedReason: 'Settlement reason',
  locatedReviewRelease: 'Review release',
  locatedReviewConsume: 'Review consumption',
  locatedConfirmSettlement: 'Submit reviewed settlement',
  locatedReleaseHint:
    'Release closes the reservation and makes the allocated stock free again in this bin.',
  locatedConsumeHint:
    'Consumption closes the reservation and removes the allocated quantity from physical stock in this bin.',
  locatedReleased: 'Released',
  locatedConsumed: 'Consumed',
  locatedPhysicalChange: 'Physical stock change',
  warehouseWorkspace: 'Warehouses',
  warehouseOverview: 'Warehouse overview',
  warehouseIntro:
    'Choose your company and organization in the header, then open a warehouse to check its layout, stock and postings.',
  warehouseSignIn: 'Sign in to see the warehouses of your company.',
  warehouseCatalog: 'Warehouse catalog',
  warehouseGoalExample: 'Find warehouses',
  warehouseStatus: 'Status',
  warehouseRecordDetails: 'Warehouse record details',
  warehousePrefix: 'Start of warehouse code',
  warehouseSearch: 'Find by code prefix',
  warehouseFilter: 'Filter this page by name or code',
  warehouseEmpty: 'No warehouse layouts in this selection.',
  warehouseNoMatch: 'No matching warehouse on this page.',
  warehouseExactId: 'Warehouse number',
  warehouseId: 'Warehouse ID',
  warehouseNoCatalogGrant:
    'Your role cannot list the warehouses. Ask an administrator for access.',
  warehouseOpen: 'Open warehouse',
  warehouseLegacy: 'No warehouses to show.',
  warehouseNoLayout:
    'This warehouse has no locations yet. Add its first location below.',
  warehouseMissing:
    'This warehouse or record was not found. Check the code and try again.',
  warehouseReadFailed:
    'The warehouse could not be read right now. Reload the view to try again.',
  warehouseInvalid:
    'Check the identifiers and fields. Use an uppercase code and enter names without surrounding whitespace.',
  warehouseConflict:
    'Someone changed this warehouse in the meantime, or the code is already used. Check the reloaded view before trying again.',
  warehouseStale:
    'The layout changed while loading its locations. Refresh Inventory before editing or moving stock.',
  warehouseRefresh: 'Reload view',
  warehouseNext: 'Next page',
  warehousePrevious: 'Previous page',
  warehouseCreate: 'Create or adopt warehouse',
  warehouseEdit: 'Edit warehouse',
  warehouseEditLocation: 'Edit location',
  warehouseAddLocation: 'Add location',
  warehouseCode: 'Code',
  warehouseName: 'Name',
  warehouseActive: 'Active',
  warehouseInactive: 'Inactive',
  warehouseAdoptId: 'Existing warehouse number (optional)',
  warehouseAdoptExisting: 'Use an existing warehouse',
  warehouseAdoptHint:
    'Leave the number empty to create a new warehouse. A new warehouse starts without stock; using an existing one does not move stock.',
  warehouseAdopted: 'Linked to the existing warehouse',
  warehouseParent: 'Parent location',
  warehouseRoot: 'Top level',
  warehouseLayout: 'Layout and locations',
  warehouseCapacity: 'Capacity',
  warehouseCapacityPieces: 'Capacity in pieces (optional)',
  warehouseCapacityUnset: 'No capacity set',
  warehouseUsed: 'Used',
  warehouseLayoutRevision: 'Layout revision',
  warehouseSave: 'Save layout change',
  warehouseSaved: 'The layout change is saved.',
  warehouseLayoutUnconfirmed:
    'It is not confirmed whether the layout change was saved. Reload the view before changing it again.',
  warehouseCancel: 'Cancel',
  warehouseStockArticle: 'Article',
  warehouseStockActions: 'Actions',
  warehouseStockLoading: 'Loading stock…',
  warehouseStockEmpty: 'No stock is recorded in this warehouse yet.',
  warehouseStockNoMatch: 'No stock in this warehouse matches the search.',
  warehouseStockShow: 'Show',
  warehouseStockReserve: 'Reserve',
  warehouseStockMore: 'Show more',
  warehouseStockNoList:
    'Your role cannot list the stock of this warehouse. Ask an administrator for stock list access.',
  locatedChooseRow: 'Choose Reserve on a stock row to reserve from that bin.',
  warehouseStock: 'Recorded stock',
  warehouseStockMeaning:
    'Free stock that is not on a location can be reserved for orders. Stock on locations and expected receipts are not included.',
  warehouseSku: 'Article number',
  warehouseLocation: 'Location',
  warehouseAllLocations: 'Entire warehouse',
  warehousePool: 'Not on a location',
  warehouseFree: 'Free',
  warehouseVersionStock: 'Stock by article version',
  warehouseVersionPool: 'Stock outside bins by version',
  warehouseVersionRetry: 'Reload stock by version',
  warehouseVersionsDenied:
    'Ask for access to reservations to see stock by version.',
  warehouseVersionsMissing:
    'Inventory has no stock pool for this article and revision in this warehouse.',
  warehouseVersionsLegacy:
    'Inventory recorded this stock without a version breakdown. Use the balances above.',
  warehouseVersionsFailed:
    'The stock by version could not be verified. Try again.',
  warehouseTotal: 'Warehouse total',
  warehouseStockMissing:
    'No stock was found for this selection. The warehouse or article may not exist.',
  warehouseNoBalance: 'No stock is recorded for this selection.',
  warehouseJournal: 'Movement journal',
  warehouseJournalDetails: 'Who and which records',
  warehouseJournalMeaning:
    'Posted movements, newest first. Moves inside the warehouse show the quantity moved and leave the warehouse total unchanged.',
  warehouseNoMovements: 'No posted movements on this page.',
  warehouseOpening: 'Opening balance',
  warehouseReceipt: 'Purchase receipt',
  warehouseProduction: 'Production posting',
  warehouseDispatch: 'Dispatch posting',
  warehousePlacement: 'Placement',
  warehouseTransfer: 'Transfer between locations',
  warehouseReverse: 'Reverse the full transfer',
  warehouseActor: 'Posted by',
  warehouseDelta: 'Warehouse change',
  warehouseSource: 'From',
  warehouseDestination: 'To',
  warehouseNoEndpoint: 'Outside the warehouse',
  warehouseMovementId: 'Movement ID',
  warehouseReceiptId: 'Receipt ID',
  warehousePlanId: 'Plan ID',
  warehousePostingId: 'Posting ID',
  warehouseDispatchId: 'Dispatch ID',
  warehouseReverses: 'Reverses movement',
  warehouseReference: 'Business reference',
  warehouseReason: 'Correction reason',
  warehousePrepare: 'Prepare a stock movement',
  warehousePutAway: 'Put away from the pool',
  warehouseReturn: 'Return to the pool',
  warehouseAction: 'Movement type',
  warehouseQuantity: 'Quantity (whole EA)',
  warehouseChooseLocation: 'Select a location',
  warehouseMoveHint:
    'Check the free quantity at the source before you review a move. The stock is checked again when you post.',
  warehouseMoveEvidence:
    'Choose two different active locations, a quantity and, where asked, a reference or reason. The source needs enough free stock.',
  warehouseReview: 'Review movement',
  warehouseSelectReversal: 'Prepare full reversal',
  warehousePost: 'Post reviewed movement',
  warehousePosted:
    'The movement is posted. Stock and the journal below are up to date.',
  warehouseReplayed:
    'The movement had already been posted; nothing was posted twice.',
  warehouseMoveUncertain:
    'Inventory did not confirm the posting. Keep this review open and replay the exact movement to resolve it.',
  warehouseReplayHint:
    'Replay keeps the same movement ID and reviewed inputs in this session. Opening a different scope or leaving this page clears the review.',
  warehouseReplay: 'Replay exact movement',
};

export const warehouseDe: typeof warehouseEn = {
  kanbanReferences: 'Datensatzreferenzen',
  warehouseChoose: 'Lager wählen',
  warehouseNoneActive: 'Es gibt kein aktives Lager.',
  warehouseBackToWarehouse: 'Zurück zum Lager',
  locatedStock: 'Bestand am Lagerplatz reservieren',
  locatedCommitment: 'Bestandszusage am Lagerplatz',
  locatedIntro:
    'Reserviert ganze Stück eines Artikels auf einem Lagerplatz. In Verkauf und Fertigung wird nichts gebucht.',
  locatedChooseBin: 'Aktiven Lagerplatz wählen',
  locatedNoBins: 'Dieses Lager hat keinen aktiven Lagerplatz zum Reservieren.',
  locatedNoBalance:
    'Für diesen Artikel ist am Lagerplatz kein Bestand erfasst. Das Lager kann den Bedarf dennoch mit seiner Fehlmenge erfassen.',
  locatedQuantity: 'Angeforderte Menge (ganze Stück)',
  locatedReviewReserve: 'Reservierung prüfen',
  locatedSubmit: 'Geprüfte Reservierung senden',
  locatedPartialHint:
    'Das Lager reserviert bei der Buchung höchstens den freien Bestand an diesem Lagerplatz und erfasst die Fehlmenge. Andere Lagerplätze werden nicht herangezogen.',
  locatedId: 'Reservierungsnummer',
  locatedAllocation: 'Erfasste Zuteilung',
  locatedAllocated: 'Ursprünglich zugeteilt',
  locatedHeld: 'Beim Nachlesen gebunden',
  locatedShortage: 'Fehlmenge',
  locatedRecorded: 'Das Lager hat die geprüfte Entscheidung erfasst.',
  locatedReplayed:
    'Die ursprüngliche Entscheidung wurde bei identischer Wiederholung bestätigt.',
  locatedUncertain:
    'Das Ergebnis der ursprünglichen Entscheidung ist noch unbestätigt.',
  locatedReplayHint:
    'Lass diese Prüfung im ursprünglichen Unternehmen und in der ursprünglichen Organisation offen, um dieselbe Entscheidung erneut zu senden. Speichere den Link zum späteren Nachlesen. Fehlende Rücklesedaten beweisen keinen Fehlschlag.',
  locatedReplay: 'Dieselbe Entscheidung erneut senden',
  locatedOpenCommitment: 'Bestandszusage im zugehörigen Bereich öffnen',
  locatedCheckCommitment: 'Gespeicherte Bestandszusage lesen',
  locatedStartAnother: 'Weitere Reservierung vorbereiten',
  locatedMissing:
    'Das Lager liefert diese Reservierungsfunktion oder diesen Datensatz im gewählten Bereich nicht. Ältere Versionen unterstützen gegebenenfalls nur Bestand, Einlagerung und Bewegungen.',
  locatedNoReadback:
    'Ohne gespeicherte Bestandszusage ist der aktuelle Reservierungsstatus unbekannt.',
  locatedOwnerDetails: 'Reservierungsdetails',
  locatedReason: 'Abschlussgrund',
  locatedReviewRelease: 'Freigabe prüfen',
  locatedReviewConsume: 'Verbrauch prüfen',
  locatedConfirmSettlement: 'Geprüften Abschluss senden',
  locatedReleaseHint:
    'Die Freigabe schließt die Reservierung ab und gibt die zugeteilte Menge am selben Lagerplatz wieder frei.',
  locatedConsumeHint:
    'Der Verbrauch schließt die Reservierung ab und bucht die zugeteilte Menge aus dem physischen Bestand am selben Lagerplatz aus.',
  locatedReleased: 'Freigegeben',
  locatedConsumed: 'Verbraucht',
  locatedPhysicalChange: 'Änderung des physischen Bestands',
  warehouseWorkspace: 'Lagerverwaltung',
  warehouseOverview: 'Lagerübersicht',
  warehouseIntro:
    'Wähle Firma und Organisation in der Kopfzeile. Öffne dann ein Lager für Struktur, Bestand und Buchungen.',
  warehouseSignIn: 'Melde dich an, um die Lager deiner Firma zu sehen.',
  warehouseCatalog: 'Lagerverzeichnis',
  warehouseGoalExample: 'Lager finden',
  warehouseStatus: 'Status',
  warehouseRecordDetails: 'Details zum Lagerdatensatz',
  warehousePrefix: 'Anfang des Lagercodes',
  warehouseSearch: 'Nach Codeanfang suchen',
  warehouseFilter: 'Diese Seite nach Name oder Code filtern',
  warehouseEmpty: 'Keine Lagereinrichtungen in dieser Auswahl.',
  warehouseNoMatch: 'Kein passendes Lager auf dieser Seite.',
  warehouseExactId: 'Lagernummer',
  warehouseId: 'Lager-ID',
  warehouseNoCatalogGrant:
    'Deine Rolle darf die Lager nicht auflisten. Bitte die Administration um Zugriff.',
  warehouseOpen: 'Lager öffnen',
  warehouseLegacy: 'Keine Lager vorhanden.',
  warehouseNoLayout:
    'Dieses Lager hat noch keine Lagerplätze. Lege unten den ersten an.',
  warehouseMissing:
    'Dieses Lager oder dieser Eintrag wurde nicht gefunden. Prüfe den Code und versuch es erneut.',
  warehouseReadFailed:
    'Das Lager konnte gerade nicht gelesen werden. Lade die Ansicht neu, um es erneut zu versuchen.',
  warehouseInvalid:
    'Prüfe Kennungen und Felder. Verwende einen Großbuchstabencode und Namen ohne Leerzeichen am Rand.',
  warehouseConflict:
    'Jemand hat dieses Lager inzwischen geändert, oder der Code ist schon vergeben. Prüfe die neu geladene Ansicht, bevor du es erneut versuchst.',
  warehouseStale:
    'Die Lagerstruktur hat sich beim Laden der Plätze geändert. Aktualisiere die Daten vor einer Änderung oder Umbuchung.',
  warehouseRefresh: 'Ansicht neu laden',
  warehouseNext: 'Nächste Seite',
  warehousePrevious: 'Vorherige Seite',
  warehouseCreate: 'Lager anlegen oder übernehmen',
  warehouseEdit: 'Lager bearbeiten',
  warehouseEditLocation: 'Platz bearbeiten',
  warehouseAddLocation: 'Platz hinzufügen',
  warehouseCode: 'Code',
  warehouseName: 'Name',
  warehouseActive: 'Aktiv',
  warehouseInactive: 'Inaktiv',
  warehouseAdoptId: 'Vorhandene Lagernummer (optional)',
  warehouseAdoptExisting: 'Vorhandenes Lager verwenden',
  warehouseAdoptHint:
    'Lass die Nummer leer, um ein neues Lager anzulegen. Ein neues Lager beginnt ohne Bestand; ein vorhandenes zu verwenden bewegt keinen Bestand.',
  warehouseAdopted: 'Mit dem vorhandenen Lager verknüpft',
  warehouseParent: 'Übergeordneter Platz',
  warehouseRoot: 'Oberste Ebene',
  warehouseLayout: 'Struktur und Lagerplätze',
  warehouseCapacity: 'Kapazität',
  warehouseCapacityPieces: 'Kapazität in Stück (optional)',
  warehouseCapacityUnset: 'Keine Kapazität festgelegt',
  warehouseUsed: 'Belegt',
  warehouseLayoutRevision: 'Strukturrevision',
  warehouseSave: 'Strukturänderung speichern',
  warehouseSaved: 'Die Änderung am Lageraufbau ist gespeichert.',
  warehouseLayoutUnconfirmed:
    'Es ist nicht bestätigt, ob die Änderung am Lageraufbau gespeichert wurde. Lade die Ansicht neu, bevor du sie erneut änderst.',
  warehouseCancel: 'Abbrechen',
  warehouseStockArticle: 'Artikel',
  warehouseStockActions: 'Aktionen',
  warehouseStockLoading: 'Bestand wird geladen …',
  warehouseStockEmpty: 'In diesem Lager ist noch kein Bestand erfasst.',
  warehouseStockNoMatch: 'Kein Bestand in diesem Lager passt zur Suche.',
  warehouseStockShow: 'Anzeigen',
  warehouseStockReserve: 'Reservieren',
  warehouseStockMore: 'Mehr anzeigen',
  warehouseStockNoList:
    'Deine Rolle darf den Bestand dieses Lagers nicht auflisten. Bitte eine Administratorin oder einen Administrator um Zugriff auf die Bestandsliste.',
  locatedChooseRow:
    'Wähle „Reservieren“ in einer Bestandszeile, um von diesem Lagerplatz zu reservieren.',
  warehouseStock: 'Erfasster Bestand',
  warehouseStockMeaning:
    'Freier Bestand ohne Lagerplatz kann für Aufträge reserviert werden. Bestand auf Lagerplätzen und erwartete Zugänge zählen nicht dazu.',
  warehouseSku: 'Artikelnummer',
  warehouseLocation: 'Lagerplatz',
  warehouseAllLocations: 'Gesamtes Lager',
  warehousePool: 'Ohne Lagerplatz',
  warehouseFree: 'Frei',
  warehouseVersionStock: 'Bestand nach Artikelversion',
  warehouseVersionPool: 'Bestand ohne Lagerplatz nach Version',
  warehouseVersionRetry: 'Bestand je Version neu laden',
  warehouseVersionsDenied:
    'Fordere Leserechte für Reservierungen an, um den Bestand je Version zu sehen.',
  warehouseVersionsMissing:
    'Für diesen Artikel und diese Revision ist in diesem Lager kein Bestandspool erfasst.',
  warehouseVersionsLegacy:
    'Der Bestand wurde ohne Aufteilung nach Versionen erfasst. Nutze die Mengen oben.',
  warehouseVersionsFailed:
    'Der Bestand je Version ließ sich nicht prüfen. Versuche es erneut.',
  warehouseTotal: 'Lagergesamtbestand',
  warehouseStockMissing:
    'Für diese Auswahl wurde kein Bestand gefunden. Das Lager oder der Artikel existiert womöglich nicht.',
  warehouseNoBalance: 'Für diese Auswahl ist kein Bestand erfasst.',
  warehouseJournal: 'Bewegungsjournal',
  warehouseJournalDetails: 'Wer und welche Belege',
  warehouseJournalMeaning:
    'Gebuchte Bewegungen, neueste zuerst. Umlagerungen innerhalb des Lagers zeigen die bewegte Menge und ändern die Lagersumme nicht.',
  warehouseNoMovements: 'Keine gebuchten Bewegungen auf dieser Seite.',
  warehouseOpening: 'Anfangsbestand',
  warehouseReceipt: 'Einkaufswareneingang',
  warehouseProduction: 'Produktionsbuchung',
  warehouseDispatch: 'Versandbuchung',
  warehousePlacement: 'Ein- oder Rücklagerung',
  warehouseTransfer: 'Zwischen Lagerplätzen umlagern',
  warehouseReverse: 'Umlagerung vollständig stornieren',
  warehouseActor: 'Gebucht von',
  warehouseDelta: 'Lageränderung',
  warehouseSource: 'Von',
  warehouseDestination: 'Nach',
  warehouseNoEndpoint: 'Außerhalb des Lagers',
  warehouseMovementId: 'Bewegungs-ID',
  warehouseReceiptId: 'Wareneingangs-ID',
  warehousePlanId: 'Plan-ID',
  warehousePostingId: 'Buchungs-ID',
  warehouseDispatchId: 'Versand-ID',
  warehouseReverses: 'Storniert Bewegung',
  warehouseReference: 'Geschäftsreferenz',
  warehouseReason: 'Korrekturgrund',
  warehousePrepare: 'Bestandsbewegung vorbereiten',
  warehousePutAway: 'Aus dem Pool einlagern',
  warehouseReturn: 'In den Pool zurücklagern',
  warehouseAction: 'Bewegungsart',
  warehouseQuantity: 'Menge (ganze Stück)',
  warehouseChooseLocation: 'Lagerplatz auswählen',
  warehouseMoveHint:
    'Prüfe die freie Menge am Ausgangsort, bevor du eine Umlagerung prüfst. Der Bestand wird beim Buchen erneut geprüft.',
  warehouseMoveEvidence:
    'Wähle zwei verschiedene aktive Lagerplätze, eine Menge und, wo verlangt, eine Referenz oder einen Grund. Am Ausgangsort muss genug freier Bestand sein.',
  warehouseReview: 'Bewegung prüfen',
  warehouseSelectReversal: 'Vollständige Stornierung vorbereiten',
  warehousePost: 'Geprüfte Bewegung buchen',
  warehousePosted:
    'Die Bewegung ist gebucht. Bestand und Journal unten sind aktuell.',
  warehouseReplayed:
    'Die Bewegung war bereits gebucht; nichts wurde doppelt gebucht.',
  warehouseMoveUncertain:
    'Die Buchung wurde nicht bestätigt. Lass die Prüfung geöffnet und wiederhole exakt dieselbe Bewegung.',
  warehouseReplayHint:
    'Die Wiederholung verwendet dieselbe Bewegungs-ID und dieselben Prüfdaten dieser Sitzung. Ein Bereichs- oder Seitenwechsel verwirft die Prüfung.',
  warehouseReplay: 'Bewegung exakt wiederholen',
};

export const movementLabel = {
  'preview-opening': 'warehouseOpening',
  'purchase-receipt': 'warehouseReceipt',
  'production-posting': 'warehouseProduction',
  'dispatch-posting': 'warehouseDispatch',
  'location-placement': 'warehousePlacement',
  'location-transfer': 'warehouseTransfer',
  'location-transfer-receipt': 'warehouseTransfer',
  'location-transfer-reversal': 'warehouseReverse',
} as const satisfies Record<Movement['kind'], keyof typeof warehouseEn>;

export const referenceLabels = [
  { key: 'movement_id', label: 'warehouseMovementId' },
  { key: 'receipt_id', label: 'warehouseReceiptId' },
  { key: 'plan_id', label: 'warehousePlanId' },
  { key: 'posting_id', label: 'warehousePostingId' },
  { key: 'dispatch_id', label: 'warehouseDispatchId' },
  { key: 'reverses', label: 'warehouseReverses' },
  { key: 'business_reference', label: 'warehouseReference' },
  { key: 'reason', label: 'warehouseReason' },
] as const satisfies readonly {
  key: keyof Movement['references'];
  label: keyof typeof warehouseEn;
}[];

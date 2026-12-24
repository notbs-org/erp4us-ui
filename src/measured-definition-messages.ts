// Material needs by weight (measured material definitions and runs).
export const measuredEn = {
  measured: 'Material needs by weight',
  measuredIntro:
    'For articles made and stocked in kilograms: how much material a target quantity needs, and what a finished run really used.',
  measuredSearchHint:
    'Search at the top for the article no. and its revision, for example NM-GRANULATE R1.',
  measuredSearchPlaceholder: 'Search article no. and revision',
  measuredSearched: 'Search:',
  measuredLoading: 'Searching…',
  measuredInvalid:
    'Search for the article no. and its revision, for example NM-GRANULATE R1.',
  measuredMissing: 'Nothing is released for this article no. and revision yet.',
  measuredDenied: 'You do not have the permission to read this.',
  measuredUnverified:
    'The answer does not match the search and is not shown. Search again.',
  measuredUnavailable: 'Manufacturing could not be reached. Try again.',
  measuredMaterials: 'Materials',
  measuredRole: 'Role',
  measuredMaterial: 'Material',
  measuredIncrement: 'Counted in steps of',
  measuredUnversioned: 'no revision',
  measuredInput: 'Input',
  measuredGoodOutput: 'Good output',
  measuredResidue: 'Residue kept in stock',
  measuredTarget: 'Good quantity wanted (kg)',
  measuredPreview: 'Calculate input',
  measuredPreviewLoading: 'Calculating…',
  measuredTargetInvalid:
    'Enter a quantity in kg above 0 with at most six decimal places.',
  measuredNoYield:
    'No yield has been entered for this revision, so the input cannot be calculated.',
  measuredRejected:
    'This quantity is not possible. It has to fit the steps in which the article is counted.',
  measuredResult: 'Input needed',
  measuredYield: 'Planned yield',
  measuredRoundedUp: 'Rounded up to the next possible step.',
  measuredExact: 'No rounding was needed.',
  measuredYieldSet: 'Save planned yield',
  measuredYieldLabel: 'Planned yield (good quantity per input, 0 to 1)',
  measuredYieldPermanent:
    'The planned yield cannot be changed afterwards. For another yield, release a new revision.',
  measuredYieldSaving: 'Saving the planned yield…',
  measuredYieldSaved: 'Planned yield saved. Calculate the input again.',
  measuredYieldInvalid:
    'Enter a number above 0 and up to 1 with at most six decimal places, for example 0.7.',
  measuredYieldConflict:
    'Another yield has already been saved for this revision.',
  measuredYieldRejected: 'A planned yield needs exactly one input.',
  measuredYieldDenied:
    'You do not have the permission to save the planned yield.',
  measuredRun: 'Record a finished run',
  measuredRunIntro:
    'Enter what was weighed. This saves the quantities; stock is booked in the next step.',
  measuredRunWarehouse: 'Warehouse for the run',
  measuredRunQuantity: 'Weighed (kg)',
  measuredRunVariance: 'Unexplained difference',
  measuredRunVarianceHint: 'Input minus good quantity and residues.',
  measuredRunRecord: 'Save quantities',
  measuredRunPermanent: 'Saved quantities cannot be changed afterwards.',
  measuredRunRecording: 'Saving…',
  measuredRunRecorded: 'Saved as run',
  measuredRunMissingValue: 'Enter a quantity above 0 for every material.',
  measuredRunIncrement: 'Does not fit these steps',
  measuredRunNegative: 'More came out than went in. Check the quantities.',
  measuredRunNoWarehouse: 'Choose the warehouse for the run.',
  measuredRunConflict: 'Other quantities have already been saved for this run.',
  measuredRunRejected: 'This was refused. Check the quantities.',
  measuredRunMissing: 'This revision is no longer released.',
  measuredRunDenied: 'You do not have the permission to record runs.',
  measuredRunUnknown:
    'It is not certain whether this was saved. Save it again; it does not count twice.',
  measuredRunReadId: 'Run ID',
  measuredRunIdInvalid: 'Enter the whole run ID, as shown after saving.',
  measuredRunRead: 'Open saved run',
  measuredRunMaterials: 'Weighed quantities',
  measuredRunNew: 'Record another run',
  measuredPosting: 'Stock booking',
  measuredPostingRefresh: 'Check again',
  measuredPostingNone: 'This run is not booked into stock yet.',
  measuredPostingLoading: 'Reading the stock booking…',
  measuredPostingDone: 'Booked into stock on',
  measuredPostingPost: 'Book stock',
  measuredPostingMeaning:
    'Takes the inputs out of free stock and adds the good quantity and the residues, all in the warehouse of the run. If there is not enough free stock, nothing is booked.',
  measuredPostingPosting: 'Booking…',
  measuredPostingConflict:
    'This was refused: there is not enough free stock, the warehouse is not active, or somebody else has booked this run.',
  measuredPostingDenied: 'You do not have the permission to book stock.',
  measuredPostingUnverified:
    'The booking does not match the saved run and is not shown.',
  measuredPostingUnknown:
    'It is not certain whether stock was booked. Check again first.',
  measuredPostingMovements: 'Booked movements',
  measuredDirection: 'In or out',
  measuredDebit: 'Out',
  measuredCredit: 'In',
  measuredBalances: 'Stock in the warehouse of the run',
  measuredOnHand: 'In stock',
  measuredAvailable: 'Available',
  measuredBalanceAbsent: 'No stock',
  measuredBalanceUnavailable: 'Cannot be read',
  measuredRelease: 'Release this revision',
  measuredReleaseIntro:
    'List what goes in and which residues are kept in stock. A released revision cannot be changed; for changes, release a new one.',
  measuredReleaseInputs: 'What goes in',
  measuredReleaseInputSku: 'Input article no.',
  measuredReleaseInputRevision: 'Input revision (empty if there is none)',
  measuredReleaseAddInput: 'Add input',
  measuredReleaseRemoveInput: 'Remove input',
  measuredReleaseResidues:
    'Residues kept in stock: article nos., separated by commas (optional)',
  measuredReleaseSubmit: 'Release revision',
  measuredReleasing: 'Releasing…',
  measuredReleaseInvalid:
    'Enter valid article nos. and revisions, and each article no. only once, including the one being made.',
  measuredReleaseConflict:
    'This revision has already been released with other contents or by somebody else.',
  measuredReleaseRejected:
    'This was refused. Check the articles, their revisions and that they are stocked in kg.',
  measuredReleaseDenied:
    'Releasing needs the permission to release and to read articles.',
  measuredReleaseUnknown:
    'It is not certain whether this was released. Release it again with the same contents or search for it.',
};

export const measuredDe: Record<keyof typeof measuredEn, string> = {
  measured: 'Materialbedarf nach Gewicht',
  measuredIntro:
    'Für Artikel, die in Kilogramm gefertigt und gelagert werden: wie viel Material eine Zielmenge braucht und was ein fertiger Lauf wirklich verbraucht hat.',
  measuredSearchHint:
    'Suche oben nach Artikelnummer und Revision, zum Beispiel NM-GRANULATE R1.',
  measuredSearchPlaceholder: 'Artikelnummer und Revision suchen',
  measuredSearched: 'Suche:',
  measuredLoading: 'Wird gesucht…',
  measuredInvalid:
    'Suche nach Artikelnummer und Revision, zum Beispiel NM-GRANULATE R1.',
  measuredMissing:
    'Für diese Artikelnummer und Revision ist noch nichts freigegeben.',
  measuredDenied: 'Dir fehlt die Berechtigung, das zu lesen.',
  measuredUnverified:
    'Die Antwort passt nicht zur Suche und wird nicht angezeigt. Suche erneut.',
  measuredUnavailable: 'Die Fertigung ist nicht erreichbar. Versuch es erneut.',
  measuredMaterials: 'Materialien',
  measuredRole: 'Rolle',
  measuredMaterial: 'Material',
  measuredIncrement: 'Geführt in Schritten von',
  measuredUnversioned: 'ohne Revision',
  measuredInput: 'Einsatz',
  measuredGoodOutput: 'Gutteil',
  measuredResidue: 'Rest, der eingelagert wird',
  measuredTarget: 'Gewünschte Gutmenge (kg)',
  measuredPreview: 'Einsatz berechnen',
  measuredPreviewLoading: 'Wird berechnet…',
  measuredTargetInvalid:
    'Gib eine Menge in kg über 0 mit höchstens sechs Nachkommastellen ein.',
  measuredNoYield:
    'Für diese Revision ist keine Ausbeute hinterlegt. Der Einsatz lässt sich deshalb nicht berechnen.',
  measuredRejected:
    'Diese Menge ist nicht möglich. Sie muss zu den Schritten passen, in denen der Artikel geführt wird.',
  measuredResult: 'Benötigter Einsatz',
  measuredYield: 'Geplante Ausbeute',
  measuredRoundedUp: 'Auf den nächsten möglichen Schritt aufgerundet.',
  measuredExact: 'Runden war nicht nötig.',
  measuredYieldSet: 'Geplante Ausbeute speichern',
  measuredYieldLabel: 'Geplante Ausbeute (Gutmenge je Einsatz, 0 bis 1)',
  measuredYieldPermanent:
    'Die geplante Ausbeute lässt sich danach nicht mehr ändern. Für eine andere Ausbeute gibst du eine neue Revision frei.',
  measuredYieldSaving: 'Geplante Ausbeute wird gespeichert…',
  measuredYieldSaved:
    'Geplante Ausbeute gespeichert. Berechne den Einsatz erneut.',
  measuredYieldInvalid:
    'Gib eine Zahl über 0 und bis 1 mit höchstens sechs Nachkommastellen ein, zum Beispiel 0,7.',
  measuredYieldConflict:
    'Für diese Revision ist bereits eine andere Ausbeute gespeichert.',
  measuredYieldRejected: 'Eine geplante Ausbeute braucht genau einen Einsatz.',
  measuredYieldDenied:
    'Dir fehlt die Berechtigung, die geplante Ausbeute zu speichern.',
  measuredRun: 'Fertigen Lauf erfassen',
  measuredRunIntro:
    'Trage ein, was gewogen wurde. Das speichert die Mengen; der Bestand wird im nächsten Schritt gebucht.',
  measuredRunWarehouse: 'Lager des Laufs',
  measuredRunQuantity: 'Gewogen (kg)',
  measuredRunVariance: 'Ungeklärte Differenz',
  measuredRunVarianceHint: 'Einsatz abzüglich Gutmenge und Resten.',
  measuredRunRecord: 'Mengen speichern',
  measuredRunPermanent:
    'Gespeicherte Mengen lassen sich danach nicht mehr ändern.',
  measuredRunRecording: 'Wird gespeichert…',
  measuredRunRecorded: 'Gespeichert als Lauf',
  measuredRunMissingValue: 'Gib für jedes Material eine Menge über 0 ein.',
  measuredRunIncrement: 'Passt nicht zu diesen Schritten',
  measuredRunNegative:
    'Es kam mehr heraus, als eingesetzt wurde. Prüfe die Mengen.',
  measuredRunNoWarehouse: 'Wähle das Lager des Laufs.',
  measuredRunConflict:
    'Für diesen Lauf sind bereits andere Mengen gespeichert.',
  measuredRunRejected: 'Das wurde abgelehnt. Prüfe die Mengen.',
  measuredRunMissing: 'Diese Revision ist nicht mehr freigegeben.',
  measuredRunDenied: 'Dir fehlt die Berechtigung, Läufe zu erfassen.',
  measuredRunUnknown:
    'Es ist nicht sicher, ob gespeichert wurde. Speichere erneut; der Lauf zählt nicht doppelt.',
  measuredRunReadId: 'Lauf-ID',
  measuredRunIdInvalid:
    'Gib die ganze Lauf-ID ein, wie sie nach dem Speichern angezeigt wird.',
  measuredRunRead: 'Gespeicherten Lauf öffnen',
  measuredRunMaterials: 'Gewogene Mengen',
  measuredRunNew: 'Weiteren Lauf erfassen',
  measuredPosting: 'Bestandsbuchung',
  measuredPostingRefresh: 'Erneut prüfen',
  measuredPostingNone: 'Dieser Lauf ist noch nicht in den Bestand gebucht.',
  measuredPostingLoading: 'Bestandsbuchung wird gelesen…',
  measuredPostingDone: 'In den Bestand gebucht am',
  measuredPostingPost: 'Bestand buchen',
  measuredPostingMeaning:
    'Bucht die Einsätze aus dem freien Bestand ab und Gutmenge und Reste zu, alles im Lager des Laufs. Reicht der freie Bestand nicht, wird nichts gebucht.',
  measuredPostingPosting: 'Wird gebucht…',
  measuredPostingConflict:
    'Das wurde abgelehnt: Der freie Bestand reicht nicht, das Lager ist nicht aktiv, oder jemand anderes hat den Lauf gebucht.',
  measuredPostingDenied: 'Dir fehlt die Berechtigung, Bestand zu buchen.',
  measuredPostingUnverified:
    'Die Buchung passt nicht zum gespeicherten Lauf und wird nicht angezeigt.',
  measuredPostingUnknown:
    'Es ist nicht sicher, ob der Bestand gebucht wurde. Prüfe das zuerst.',
  measuredPostingMovements: 'Gebuchte Bewegungen',
  measuredDirection: 'Zu- oder Abgang',
  measuredDebit: 'Abgang',
  measuredCredit: 'Zugang',
  measuredBalances: 'Bestand im Lager des Laufs',
  measuredOnHand: 'Im Lager',
  measuredAvailable: 'Verfügbar',
  measuredBalanceAbsent: 'Kein Bestand',
  measuredBalanceUnavailable: 'Nicht lesbar',
  measuredRelease: 'Diese Revision freigeben',
  measuredReleaseIntro:
    'Trage ein, was eingesetzt wird und welche Reste eingelagert werden. Eine freigegebene Revision lässt sich nicht ändern; für Änderungen gibst du eine neue frei.',
  measuredReleaseInputs: 'Was eingesetzt wird',
  measuredReleaseInputSku: 'Artikelnummer des Einsatzes',
  measuredReleaseInputRevision:
    'Revision des Einsatzes (leer, wenn es keine gibt)',
  measuredReleaseAddInput: 'Einsatz hinzufügen',
  measuredReleaseRemoveInput: 'Einsatz entfernen',
  measuredReleaseResidues:
    'Reste, die eingelagert werden: Artikelnummern, durch Komma getrennt (optional)',
  measuredReleaseSubmit: 'Revision freigeben',
  measuredReleasing: 'Wird freigegeben…',
  measuredReleaseInvalid:
    'Gib gültige Artikelnummern und Revisionen ein und jede Artikelnummer nur einmal, auch die des gefertigten Artikels.',
  measuredReleaseConflict:
    'Diese Revision wurde bereits mit anderem Inhalt oder von jemand anderem freigegeben.',
  measuredReleaseRejected:
    'Das wurde abgelehnt. Prüfe die Artikel, ihre Revisionen und dass sie in kg gelagert werden.',
  measuredReleaseDenied:
    'Zum Freigeben brauchst du die Berechtigungen zum Freigeben und zum Lesen von Artikeln.',
  measuredReleaseUnknown:
    'Es ist nicht sicher, ob freigegeben wurde. Gib mit demselben Inhalt erneut frei oder suche danach.',
};

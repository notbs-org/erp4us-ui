import type { Nominal } from './article-classification-api';

export function nominalLabel(
  nominal: Nominal,
  translate: (
    key: 'classificationTrue' | 'classificationFalse' | 'assignmentKnownNone',
  ) => string,
): string {
  if (nominal.type === 'boolean')
    return translate(
      nominal.value ? 'classificationTrue' : 'classificationFalse',
    );
  if (nominal.type === 'decimal') return `${nominal.value} ${nominal.unit}`;
  if (nominal.type === 'multi_select')
    return nominal.values.length
      ? nominal.values.join(', ')
      : translate('assignmentKnownNone');
  return String(nominal.value);
}

export const classificationEn = {
  classCompose: 'Compose an article class',
  classComposeNext: 'Compose the next class revision',
  classComposeIntro:
    'Reuse published definitions. Publishing adds an immutable class revision; existing article assignments keep their original revision.',
  classSourceRevision: 'Open source revision',
  classNoLabelInheritance:
    'Enter the labels and synonyms for this revision. Earlier translations do not carry over.',
  classReadSourceAgain: 'Read source revision again',
  classFindDefinitions: 'Find reusable definitions',
  classFindDefinitionsHint:
    'Type a canonical name or synonym in the search at the top, then add a definition from the matches.',
  classNoDefinitions: 'No matching definition in this scope.',
  classSelectDefinition: 'Choose a definition by its label and ID.',
  classDuplicateSlot: 'This definition is already in the class.',
  classSlotLimit: 'A class revision can contain at most 16 slots.',
  classAddSlot: 'Add definition',
  classSlotAdded: 'Definition added as optional.',
  classRemoveSlot: 'Remove slot',
  classSlots: 'Class slots',
  classSlotsRequired: 'Add at least one definition to review the class.',
  classDetails: 'Class name and translations',
  classReview: 'Review class revision',
  classReviewHint:
    'Check the scope, UUID, revision and complete slot set before publishing.',
  classApply: 'Publish class revision',
  classConflict:
    'Master Data reported a revision conflict. The proposed revision was checked by exact read.',
  classMatching: 'Master Data confirms the reviewed class revision.',
  classDifferent:
    'The exact revision contains different details. Open it to review what was published.',
  classUnknown:
    'The reviewed revision could not be confirmed. Checking again only reads this exact revision.',
  classReadDenied:
    'Master Data denied readback. Publication could not be confirmed.',
  classRejected:
    'Master Data rejected the proposal. Check the name, definitions, constraints and translations.',
  classCheckAgain: 'Check exact class revision again',
  classOpenExact: 'Open exact class revision',
  classDraftCleared:
    'The access context changed. The previous draft was cleared.',
  articleClasses: 'Article classes',
  browseArticleClasses: 'Browse article classes',
  classificationIntro:
    'Choose a published class to review its exact revision and typed attribute slots.',
  classifiedChooseClass:
    'Choose a published class revision to find articles currently assigned to it.',
  attributeDefinitions: 'Reusable attribute definitions',
  attributeDefinitionsIntro:
    'Find immutable definitions that published classes can reuse.',
  attributeCreate: 'Create a reusable attribute',
  attributeCreateIntro:
    'Define a nominal article attribute for classes to reuse. Review the exact definition before applying it in the selected company and organization.',
  attributeCreateSignIn:
    'Sign in through Workspace access to create an attribute definition.',
  attributeDefineRequired:
    'The selected scope does not grant permission to define classification attributes.',
  attributeCanonicalName: 'Canonical name',
  attributeLocaleView:
    'The label and synonyms are shown in the current Workspace language. Change the Workspace language to see the other locale.',
  attributeLabel: 'Label (optional)',
  attributeSynonyms: 'Synonyms',
  attributeGerman: 'German (DE)',
  attributeEnglish: 'English (EN)',
  attributeUnitHint:
    'Enter an exact unit code already registered in this scope, for example KG. Master Data checks registration when you apply.',
  attributeRangeOptional: 'Inclusive bounds (optional)',
  attributeRangeMin: 'Lower bound',
  attributeRangeMax: 'Upper bound',
  attributeBothBounds: 'Enter both bounds or leave both blank for no range.',
  attributeIntegerBoundsHint:
    'Use whole numbers from −2147483648 to 2147483647.',
  attributeDecimalBoundsHint:
    'Use nonnegative values in the definition’s unit, with up to 18 whole digits and 6 decimal places, without grouping.',
  attributeInvertedRange:
    'Master Data rejected the definition: the lower bound must not exceed the upper bound.',
  attributeUnregisteredUnit:
    'Master Data rejected the definition: the unit is not registered in this scope.',
  attributeChoicesHint: 'Enter 1–16 distinct values, one per line.',
  attributeSynonymsHint:
    'Optional: up to four distinct synonyms, one per line. A label is required if you enter synonyms.',
  attributeInvalidUnit:
    'Use 1–16 characters: start with A–Z, then use A–Z, digits or hyphens.',
  attributeInvalidChoices:
    'Enter 1–16 distinct, nonblank values, with 1–120 characters per line and no control characters.',
  attributeInvalidLabel:
    'Enter a nonblank label with 1–120 characters and no control characters.',
  attributeInvalidSynonyms:
    'Enter up to four distinct, nonblank synonyms different from the label, with 1–120 characters per line and no control characters.',
  attributeReview: 'Review definition',
  attributeReviewTitle: 'Reviewed attribute definition',
  attributeReviewHint:
    'Applying creates an immutable definition at this ID. To change it later, create a new definition.',
  attributePayload: 'Exact JSON request body',
  attributeApply: 'Apply definition',
  attributeCheck: 'Check exact definition again',
  attributeMatching:
    'Master Data confirms the reviewed definition and its localized values.',
  attributeDifferent:
    'This ID contains a different immutable definition or localized values. Open the recorded definition to inspect it.',
  attributeUnknown:
    'The outcome is unknown. The exact definition and its localized values could not be verified. Checking again only reads.',
  attributeReadDenied:
    'Master Data denied readback. The outcome is unknown. No repeat write was sent.',
  attributeRejected:
    'Master Data rejected the definition. Review the values. For exact decimals, check that the unit is registered in this scope.',
  attributeOpenExact: 'Open exact attribute definition',
  attributeAnother: 'Create another attribute',
  classificationDefinition: 'Immutable attribute definition',
  classificationDefinitionIntro:
    'Review the value type and allowed values for this definition.',
  classificationAttributeLoaded: 'Attribute definition loaded.',
  classificationRevision: 'Published class revision',
  classificationRevisionIntro:
    'Required and optional slots describe this revision’s nominal specification.',
  classificationClassId: 'Class ID',
  classificationAttributeId: 'Attribute ID',
  classificationTermApplied: 'Searched for:',
  classificationSearchPrompt:
    'Enter an exact term to find candidates in this scope.',
  classificationNoTerm: 'No candidates match this exact term in this scope.',
  classificationUnique:
    'One exact match. Open it to review the saved revision.',
  classificationAmbiguous:
    'The term is ambiguous. Two candidates are shown; more may match. Check their IDs and revisions before opening one.',
  classificationDiscoveryUnavailable:
    'Exact term search is unavailable from Master Data. You can browse canonical names separately.',
  classificationLocalizedUnavailable:
    'The localized read is unavailable for this record.',
  classificationCanonicalView: 'Canonical names from Master Data.',
  classificationReadCanonical: 'Read this record with canonical names',
  classificationReadLocalized: 'Read this record with localized labels',
  classificationInvalidName:
    'Enter 1–120 characters without control characters.',
  classificationEmpty: 'No entries match this page and filter.',
  classificationPageLoaded: 'Page loaded.',
  classificationRevisionLoaded: 'Class revision loaded.',
  classificationPartial: 'Some attribute definitions could not be resolved.',
  classificationRetry: 'Retry classification read',
  classificationUnavailable:
    'Classification data is unavailable from Master Data.',
  classificationUnsupported:
    'Master Data does not support the requested classification types or constraints.',
  classificationUnknown:
    'This class revision was not found in the linked scope.',
  classificationDenied: 'Classification access was denied.',
  classificationGrantRequired:
    'The selected scope does not grant classification read access.',
  classificationSignIn:
    'Sign in through Workspace access to browse classifications.',
  classificationInvalidLink:
    'This link does not identify an exact classification record in a verified scope.',
  classificationAuthoringInvalidLink:
    'This classification authoring link is invalid.',
  classificationUnknownAttribute: 'Definition not found in this scope.',
  classificationUnavailableAttribute: 'Definition unavailable.',
  classificationRequired: 'Required',
  classificationOptional: 'Optional',
  classificationRequirement: 'Slot requirement',
  classificationType: 'Value type',
  classificationText: 'Text',
  classificationInteger: 'Integer',
  classificationDecimal: 'Exact decimal',
  classificationEnum: 'Enumeration',
  classificationBoolean: 'Boolean',
  classificationMultiSelect: 'Multi-select',
  classificationChoiceIds: 'Allowed choice IDs',
  classificationMaxSelections: 'Maximum selections',
  attributeChoiceIdsHint:
    'Enter 1–16 distinct IDs, one per line. Start with a lowercase ASCII letter, then use lowercase ASCII letters, digits, hyphens or underscores (up to 32 characters total). IDs stay the same in every language.',
  attributeMaxSelectionsHint:
    'Enter a whole number from 1 to 8, no greater than the number of allowed IDs.',
  classificationTrue: 'Yes',
  classificationFalse: 'No',
  classificationUnit: 'Unit',
  classificationRange: 'Inclusive bounds',
  classificationChoices: 'Allowed values',
  findArticlesByClassification: 'Find articles by classification',
  classifiedIntro:
    'Browse articles currently assigned to this exact class revision, or require up to four exact values on different attributes. Unknown values never match an exact filter. Pages show independent reads.',
  classifiedFilter: 'Filter',
  classifiedAttribute: 'Attribute filter',
  classifiedNoFilter: 'All articles in this revision',
  classifiedChooseAttribute: 'Choose an attribute',
  classifiedValue: 'Exact value',
  classifiedMembershipValue: 'Exact choice ID',
  classifiedMembershipHint:
    'To check a multi-select slot, use one choice ID as the only filter.',
  classifiedContains: 'contains',
  classifiedChooseValue: 'Choose a value',
  classifiedHint:
    'Use the exact case and spaces, for example M8 for a thread designation.',
  classifiedApply: 'Apply filters',
  classifiedTextApplied: 'Text from the search:',
  classifiedAdd: 'Add filter',
  classifiedRemove: 'Remove filter',
  classifiedReset: 'Reset filters',
  classifiedScope: 'Applied scope:',
  classifiedFilterApplied: 'Matching all of these filters:',
  classifiedSortHint:
    'Applies to text results across all pages. Without text, the service lists by article ID.',
  classifiedInterval: 'Match a range (inclusive)',
  classifiedMinimum: 'Minimum',
  classifiedMaximum: 'Maximum',
  classifiedInvalidInterval:
    'Enter both endpoints in the attribute’s unit, with the minimum at or below the maximum.',
  classifiedTextMembership:
    'Choice membership is available only without text search. Clear the search text or choose another attribute.',
  classifiedTextUnsupported:
    'This service does not offer text with these filters. Clear the text to use the classification filters alone.',
  classifiedDuplicate: 'Choose a different attribute for each filter.',
  classifiedInvalidValue:
    'Enter or choose a valid exact value for this attribute.',
  classifiedGrantRequired:
    'Finding articles by classification also requires article read access in this scope.',
  classifiedPageLoaded: 'Article catalog page loaded.',
  classifiedEmpty: 'No articles match this page and filter.',
  classifiedDenied: 'Article catalog access was denied.',
  classifiedUnavailable: 'The article catalog is unavailable from Master Data.',
  classifiedUnsupported:
    'Master Data does not support the requested article catalog filters.',
  classifiedIncompatible:
    'Master Data rejected this attribute or value for the class revision. Choose another filter.',
  classifiedRetry: 'Retry article catalog read',
  classifiedFacets: 'Attribute counts',
  classifiedFacetsIntro:
    '{count} Articles of this class revision match the attribute filters.',
  classifiedFacetsPartial:
    'Text search and catalog filters are not part of these counts.',
  classifiedFacetsLoading: 'Loading attribute counts…',
  classifiedFacetsUnsupported:
    'Master Data does not provide attribute counts for this class.',
  classifiedFacetsDenied: 'Master Data denied the attribute counts.',
  classifiedFacetsUnavailable: 'Attribute counts are unavailable.',
  classifiedFacetsMembership:
    'Attribute counts are not available with a contains filter.',
  classifiedFacetNoValues: 'No value recorded',
  classifiedFacetRecorded: 'With a value',
  classifiedFacetUnknown: 'Without a value',
  classifiedAssignmentRevision: 'Assignment revision',
  assignmentTitle: 'Nominal classification',
  assignmentGoal: 'Assign article classification',
  assignmentFindArticle:
    'Find the existing article by article no. or exact name in the Workspace search, then open its details to assign nominal values.',
  assignmentNone: 'No classification has been assigned to this article.',
  assignmentRevisionMissing: 'This assignment revision was not found.',
  assignmentInvalidLink:
    'This link does not identify a scoped assignment revision.',
  assignmentLink: 'Open exact assignment revision',
  assignmentLatest: 'Back to current assignment',
  assignmentUnknownValue: 'Unknown',
  assignmentKnownNone: 'Known none',
  assignmentRecordSelection: 'Record a known selection',
  assignmentMultiSelectHint:
    'Leave unchecked for Unknown. Check and select no IDs to record Known none.',
  assignmentSelectionRequired:
    'Record a known selection for this required slot. Known none is allowed.',
  assignmentSelectionLimit: 'Select no more IDs than this slot allows.',
  assignmentStart: 'Edit nominal assignment',
  assignmentChooseClass: 'Select a published class revision',
  assignmentUseClass: 'Use class revision',
  assignmentClassHint:
    'A correction keeps the same class and can use the current or a newer published class revision.',
  assignmentNoClasses: 'No eligible class revisions on this page.',
  assignmentInputHint:
    'Leave optional fields unset for unknown. Zero and No are known values.',
  assignmentDecimalHint:
    'Use up to 18 whole digits and 6 decimal places, without grouping.',
  assignmentInvalid: 'Enter a valid value for this attribute.',
  assignmentTooLarge: 'These values exceed the Master Data request size limit.',
  assignmentReview: 'Review assignment',
  assignmentReviewHint:
    'Applying saves the full set of nominal values as a new assignment revision.',
  assignmentApply: 'Apply assignment',
  assignmentBack: 'Back to editing',
  assignmentDiscard: 'Discard edit',
  assignmentSaved: 'Master Data saved the assignment.',
  assignmentMatching:
    'Master Data has the reviewed values at the exact revision.',
  assignmentDifferent:
    'The exact revision contains different values. Read the current assignment before making another change.',
  assignmentUnconfirmed:
    'The exact revision could not be verified. No repeat write was sent.',
  assignmentConflictUnconfirmed:
    'Master Data reported a conflict, but the exact revision could not be verified. No repeat write was sent.',
  assignmentCheck: 'Check exact revision again',
  assignmentReload: 'Read current assignment',
  assignmentRejected:
    'Master Data rejected this assignment. Review the class and values before applying again.',
  assignmentOutsideBounds:
    'Master Data rejected this assignment: a nominal value is outside the definition bounds.',
  assignmentLimit: 'The current assignment is already at the maximum revision.',
};

export const classificationDe: typeof classificationEn = {
  classCompose: 'Artikelklasse zusammenstellen',
  classComposeNext: 'Nächste Klassenrevision zusammenstellen',
  classComposeIntro:
    'Verwende veröffentlichte Definitionen. Die Veröffentlichung legt eine unveränderliche Klassenrevision an. Bestehende Artikelzuordnungen behalten ihre ursprüngliche Revision.',
  classSourceRevision: 'Ausgangsrevision öffnen',
  classNoLabelInheritance:
    'Erfasse Bezeichnungen und Synonyme für diese Revision. Frühere Übersetzungen werden nicht übernommen.',
  classReadSourceAgain: 'Ausgangsrevision erneut lesen',
  classFindDefinitions: 'Wiederverwendbare Definitionen finden',
  classFindDefinitionsHint:
    'Gib oben in der Suche einen kanonischen Namen oder ein Synonym ein und füge dann eine Definition aus den Treffern hinzu.',
  classNoDefinitions:
    'In diesem Bereich wurde keine passende Definition gefunden.',
  classSelectDefinition:
    'Wähle eine Definition anhand von Bezeichnung und ID aus.',
  classDuplicateSlot: 'Diese Definition gehört bereits zur Klasse.',
  classSlotLimit:
    'Eine Klassenrevision kann höchstens 16 Attributplätze enthalten.',
  classAddSlot: 'Definition hinzufügen',
  classSlotAdded: 'Definition als optional hinzugefügt.',
  classRemoveSlot: 'Attributplatz entfernen',
  classSlots: 'Attributplätze der Klasse',
  classSlotsRequired:
    'Füge mindestens eine Definition hinzu, um die Klasse zu prüfen.',
  classDetails: 'Klassenname und Übersetzungen',
  classReview: 'Klassenrevision prüfen',
  classReviewHint:
    'Prüfe vor der Veröffentlichung den Bereich, die UUID, die Revision und alle Attributplätze.',
  classApply: 'Klassenrevision veröffentlichen',
  classConflict:
    'Die Klasse wurde inzwischen geändert. Die vorgeschlagene Revision wurde gezielt gelesen.',
  classMatching: 'Die geprüfte Klassenrevision ist bestätigt.',
  classDifferent:
    'Die genaue Revision enthält andere Angaben. Öffne sie, um die veröffentlichten Angaben zu prüfen.',
  classUnknown:
    'Die geprüfte Revision konnte nicht bestätigt werden. Eine erneute Prüfung liest nur diese genaue Revision.',
  classReadDenied:
    'Der Lesezugriff wurde verweigert. Die Veröffentlichung konnte nicht bestätigt werden.',
  classRejected:
    'Der Entwurf wurde abgelehnt. Prüfe Name, Definitionen, Einschränkungen und Übersetzungen.',
  classCheckAgain: 'Genaue Klassenrevision erneut prüfen',
  classOpenExact: 'Genaue Klassenrevision öffnen',
  classDraftCleared:
    'Der Zugriffskontext hat sich geändert. Der vorherige Entwurf wurde verworfen.',
  articleClasses: 'Artikelklassen',
  browseArticleClasses: 'Artikelklassen durchsuchen',
  classificationIntro:
    'Wähle eine veröffentlichte Klasse aus, um ihre genaue Revision und ihre typisierten Attribute anzuzeigen.',
  classifiedChooseClass:
    'Wähle eine veröffentlichte Klassenrevision, um ihr aktuell zugeordnete Artikel zu finden.',
  attributeDefinitions: 'Wiederverwendbare Attributdefinitionen',
  attributeDefinitionsIntro:
    'Suche unveränderliche Definitionen, die veröffentlichte Klassen wiederverwenden können.',
  attributeCreate: 'Wiederverwendbares Attribut anlegen',
  attributeCreateIntro:
    'Lege ein Artikelnennattribut an, das Klassen wiederverwenden können. Prüfe die genaue Definition, bevor du sie im gewählten Mandanten und in der gewählten Organisation übernimmst.',
  attributeCreateSignIn:
    'Melde dich über den Arbeitsbereichszugang an, um eine Attributdefinition anzulegen.',
  attributeDefineRequired:
    'Im gewählten Bereich fehlt die Berechtigung, Klassifikationsattribute zu definieren.',
  attributeCanonicalName: 'Kanonischer Name',
  attributeLocaleView:
    'Bezeichnung und Synonyme werden in der aktuellen Arbeitsbereichssprache angezeigt. Wechsle die Sprache, um die andere Sprachfassung zu sehen.',
  attributeLabel: 'Bezeichnung (optional)',
  attributeSynonyms: 'Synonyme',
  attributeGerman: 'Deutsch (DE)',
  attributeEnglish: 'Englisch (EN)',
  attributeUnitHint:
    'Gib den exakten Code einer bereits in diesem Bereich registrierten Einheit ein, zum Beispiel KG. Die Stammdaten prüfen die Registrierung beim Übernehmen.',
  attributeRangeOptional: 'Inklusive Grenzen (optional)',
  attributeRangeMin: 'Untergrenze',
  attributeRangeMax: 'Obergrenze',
  attributeBothBounds:
    'Gib beide Grenzen ein oder lass beide Felder leer, wenn keine Grenzen gelten sollen.',
  attributeIntegerBoundsHint:
    'Verwende ganze Zahlen von −2147483648 bis 2147483647.',
  attributeDecimalBoundsHint:
    'Verwende nichtnegative Werte in der Einheit der Definition, mit bis zu 18 Vorkommastellen und 6 Nachkommastellen, ohne Tausendertrennzeichen.',
  attributeInvertedRange:
    'Die Definition wurde abgelehnt: Die Untergrenze darf nicht größer als die Obergrenze sein.',
  attributeUnregisteredUnit:
    'Die Definition wurde abgelehnt: Die Einheit ist in diesem Bereich nicht registriert.',
  attributeChoicesHint: 'Gib 1–16 unterschiedliche Werte ein, einen pro Zeile.',
  attributeSynonymsHint:
    'Optional: bis zu vier unterschiedliche Synonyme, eines pro Zeile. Wenn du Synonyme eingibst, ist eine Bezeichnung erforderlich.',
  attributeInvalidUnit:
    'Verwende 1–16 Zeichen: zuerst A–Z, danach A–Z, Ziffern oder Bindestriche.',
  attributeInvalidChoices:
    'Gib 1–16 unterschiedliche, nicht leere Werte mit 1–120 Zeichen pro Zeile ohne Steuerzeichen ein.',
  attributeInvalidLabel:
    'Gib eine nicht leere Bezeichnung mit 1–120 Zeichen ohne Steuerzeichen ein.',
  attributeInvalidSynonyms:
    'Gib bis zu vier unterschiedliche, nicht leere Synonyme an, die von der Bezeichnung abweichen: 1–120 Zeichen pro Zeile ohne Steuerzeichen.',
  attributeReview: 'Definition prüfen',
  attributeReviewTitle: 'Geprüfte Attributdefinition',
  attributeReviewHint:
    'Beim Übernehmen wird unter dieser ID eine unveränderliche Definition angelegt. Für eine spätere Änderung legst du eine neue Definition an.',
  attributePayload: 'Exakter JSON-Anfrageinhalt',
  attributeApply: 'Definition übernehmen',
  attributeCheck: 'Genaue Definition erneut prüfen',
  attributeMatching:
    'Die Stammdaten bestätigen die geprüfte Definition und ihre lokalisierten Werte.',
  attributeDifferent:
    'Unter dieser ID sind eine andere unveränderliche Definition oder andere lokalisierte Werte gespeichert. Öffne die gespeicherte Definition zur Prüfung.',
  attributeUnknown:
    'Das Ergebnis ist unbekannt. Die genaue Definition und ihre lokalisierten Werte konnten nicht bestätigt werden. Erneutes Prüfen liest nur.',
  attributeReadDenied:
    'Der Kontrollabruf wurde verweigert. Das Ergebnis ist unbekannt. Es wurde kein weiterer Schreibvorgang gesendet.',
  attributeRejected:
    'Die Definition wurde abgelehnt. Prüfe die Werte. Bei exakten Dezimalzahlen muss die Einheit in diesem Bereich registriert sein.',
  attributeOpenExact: 'Genaue Attributdefinition öffnen',
  attributeAnother: 'Weiteres Attribut anlegen',
  classificationDefinition: 'Unveränderliche Attributdefinition',
  classificationDefinitionIntro:
    'Prüfe den Werttyp und die zulässigen Werte dieser Definition.',
  classificationAttributeLoaded: 'Attributdefinition geladen.',
  classificationRevision: 'Veröffentlichte Klassenrevision',
  classificationRevisionIntro:
    'Pflichtattribute und optionale Attribute beschreiben die Nennspezifikation dieser Revision.',
  classificationClassId: 'Klassen-ID',
  classificationAttributeId: 'Attribut-ID',
  classificationTermApplied: 'Gesucht nach:',
  classificationSearchPrompt:
    'Gib einen exakten Begriff ein, um Treffer in diesem Bereich zu finden.',
  classificationNoTerm:
    'Für diesen exakten Begriff gibt es in diesem Bereich keine Treffer.',
  classificationUnique:
    'Ein exakter Treffer. Öffne ihn, um die gespeicherte Revision zu prüfen.',
  classificationAmbiguous:
    'Der Begriff ist mehrdeutig. Zwei Treffer werden angezeigt; weitere sind möglich. Prüfe IDs und Revisionen, bevor du einen Treffer öffnest.',
  classificationDiscoveryUnavailable:
    'Die exakte Begriffssuche ist bei den Stammdaten nicht verfügbar. Kanonische Namen kannst du separat durchsuchen.',
  classificationLocalizedUnavailable:
    'Für diesen Datensatz ist der lokalisierte Abruf nicht verfügbar.',
  classificationCanonicalView: 'Kanonische Namen aus den Stammdaten.',
  classificationReadCanonical: 'Diesen Datensatz mit kanonischen Namen abrufen',
  classificationReadLocalized:
    'Diesen Datensatz mit lokalisierten Bezeichnungen abrufen',
  classificationInvalidName: 'Gib 1–120 Zeichen ohne Steuerzeichen ein.',
  classificationEmpty:
    'Für diese Seite und diesen Filter gibt es keine Einträge.',
  classificationPageLoaded: 'Seite geladen.',
  classificationRevisionLoaded: 'Klassenrevision geladen.',
  classificationPartial:
    'Einige Attributdefinitionen konnten nicht aufgelöst werden.',
  classificationRetry: 'Klassifikationsdaten erneut abrufen',
  classificationUnavailable:
    'Die Klassifikationsdaten sind bei den Stammdaten nicht verfügbar.',
  classificationUnsupported:
    'Die Stammdaten unterstützen die angeforderten Klassifikationstypen oder Einschränkungen nicht.',
  classificationUnknown:
    'Diese Klassenrevision wurde im verlinkten Bereich nicht gefunden.',
  classificationDenied:
    'Der Zugriff auf Klassifikationsdaten wurde verweigert.',
  classificationGrantRequired:
    'Im gewählten Bereich fehlt die Leseberechtigung für Klassifikationsdaten.',
  classificationSignIn:
    'Melde dich über den Arbeitsbereichszugang an, um Klassifikationen anzuzeigen.',
  classificationInvalidLink:
    'Dieser Link bezeichnet keinen exakten Klassifikationsdatensatz mit verifiziertem Bereich.',
  classificationAuthoringInvalidLink:
    'Dieser Link zur Klassifikationsbearbeitung ist ungültig.',
  classificationUnknownAttribute:
    'Die Definition wurde in diesem Bereich nicht gefunden.',
  classificationUnavailableAttribute: 'Die Definition ist nicht verfügbar.',
  classificationRequired: 'Pflichtattribut',
  classificationOptional: 'Optional',
  classificationRequirement: 'Verbindlichkeit',
  classificationType: 'Werttyp',
  classificationText: 'Text',
  classificationInteger: 'Ganzzahl',
  classificationDecimal: 'Exakte Dezimalzahl',
  classificationEnum: 'Auswahlliste',
  classificationBoolean: 'Ja/Nein',
  classificationMultiSelect: 'Mehrfachauswahl',
  classificationChoiceIds: 'Zulässige Auswahl-IDs',
  classificationMaxSelections: 'Maximale Anzahl ausgewählter Werte',
  attributeChoiceIdsHint:
    'Gib 1–16 unterschiedliche IDs ein, eine pro Zeile. Beginne mit einem ASCII-Kleinbuchstaben und verwende danach nur ASCII-Kleinbuchstaben, Ziffern, Bindestriche oder Unterstriche (insgesamt bis zu 32 Zeichen). IDs bleiben in allen Sprachen gleich.',
  attributeMaxSelectionsHint:
    'Gib eine ganze Zahl von 1 bis 8 ein, höchstens so viele wie zulässige IDs.',
  classificationTrue: 'Ja',
  classificationFalse: 'Nein',
  classificationUnit: 'Einheit',
  classificationRange: 'Inklusive Grenzen',
  classificationChoices: 'Zulässige Werte',
  findArticlesByClassification: 'Artikel nach Klassifikation finden',
  classifiedIntro:
    'Zeige Artikel an, die aktuell genau dieser Klassenrevision zugeordnet sind, oder filtere nach bis zu vier exakten Werten für verschiedene Attribute. Unbekannte Werte erfüllen keinen exakten Filter. Jede Seite wird unabhängig abgerufen.',
  classifiedFilter: 'Filter',
  classifiedAttribute: 'Attributfilter',
  classifiedNoFilter: 'Alle Artikel dieser Revision',
  classifiedChooseAttribute: 'Attribut auswählen',
  classifiedValue: 'Exakter Wert',
  classifiedMembershipValue: 'Exakte Auswahl-ID',
  classifiedMembershipHint:
    'Für eine Mehrfachauswahl ist nur eine Auswahl-ID als einziger Filter zulässig.',
  classifiedContains: 'enthält',
  classifiedChooseValue: 'Wert auswählen',
  classifiedHint:
    'Beachte Groß- und Kleinschreibung und Leerzeichen, zum Beispiel M8 für eine Gewindebezeichnung.',
  classifiedApply: 'Filter anwenden',
  classifiedTextApplied: 'Text aus der Suche:',
  classifiedAdd: 'Filter hinzufügen',
  classifiedRemove: 'Filter entfernen',
  classifiedReset: 'Filter zurücksetzen',
  classifiedScope: 'Angewendeter Bereich:',
  classifiedFilterApplied: 'Alle folgenden Filter müssen übereinstimmen:',
  classifiedSortHint:
    'Gilt seitenübergreifend für Texttreffer. Ohne Suchtext sortiert der Dienst nach Artikel-ID.',
  classifiedInterval: 'Bereich einschließlich der Grenzen',
  classifiedMinimum: 'Minimum',
  classifiedMaximum: 'Maximum',
  classifiedInvalidInterval:
    'Gib beide Grenzen in der Einheit des Attributs ein. Das Minimum darf nicht über dem Maximum liegen.',
  classifiedTextMembership:
    'Auswahl-IDs lassen sich nur ohne Textsuche filtern. Lösche den Suchtext oder wähle ein anderes Attribut.',
  classifiedTextUnsupported:
    'Dieser Dienst bietet keine Textsuche mit diesen Filtern. Lösche den Suchtext, um nur nach Klassifikation zu filtern.',
  classifiedDuplicate: 'Wähle für jeden Filter ein anderes Attribut.',
  classifiedInvalidValue:
    'Gib einen gültigen exakten Wert für dieses Attribut ein oder wähle ihn aus.',
  classifiedGrantRequired:
    'Für die Artikelsuche nach Klassifikation ist in diesem Bereich auch die Leseberechtigung für Artikel erforderlich.',
  classifiedPageLoaded: 'Artikelkatalogseite geladen.',
  classifiedEmpty:
    'Auf dieser Seite gibt es keine Artikel, die dem Filter entsprechen.',
  classifiedDenied: 'Der Zugriff auf den Artikelkatalog wurde verweigert.',
  classifiedUnavailable:
    'Der Artikelkatalog ist bei den Stammdaten nicht verfügbar.',
  classifiedUnsupported:
    'Die Stammdaten unterstützen die angeforderten Filter für den Artikelkatalog nicht.',
  classifiedIncompatible:
    'Das Attribut oder der Wert für diese Klassenrevision wurde abgelehnt. Wähle einen anderen Filter.',
  classifiedRetry: 'Artikelkatalog erneut abrufen',
  classifiedFacets: 'Merkmalszählung',
  classifiedFacetsIntro:
    '{count} Artikel dieser Klassenrevision erfüllen die Merkmalsfilter.',
  classifiedFacetsPartial:
    'Textsuche und Katalogfilter sind in dieser Zählung nicht enthalten.',
  classifiedFacetsLoading: 'Merkmalszählung wird geladen …',
  classifiedFacetsUnsupported:
    'Die Stammdaten stellen für diese Klasse keine Merkmalszählung bereit.',
  classifiedFacetsDenied: 'Die Stammdaten verweigern die Merkmalszählung.',
  classifiedFacetsUnavailable: 'Die Merkmalszählung ist nicht verfügbar.',
  classifiedFacetsMembership:
    'Mit einem Enthält-Filter ist keine Merkmalszählung möglich.',
  classifiedFacetNoValues: 'Kein Wert erfasst',
  classifiedFacetRecorded: 'Mit Wert',
  classifiedFacetUnknown: 'Ohne Wert',
  classifiedAssignmentRevision: 'Zuordnungsrevision',
  assignmentTitle: 'Nennwerte der Klassifikation',
  assignmentGoal: 'Artikelklassifikation zuordnen',
  assignmentFindArticle:
    'Suche in der Arbeitsbereichssuche nach Artikelnummer oder genauem Namen. Öffne dann die Artikeldetails, um Nennwerte zuzuordnen.',
  assignmentNone: 'Diesem Artikel wurde keine Klassifikation zugeordnet.',
  assignmentRevisionMissing: 'Diese Zuordnungsrevision wurde nicht gefunden.',
  assignmentInvalidLink:
    'Dieser Link bezeichnet keine Zuordnungsrevision mit zugehörigem Bereich.',
  assignmentLink: 'Genaue Zuordnungsrevision öffnen',
  assignmentLatest: 'Zurück zur aktuellen Zuordnung',
  assignmentUnknownValue: 'Unbekannt',
  assignmentKnownNone: 'Nachweislich keine Auswahl',
  assignmentRecordSelection: 'Bekannte Auswahl erfassen',
  assignmentMultiSelectHint:
    'Ohne Häkchen bleibt der Wert unbekannt. Setze das Häkchen ohne eine ID auszuwählen, um nachweislich keine Auswahl zu erfassen.',
  assignmentSelectionRequired:
    'Erfasse eine bekannte Auswahl für dieses Pflichtattribut. Eine ausdrücklich leere Auswahl ist zulässig.',
  assignmentSelectionLimit:
    'Wähle höchstens so viele IDs aus, wie für dieses Attribut zulässig sind.',
  assignmentStart: 'Nennwerte bearbeiten',
  assignmentChooseClass: 'Veröffentlichte Klassenrevision auswählen',
  assignmentUseClass: 'Klassenrevision verwenden',
  assignmentClassHint:
    'Eine Korrektur behält dieselbe Klasse bei und kann die aktuelle oder eine neuere veröffentlichte Klassenrevision verwenden.',
  assignmentNoClasses:
    'Auf dieser Seite gibt es keine passenden Klassenrevisionen.',
  assignmentInputHint:
    'Lass optionale Felder bei unbekannten Werten unbelegt. Null und Nein sind bekannte Werte.',
  assignmentDecimalHint:
    'Verwende bis zu 18 Vorkomma- und 6 Nachkommastellen ohne Gruppierung.',
  assignmentInvalid: 'Gib einen gültigen Wert für dieses Attribut ein.',
  assignmentTooLarge:
    'Diese Werte überschreiten die zulässige Anfragegröße der Stammdaten.',
  assignmentReview: 'Zuordnung prüfen',
  assignmentReviewHint:
    'Beim Übernehmen werden alle Nennwerte als neue Zuordnungsrevision gespeichert.',
  assignmentApply: 'Zuordnung übernehmen',
  assignmentBack: 'Zurück zur Bearbeitung',
  assignmentDiscard: 'Bearbeitung verwerfen',
  assignmentSaved: 'Die Zuordnung wurde gespeichert.',
  assignmentMatching:
    'Die Stammdaten enthalten die geprüften Werte in der genauen Revision.',
  assignmentDifferent:
    'Die genaue Revision enthält andere Werte. Rufe die aktuelle Zuordnung vor einer weiteren Änderung ab.',
  assignmentUnconfirmed:
    'Die genaue Revision konnte nicht bestätigt werden. Es wurde kein weiterer Schreibvorgang gesendet.',
  assignmentConflictUnconfirmed:
    'Die Stammdaten haben einen Konflikt gemeldet, aber die genaue Revision konnte nicht bestätigt werden. Es wurde kein weiterer Schreibvorgang gesendet.',
  assignmentCheck: 'Genaue Revision erneut prüfen',
  assignmentReload: 'Aktuelle Zuordnung abrufen',
  assignmentRejected:
    'Die Zuordnung wurde abgelehnt. Prüfe Klasse und Werte vor dem erneuten Übernehmen.',
  assignmentOutsideBounds:
    'Die Zuordnung wurde abgelehnt: Ein Nennwert liegt außerhalb der Grenzen der Definition.',
  assignmentLimit:
    'Die aktuelle Zuordnung hat bereits die höchste Revisionsnummer.',
};

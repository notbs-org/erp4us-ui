// Proposed delivery dates for orders and quotations (core#714/#715,
// ui#418).
export const deliveryDateEn = {
  deliveryPropose: 'Propose delivery date',
  deliveryAsk: 'When can we deliver?',
  deliveryReadOnly:
    'Asking reserves and orders nothing. Dates come from stock, own assemblies, open purchase orders and supplier lead times.',
  deliveryLoading: 'Checking stock and purchasing…',
  deliveryRetry: 'Check again',
  deliveryEarliest: 'Earliest delivery date',
  deliveryIfOrdered: 'Estimated delivery date if you order today',
  deliveryUnknown: 'Unknown',
  deliveryUnknownHelp: 'a line has no date, so the order gets none.',
  deliveryBlocked:
    'Stock has not taken over the latest order change yet. Check again shortly before using the date.',
  deliveryLines: 'Lines and their dates',
  deliveryUse: 'Use this date',
  deliveryUnknownArticle: 'Unknown article',
  deliveryNoLeadTime: 'No lead time from a preferred supplier',
  deliverySupplierUnavailable: 'The preferred supplier is no longer a supplier',
  deliveryComponentUndated: 'A component of its assembly order has no date',
  deliveryPartsUndated:
    'Built by us, but these parts have no date yet. Complete their purchasing data:',
  deliveryMissingPart: '{quantity} {part} not ordered yet',
  deliveryPlanAssembly: 'The assembly still has to be planned',
  deliveryFromBuild:
    '{quantity} to build ourselves, ready on {date}: the last part ({part}) is there on {parts}, plus {days} of assembly',
  deliveryFromBuildOwnPart:
    '{quantity} to build ourselves, ready on {date} at the earliest: {part} is built in-house as well, date open, plus {days} of assembly',
  deliveryFromReserved: '{quantity} already reserved',
  deliveryFromStock: '{quantity} from stock',
  deliveryFromPoConfirmed: '{quantity} on {order}, confirmed for {date}',
  deliveryFromPoExpected: '{quantity} on {order}, expected {date}',
  deliveryFromPoOverdue: '{quantity} on {order}, was due {date}, not here yet',
  deliveryOverdue:
    'Overdue goods are counted as if they came today. Ask the supplier for a new date.',
  deliveryFromNewPurchase:
    '{quantity} to buy from {supplier}, not ordered yet: there on {date} if ordered today ({days} lead time)',
  deliveryFromAssembly:
    '{quantity} assembled by {date}: {part} is there on {parts}, plus {days} of assembly',
  deliveryFromAssemblyOwnPart:
    '{quantity} assembled on {date} at the earliest: {part} is built in-house, date open, plus {days} of assembly',
  deliveryFromAssemblyConfirmed:
    '{quantity} assembled by {date}: {part} confirmed on {order} for {parts}, plus {days} of assembly',
  deliveryFromAssemblyExpected:
    '{quantity} assembled by {date}: {part} expected on {order} for {parts}, plus {days} of assembly',
  deliveryFromAssemblyOverdue:
    '{quantity} assembled by {date}: {part} on {order} was due {parts}, not here yet, plus {days} of assembly',
  deliveryPoDraft: 'a purchase order draft',
  deliveryDenied:
    'You cannot see stock and purchasing in this company, so no date can be proposed.',
  deliveryMissing: 'No purchase has been planned for this order yet.',
  deliveryFailed: 'The delivery date could not be checked. Try again.',
  deliverySaved: 'The delivery date was set.',
  deliveryShort: 'Delivery',
  taskDeliveryDate: 'Delivery date',
  assistantProposalDeliveryDate: 'Prepared: delivery date',
  assistantDeliverySet: 'Set delivery date',
  assistantFactDeliveryDate: 'Delivery date',
};

export const deliveryDateDe: typeof deliveryDateEn = {
  deliveryPropose: 'Liefertermin vorschlagen',
  deliveryAsk: 'Wann können wir liefern?',
  deliveryReadOnly:
    'Die Abfrage reserviert und bestellt nichts. Die Termine kommen aus Bestand, eigenen Baugruppen, offenen Bestellungen und Lieferzeiten der Lieferanten.',
  deliveryLoading: 'Bestand und Einkauf werden geprüft …',
  deliveryRetry: 'Erneut prüfen',
  deliveryEarliest: 'Frühester Liefertermin',
  deliveryIfOrdered: 'Voraussichtlicher Liefertermin, wenn du heute bestellst',
  deliveryUnknown: 'Unbekannt',
  deliveryUnknownHelp:
    'eine Position hat keinen Termin, daher bekommt der Auftrag keinen.',
  deliveryBlocked:
    'Das Lager hat die letzte Auftragsänderung noch nicht übernommen. Bitte vor dem Übernehmen kurz erneut prüfen.',
  deliveryLines: 'Positionen und ihre Termine',
  deliveryUse: 'Diesen Termin übernehmen',
  deliveryUnknownArticle: 'Unbekannter Artikel',
  deliveryNoLeadTime: 'Keine Lieferzeit eines bevorzugten Lieferanten',
  deliverySupplierUnavailable:
    'Der bevorzugte Lieferant ist kein Lieferant mehr',
  deliveryComponentUndated: 'Ein Teil des Montageauftrags hat keinen Termin',
  deliveryPartsUndated:
    'Bauen wir selbst, aber diese Teile haben noch keinen Termin. Ergänze ihre Einkaufsdaten:',
  deliveryMissingPart: '{quantity} {part} noch nicht bestellt',
  deliveryPlanAssembly: 'Montage noch zu planen',
  deliveryFromBuild:
    '{quantity} selbst bauen, fertig am {date}: das letzte Teil ({part}) ist am {parts} da, plus {days} Montage',
  deliveryFromBuildOwnPart:
    '{quantity} selbst bauen, frühestens fertig am {date}: {part} ist auch Eigenfertigung, Termin offen, plus {days} Montage',
  deliveryFromReserved: '{quantity} bereits reserviert',
  deliveryFromStock: '{quantity} aus dem Bestand',
  deliveryFromPoConfirmed: '{quantity} auf {order}, bestätigt für {date}',
  deliveryFromPoExpected: '{quantity} auf {order}, erwartet {date}',
  deliveryFromPoOverdue:
    '{quantity} auf {order}, war am {date} fällig, noch nicht da',
  deliveryOverdue:
    'Überfällige Ware ist so gerechnet, als käme sie heute. Frage beim Lieferanten nach einem neuen Termin.',
  deliveryFromNewPurchase:
    '{quantity} zukaufen bei {supplier}, noch nicht bestellt: bei Bestellung heute da am {date} ({days} Lieferzeit)',
  deliveryFromAssembly:
    '{quantity} montiert bis {date}: {part} ist am {parts} da, plus {days} Montage',
  deliveryFromAssemblyOwnPart:
    '{quantity} frühestens am {date} montiert: {part} ist Eigenfertigung, Termin offen, plus {days} Montage',
  deliveryFromAssemblyConfirmed:
    '{quantity} montiert bis {date}: {part} auf {order} bestätigt für {parts}, plus {days} Montage',
  deliveryFromAssemblyExpected:
    '{quantity} montiert bis {date}: {part} auf {order} erwartet für {parts}, plus {days} Montage',
  deliveryFromAssemblyOverdue:
    '{quantity} montiert bis {date}: {part} auf {order} war am {parts} fällig, noch nicht da, plus {days} Montage',
  deliveryPoDraft: 'einem Bestellentwurf',
  deliveryDenied:
    'Du siehst in dieser Firma Bestand und Einkauf nicht, daher kann kein Termin vorgeschlagen werden.',
  deliveryMissing: 'Für diesen Auftrag ist noch kein Einkauf geplant.',
  deliveryFailed:
    'Der Liefertermin konnte nicht geprüft werden. Bitte erneut versuchen.',
  deliverySaved: 'Der Liefertermin wurde gesetzt.',
  deliveryShort: 'Lieferung',
  taskDeliveryDate: 'Liefertermin',
  assistantProposalDeliveryDate: 'Vorbereitet: Liefertermin',
  assistantDeliverySet: 'Liefertermin setzen',
  assistantFactDeliveryDate: 'Liefertermin',
};

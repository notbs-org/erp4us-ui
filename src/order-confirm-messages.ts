export const orderConfirmEn = {
  orderPosition: 'Line',
  orderConfirmHint:
    'Confirmation assigns the order number and freezes the lines. It cannot be undone here.',
  orderConfirming: 'Confirming the order…',
  orderNoConfirmGrant:
    'Confirming requires the Sales order confirmation permission.',
  orderConflict:
    'The order changed meanwhile. Open it to see its current state.',
};

export const orderConfirmDe = {
  orderPosition: 'Position',
  orderConfirmHint:
    'Die Bestätigung vergibt die Auftragsnummer und friert die Positionen ein. Sie kann hier nicht rückgängig gemacht werden.',
  orderConfirming: 'Auftrag wird bestätigt…',
  orderNoConfirmGrant:
    'Zum Bestätigen brauchst du die Berechtigung zur Auftragsbestätigung.',
  orderConflict:
    'Der Auftrag wurde inzwischen geändert. Öffne ihn, um den aktuellen Stand zu sehen.',
} satisfies Record<keyof typeof orderConfirmEn, string>;

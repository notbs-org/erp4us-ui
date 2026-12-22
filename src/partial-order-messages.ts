export const partialOrderEn = {
  partialOrderLine: 'Line',
  partialOrderConfirmHint:
    'Confirmation assigns the order number and freezes the lines. It cannot be undone here.',
  partialOrderConfirming: 'Confirming the order…',
  partialOrderNoConfirmGrant:
    'Confirming requires the Sales order confirmation permission.',
  partialOrderConflict:
    'The order changed meanwhile. Open it to see its current state.',
  partialDelivery: 'Partial delivery',
};

export const partialOrderDe = {
  partialOrderLine: 'Position',
  partialOrderConfirmHint:
    'Die Bestätigung vergibt die Auftragsnummer und friert die Positionen ein. Sie kann hier nicht rückgängig gemacht werden.',
  partialOrderConfirming: 'Auftrag wird bestätigt…',
  partialOrderNoConfirmGrant:
    'Zum Bestätigen brauchst du die Berechtigung zur Auftragsbestätigung.',
  partialOrderConflict:
    'Der Auftrag wurde inzwischen geändert. Öffne ihn, um den aktuellen Stand zu sehen.',
  partialDelivery: 'Teillieferung',
} satisfies Record<keyof typeof partialOrderEn, string>;

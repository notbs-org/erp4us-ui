// Multi-line Sales orders, cancellation and the order confirmation PDF
// (core#657, ui#334).
export const salesOrderEn = {
  salesStatusCancelled: 'Cancelled',
  salesOrderLate: 'Late',
  salesOrderLines: 'Order lines',
  salesOrderLineFollowUp: 'Follow-up',
  salesDeliveryDate: 'Requested delivery date',
  salesNoDeliveryDate: 'Not set',
  salesCancellation: 'Cancellation',
  salesCancellationReason: 'Reason',
  salesCancelledAt: 'Cancelled on',
  salesOrderOpenPdf: 'Open order confirmation',
  salesOrderPdfDraft:
    'The order confirmation is ready once the order is confirmed.',
  salesOrderPdfUnavailable: 'The order confirmation could not be read.',
  salesOrderChange: 'Change order',
  salesOrderChangeHelp:
    'Change the requested delivery date, the quantities or remove lines. Prices and discounts stay; the totals are computed again. Confirmed orders change only until something ships.',
  salesOrderRemoveLine: 'Remove line',
  salesOrderNewLine: 'New line',
  salesOrderNewLineHelp:
    'Without a price, a new line is priced from the catalog when you save. Review the line and total after saving.',
  salesOrderNewLineInvalid:
    'Choose an article for every new line, with whole pieces from 1 to 1000 and a valid price and discount.',
  salesOrderSaveChange: 'Save change',
  salesOrderChangeInvalid:
    'Enter whole pieces from 1 to 1000 and keep at least one line.',
  salesOrderChangeNothing: 'Nothing changed yet.',
  salesOrderCancel: 'Cancel order',
  salesOrderCancelHelp:
    'The order is cancelled with your reason. A cancelled order takes no further changes, and its reservations are released.',
  salesOrderConfirmCancel: 'Cancel this order',
  salesOrderCancelReasonRequired: 'Enter a reason of at most 500 characters.',
  salesOrderCommandDenied:
    'This organization does not let you change or cancel this order.',
  salesOrderCommandStale:
    'The order changed in the meantime. Read it again and review your change.',
  salesOrderCommandRefused:
    'Sales refused the command: the order is cancelled, something has shipped, the date is in the past or a quantity is not allowed.',
  salesOrderCommandInvalid: 'Sales did not accept the command.',
  salesOrderCommandUnknown:
    'Sales did not confirm the result. Send the same command again; it is not applied twice.',
};

export const salesOrderDe: Record<keyof typeof salesOrderEn, string> = {
  salesStatusCancelled: 'Storniert',
  salesOrderLate: 'Verspätet',
  salesOrderLines: 'Auftragspositionen',
  salesOrderLineFollowUp: 'Weiter',
  salesDeliveryDate: 'Gewünschter Liefertermin',
  salesNoDeliveryDate: 'Nicht festgelegt',
  salesCancellation: 'Stornierung',
  salesCancellationReason: 'Grund',
  salesCancelledAt: 'Storniert am',
  salesOrderOpenPdf: 'Auftragsbestätigung öffnen',
  salesOrderPdfDraft:
    'Die Auftragsbestätigung gibt es, sobald der Auftrag bestätigt ist.',
  salesOrderPdfUnavailable:
    'Die Auftragsbestätigung konnte nicht gelesen werden.',
  salesOrderChange: 'Auftrag ändern',
  salesOrderChangeHelp:
    'Ändere den gewünschten Liefertermin oder die Mengen, oder entferne Positionen. Preise und Rabatte bleiben; die Summen werden neu berechnet. Bestätigte Aufträge lassen sich nur ändern, solange nichts versendet ist.',
  salesOrderRemoveLine: 'Position entfernen',
  salesOrderNewLine: 'Neue Position',
  salesOrderNewLineHelp:
    'Ohne Preis wird eine neue Position beim Speichern aus dem Katalog bepreist. Prüfe Position und Summe nach dem Speichern.',
  salesOrderNewLineInvalid:
    'Wähle für jede neue Position einen Artikel, ganze Stück von 1 bis 1000 sowie einen gültigen Preis und Rabatt.',
  salesOrderSaveChange: 'Änderung speichern',
  salesOrderChangeInvalid:
    'Gib ganze Stück von 1 bis 1000 ein und behalte mindestens eine Position.',
  salesOrderChangeNothing: 'Noch nichts geändert.',
  salesOrderCancel: 'Auftrag stornieren',
  salesOrderCancelHelp:
    'Der Auftrag wird mit deinem Grund storniert. Ein stornierter Auftrag nimmt keine Änderungen mehr an; seine Reservierungen werden freigegeben.',
  salesOrderConfirmCancel: 'Diesen Auftrag stornieren',
  salesOrderCancelReasonRequired:
    'Gib einen Grund mit höchstens 500 Zeichen ein.',
  salesOrderCommandDenied:
    'Diese Organisation erlaubt dir nicht, diesen Auftrag zu ändern oder zu stornieren.',
  salesOrderCommandStale:
    'Der Auftrag wurde inzwischen geändert. Lies ihn neu und prüfe deine Änderung.',
  salesOrderCommandRefused:
    'Der Befehl wurde abgelehnt: Der Auftrag ist storniert, etwas ist versendet, das Datum liegt in der Vergangenheit oder eine Menge ist nicht zulässig.',
  salesOrderCommandInvalid: 'Der Befehl wurde nicht angenommen.',
  salesOrderCommandUnknown:
    'Das Ergebnis ist nicht bestätigt. Sende denselben Befehl erneut; er wird nicht doppelt ausgeführt.',
};

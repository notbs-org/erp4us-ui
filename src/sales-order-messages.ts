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
    'Change the requested delivery date, the quantities or remove lines. Prices and discounts stay (change them with “Edit details”); the totals are computed again. Confirmed orders change only until something ships.',
  orderDetailsEdit: 'Edit details',
  orderDetailsHelp:
    'A confirmed order gets a new order confirmation. Delivery notes and invoices already issued stay as they are.',
  orderDetailsSave: 'Save details',
  orderDeliveryPlace: 'Delivery place',
  orderDeliveryName: 'Name (optional)',
  orderDeliveryNameHint: 'For example the building site.',
  orderPrices: 'Prices',
  orderPriceIn: 'Price ({unit})',
  orderPricesBilled:
    'A line on an invoice can be corrected once you cancel that invoice.',
  orderPricesInvalid:
    'Check the marked prices. A discount is between 0 and 100%.',
  salesOrderRemoveLine: 'Remove line',
  salesOrderNewLine: 'New line',
  salesOrderNewLineHelp:
    'Without a price, a new line is priced from the catalog when you save. Review the line and total after saving.',
  salesOrderNewLineInvalid:
    'Choose an article for every new line, with whole pieces from 1 to 1,000,000 and a valid price and discount.',
  salesOrderSaveChange: 'Save change',
  salesOrderChangeInvalid:
    'Enter whole pieces from 1 to 1,000,000 and keep at least one line.',
  salesOrderChangeNothing: 'Nothing changed yet.',
  salesOrderCancel: 'Cancel order',
  salesOrderCancelHelp:
    'The order is cancelled with your reason. A cancelled order takes no further changes, and its reservations are released.',
  salesOrderConfirmCancel: 'Cancel this order',
  salesOrderCommandDenied:
    'This organization does not let you change or cancel this order.',
  salesOrderCommandStale:
    'The order changed in the meantime. Read it again and review your change.',
  salesOrderCommandRefused:
    'The order was not changed: it is cancelled, something has shipped, the date is in the past or a quantity is not allowed.',
  salesOrderCommandInvalid:
    'The order was not changed. Check what you entered.',
  salesOrderCommandUnknown:
    'The answer was lost. Send it again; nothing is applied twice.',
  salesShow: 'Show',
  salesShowAll: 'All orders',
  salesToBill: 'Ready to bill',
  salesNothingToBill: 'Everything delivered is billed.',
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
    'Ändere den gewünschten Liefertermin oder die Mengen, oder entferne Positionen. Preise und Rabatte bleiben (die änderst du unter „Angaben ändern“); die Summen werden neu berechnet. Bestätigte Aufträge lassen sich nur ändern, solange nichts versendet ist.',
  orderDetailsEdit: 'Angaben ändern',
  orderDetailsHelp:
    'Ein bestätigter Auftrag bekommt eine neue Auftragsbestätigung. Fertige Lieferscheine und Rechnungen bleiben, wie sie sind.',
  orderDetailsSave: 'Angaben speichern',
  orderDeliveryPlace: 'Lieferort',
  orderDeliveryName: 'Name (optional)',
  orderDeliveryNameHint: 'Zum Beispiel die Baustelle.',
  orderPrices: 'Preise',
  orderPriceIn: 'Preis ({unit})',
  orderPricesBilled:
    'Eine berechnete Position kannst du ändern, wenn du ihre Rechnung storniert hast.',
  orderPricesInvalid:
    'Prüfe die markierten Preise. Ein Rabatt liegt zwischen 0 und 100 %.',
  salesOrderRemoveLine: 'Position entfernen',
  salesOrderNewLine: 'Neue Position',
  salesOrderNewLineHelp:
    'Ohne Preis wird eine neue Position beim Speichern aus dem Katalog bepreist. Prüfe Position und Summe nach dem Speichern.',
  salesOrderNewLineInvalid:
    'Wähle für jede neue Position einen Artikel, ganze Stück von 1 bis 1.000.000 sowie einen gültigen Preis und Rabatt.',
  salesOrderSaveChange: 'Änderung speichern',
  salesOrderChangeInvalid:
    'Gib ganze Stück von 1 bis 1.000.000 ein und behalte mindestens eine Position.',
  salesOrderChangeNothing: 'Noch nichts geändert.',
  salesOrderCancel: 'Auftrag stornieren',
  salesOrderCancelHelp:
    'Der Auftrag wird mit deinem Grund storniert. Ein stornierter Auftrag nimmt keine Änderungen mehr an; seine Reservierungen werden freigegeben.',
  salesOrderConfirmCancel: 'Diesen Auftrag stornieren',
  salesOrderCommandDenied:
    'Diese Organisation erlaubt dir nicht, diesen Auftrag zu ändern oder zu stornieren.',
  salesOrderCommandStale:
    'Der Auftrag wurde inzwischen geändert. Lies ihn neu und prüfe deine Änderung.',
  salesOrderCommandRefused:
    'Der Auftrag wurde nicht geändert: Er ist storniert, etwas ist versendet, das Datum liegt in der Vergangenheit oder eine Menge ist nicht zulässig.',
  salesOrderCommandInvalid:
    'Der Auftrag wurde nicht geändert. Prüfe deine Eingaben.',
  salesOrderCommandUnknown:
    'Die Antwort ging verloren. Sende es noch einmal; nichts wird doppelt ausgeführt.',
  salesShow: 'Anzeigen',
  salesShowAll: 'Alle Aufträge',
  salesToBill: 'Noch abzurechnen',
  salesNothingToBill: 'Alles, was geliefert ist, ist auch berechnet.',
};

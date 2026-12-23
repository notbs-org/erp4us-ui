export const supplyEn = {
  supplyTitle: 'Supply',
  supplySettling: 'Inventory is catching up…',
  supplyNoReservation:
    'Inventory has not reserved stock for this order line yet.',
  supplyUnavailable: 'The reservation could not be read. Try again later.',
  supplyReserved: 'Fully reserved',
  supplyMissing: 'missing',
  supplyRequested: 'Still needed',
  supplyOrdered: 'Ordered by the customer',
  supplyShipped: 'Delivered',
  supplyFulfilled: 'Fulfilled',
  supplyReservedPieces: 'Reserved in stock',
  supplyOutstanding: 'Still missing',
  supplyOpenLine: 'Open line status: plan, purchasing and receipts',
} satisfies Record<string, string>;

export const supplyDe: Record<keyof typeof supplyEn, string> = {
  supplyTitle: 'Versorgung',
  supplySettling: 'Lager gleicht ab…',
  supplyNoReservation:
    'Die Lagerverwaltung hat für diese Auftragsposition noch keinen Bestand reserviert.',
  supplyUnavailable:
    'Die Reservierung konnte nicht gelesen werden. Versuche es später erneut.',
  supplyReserved: 'Vollständig reserviert',
  supplyMissing: 'fehlen',
  supplyRequested: 'Noch benötigt',
  supplyOrdered: 'Vom Kunden bestellt',
  supplyShipped: 'Geliefert',
  supplyFulfilled: 'Erfüllt',
  supplyReservedPieces: 'Im Lager reserviert',
  supplyOutstanding: 'Fehlt noch',
  supplyOpenLine: 'Positionsstatus öffnen: Plan, Einkauf und Wareneingang',
};

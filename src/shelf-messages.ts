export const shelfEn = {
  shelfStock: 'Stock on shelves',
  shelfStockFigures:
    '{physical} EA in stock · {reserved} reserved · {available} available',
  shelfColumn: 'Shelf',
  shelfPieces: 'Pieces',
  shelfNone: 'On no shelf',
  shelfNoStock: 'Not in stock yet.',
  shelfUnavailable: 'Inventory is unavailable. Try again in a moment.',
  shelfRetry: 'Try again',
  shelfMove: 'Move',
  shelfMoveFrom: 'Move {pieces} EA from {shelf}',
  shelfMoveTo: 'To shelf',
  shelfMoveQuantity: 'Quantity (EA)',
  shelfMoveSave: 'Move',
  shelfMoveInvalid: 'Enter whole pieces, at most what lies there.',
  shelfMoved: 'Moved {pieces} EA to {shelf}.',
  shelfMoveUnknown:
    'The answer did not arrive. Move again: the same move is not booked twice.',
  shelfMoveRefused: 'Inventory did not move the pieces. Reload the stock.',
  shelfMoveDenied: 'You may see the stock but not move it.',
  shelfInto: 'Onto shelf',
  shelfFrom: 'From shelf',
  shelfUnnamed: 'No shelf',
  shelfLineInto: 'Onto shelf for {line}',
  shelfLineFrom: 'From shelf for {line}',
  refusalInventoryUnknownShelf:
    'This shelf does not exist in the warehouse of this line. Choose another shelf.',
  refusalInventoryShelfShort:
    'Fewer pieces lie on the shelf than asked. Choose another shelf or fewer pieces.',
};

export const shelfDe: Record<keyof typeof shelfEn, string> = {
  shelfStock: 'Bestand in den Regalen',
  shelfStockFigures:
    '{physical} EA am Lager · {reserved} reserviert · {available} verfügbar',
  shelfColumn: 'Regal',
  shelfPieces: 'Stück',
  shelfNone: 'In keinem Regal',
  shelfNoStock: 'Noch nicht am Lager.',
  shelfUnavailable:
    'Die Lagerverwaltung antwortet gerade nicht. Versuch es gleich noch einmal.',
  shelfRetry: 'Erneut versuchen',
  shelfMove: 'Umlagern',
  shelfMoveFrom: '{pieces} EA aus {shelf} umlagern',
  shelfMoveTo: 'Ins Regal',
  shelfMoveQuantity: 'Menge (EA)',
  shelfMoveSave: 'Umlagern',
  shelfMoveInvalid: 'Gib ganze Stück ein, höchstens so viele wie dort liegen.',
  shelfMoved: '{pieces} EA nach {shelf} umgelagert.',
  shelfMoveUnknown:
    'Die Antwort kam nicht an. Lager einfach noch einmal um: Dieselbe Umlagerung wird nicht doppelt gebucht.',
  shelfMoveRefused:
    'Die Lagerverwaltung hat nicht umgelagert. Lade den Bestand neu.',
  shelfMoveDenied: 'Du darfst den Bestand sehen, aber nicht umlagern.',
  shelfInto: 'Ins Regal',
  shelfFrom: 'Aus Regal',
  shelfUnnamed: 'Kein Regal',
  shelfLineInto: 'Ins Regal für {line}',
  shelfLineFrom: 'Aus Regal für {line}',
  refusalInventoryUnknownShelf:
    'Dieses Regal gibt es im Lager dieser Position nicht. Wähle ein anderes Regal.',
  refusalInventoryShelfShort:
    'Im Regal liegen weniger Stück als angegeben. Wähle ein anderes Regal oder weniger Stück.',
};

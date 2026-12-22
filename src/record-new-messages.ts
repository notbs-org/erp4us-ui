// The create pages for orders, purchase orders, receipts, users and roles.
export const recordNewEn = {
  orderNew: 'New order',
  orderNewIntro:
    'Choose the customer and the articles. The order is saved as a draft and gets its number when you confirm it.',
  orderNewLines: 'Lines',
  orderNewQuantity: 'Pieces',
  orderNewQuantityHelp: 'Whole pieces from 1 to 1,000 per line.',
  orderNewDelivery: 'Delivery',
  orderNewOneLine:
    'With one line this is a normal order. From two lines on it allows partial delivery: the warehouse reserves and ships each line on its own.',
  orderNewSeveralLines:
    'This order allows partial delivery: the warehouse reserves and ships each line on its own.',
  orderNewLineLimit: 'An order holds up to 8 lines.',
  orderNewFromQuotation:
    'For your own prices, discounts or a delivery date, start with a quotation and turn it into an order.',
  orderNewSaved: 'Order saved as a draft',
  orderNewAnother: 'Another order',
  orderNewDone: 'Order confirmed:',
  purchaseNew: 'New purchase order',
  purchaseNewItem: 'Article or description',
  purchaseNewItemHint: 'Type the article no. or part of the name.',
  purchaseNewNoArticle: 'No article matches “{text}”.',
  purchaseNewNext: 'What happens next',
  purchaseNewNextText:
    'The purchase order is saved as a draft. Check it and issue it afterwards; only then is it binding.',
  purchaseNewKinds:
    'Articles go into the warehouse when they arrive. A text line, such as freight or a tool, is bought but never stocked.',
  purchaseNewCreated: 'Draft for {supplier} created.',
  receiptNewArrived: 'What arrived',
  receiptNewAbout: 'Purchase order',
  receiptNewNothing:
    'Nothing is open on this purchase order. There is nothing left to book.',
  receiptNewShelfHint:
    'Without a shelf the goods lie in the warehouse and can be put away later.',
  userNewIntro:
    'Only the e-mail address is required. The person gets a first password from you and chooses their own at the first sign-in.',
  userNewPerson: 'Person',
  userNewRolesHint:
    'The roles decide what the person may do in this company. You can change them at any time.',
  userNewAnother: 'Another person',
  userNewDone: 'Back to the users',
  roleNewIntro:
    'Give the role a name and tick what it may do. You can copy the permissions of another role.',
  roleNewBasics: 'Role',
  roleNewNameHint: 'What the people do, for example Shipping.',
  roleNewPermissions: 'Permissions',
  roleNewChosen: '{count} permissions chosen',
};

export const recordNewDe: typeof recordNewEn = {
  orderNew: 'Neuer Auftrag',
  orderNewIntro:
    'Wähle den Kunden und die Artikel. Der Auftrag wird als Entwurf gespeichert und bekommt seine Nummer, wenn du ihn bestätigst.',
  orderNewLines: 'Positionen',
  orderNewQuantity: 'Stück',
  orderNewQuantityHelp: 'Ganze Stück von 1 bis 1.000 je Position.',
  orderNewDelivery: 'Lieferung',
  orderNewOneLine:
    'Mit einer Position ist es ein normaler Auftrag. Ab zwei Positionen erlaubt er Teillieferungen: Das Lager reserviert und versendet jede Position einzeln.',
  orderNewSeveralLines:
    'Dieser Auftrag erlaubt Teillieferungen: Das Lager reserviert und versendet jede Position einzeln.',
  orderNewLineLimit: 'Ein Auftrag hat höchstens 8 Positionen.',
  orderNewFromQuotation:
    'Für eigene Preise, Rabatte oder einen Liefertermin beginnst du mit einem Angebot und wandelst es in einen Auftrag um.',
  orderNewSaved: 'Auftrag als Entwurf gespeichert',
  orderNewAnother: 'Weiterer Auftrag',
  orderNewDone: 'Auftrag bestätigt:',
  purchaseNew: 'Neue Bestellung',
  purchaseNewItem: 'Artikel oder Beschreibung',
  purchaseNewItemHint: 'Tippe die Artikelnr. oder einen Teil des Namens.',
  purchaseNewNoArticle: 'Kein Artikel passt zu „{text}“.',
  purchaseNewNext: 'So geht es weiter',
  purchaseNewNextText:
    'Die Bestellung wird als Entwurf gespeichert. Prüfe sie und löse sie danach aus; erst dann ist sie verbindlich.',
  purchaseNewKinds:
    'Artikel kommen beim Wareneingang ins Lager. Eine Textposition, etwa Fracht oder ein Werkzeug, wird gekauft, aber nie eingelagert.',
  purchaseNewCreated: 'Entwurf für {supplier} angelegt.',
  receiptNewArrived: 'Was angekommen ist',
  receiptNewAbout: 'Bestellung',
  receiptNewNothing:
    'Zu dieser Bestellung ist nichts mehr offen. Es gibt nichts zu buchen.',
  receiptNewShelfHint:
    'Ohne Regal liegt die Ware im Lager und kann später eingeräumt werden.',
  userNewIntro:
    'Pflicht ist nur die E-Mail-Adresse. Die Person bekommt von dir ein erstes Passwort und wählt beim ersten Anmelden ein eigenes.',
  userNewPerson: 'Person',
  userNewRolesHint:
    'Die Rollen legen fest, was die Person in dieser Firma darf. Du kannst sie jederzeit ändern.',
  userNewAnother: 'Weitere Person',
  userNewDone: 'Zurück zu den Benutzern',
  roleNewIntro:
    'Gib der Rolle einen Namen und hake an, was sie darf. Du kannst die Berechtigungen einer anderen Rolle übernehmen.',
  roleNewBasics: 'Rolle',
  roleNewNameHint: 'Was die Leute tun, zum Beispiel Versand.',
  roleNewPermissions: 'Berechtigungen',
  roleNewChosen: '{count} Berechtigungen gewählt',
};

export const partnerPageEn = {
  partnerNew: 'New partner',
  partnerNewTitle: 'New business partner',
  partnerNewIntro:
    'Only name, number and role are required. You can add the address and terms later.',
  partnerNewFromAssistant:
    'Filled in from the assistant’s proposal. Check it and create the partner.',
  partnerNewBasics: 'Basics',
  partnerNewNameHint: 'The company name as it appears on documents.',
  partnerNewCodeHint:
    '1–32 characters: A–Z, digits or hyphens, such as NM-SUP.',
  partnerNewRoleMissing: 'Choose at least one role: customer or supplier.',
  partnerNewAddressHint: 'For quotations, orders and invoices',
  partnerNewTermsInvalid:
    'Enter the payment period in days (0–365), a three-letter currency such as EUR and a two-letter language such as de, or leave them empty.',
  partnerNewCreate: 'Create partner',
  partnerNewCustomer: 'New customer',
  partnerNewSupplier: 'New supplier',
  partnerNewCustomerCreate: 'Create new customer',
  partnerNewSupplierCreate: 'Create new supplier',
  partnerNewNamed: 'Create “{text}”',
  partnerNewInPlace:
    'Name and number are enough. What you entered on the page stays as it is.',
  partnerNewMore: 'More details',
  partnerNewMoreHint:
    'Address and terms are needed at the latest when a quotation is issued or something is ordered.',
  partnerNewSimilarTake: 'choose it if you mean the same company.',
  partnerNewCreated: '{code} created.',
  partnerFacts: 'Partner',
  partnerTerms: 'Commercial terms',
  partnerAddresses: 'Addresses',
  partnerNoRole: 'No role',
  partnerAssignCustomer: 'Also sell to this partner',
  partnerAssignSupplier: 'Also buy from this partner',
  partnerAssignCustomerConfirm:
    'Add the customer role? Sales can then use this partner. The role cannot be removed here.',
  partnerAssignSupplierConfirm:
    'Add the supplier role? Procurement can then use this partner. The role cannot be removed here.',
  partnerAssignConfirm: 'Add role',
  partnerRoleAssigned: 'Role added and read back.',
  partnerAddressesEdit: 'Edit addresses',
  partnerAddressesAdd: 'Record addresses',
  partnerAddressesSave: 'Save addresses',
  partnerAddressesSaved: 'Addresses saved and read back.',
  partnerAddressesInvalid:
    'Enter street, postal code, city and a two-letter country code, such as DE, for both addresses.',
  partnerStreet: 'Street and number',
  partnerPostalCode: 'Postal code',
  partnerCity: 'City',
  partnerCountry: 'Country code',
  partnerDeliverySame: 'Deliver to the billing address',
  partnerDays: 'days',
  partnerRelated: 'Latest orders',
  partnerRelatedNone:
    'No order list is available for this partner with your access.',
  partnerRelatedUnavailable: 'The orders could not be loaded. Try again later.',
  partnerRelatedMore: 'More orders are in',
  partnerRelatedNoSales: 'No sales orders for this customer yet.',
  partnerRelatedNoPurchases: 'No purchase orders for this supplier yet.',
  partnerRelatedDenied:
    'This organization does not grant access to purchase orders.',
  taskPartner: 'Partner',
  taskTerms: 'Terms',
  taskAddresses: 'Addresses',
  taskRelated: 'Orders',
};

export const partnerPageDe: Record<keyof typeof partnerPageEn, string> = {
  partnerNew: 'Neuer Partner',
  partnerNewTitle: 'Neuer Geschäftspartner',
  partnerNewIntro:
    'Pflicht sind nur Name, Nummer und Rolle. Anschrift und Konditionen kannst du später ergänzen.',
  partnerNewFromAssistant:
    'Aus dem Vorschlag des Assistenten übernommen. Prüfe die Angaben und lege den Partner an.',
  partnerNewBasics: 'Grunddaten',
  partnerNewNameHint: 'Der Firmenname, wie er auf Belegen steht.',
  partnerNewCodeHint:
    '1–32 Zeichen: A–Z, Ziffern oder Bindestrich, z. B. NM-SUP.',
  partnerNewRoleMissing: 'Wähle mindestens eine Rolle: Kunde oder Lieferant.',
  partnerNewAddressHint: 'Für Angebote, Bestellungen und Rechnungen',
  partnerNewTermsInvalid:
    'Gib das Zahlungsziel in Tagen (0–365), eine Währung mit drei Buchstaben wie EUR und eine Sprache mit zwei Buchstaben wie de an oder lass die Felder leer.',
  partnerNewCreate: 'Partner anlegen',
  partnerNewCustomer: 'Neuer Kunde',
  partnerNewSupplier: 'Neuer Lieferant',
  partnerNewCustomerCreate: 'Neuen Kunden anlegen',
  partnerNewSupplierCreate: 'Neuen Lieferanten anlegen',
  partnerNewNamed: '„{text}“ neu anlegen',
  partnerNewInPlace:
    'Name und Nummer reichen. Was du auf der Seite eingegeben hast, bleibt stehen.',
  partnerNewMore: 'Weitere Angaben',
  partnerNewMoreHint:
    'Anschrift und Konditionen brauchst du spätestens, wenn du ein Angebot ausgibst oder etwas bestellt wird.',
  partnerNewSimilarTake: 'wähle ihn, wenn du dieselbe Firma meinst.',
  partnerNewCreated: '{code} angelegt.',
  partnerFacts: 'Geschäftspartner',
  partnerTerms: 'Konditionen',
  partnerAddresses: 'Anschriften',
  partnerNoRole: 'Keine Rolle',
  partnerAssignCustomer: 'Auch an diesen Partner verkaufen',
  partnerAssignSupplier: 'Auch bei diesem Partner einkaufen',
  partnerAssignCustomerConfirm:
    'Rolle Kunde ergänzen? Der Vertrieb kann den Partner dann verwenden. Die Rolle lässt sich hier nicht wieder entfernen.',
  partnerAssignSupplierConfirm:
    'Rolle Lieferant ergänzen? Der Einkauf kann den Partner dann verwenden. Die Rolle lässt sich hier nicht wieder entfernen.',
  partnerAssignConfirm: 'Rolle ergänzen',
  partnerRoleAssigned: 'Rolle ergänzt und erneut gelesen.',
  partnerAddressesEdit: 'Anschriften bearbeiten',
  partnerAddressesAdd: 'Anschriften erfassen',
  partnerAddressesSave: 'Anschriften speichern',
  partnerAddressesSaved: 'Anschriften gespeichert und erneut gelesen.',
  partnerAddressesInvalid:
    'Gib für beide Anschriften Straße, Postleitzahl, Ort und einen zweistelligen Ländercode wie DE ein.',
  partnerStreet: 'Straße und Hausnummer',
  partnerPostalCode: 'Postleitzahl',
  partnerCity: 'Ort',
  partnerCountry: 'Ländercode',
  partnerDeliverySame: 'An die Rechnungsanschrift liefern',
  partnerDays: 'Tage',
  partnerRelated: 'Letzte Aufträge',
  partnerRelatedNone:
    'Für diesen Partner ist mit deinem Zugriff keine Auftragsliste verfügbar.',
  partnerRelatedUnavailable:
    'Die Aufträge konnten nicht geladen werden. Versuche es später erneut.',
  partnerRelatedMore: 'Weitere Aufträge findest du unter',
  partnerRelatedNoSales: 'Für diesen Kunden gibt es noch keine Kundenaufträge.',
  partnerRelatedNoPurchases:
    'Für diesen Lieferanten gibt es noch keine Bestellungen.',
  partnerRelatedDenied:
    'Diese Organisation gewährt keinen Zugriff auf Bestellungen.',
  taskPartner: 'Partner',
  taskTerms: 'Konditionen',
  taskAddresses: 'Anschriften',
  taskRelated: 'Aufträge',
};

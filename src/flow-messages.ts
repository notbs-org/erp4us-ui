// Guided flows and the first setup of a company (ui: Abläufe).
export const flowEn = {
  flows: 'Guided flows',
  flowsIntro:
    'Step by step through the real screens. You can pause at any time.',
  flowsHelp: 'New here? Follow a whole flow step by step.',
  flowShow: 'Show me',
  flowSelf: 'I do it myself',
  flowSteps: '{count} steps · {minutes} min.',
  flowNone: 'With your rights there is no guided flow to show here.',
  flowStep: '{step} of {count}',
  flowNext: 'Next',
  flowDo: 'Do it',
  flowBack: 'Back',
  flowPause: 'Pause',
  flowResume: 'Continue “{flow}”',
  flowStop: 'End the flow',
  flowFinish: 'Finish',
  flowMore: 'More flows',
  flowSaves: 'It continues as soon as you have saved.',
  flowWorking: 'One moment …',
  flowAway: 'This step is not on the page you see. Go back to it, or skip it.',
  flowFailed:
    'That did not work here. Do the marked step yourself, or skip it.',
  flowSkip: 'Skip',
  flowSale: 'From quotation to invoice',
  flowSaleText: 'Write a quotation, have it accepted, deliver and invoice.',
  flowSaleCustomer: 'Who is the quotation for?',
  flowSaleCustomerText:
    'Type the first letters of the customer and choose them. A new customer is created right here.',
  flowSaleArticle: 'What do you offer?',
  flowSaleArticleText:
    'Choose the article. The price comes from the catalog; quantity, price and discount can be changed.',
  flowSaleCreate: 'Create the quotation',
  flowSaleCreateText:
    'It is a draft first. You can still change everything afterwards.',
  flowSaleIssue: 'Issue it for the customer',
  flowSaleIssueText:
    'With the date it is valid until, the quotation gets its fixed PDF. You can send it straight from here.',
  flowSaleAccept: 'The customer says yes',
  flowSaleAcceptText:
    'One step records the acceptance and creates the order. The goods are reserved automatically.',
  flowSaleShip: 'Deliver',
  flowSaleShipText:
    'Open the order and ship what is ready. The stock is booked out and the delivery note is written.',
  flowSaleInvoice: 'Send the invoice',
  flowSaleInvoiceText:
    'The invoice takes everything from the delivery. You only choose the payment term.',
  flowSaleDone: 'Done: this is the invoice',
  flowSaleDoneText:
    'Open it as a PDF, send it or record the payment. Quotation, order and delivery note stay linked to it.',
  setupTitle: 'Set up your company',
  setupDone: '{done} of {count} done',
  setupHint:
    'You can work on anything else at any time. The list stays here until everything is done or you hide it.',
  setupHide: 'Hide',
  setupNext: 'Continue',
  setupChange: 'Change',
  setupOpen: 'Open',
  setupCompany: 'Company details and logo',
  setupCompanyText: 'They appear on quotations, delivery notes and invoices.',
  setupUsers: 'Invite colleagues',
  setupUsersText: 'Everyone gets their own sign-in and only the rights needed.',
  setupData: 'Import articles and customers',
  setupDataText: 'From your spreadsheet as a CSV file, or one by one.',
  setupWarehouse: 'Create the warehouse',
  setupWarehouseText: 'One warehouse is enough to start; add shelves later.',
  setupMail: 'Connect e-mail',
  setupMailText: 'Send quotations and invoices straight from the record.',
  setupQuotation: 'Write the first quotation',
  setupQuotationText: 'We go through it together.',
};

export const flowDe: Record<keyof typeof flowEn, string> = {
  flows: 'Abläufe',
  flowsIntro:
    'Schritt für Schritt durch die echten Masken. Anhalten geht jederzeit.',
  flowsHelp: 'Neu hier? Geh einen ganzen Ablauf Schritt für Schritt durch.',
  flowShow: 'Zeig es mir',
  flowSelf: 'Ich mache es selbst',
  flowSteps: '{count} Schritte · {minutes} Min.',
  flowNone: 'Mit deinen Rechten gibt es hier keinen Ablauf zu zeigen.',
  flowStep: '{step} von {count}',
  flowNext: 'Weiter',
  flowDo: 'Ausführen',
  flowBack: 'Zurück',
  flowPause: 'Pause',
  flowResume: '„{flow}“ fortsetzen',
  flowStop: 'Ablauf beenden',
  flowFinish: 'Fertig',
  flowMore: 'Weitere Abläufe',
  flowSaves: 'Es geht weiter, sobald du gespeichert hast.',
  flowWorking: 'Einen Moment …',
  flowAway:
    'Dieser Schritt ist auf der angezeigten Seite nicht zu sehen. Geh dorthin zurück oder überspring ihn.',
  flowFailed:
    'Das hat hier nicht geklappt. Mach den markierten Schritt selbst oder überspring ihn.',
  flowSkip: 'Überspringen',
  flowSale: 'Vom Angebot bis zur Rechnung',
  flowSaleText: 'Angebot schreiben, annehmen lassen, liefern und abrechnen.',
  flowSaleCustomer: 'Für wen ist das Angebot?',
  flowSaleCustomerText:
    'Tippe die ersten Buchstaben des Kunden ein und wähle ihn aus. Ist er neu, legst du ihn gleich hier an.',
  flowSaleArticle: 'Was bietest du an?',
  flowSaleArticleText:
    'Wähle den Artikel. Der Preis kommt aus dem Katalog; Menge, Preis und Rabatt kannst du ändern.',
  flowSaleCreate: 'Angebot anlegen',
  flowSaleCreateText:
    'Es ist zuerst ein Entwurf. Du kannst danach noch alles ändern.',
  flowSaleIssue: 'Für den Kunden ausgeben',
  flowSaleIssueText:
    'Mit dem Gültigkeitsdatum bekommt das Angebot sein festes PDF. Du kannst es gleich von hier verschicken.',
  flowSaleAccept: 'Der Kunde sagt ja',
  flowSaleAcceptText:
    'Ein Schritt hält die Annahme fest und legt den Auftrag an. Die Ware wird automatisch reserviert.',
  flowSaleShip: 'Liefern',
  flowSaleShipText:
    'Öffne den Auftrag und versende, was bereitliegt. Der Bestand wird ausgebucht und der Lieferschein geschrieben.',
  flowSaleInvoice: 'Rechnung stellen',
  flowSaleInvoiceText:
    'Die Rechnung übernimmt alles aus der Lieferung. Du wählst nur das Zahlungsziel.',
  flowSaleDone: 'Fertig: Das ist die Rechnung',
  flowSaleDoneText:
    'Öffne sie als PDF, verschicke sie oder erfasse die Zahlung. Angebot, Auftrag und Lieferschein bleiben mit ihr verknüpft.',
  setupTitle: 'Deine Firma einrichten',
  setupDone: '{done} von {count} erledigt',
  setupHint:
    'Du kannst jederzeit anders weiterarbeiten. Die Liste bleibt hier, bis alles erledigt ist oder du sie ausblendest.',
  setupHide: 'Ausblenden',
  setupNext: 'Weiter',
  setupChange: 'Ändern',
  setupOpen: 'Öffnen',
  setupCompany: 'Firmendaten und Logo',
  setupCompanyText: 'Sie stehen auf Angeboten, Lieferscheinen und Rechnungen.',
  setupUsers: 'Mitarbeiter einladen',
  setupUsersText:
    'Jeder bekommt seinen eigenen Zugang und nur die Rechte, die er braucht.',
  setupData: 'Artikel und Kunden einlesen',
  setupDataText: 'Aus deiner Tabelle als CSV-Datei oder einzeln.',
  setupWarehouse: 'Lager anlegen',
  setupWarehouseText:
    'Ein Lager genügt für den Anfang, Lagerplätze kommen später dazu.',
  setupMail: 'E-Mail verbinden',
  setupMailText: 'Verschicke Angebote und Rechnungen direkt aus dem Beleg.',
  setupQuotation: 'Erstes Angebot schreiben',
  setupQuotationText: 'Wir gehen es zusammen durch.',
};

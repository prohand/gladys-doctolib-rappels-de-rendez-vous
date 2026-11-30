// -----------------------------------------------------------------------------
// Texts the code shows to users, in the four languages of the Gladys UI.
//
// Each entry is a function returning a multi-language object
// `{ en, fr, de, es }`, the format the SDK accepts for action messages and
// connection statuses. `pick()` selects one language for the texts stored in
// Gladys (calendar description, event names).
// -----------------------------------------------------------------------------

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** One text of a multi-language object, English when the language is missing. */
export function pick(texts, language) {
  const short = String(language ?? '')
    .toLowerCase()
    .slice(0, 2);
  return texts[short] ?? texts.en;
}

export const TEXTS = {
  calendarDescription: () => ({
    en: 'Medical appointments synced from Doctolib.',
    fr: 'Rendez-vous médicaux synchronisés depuis Doctolib.',
    de: 'Aus Doctolib synchronisierte Arzttermine.',
    es: 'Citas médicas sincronizadas desde Doctolib.',
  }),
  defaultEventName: () => ({
    en: 'Doctolib appointment',
    fr: 'Rendez-vous Doctolib',
    de: 'Doctolib-Termin',
    es: 'Cita de Doctolib',
  }),

  // --- Errors (one per SyncError code) --------------------------------------
  missing_url: () => ({
    en: 'No calendar link: paste the Doctolib calendar export link in "My calendars".',
    fr: "Aucun lien d'agenda : collez le lien d'export de l'agenda Doctolib dans « Mes calendriers ».",
    de: 'Kein Kalenderlink: Fügen Sie den Doctolib-Kalenderexport-Link unter „Meine Kalender“ ein.',
    es: 'Sin enlace de calendario: pegue el enlace de exportación de Doctolib en «Mis calendarios».',
  }),
  invalid_url: () => ({
    en: 'The calendar link is not a valid https:// or webcal:// address.',
    fr: "Le lien d'agenda n'est pas une adresse https:// ou webcal:// valide.",
    de: 'Der Kalenderlink ist keine gültige https://- oder webcal://-Adresse.',
    es: 'El enlace del calendario no es una dirección https:// o webcal:// válida.',
  }),
  http_error: ({ status }) => ({
    en: `The calendar link answered HTTP ${status}: check that it is still valid.`,
    fr: `Le lien d'agenda a répondu HTTP ${status} : vérifiez qu'il est toujours valide.`,
    de: `Der Kalenderlink antwortete mit HTTP ${status}: Prüfen Sie, ob er noch gültig ist.`,
    es: `El enlace del calendario respondió HTTP ${status}: compruebe que sigue siendo válido.`,
  }),
  network_error: ({ code }) => ({
    en: `Doctolib could not be reached (${code}).`,
    fr: `Doctolib est injoignable (${code}).`,
    de: `Doctolib ist nicht erreichbar (${code}).`,
    es: `No se pudo contactar con Doctolib (${code}).`,
  }),
  timeout: () => ({
    en: 'Doctolib did not answer in time.',
    fr: "Doctolib n'a pas répondu à temps.",
    de: 'Doctolib hat nicht rechtzeitig geantwortet.',
    es: 'Doctolib no respondió a tiempo.',
  }),
  too_large: () => ({
    en: 'The calendar file is too large.',
    fr: "Le fichier d'agenda est trop volumineux.",
    de: 'Die Kalenderdatei ist zu groß.',
    es: 'El archivo del calendario es demasiado grande.',
  }),
  not_ical: () => ({
    en: 'The link does not return a calendar (.ics) file: copy the calendar export link again.',
    fr: "Le lien ne renvoie pas un fichier d'agenda (.ics) : copiez à nouveau le lien d'export.",
    de: 'Der Link liefert keine Kalenderdatei (.ics): Kopieren Sie den Exportlink erneut.',
    es: 'El enlace no devuelve un archivo de calendario (.ics): copie de nuevo el enlace de exportación.',
  }),
  gladys_error: ({ status }) => ({
    en: `Gladys refused the calendar (HTTP ${status}).`,
    fr: `Gladys a refusé le calendrier (HTTP ${status}).`,
    de: `Gladys hat den Kalender abgelehnt (HTTP ${status}).`,
    es: `Gladys rechazó el calendario (HTTP ${status}).`,
  }),
  unknown_error: () => ({
    en: 'Unexpected error, see the integration logs.',
    fr: "Erreur inattendue, consultez les logs de l'intégration.",
    de: 'Unerwarteter Fehler, siehe Integrationsprotokolle.',
    es: 'Error inesperado, consulte los registros de la integración.',
  }),

  // --- Connection status and the "Sync now" action ---------------------------
  syncFailed: ({ failed, total, reason }) => ({
    en: `${failed} of ${total} Doctolib calendar(s) could not be synced: ${reason.en}`,
    fr: `${failed} agenda(s) Doctolib sur ${total} n'ont pas pu être synchronisés : ${reason.fr}`,
    de: `${failed} von ${total} Doctolib-Kalender(n) konnten nicht synchronisiert werden: ${reason.de}`,
    es: `${failed} de ${total} calendario(s) de Doctolib no se pudieron sincronizar: ${reason.es}`,
  }),
  noAccount: () => ({
    en: 'No user has enabled the integration yet: each user enables it in "My calendars" with their own Doctolib link.',
    fr: "Aucun utilisateur n'a encore activé l'intégration : chacun l'active dans « Mes calendriers » avec son lien Doctolib.",
    de: 'Noch kein Benutzer hat die Integration aktiviert: Jeder aktiviert sie unter „Meine Kalender“ mit seinem Doctolib-Link.',
    es: 'Ningún usuario ha activado aún la integración: cada uno la activa en «Mis calendarios» con su enlace de Doctolib.',
  }),
  syncDone: ({ synced, upcoming }) => ({
    en: `${synced} calendar(s) synced, ${upcoming} upcoming appointment(s).`,
    fr: `${synced} agenda(s) synchronisé(s), ${upcoming} rendez-vous à venir.`,
    de: `${synced} Kalender synchronisiert, ${upcoming} anstehende Termin(e).`,
    es: `${synced} calendario(s) sincronizado(s), ${upcoming} cita(s) próxima(s).`,
  }),
  syncPartial: ({ synced, failed, upcoming, reason }) => ({
    en: `${synced} calendar(s) synced, ${upcoming} upcoming appointment(s); ${failed} failed: ${reason.en}`,
    fr: `${synced} agenda(s) synchronisé(s), ${upcoming} rendez-vous à venir ; ${failed} en échec : ${reason.fr}`,
    de: `${synced} Kalender synchronisiert, ${upcoming} anstehende Termin(e); ${failed} fehlgeschlagen: ${reason.de}`,
    es: `${synced} calendario(s) sincronizado(s), ${upcoming} cita(s) próxima(s); ${failed} con error: ${reason.es}`,
  }),
  syncSkipped: () => ({
    en: 'Sync is turned off for this calendar in Gladys.',
    fr: 'La synchronisation de cet agenda est désactivée dans Gladys.',
    de: 'Die Synchronisierung dieses Kalenders ist in Gladys deaktiviert.',
    es: 'La sincronización de este calendario está desactivada en Gladys.',
  }),
};

/**
 * An error of a calendar sync, with a code from TEXTS and its parameters. Its
 * message (English, for the logs) never contains the calendar link: the link
 * carries the user's private token.
 */
export class SyncError extends Error {
  constructor(code, params = {}) {
    super(TEXTS[code](params).en);
    this.name = 'SyncError';
    this.code = code;
    this.params = params;
  }

  /** The multi-language message. */
  localized() {
    return TEXTS[this.code](this.params);
  }
}

/** The multi-language message of any error, without leaking its details. */
export function localizeError(err) {
  if (err instanceof SyncError) return err.localized();
  if (err && typeof err.status === 'number') return TEXTS.gladys_error({ status: err.status });
  return TEXTS.unknown_error();
}

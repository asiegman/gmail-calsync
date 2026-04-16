/**
 * Personal → Work Calendar Sync
 *
 * Copies personal calendar events as opaque "Busy" blocks on your work
 * calendar. No titles, descriptions, attendees, or locations are copied.
 *
 * Handles creates, updates (time changes), and deletions automatically.
 * Runs every 1 minute via a time-driven trigger.
 */

// ── Configuration ──────────────────────────────────────────────────────────────

const CONFIG = {
  // Your personal Gmail address (the calendar to read from).
  personalCalendarId: 'you@gmail.com',

  // Your work calendar. 'primary' means the default calendar of the account
  // running this script.
  workCalendarId: 'primary',

  // How many days ahead to sync.
  syncDaysAhead: 30,

  // What the busy blocks are titled on your work calendar.
  eventTitle: 'Busy (Personal)',

  // Internal tag used to identify events this script created.
  // Change this only if you run multiple sync scripts.
  syncTag: 'personalCalSync',
};

// ── Setup / Teardown ───────────────────────────────────────────────────────────

/**
 * Run once to create the every-1-minute trigger, then do an initial sync.
 */
function setup() {
  // Remove any existing sync triggers first.
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sync')
    .forEach(t => ScriptApp.deleteTrigger(t));

  ScriptApp.newTrigger('sync')
    .timeBased()
    .everyMinutes(1)
    .create();

  Logger.log('Trigger created — sync will run every ~1 minute.');
  sync();
}

/**
 * Removes the trigger and deletes all synced busy blocks from your work
 * calendar. Safe to re-run setup() afterwards.
 */
function teardown() {
  // Remove triggers.
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sync')
    .forEach(t => ScriptApp.deleteTrigger(t));

  // Delete all synced events (look further back and ahead to catch everything).
  const now = new Date();
  const past = new Date(now.getTime() - 90 * 86400000);
  const future = new Date(now.getTime() + 90 * 86400000);
  const synced = fetchSyncedEvents(past, future);

  for (const event of synced) {
    Calendar.Events.remove(CONFIG.workCalendarId, event.id);
  }

  Logger.log(`Teardown complete. Removed trigger and ${synced.length} synced events.`);
}

// ── Main sync logic ────────────────────────────────────────────────────────────

function sync() {
  const now = new Date();
  const until = new Date(now.getTime() + CONFIG.syncDaysAhead * 86400000);

  const personalEvents = fetchPersonalEvents(now, until);
  const syncedEvents = fetchSyncedEvents(now, until);

  // Index personal events by ID.
  const personalById = new Map(personalEvents.map(e => [e.id, e]));

  // Index synced work events by the personal source event ID they track.
  const syncedBySourceId = new Map();
  for (const e of syncedEvents) {
    const sourceId = e.extendedProperties?.private?.sourceEventId;
    if (sourceId) syncedBySourceId.set(sourceId, e);
  }

  // Create busy blocks for new personal events.
  for (const [id, pe] of personalById) {
    if (!syncedBySourceId.has(id)) {
      createBusyBlock(pe);
    }
  }

  // Update busy blocks whose times have changed.
  for (const [sourceId, se] of syncedBySourceId) {
    const pe = personalById.get(sourceId);
    if (pe && timesChanged(pe, se)) {
      updateBusyBlock(se, pe);
    }
  }

  // Delete busy blocks whose personal events no longer exist.
  for (const [sourceId, se] of syncedBySourceId) {
    if (!personalById.has(sourceId)) {
      Calendar.Events.remove(CONFIG.workCalendarId, se.id);
    }
  }
}

// ── Calendar API helpers ───────────────────────────────────────────────────────

function fetchPersonalEvents(timeMin, timeMax) {
  const events = [];
  let pageToken;

  do {
    const response = Calendar.Events.list(CONFIG.personalCalendarId, {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 250,
      pageToken: pageToken,
    });

    for (const event of (response.items || [])) {
      if (event.status === 'cancelled') continue;
      if (event.transparency === 'transparent') continue;
      if (isDeclined(event)) continue;
      events.push(event);
    }

    pageToken = response.nextPageToken;
  } while (pageToken);

  return events;
}

function fetchSyncedEvents(timeMin, timeMax) {
  const events = [];
  let pageToken;

  do {
    const response = Calendar.Events.list(CONFIG.workCalendarId, {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      privateExtendedProperty: `syncTag=${CONFIG.syncTag}`,
      maxResults: 250,
      pageToken: pageToken,
    });

    for (const event of (response.items || [])) {
      if (event.status !== 'cancelled') events.push(event);
    }

    pageToken = response.nextPageToken;
  } while (pageToken);

  return events;
}

function createBusyBlock(personalEvent) {
  Calendar.Events.insert({
    summary: CONFIG.eventTitle,
    start: personalEvent.start,
    end: personalEvent.end,
    transparency: 'opaque',
    visibility: 'private',
    extendedProperties: {
      private: {
        syncTag: CONFIG.syncTag,
        sourceEventId: personalEvent.id,
      },
    },
  }, CONFIG.workCalendarId);
}

function updateBusyBlock(syncedEvent, personalEvent) {
  syncedEvent.start = personalEvent.start;
  syncedEvent.end = personalEvent.end;
  Calendar.Events.update(syncedEvent, CONFIG.workCalendarId, syncedEvent.id);
}

// ── Utilities ──────────────────────────────────────────────────────────────────

function timesChanged(personalEvent, syncedEvent) {
  return timeValue(personalEvent.start) !== timeValue(syncedEvent.start)
      || timeValue(personalEvent.end)   !== timeValue(syncedEvent.end);
}

/** Extracts the comparable time string from a Calendar event time object. */
function timeValue(eventTime) {
  // Timed events use `dateTime`, all-day events use `date`.
  return eventTime.dateTime || eventTime.date;
}

function isDeclined(event) {
  if (!event.attendees) return false;
  const self = event.attendees.find(a => a.self);
  return self?.responseStatus === 'declined';
}

# Personal → Work Calendar Sync: Setup Guide

## Prerequisites

- A personal Google Calendar (Gmail)
- A work Google Calendar (Google Workspace)

## Step 1: Share your personal calendar with your work account

1. Open [Google Calendar](https://calendar.google.com) **in your personal account**
2. Hover over your personal calendar in the left sidebar → click ⋮ → **Settings and sharing**
3. Under **Share with specific people**, click **+ Add people and groups**
4. Enter your **work email address**
5. Set permission to **See all event details**
6. Click **Send**
7. Accept the sharing invitation from your **work account**

> Why "See all event details"? The script needs to read event times and status
> (e.g., declined, free/busy). It never copies any details — only time ranges.
> "See only free/busy" would work conceptually but the Calendar API's freebusy
> endpoint doesn't return event IDs, which we need for change tracking.

## Step 2: Create the Apps Script project

1. Go to [script.google.com](https://script.google.com) **while logged into your work account**
2. Click **New project**
3. Name it something like "Personal Calendar Sync"
4. Delete the placeholder code in `Code.gs`
5. Paste the entire contents of `sync.gs` into the editor

## Step 3: Enable the Advanced Calendar Service

The script uses the Google Calendar API directly (not just `CalendarApp`), so you
need to enable it:

1. In the Apps Script editor, click **Services** (+ icon) in the left sidebar
2. Find **Google Calendar API** in the list
3. Click **Add**

This makes the `Calendar` object available to the script.

## Step 4: Configure

Edit the `CONFIG` block at the top of the script:

```javascript
const CONFIG = {
  personalCalendarId: 'you@gmail.com',    // ← your personal Gmail
  workCalendarId: 'primary',              // ← usually 'primary' is correct
  syncDaysAhead: 30,
  eventTitle: 'Busy (Personal)',
  syncTag: 'personalCalSync',
};
```

- `personalCalendarId`: Your personal Gmail address (the calendar you shared)
- `workCalendarId`: Usually `'primary'` (your default work calendar). If you want
  a different calendar, use its calendar ID from Calendar settings.
- `eventTitle`: What the blocked time shows as. "Busy (Personal)" is a good default.
  Coworkers will see this title when they look at your calendar.

## Step 5: Run setup

1. Select `setup` from the function dropdown at the top of the editor
2. Click **Run**
3. On first run, Google will ask you to authorize. Click through:
   - **Review permissions** → choose your work account
   - You may see "Google hasn't verified this app" — click **Advanced** → **Go to ... (unsafe)**
   - Grant the requested permissions (Calendar read/write, script triggers)
4. The script will do an initial sync and create a trigger that runs every ~1 minute

## Step 6: Verify

1. Open [Google Calendar](https://calendar.google.com) in your work account
2. You should see "Busy (Personal)" blocks corresponding to your personal events
3. Try moving a personal event — within ~1 minute, the work calendar block should move too

## Stopping the sync

Run the `teardown` function from the Apps Script editor. This removes the trigger
and deletes all synced busy blocks from your work calendar.

## How it works

Each minute, the script:

1. Reads your personal calendar events for the next 30 days
2. Reads synced busy blocks it previously created on your work calendar
   (identified by a hidden `syncTag` property)
3. Reconciles:
   - New personal events → creates a busy block
   - Changed times → updates the busy block
   - Deleted personal events → removes the busy block

**What gets synced:** Only the start/end time. The busy block is set to:
- `opaque` (shows as "busy" in scheduling tools)
- `private` visibility (only you see the title; others see "Busy")

**What does NOT get synced:** Event title, description, location, attendees,
attachments, reminders, or any other details.

**Smart filtering:** The script skips:
- Events you've declined
- Events marked as "available" / transparent (free time)
- Cancelled events

## Quotas and limits

- Apps Script triggers fire approximately every 60–90 seconds (not exact)
- Execution time limit: 6 minutes per run (more than enough)
- Calendar API quota: ~10,000 calls/day (Workspace) or ~5,000/day (consumer)
- A typical run with <50 events uses ~4 API calls total

# Gmail CalSync

Sync your personal Google Calendar to your work calendar as opaque "Busy" blocks. Coworkers see that you're busy — nothing else.

## What it does

- Copies **only start/end times** from personal events to your work calendar
- No titles, descriptions, attendees, or locations are ever shared
- Automatically handles creates, updates, and deletes every ~1 minute
- Skips declined events, free/available time, and cancelled events
- Busy blocks show as `private` — others see "Busy", only you see the label

## How it works

A Google Apps Script runs on a 1-minute trigger in your work account. It reads your shared personal calendar, then creates/updates/removes "Busy (Personal)" blocks on your work calendar. Events are tracked via hidden extended properties so the script knows what it created.

## Quick start

See **[SETUP.md](SETUP.md)** for the full step-by-step guide. The short version:

1. Share your personal calendar with your work account
2. Create a new Apps Script project at [script.google.com](https://script.google.com)
3. Paste `sync.gs` and enable the Google Calendar API service
4. Edit the `CONFIG` block with your personal email
5. Run `setup()` and authorize

That's it. Your work calendar will start showing busy blocks within a minute.

## Requirements

- A personal Google account (Gmail)
- A work Google account (Google Workspace)
- No external dependencies, packages, or API keys needed

## License

[CC BY-NC 4.0](LICENSE) — free to use, modify, and share for any non-commercial purpose.

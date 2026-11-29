# Privacy Policy: Notchboard: New Tab Dashboard, Tab Manager & Focus Timer

_Last updated: November 29, 2026_

Notchboard replaces Chrome's new tab page with a personal dashboard. This policy explains what data it uses and what it does with it.

## Summary

**Notchboard does not collect, transmit, sell or share any data.** Everything it reads stays inside your browser. It contains no analytics, ads or tracking, and never contacts a server owned by the developer. The only network requests are two optional features you turn on yourself (see "Optional network features" below).

## Data the extension reads, and why

| Data | Chrome permission | How it is used |
|---|---|---|
| Browsing history (last 30 days) | `history` | Shows your most used sites, today's page count and a 7-day activity heatmap, and powers search across history. |
| Most visited sites | `topSites` | Suggests tools for your dock on first run. |
| Open tabs (titles and URLs) | `tabs` | Lists open tabs, detects duplicates, and switches to a tool that is already open instead of opening a new copy. |
| Recently closed tabs | `sessions` | Lists recently closed tabs so you can restore them. |
| Tab groups | `tabGroups` | Groups your tabs by type when you click Group, and shows groups in the Tabs card. |
| Idle state | `idle` | Pauses the screen time count while you're away from the computer. |
| Which site is in front | `tabs` | Screen time: counts how long each site is the active tab. Focus blocking: shows a "Focus time" page instead of a site on your block list while a focus block runs. |
| Site icons | `favicon` | Displays site icons from Chrome's local icon cache. |
| Your Google account email | `identity`, `identity.email` | Shows which Google account Chrome is signed in with, under the date, with a copy button. Chrome provides it locally; it is not sent anywhere. You can hide it in Customize. |
| Search text | `search` | Sends searches you type to **your own default search engine**, exactly as the address bar would. If you pick a different engine in Customize (for example DuckDuckGo), the search opens on that site instead. |

All of this is processed locally on your device, at the moment the new tab page is open.

## Data the extension stores

Using `chrome.storage.local`, on your device only:

- your dock tools and their order,
- to-do items, scratchpad notes and saved workspaces (lists of tab URLs you chose to save),
- your display name, if you set one,
- focus timer state and minutes focused per day,
- dates you count down to, your "Later" reading list, and screen time per site per day (kept for 14 days; clear it any time in Customize → Tools).

This data never leaves your browser. Removing the extension deletes it.

Using `chrome.storage.sync`: your Customize settings (theme, colours, layout, card names, clock style, world-clock cities, quick-link buttons, focus presets and search engine choice). If Chrome Sync is turned on, Chrome copies these through your Google account to your other computers, the same way it syncs your bookmarks. The developer never receives them. With Chrome Sync off, they stay on this device.

In the page's local storage, on this device only: a wallpaper image if you upload one, light/dark mode, display size and effects level.

## Optional network features

Both are off until you turn them on in Customize:

- **Weather:** when you set a city, its name is sent to the Open-Meteo geocoding service once, and its coordinates are then sent to Open-Meteo (open-meteo.com) about every 30 minutes to get the temperature. Nothing else is sent.
- **Daily photo background:** loads one photo per day from picsum.photos. Like any image on the web, the request reveals your IP address to that server.

## Notifications and alarms

The `alarms` and `notifications` permissions are used only to end a focus timer you started and show a "Focus block complete" notification.

## Third parties

None. The extension does not include third-party code, fonts loaded from the internet, or remote scripts.

## Changes

If this policy changes, the updated version will be published at this address with a new date.

## Contact

Questions about this policy can be raised as an issue on the project's GitHub repository: https://github.com/Abh1shxkk/notchboard/issues

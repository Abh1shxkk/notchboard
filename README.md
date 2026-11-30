<p align="center">
  <img src="store/logo-300.png" width="96" height="96" alt="Notchboard logo">
</p>

<h1 align="center">Notchboard</h1>
<h3 align="center">New Tab Dashboard, Tab Manager &amp; Focus Timer</h3>

<p align="center">
  A one-screen bento dashboard for your new tab: your tools, open tabs, focus timer and to-dos, built from your own browsing.<br>
  Local data only. No accounts, no tracking. Fully customizable.
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-ff5b1f">
  <img alt="Chrome and Edge" src="https://img.shields.io/badge/Chrome%20%7C%20Edge-supported-151513">
  <img alt="Edge Add-ons: in review" src="https://img.shields.io/badge/Edge%20Add--ons-in%20review-8cc0a4">
  <img alt="Privacy: local only" src="https://img.shields.io/badge/data-local%20only-f4c84f">
  <img alt="Themes: 8 + custom" src="https://img.shields.io/badge/themes-8%20%2B%20custom-7c4dff">
</p>

![Notchboard, light theme](store/screenshot-light.png)

## Screenshots

| Dark theme | Themes, analog clock, screen time | Customize |
|---|---|---|
| ![Dark theme](store/screenshot-dark.png) | ![Ocean palette in dark mode with the analog clock and the screen time view](store/feature-themes.png) | ![Customize panel with colour palettes and backgrounds](store/feature-customize.png) |

| Daily brief | Command palette | Tools: tab sleep, focus blocking, backup |
|---|---|---|
| ![Daily brief notch asking to close a duplicate tab](store/feature-brief.png) | ![Command palette searching tools, tabs and history](store/feature-palette.png) | ![Tools tab with tab sleep, focus blocking, screen time and backup](store/feature-tools.png) |

| Focus blocking |
|---|
| ![“Focus time” page shown instead of a blocked site during a focus block](store/feature-focus-block.png) |

<sub>Screenshots use generic demo data.</sub>

## Demo videos

| Video | Format | |
|---|---|---|
| [Instagram Reel](store/notchboard-reel-instagram.mp4) | 1080×1920 · 48 s · with music | Reels, Stories, Shorts |
| [Product promo](store/notchboard-promo.mp4) | 1920×1080 · 48 s | YouTube, LinkedIn, X |

The soundtrack ([notchboard-soundtrack.wav](store/notchboard-soundtrack.wav)) is original and synthesised for this project, so it is free to reuse.

## Features

- **Floating dock** of your tools with macOS-style magnification. A dot under an icon means the tool is already open; clicking it switches to that tab instead of opening a duplicate.
- **Daily brief** (the notch at the top): one question at a time, such as closing duplicate tabs, closing tabs untouched for two days, saving a crowded window, or starting a focus block.
- **Search** across your tools, open tabs, 30 days of history and actions. `Ctrl+K` opens a command palette; type `todo: …` to add a task.
- **Focus timer** that keeps running after the tab closes and notifies you when it ends. While it runs, **distracting sites are blocked** (your list) and show a "Focus time" page instead. There's a **stopwatch** with laps too.
- **Time** card with a day-progress bar and three world clocks. Four clock styles: digital, analog, flip and words.
- **Tabs** card with duplicate detection, recently closed tabs, and a **Later** reading list (save a tab and close it). **Group** tabs by type (Work, Dev, AI…) into Chrome tab groups, and close a whole group in one click.
- **Tab sleep:** tabs you haven't opened for a while go to sleep to free memory (off by default; never-sleep list). One click on the moon icon puts idle tabs to sleep now.
- **Screen time:** how long you spent on each site today, in the Today card (stays on your computer).
- **To-do** with due dates, repeating tasks and priorities: type `call mom tomorrow !` or `gym every day`. A **Today** filter, and a **Dates** view that counts down to exams, trips and deadlines (the Daily brief reminds you the day before).
- **Scratchpad** with several pages, bold, lists, checklists and pinned pages.
- **Most used** sites over 30 days, a **7-day activity heatmap**, **Today** stats and **Workspaces** (save a window of tabs and reopen it later).
- **Weather** in the Time card for a city you choose, a **daily quote** under the greeting, and a **daily photo** background option.
- **Backup:** export everything to one file and import it on another PC. A short **tour** on first run (replay it from `Ctrl+K`).
- Cards expand into a larger view and minimize into the dock with a genie effect. On fast computers it is the full curved genie (prepared while the card is open); on slower ones a lighter version runs automatically.
- **Customize** (the sliders button in the top bar, or `Ctrl+K` → Customize):
  - **Theme:** light, dark or auto; 8 colour palettes or any custom colour; background (drifting glow, still, mesh gradient, plain, or your own wallpaper with a dim slider); frosted or solid cards; corner roundness; spacing.
  - **Layout:** three board layouts, drag cards onto each other to swap them (a bigger slot makes a card bigger), hide cards you don't use (their space goes to a neighbour), and rename any card.
  - **Clock:** style, 12/24-hour, seconds on or off, and which three cities the world clocks show.
  - **Content:** your name, the quick-link buttons, the focus timer presets, and which search engine the search bar uses.
  - Settings sync through your Chrome profile, so the same setup follows you to other PCs. Display size, effects and the wallpaper image stay per device.
- **Fits any screen.** On a laptop or a smaller window the whole board scales down to keep the same one-screen layout instead of squeezing the cards. Large monitors stay at 100%. The **Tt** button in the top bar (or `Ctrl+Alt` `+` / `-` / `0`) sets a fixed size, saved per device.
- **Smooth on slower laptops.** On first run the page checks how smoothly it draws; if the frosted-glass effects drop frames it switches to lighter effects (static background, softer blur). Change it under **Tt → Effects** (Auto / Full / Smooth).

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the repository folder.
4. Open a new tab and choose **Keep it** when Chrome asks.

To hide Chrome's own footer bar under the page, open **Customize Chrome** and turn off **Show footer on New tab page**.

## Permissions

| Permission | Used for |
|---|---|
| `topSites`, `history` | Building your tool list, Most used, Today stats and the heatmap |
| `tabs`, `sessions` | Open tabs, switching to an open tool, recently closed, workspaces |
| `storage` | Your tools, to-dos, notes, workspaces and settings |
| `alarms`, `notifications` | Ending focus blocks with a notification |
| `favicon` | Site icons |
| `search` | Sending searches to your default search engine |
| `identity`, `identity.email` | Showing which Google account Chrome is signed in with (with a copy button) |
| `tabGroups` | The Group button: grouping tabs by type into Chrome tab groups |
| `idle` | Pausing screen time while you're away from the computer |

Network: none by default. If you set a city, the weather comes from [Open-Meteo](https://open-meteo.com) (only the city's coordinates are sent). The Daily photo background loads one image a day from [picsum.photos](https://picsum.photos).

## Files

- `manifest.json`: extension settings (Manifest V3)
- `newtab.html`, `styles.css`, `app.js`: the new tab page
- `prefs.js`: settings (theme, layout, clock, content), applied before the page draws and synced via Chrome
- `fit.js`: scales the page to fit the screen it is opened on, and picks lighter effects on slow devices
- `customize.js`: the Customize panel and Arrange mode
- `extras.js`: weather, daily quote and the first-run tour
- `background.js`: ends focus blocks, blocks distracting sites during focus, tab sleep and screen time
- `blocked.html`, `blocked.js`: the "Focus time" page shown instead of a blocked site
- `icon*.png`, `icon.svg`: icons

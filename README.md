<p align="center">
  <img src="public/icons/icon-128.png" alt="TabGroup++ icon" width="96" />
</p>

<h1 align="center">TabGroup++</h1>

<p align="center">
  <img src="public/icons/logo.svg" alt="TabGroup++ logo" width="220" />
</p>

<p align="center">
  Manage native Chrome tab groups with a dedicated dashboard, saved snapshots, drag-and-drop tab management, and one-click restore.
</p>

<p align="center">
  <img src="docs/screenshots/dashboard-dark-grid.png" alt="TabGroup++ dashboard in dark grid view" />
</p>

It does not replace Chrome tab groups with a separate abstraction. The extension is built around Chrome's native `tabGroups` and `tabs` APIs, and adds:

- a dashboard to browse groups
- saved snapshots for closed groups
- rename/color controls from the extension UI
- drag-and-drop tab movement and tab reorder
- a popup for quick actions

## Screenshots

### Popup

<p>
  <img src="docs/screenshots/popup.png" alt="TabGroup++ popup with quick actions" width="420" />
</p>

### Dashboard

<p>
  <img src="docs/screenshots/dashboard-light-grid.png" alt="TabGroup++ dashboard in light grid view" />
</p>

<p>
  <img src="docs/screenshots/dashboard-dark-list.png" alt="TabGroup++ dashboard in dark list view" />
</p>

## At a glance

| View | Purpose |
| --- | --- |
| <img src="public/icons/icon-32.png" alt="TabGroup++ icon" width="18" /> Popup | Quick actions for opening the dashboard, saving current tabs, and grouping highlighted tabs |
| <img src="public/icons/icon-32.png" alt="TabGroup++ icon" width="18" /> Sidebar | Browse current session and saved/live groups |
| <img src="public/icons/icon-32.png" alt="TabGroup++ icon" width="18" /> Detail panel | Inspect tabs, rename groups, recolor groups, move tabs, reorder tabs, and close/delete groups |

## What the extension does

TabGroup++ keeps two views of the same concept:

- **Chrome native tab groups**
  These are the real groups in the Chrome tab strip.
- **Extension saved groups**
  These are the extension records stored in `chrome.storage.local`.

When a group is live in Chrome, Chrome is treated as the source of truth for:

- group title
- group color
- tab membership
- tab order

When a group is closed from the extension, the live Chrome group is closed but the extension keeps a saved snapshot so the group can be reopened later.

## Main functionality

### 1. Native Chrome tab group sync

On startup, install, and browser change events, the extension syncs native Chrome tab groups into extension storage.

Current sync behavior:

- existing native Chrome groups are imported into the extension
- native title/color/tab order are refreshed into saved records
- missing live group references are repaired by reconnecting or recreating native groups
- groups explicitly closed from the extension stay saved-only until reopened

### 2. Popup quick actions

The popup provides three actions:

- **Open Dashboard**
  Opens the dashboard tab, or focuses it if already open.
- **Save Current Tabs**
  Saves ungrouped tabs into a new Chrome native group and a matching saved group.
- **Group Highlighted Tabs**
  Creates a new native group from the currently highlighted tabs in the current window.

<p>
  <img src="docs/screenshots/popup.png" alt="Popup quick actions" width="420" />
</p>

### 3. Dashboard sidebar

The left panel shows:

- the current session summary
- all saved/live groups as cards
- drag-and-drop reordering of group cards

Each group card shows:

- title
- group color dot
- window count
- tab count
- last-saved timestamp
- live status indicator
- parity status badge

Each group card supports:

- **Open / Focus**
  If the group is live, the extension focuses the existing native group.
  If the group is saved-only, the extension reopens it in Chrome.
- **Edit**
  Rename and recolor from a compact inline editor.
- **Delete**
  Deletes the saved record, with confirmation. If the group is live, the live Chrome group is also closed.

The right detail panel opens when you select a group card.

<p>
  <img src="docs/screenshots/dashboard-light-grid.png" alt="Dashboard sidebar and group detail in grid view" />
</p>

### 4. Group detail view

The right panel for a group supports:

- rename by clicking the title
- recolor using Chrome's native tab-group colors
- open / close / delete actions
- list view and grid view
- tab removal
- tab reorder inside the same group by drag-and-drop

Group state labels:

- **Live in Chrome**
  The group currently exists as a native Chrome tab group.
- **Saved only in TabGroup++**
  The group exists only as a saved snapshot and is not currently live in Chrome.
- **Repairing native parity**
  The group is expected to exist natively and the reconciler is trying to restore parity.

<p>
  <img src="docs/screenshots/dashboard-dark-list.png" alt="Group detail in list view" />
</p>

### 5. Tab drag-and-drop

The dashboard supports two tab drag flows:

- **Reorder tabs inside the same group**
  Drag a tab up or down in the right panel. For live groups, this updates Chrome with `chrome.tabs.move(...)` and then refreshes from native state. For saved-only groups, it reorders the saved snapshot.
- **Move tabs between groups**
  Drag a tab from the right panel and drop it on another group card in the left sidebar.

Move behavior:

- if both groups are live, the tab is moved between real native Chrome groups
- if the target group is saved-only, the extension can temporarily open the target group, move the tab, resnapshot it, then close it again if that group was not already live

### 6. Close vs delete

These are intentionally different operations.

- **Close group**
  Closes the live Chrome group tabs, keeps the saved record, and allows the group to be reopened later.
- **Delete group**
  Permanently removes the saved record. If the group is live, it also removes the live Chrome group by closing its tabs.

### 7. Current Session view

The dashboard includes a **Current Session** screen for ungrouped tabs across normal Chrome windows.

From this area you can:

- inspect all ungrouped tabs
- save them into a named colored group from the dashboard
- save them quickly from the popup

### 8. Save with custom name and color

When the current session is selected in the dashboard, clicking **Save** opens a small form that lets you choose:

- group name
- one of Chrome's supported native group colors

That creates:

- a native Chrome tab group
- a matching saved group in extension storage

### 9. One Tab mode

The dashboard header includes a **One Tab** action.

Current behavior:

1. save and close all live saved groups
2. collect remaining ungrouped non-pinned tabs
3. keep the active tab and dashboard tab open
4. save the remaining tabs into a new group
5. close everything except the active tab and dashboard

This is intended as a session-compaction workflow, not a simple save action.

## CRUD behavior

TabGroup++ supports full CRUD on groups.

### Create

Groups can be created by:

- saving current ungrouped tabs
- saving current ungrouped tabs with a user-provided name and color
- grouping highlighted tabs
- reopening a saved group

### Read

Groups can be read from:

- the popup
- the dashboard sidebar
- the group detail view

### Update

Groups can be updated by:

- rename
- recolor
- moving tabs between groups
- removing tabs
- reordering tabs within a group
- reordering groups in the sidebar

For live groups, updates are applied to native Chrome first and then resynced into extension storage.

### Delete

Delete removes the saved record and, if the group is live, also removes the live native Chrome group.

## Sync model

The background service worker maintains parity between Chrome and extension storage.

Important rules:

- native Chrome groups are imported into storage
- live groups are refreshed from native state
- missing native groups can be recreated for groups that still want native parity
- groups explicitly closed by the user are kept saved-only
- the extension should not silently clean up, deduplicate, or delete native groups during startup

This is the intended parity model:

- if a group exists natively in Chrome, it should appear in the extension
- if a group exists in the extension and has not been explicitly closed, it may be recreated natively
- title, color, tabs, and order should match when a group is live

## Color support

The extension uses Chrome's native tab-group colors only:

- `grey`
- `blue`
- `red`
- `yellow`
- `green`
- `pink`
- `purple`
- `cyan`
- `orange`

Arbitrary custom colors are not used in the native parity model because Chrome's tab-group API does not support them.

## Project structure

High-level layout:

- `src/background`
  Background service worker, parity reconciler, Chrome API operations, handlers.
- `src/dashboard`
  Full dashboard UI shown as the options page.
- `src/popup`
  Popup UI with quick actions.
- `src/shared`
  Messaging, storage, theme, constants.
- `src/types`
  Shared TypeScript models and message contracts.

Key files:

- `manifest.json`
  Chrome extension manifest.
- `src/background/index.ts`
  Background service worker entry.
- `src/background/saved-groups-service.ts`
  Group persistence, sync, CRUD, move, reorder, one-tab logic.
- `src/background/tab-group-service.ts`
  Thin helpers around Chrome `tabs` and `tabGroups` APIs.
- `src/dashboard/layouts/DashboardLayout.tsx`
  Dashboard shell.
- `src/popup/components/QuickActions.tsx`
  Popup actions.

## Tech stack

- React 19
- TypeScript
- Vite
- CRXJS Vite plugin
- Tailwind CSS 4
- Chrome Extensions Manifest V3

## Permissions

The extension currently requests:

- `tabGroups`
- `tabs`
- `storage`
- `activeTab`

These are used for:

- reading native tab groups
- creating/updating/reordering groups and tabs
- storing saved group records
- acting on the currently active tab/session

## Development

### Requirements

- Node.js
- npm
- Google Chrome

### Install

```bash
npm install
```

### Build

```bash
npm run build
```

### Development watch build

```bash
npm run dev
```

This project uses a file watcher that rebuilds the extension bundle on source changes.

## Load in Chrome

1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked**
5. Select the project root folder

Chrome will use:

- popup: `src/popup/index.html`
- options/dashboard page: `src/dashboard/index.html`
- background worker: `src/background/index.ts`

After code changes:

1. rebuild with `npm run build` if not already watching
2. click **Reload** on the extension in `chrome://extensions`

## Typical workflows

### Save ungrouped tabs

1. Open the popup or dashboard
2. Save current tabs
3. The extension creates a native Chrome group and a matching saved record

### Review a saved group

1. Open the dashboard
2. Select a group in the left sidebar
3. Inspect tabs in the right panel

### Reopen a closed group

1. Open the dashboard
2. Select a saved-only group
3. Click **Open all**

### Rename or recolor a group

1. Open the dashboard
2. Use the card edit button or click the title/color in the detail panel
3. Changes sync back to Chrome for live groups

### Move tabs between groups

1. Open a group in the dashboard
2. Drag a tab from the right panel
3. Drop it on a target group in the sidebar

### Reorder tabs inside a group

1. Open a group in the dashboard
2. Drag a tab within the right panel
3. Drop it above or below another tab

## Current behavior notes

- The dashboard page is the main management surface. The popup is intentionally minimal.
- Live native group IDs are ephemeral in Chrome, so reconnecting saved groups to native groups uses heuristics plus stored fingerprints.
- When a live group is closed, Chrome removes the native group because tab groups are tab-backed. The extension keeps the saved snapshot.
- The extension is designed around parity with Chrome native groups, not a separate proprietary grouping system.

## Version

Current manifest version: `1.0.1`

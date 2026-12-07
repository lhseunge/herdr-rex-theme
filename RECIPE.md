# Like Rex

A quiet, borderless window in the spirit of the Rex terminal app. One sidebar tree replaces the spaces list, the agents list and the tab bar: machines, then their spaces, then each space's tabs, with a tab of several panes folded into one row. Panes are rounded cards on the sidebar's color with nothing drawn between them. The sidebar slides shut and open over the panes (cmd-b), and the toggle button floats in place so it never moves.

![Like Rex](preview.png)

## What you see

Left to right, on the theme's `chrome` color, no borders or dividers anywhere:

- **Sidebar** (268px, drag 0–480px by the panes' left edge; `chrome`):
  - **Top row** (46px, drags the window): room for the macOS window buttons (76px) and the floating sidebar toggle (26px), then on the right a command-palette button (⌘ glyph, tooltip "Commands ⌘⇧P") and a + button that opens the new-tab menu. Buttons are 26px, radius 6, 15px icons in `muted`, `hover` fill.
  - **Tree** (fills the rest, 12px text, 8px side padding):
    - **Machine rows** (33px, 13px bold, `foreground` at 72% opacity, 18px line icon): "This computer" first, then other machines by name, 16px apart. Every known machine shows, even with no spaces.
    - **Space rows** (32px, medium weight, `foreground`): the space name.
    - **Tab rows** (28px, flush left at 8px): a 15px program icon (the app's program table; a shell glyph otherwise) and the tab's name, or the agent's own title, or the program name. The shown tab's row has the `selected` fill, rows are radius 7.
    - **Several panes in one tab**: one row, two icons stacked (the second smaller, faded, offset up-right). Its icon and name are the pane last focused in that tab.
    - **Sub-agents** of an agent (started with `hc run`) sit under its row, indented 16px per level, 11.5px `muted`.
  - **Footer** (44px): Settings (gear, with an `accent` 6px dot when an update is ready) and Add machine (server) on the left; Go to (search), Files and Changes on the right. 28px icon buttons, names as tooltips. Files/Changes keep the `selected` fill while their panel is open.
- **Work area**: the shown tab's panes as cards. 8px above and below, 8px between cards, 8px on the right (and 8px on the left while the sidebar is shut), radius 10, theme `background`, terminal padding 14×12. Every pane has a header, even a lone one.
  - **Pane header** (30px, `chrome`, 12px): program icon, name (medium, `foreground`, at most 260px), folder with `~` for home (`dim`), status. Hovered: split right, split down, zoom/unzoom, close (14px icons, `dim`).
- **Files / Changes panel** (368px, 280–900, hidden until opened): the shipped `files` and `changes` mods in a stack.
- **Floating sidebar toggle**: a 26px sidebar-glyph button in its own frameless window at (76, 10) on macOS, (10, 10) elsewhere (times zoom).

## How it behaves

- **Agent status** (tree rows, pane header, folded rows):
  - working: a 12px `working` ring spinning every 900ms.
  - blocked: in the tree a 14px rounded `!` tile on `blocked` at 15% opacity; in the header and the wide variant a "Needs you" pill (18px tall, 10.5px semibold).
  - done: a 7px `done` dot.
  - idle: a 7px ring in `idle` (or `dim`); the label turns `muted` unless it's the shown tab.
  - A folded machine or space shows the most urgent status inside (blocked > done > working > idle).
- **Clicks**: a tab row selects its space and tab (and focuses the agent's pane). A space row selects the space. A machine row folds or unfolds its spaces. A pane header focuses its pane.
- **Hovers**:
  - Machine row: `+` (tooltip "New space", `space.new {machine}`) and a fold chevron appear at the end.
  - Space row: the git branch shows beside the name (11px `dim`), then `+` (opens `new-menu` for that space) and a fold chevron.
  - Several-pane tab row: rest the pointer for 350ms and a 300px list opens to the right (frameless window, `popover`, radius 10). It lists every pane with icon, name, folder and state word ("Working", "Needs you", "Done", "Idle"); the last-focused pane has the `selected` fill. A click goes to that pane. It fades and slides in from 6px left over 120ms, and closes the same way once the pointer has been off both the row and the list for 250ms. At most 12 panes, then "+N more".
- **Right-click a machine row**: a 380×196 dialog to rename it (empty: its own name) and pick one of 22 line icons from a dropdown (fixed 248px scrolling list). Save, Cancel, Reset; Esc closes. Shown only in this tree.
- **Motion**: rows that appear, disappear or fold slide open/shut (height and opacity, 200ms ease-in-out). Fold state survives restarts.
- **cmd-b or the toggle**: the sidebar slides shut or open in 200ms. The panes resize once (the right edge stays put); a copy of the sidebar slides over them. Shut, the panes keep an 8px left margin, and the tab's first pane header leaves room for the window buttons and the toggle.
- **Narrow sidebar** (dragged under 160px): the tree becomes a rail of 20px colored space tiles with initials and a status dot, and `»` widens it again.
- `agent.next` / `agent.prev` walk the agents in tree order.

## Built from

- `layouts/like-rex.json`, root `row` (`background: chrome`, `titlebar: none`, `traffic_lights: [12, 16]`, `terminal_padding: [14, 12]`, `divider: {width: 1, color: "#00000000"}` so the only resize handle is invisible at the panes' left edge):
  1. `left-gap` block, 8px fixed, `hidden: true`, `like-rex-chrome` with `{spacer: true}`. Shown only while the sidebar is shut.
  2. `sidebar` column (268px, min 0, max 480, `background: chrome`, not resizable inside):
     `brand` block 46px `window_drag` (`like-rex-chrome`, no props) · `sidebar-lists` column with `like-rex-tree` block (weight 1, min 90) · `sidebar-footer` block 44px (`like-rex-chrome` with `{footer: true}`).
  3. `work` column → `work-body` row (`padding: [8, 0]`, gap 8): `main` block `{tab: "active", pane: {header: {content: {mod: "like-rex-pane"}, height: 30, position: "top", reveal: "always"}, background: "background", radius: 10, gap: 8, lone: true}}` and `panel` column (368px, hidden) → `panel-body` stack of shipped `files` and `changes`.
  4. `right-gap` block, 8px fixed, `like-rex-chrome` with `{spacer: true}`.
- `mods/like-rex-chrome` (from `workspace-chrome`): props roles `spacer` (empty), `floatToggle` (the toggle window, opened from `init()` with `key: "like-rex-sidebar-toggle"`), `footer`, none (top row). Own icons: sidebar, command, plus, search, settings, server.
- `mods/like-rex-tree`: the tree, the pane list window (props `{pop, space}`), the machine dialog (props `{editMachine}`). Icons in `icons/` (24px viewBox, 1.5 stroke).
- `mods/like-rex-pane` (from `pane`): the header; listens for `like-rex-pane.sidebar` via `nextCommand()`.
- `keys.json`: `"layout:like-rex": {"cmd-b": "like-rex-pane.sidebar"}`.
- Shipped mods used: `new-menu`, `picker`, `machine-add`, `files`, `changes`; shipped art `mods/workspace-chrome/{spinner,plus,check,chevron-*}.svg`, `mods/files/file.svg`, `mods/changes/changes.svg`, `icons/shell.svg`.
- `herdr` functions: `spaces`, `machines`, `agents`, `panes`, `terminals`, `focused`, `layout`, `theme`, `settings`, `window`, `home`, `updates`, `props`, `shared`/`setShared`, `setAgentOrder`, `openOverlay`/`closeOverlay`, `nextCommand`, `run`, `checking`.
- Commands: `space.select`, `space.new`, `tab.select`, `pane.focus`, `pane.split`, `pane.zoom`, `pane.close`, `terminal.peek`, `layout.show`, `layout.hide`, `layout.resize`, `layout.select`, `app.palette`, `app.settings`, `mod.open`.
- Shared state: `sidebar.width`, `sidebar.animating`, `sidebar.ghost`, `sidebar.collapsed`, `like-rex-tree.machines` (names and icons), `like-rex-tree.focus` (last pane per tab), `like-rex-tree.row/pop/popHover/popClosing` (the hover list). Fold state is the tree's `localStorage`.
- No programs run, no network, no files read outside the home folder.

## Watch out

- **The slide**: Herdr lays blocks side by side, so nothing can overlap the panes except a window. `animateSidebar` opens a frameless window at (0, 0), `height: 1` share, holding a copy of the `sidebar` node (`size`, `hidden`, `background`, `min`, `max` removed). Closing: hide `sidebar` and show `left-gap` under the copy, then slide the copy out. Opening: slide the copy in, then swap back and close it. Mods inside the copy see `props().overlay` and wrap their root with `ghost()`: a block's root ignores `left`, so the content goes into an absolute child with a stable `.id()` inside a `size_full().relative().overflow_hidden()` frame, and `.transition("left", 200ms)` moves it between 0 and `-(width + 8)` as `sidebar.ghost` flips between "away" and "shown". Stepping the sidebar's width instead stutters (every step reflows every terminal), and pinning the work area's width overflows.
- `sidebar.animating` is a timestamp that counts as stale after 1s, so a reload mid-slide can't lock the toggle.
- `animateSidebar` lives in both `like-rex-chrome` and `like-rex-pane`; keep the two copies the same.
- Every pane header hears `like-rex-pane.sidebar`, so only the focused tab's first pane acts. The `nextCommand()` loop must touch its `cx` (`cx.notify()`), or a reload leaves an old listener and the sidebar toggles twice.
- The copy's top row draws its own toggle that moves against the slide (`left: -ghostOff()`), so the floating toggle never looks covered.
- The window width is in layout px; don't multiply the sidebar width by zoom.
- Windows don't take the keyboard and a layout switch closes them; the toggle reopens from `init()`.
- `padding` takes a number or `[vertical, horizontal]` only, hence the gap blocks for one-sided margins.
- Herdr reports only the window's focused pane, so the tree remembers each tab's last one itself.
- The tree's Files/Changes panel isn't remembered per space (no `tabs` mod).

## Done when

- `herdr-app check` passes for all three mods and `layout.switch {"name": "like-rex"}` shows the layout with no errors in `herdr-app status`.
- No border or divider line is visible anywhere; panes are rounded cards with 8px gaps.
- The tree lists "This computer" and every other machine, each with its spaces and tabs; a tab split in two shows as one row with stacked icons.
- Resting on that row for about a third of a second opens the pane list; clicking an entry focuses that pane; moving away closes it with a fade.
- cmd-b and the floating toggle both slide the sidebar shut and open; the toggle and the panes' right edge stay still, and the first pane header clears the window buttons while shut.
- Right-clicking a machine, picking an icon and a name and saving changes its row.
- Hovering a machine row shows `+`, which makes a new space on that machine; a space row's `+` opens the new-tab menu.
- Adding or closing a tab slides its row in or out.

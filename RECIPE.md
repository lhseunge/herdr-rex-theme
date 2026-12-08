# Like Rex

A quiet, frosted-glass window in the spirit of the Rex terminal app. The window is see-through and blurs the desktop behind it. One sidebar tree replaces the spaces list, the agents list and the tab bar: machines, then their spaces, then each space's tabs, with a tab of several panes folded into one row. Panes are slightly darker glass cards with a faint white rim. The sidebar slides shut and open (cmd-b), the toggle button floats in place so it never moves, and one switch in the footer turns the glass off and on.

![Like Rex](preview.png)

## What you see

Left to right, on frosted glass (the desktop blurred through the window), with no dividers:

- **Sidebar** (268px; drag 200–480px by the panes' left edge; no fill of its own, so it's the bare glass):
  - **Top row** (46px, drags the window): room for the macOS window buttons (82px) and the floating sidebar toggle (26px), then on the right a command-palette button (⌘ glyph, tooltip "Commands ⌘⇧P") and a + button that opens the new-tab menu. Buttons are 26px, radius 6, 15px icons in `muted`.
  - **Tree** (fills the rest, 12px text, 8px side padding):
    - **Machine rows** (33px, 13px bold, `foreground` at 72% opacity, 18px line icon): "This computer" first, then other machines by name, 16px apart. Every known machine shows, even with no spaces.
    - **Space rows** (32px, medium weight, `foreground`): the space name.
    - **Tab rows** (28px, flush left at 8px): a 15px program icon (the app's program table; a shell glyph otherwise) and the tab's name, or the agent's own title, or the program name.
    - **Several panes in one tab**: one row, two icons stacked (the second smaller, faded, offset up-right). Its icon and name are the pane last focused in that tab.
    - **Sub-agents** of an agent (started with `hc run`) sit under its row, indented 16px per level, 11.5px `muted`.
  - **Footer** (44px): Settings (gear, with an `accent` 6px dot when an update is ready), Appearance (half-filled circle) and Add machine (server) on the left; Go to (search), Files and Changes on the right. 28px icon buttons, names as tooltips.
- **Glass fills**: hover is `foreground` at 8% alpha, selected at 12%, so they read on the blur in light and dark themes. The shown tab's row and an open Files/Changes button also get a 1px `#ffffff24` rim. Rows are radius 8.
- **Work area**: the shown tab's panes as cards. 8px above and below, 8px between cards, 8px on the right (and 8px on the left while the sidebar is shut), radius 12, terminal padding 14×12, with a `lg` shadow. A card is a black tint at 30% over the glass (about 0.65 alpha all told, against 0.35 for the sidebar), with a 1px `#ffffff1a` rim that brightens to `#ffffff40` on the pane with the keyboard. Every pane has a header, even a lone one. In a split tab the panes other than the selected one are veiled 30% with the theme background, so the one you're on stands forward.
  - **Pane header** (30px, no fill, so it's part of the card, 12px): program icon, name (medium, `foreground`, at most 260px), folder with `~` for home (`dim`), status. Hovered: split right, split down, zoom/unzoom, close (14px icons, `dim`).
- **Files / Changes panel** (368px, 280–900, hidden until opened): the shipped `files` and `changes` mods in a stack, radius 12 with a `lg` shadow.
- **Floating sidebar toggle**: a 26px sidebar-glyph button in its own frameless window at (82, 10) on macOS (the window buttons sit at (18, 16)), (10, 10) elsewhere (times zoom).
- **Go to** (cmd-p, or the footer's search button): a 640px popup 40px from the top, its own glass card (radius 16, white rim, `popover` at 97% so the text behind barely shows). "Go to…" title with an Esc chip, a search field (`foreground` at 5% with the rim), then the spaces by name (no avatar tile) and their tabs: each row has the tab's program icon (two stacked for several panes), the same name the sidebar shows, "needs you" / "finished" words and the status glyph at the end; the selected row gets the glass fill and rim. Then new tab, new space, and a new space per connected machine.
- **Popovers** (the pane list, the machine dialog's icon dropdown, the Appearance popup): `popover` at 92% alpha, nearly solid since nothing blurs under an overlay, with the white rim and a shadow.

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
  - Several-pane tab row: rest the pointer for 350ms and a 300px list opens to the right (frameless window, radius 14). It lists every pane with icon, name, folder and state word ("Working", "Needs you", "Done", "Idle"); the last-focused pane is selected. A click goes to that pane. It fades and slides in from 6px left over 120ms, and closes the same way once the pointer has been off both the row and the list for 250ms. At most 12 panes, then "+N more".
- **Right-click a machine row**: a 380×196 dialog to rename it (empty: its own name) and pick one of 22 line icons from a dropdown (fixed 248px scrolling list). Save, Cancel, Reset; Esc closes. Shown only in this tree.
- **Appearance button**: a 260×104 popup just above the button with one "Glass" switch (38×22 pill, `accent` when on, a white knob that slides in 160ms). On: the see-through, blurred look above. Off: the theme's solid colors, the cards on the terminal `background`. Flipping it rewrites the layout file and the window follows; reopening shows the current state.
- **Motion**: rows that appear, disappear or fold slide open/shut (height and opacity, 200ms ease-in-out). Fold state survives restarts.
- **cmd-b or the toggle**: the sidebar slides shut or open in 200ms. Closing: the sidebar's content slides out to the left, then the panes widen once. Opening: the panes narrow once to make room, then the content slides in. The content fades with the slide (opacity over the same 200ms): out as it leaves, in as it arrives. The right edge stays put. Shut, the panes keep an 8px left margin, and the tab's first pane header leaves room for the window buttons and the toggle.
- **Narrow sidebar**: dragging stops at 200px, before the 160px rail (20px colored space tiles with initials and a status dot, `»` widens it); only a scripted `layout.resize` reaches the rail.
- `agent.next` / `agent.prev` walk the agents in tree order.

## Built from

- `layouts/like-rex.json`, root `row`: `background: "#00000000"`, `window_blur: true`, `colors: {background: "#17191d59", canvas: "#00000000"}`, `terminal_opacity: 0`, `titlebar: none`, `traffic_lights: [18, 16]`, `terminal_padding: [14, 12]`, `divider: {width: 1, color: "#00000000"}` (the only resize handle, invisible at the panes' left edge):
  1. `left-gap` block, 8px fixed, `hidden: true`, `like-rex-chrome` with `{spacer: true}`. Shown only while the sidebar is shut.
  2. `sidebar` column (268px, min 200, max 480, `background: "#00000000"`, not resizable inside):
     `brand` block 46px `window_drag` (`like-rex-chrome`, no props) · `sidebar-lists` column with `like-rex-tree` block (weight 1, min 90) · `sidebar-footer` block 44px (`like-rex-chrome` with `{footer: true}`).
  3. `work` column → `work-body` row (`padding: [8, 0]`, gap 8): `main` block `{tab: "active", pane: {header: {content: {mod: "like-rex-pane"}, height: 30, position: "top", reveal: "always"}, background: "#0000004c", border: {width: 1, color: "#ffffff1a"}, focus: {width: 1, color: "#ffffff40"}, radius: 12, gap: 8, lone: true, shadow: "lg", veil: 0.3}}` and `panel` column (368px, hidden, `radius: 12`, `shadow: "lg"`) → `panel-body` stack of shipped `files` and `changes`.
  4. `right-gap` block, 8px fixed, `like-rex-chrome` with `{spacer: true}`.
- `mods/like-rex-chrome` (from `workspace-chrome`): props roles `spacer` (empty), `floatToggle` (the toggle window at `at`, opened without a `key` and replaced by the id kept in shared `like-rex-chrome.toggle`), `footer`, none (top row). Own icons: sidebar, command, plus, search, settings, server, appearance.
- `mods/like-rex-tree`: the tree, the pane list window (props `{pop, space}`), the machine dialog (props `{editMachine}`). Icons in `icons/` (24px viewBox, 1.5 stroke).
- `mods/like-rex-pane` (from `pane`): the header; listens for `like-rex-pane.sidebar` via `nextCommand()`.
- `mods/like-rex-picker` (from `picker`): Go to with the glass look above; same rows, keys and commands as the shipped one (↑/↓, Enter, ctrl+d closes a tab, Esc). It reads `like-rex-tree.focus` to name each tab the way the sidebar does.
- `mods/like-rex-appearance`: the Glass popup (`kind: "popup"`, `frame: "none"`, `at` just above the press point, taken from the button's `on_mouse_down` position). It reads and writes `layouts/like-rex.json` with `readTextFile` / `writeTextFile(path, text, expected)` (`appHome()` for the path), changing only the look keys.
- The view mods wrap `theme()` in `glassy()`: `chrome` transparent, `hover` and `selected` as `foreground` + alpha, `popover` sliced to `#rrggbb` + `eb`, and `edge: "#ffffff24"`.
- `keys.json`: `"layout:like-rex": {"cmd-b": "like-rex-pane.sidebar", "cmd-p": "mod.open:like-rex-picker"}`.
- Shipped mods used: `new-menu`, `machine-add`, `files`, `changes`; shipped art `mods/workspace-chrome/{spinner,plus,check,chevron-*}.svg`, `mods/files/file.svg`, `mods/changes/changes.svg`, `icons/shell.svg`.
- `herdr` functions (plus `hc` in Go to, for `machine ls --json`): `spaces`, `machines`, `agents`, `panes`, `terminals`, `focused`, `layout`, `theme`, `settings`, `window`, `home`, `appHome`, `updates`, `props`, `shared`/`setShared`, `setAgentOrder`, `openOverlay`/`closeOverlay`, `nextCommand`, `run`, `readTextFile`, `writeTextFile`, `checking`.
- Commands: `space.select`, `space.new`, `tab.select`, `tab.new`, `tab.close`, `pane.focus`, `pane.split`, `pane.zoom`, `pane.close`, `terminal.peek`, `layout.show`, `layout.hide`, `layout.resize`, `layout.select`, `app.palette`, `app.settings`, `mod.open`.
- Shared state: `like-rex-chrome.toggle` (the toggle window's id), `sidebar.width`, `sidebar.animating`, `sidebar.ghost`, `sidebar.collapsed`, `like-rex-tree.machines` (names and icons), `like-rex-tree.focus` (last pane per tab), `like-rex-tree.row/pop/popHover/popClosing` (the hover list). Fold state is the tree's `localStorage`.
- No programs run except Go to's `hc machine ls --json` (to list connected machines), no network. The only file written is this layout's own JSON, by the Glass switch.

## Watch out

- **See-through needs the theme's background**: `window_blur` alone shows nothing, because the window is cleared with the theme's opaque `background`. Give it an alpha in the root `colors` (and make `canvas` transparent). `#17191d` is graphite dark's; a light theme needs its own value.
- **Terminal alpha stacks**: `terminal_opacity` is drawn over the already translucent window and climbs fast (window 0.4 plus opacity 0.4 is fully opaque). Set it to 0 and tint the cards with the pane frame's `background` instead, so the header (no fill) and the terminal match exactly. `herdr-app shot` keeps alpha in the PNG: read pixel alpha to tune.
- **Theme colors carry the window's alpha** while glass is on, so a popover or anything meant to be solid must slice the color to `#rrggbb` before adding its own alpha.
- **The slide**: Herdr lays blocks side by side, so nothing can overlap the panes except a window. `animateSidebar` opens a frameless window at (0, 0), `height: 1` share, holding a copy of the `sidebar` node (`size`, `hidden`, `background`, `min`, `max` removed). The copy has no fill and must never slide over the panes (they'd show through a clear overlay, and nothing blurs under it). So it slides over an emptied sidebar (its children hidden with `layout.hide`): closing empties the sidebar, slides the copy out, then hides the sidebar and shows `left-gap`; opening hides `left-gap`, shows the empty sidebar, slides the copy in, then shows the children and closes the copy. Mods inside the copy see `props().overlay` and wrap their root with `ghost()`: a block's root ignores `left`, so the content goes into an absolute child with a stable `.id()` inside a `size_full().relative().overflow_hidden()` frame, and `.transition("left", 200ms)` moves it between 0 and `-(width + 8)` as `sidebar.ghost` flips between "away" and "shown". Stepping the sidebar's width instead stutters (every step reflows every terminal).
- `sidebar.animating` is a timestamp that counts as stale after 1s, so a reload mid-slide can't lock the toggle.
- `animateSidebar` lives in both `like-rex-chrome` and `like-rex-pane`; keep the two copies the same.
- Every pane header hears `like-rex-pane.sidebar`, so only the focused tab's first pane acts. The `nextCommand()` loop must touch its `cx` (`cx.notify()`), or a reload leaves an old listener and the sidebar toggles twice.
- The copy's top row draws its own toggle that moves against the slide (`left: -ghostOff()`), so the floating toggle never looks covered.
- The window width is in layout px; don't multiply the sidebar width by zoom.
- Windows don't take the keyboard and a layout switch closes them; the toggle reopens from `init()`, and the top row reopens it whenever its spot (zoom, fullscreen) changes, so one opened before `window()` was ready heals.
- Don't give the toggle window a `key`: a keyed window remembers where it was last dropped and reopens there, ignoring `at`, so one stray drag pins it onto the window buttons.
- A shadow on the `files` / `changes` blocks never shows (the stack clips it); put it on the `panel` column. Herdr's shadows are faint at best and stop at the 8px margins.
- Overlays aren't blurred, so a popover even 92% opaque lets terminal text read through; Go to uses 97%.
- Moving `traffic_lights` means moving the toggle's x, the top row's left padding and the pane header's clearance with it.
- Selected rows carry a 1px rim; every row has a 1px border (transparent unless selected) so selection doesn't shift text.
- `padding` takes a number or `[vertical, horizontal]` only, hence the gap blocks for one-sided margins.
- `layout.resize` by command ignores `min`; dragging respects it.
- Herdr reports only the window's focused pane, so the tree remembers each tab's last one itself.
- The tree's Files/Changes panel isn't remembered per space (no `tabs` mod).
- Panes can't animate when added or removed: Herdr lays out and draws terminals itself.

## Done when

- `herdr-app check` passes for all five mods and `layout.switch {"name": "like-rex"}` shows the layout with no errors in `herdr-app status`.
- The desktop shows blurred through the sidebar and, a little darker, through the pane cards (a `herdr-app shot` reads about 0.35 alpha in the sidebar and 0.65 in a card); no divider line anywhere, only the faint card rims.
- The tree lists "This computer" and every other machine, each with its spaces and tabs; a tab split in two shows as one row with stacked icons.
- Resting on that row for about a third of a second opens the pane list; clicking an entry focuses that pane; moving away closes it with a fade.
- cmd-b and the floating toggle both slide the sidebar shut and open with no dark slab and no pane text showing through the sliding copy; the toggle and the panes' right edge stay still, and the first pane header clears the window buttons while shut.
- Dragging the sidebar narrower stops at 200px, never reaching the icon rail.
- cmd-p and the footer's search button open Go to: a solid-looking glass card listing spaces and tabs with icons and sidebar names; Enter goes there.
- The Appearance button opens the Glass popup above it; switching it off makes the window solid, switching it on brings the glass back.
- Right-clicking a machine, picking an icon and a name and saving changes its row.
- Hovering a machine row shows `+`, which makes a new space on that machine; a space row's `+` opens the new-tab menu.
- Adding or closing a tab slides its row in or out.

import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, props, window, shared, setShared, updates, layout, openOverlay, closeOverlay, settings, checking } from "herdr";

// Glass: the window blurs what's behind it (layout window_blur), so the sidebar paints no fill of its own
// and hovers and selections are the text color at low alpha: they read on the blur in light and dark alike.
// Popovers stay nearly solid, since nothing blurs under an overlay.
const veil = (c, a) => (/^#[0-9a-f]{6}$/i.test(c) ? c + a : c);
const glassy = (t) => ({ ...t, chrome: "#00000000", hover: veil(t.foreground, "14"), selected: veil(t.foreground, "1f"), popover: veil(t.popover.slice(0, 7), "eb"), edge: "#ffffff24" });
// edge: the glass rim, a faint white hairline on cards, popovers and the selected row.

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
// The sidebar is mid-slide: "sidebar.animating" holds when it started; a slide cut short (a reload)
// goes stale after a second instead of blocking the next toggle.
const sliding = () => { const at = shared("sidebar.animating"); return typeof at === "number" && Date.now() - at < 1000; };
const narrow = () => !sliding() && (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;


// Slides the sidebar shut or open the way Rex does: the panes resize once, and a copy of the sidebar
// slides over them in an overlay window (Herdr lays blocks side by side, so only a window can overlap).
// Closing empties the real sidebar under the copy, slides the copy out, then hides the sidebar; opening
// shows an empty sidebar, slides the copy in over it, then fills it and closes the copy. Shut, the panes
// keep an 8px left margin ("left-gap"). The copy draws the toggle in place (it counter-slides), so it never seems to move.
// While the sidebar slides (animateSidebar), a copy of it rides in an overlay window over the panes.
// Only that copy's rows move: they slide in from the left or out to it ("sidebar.ghost").
const ghost = (el) => {
  if (!props()?.overlay) return el;
  // A block's root can't be moved, so the copy's content rides inside a fixed frame. The id keeps the
  // moving element the same across renders, which is what lets the transition run.
  // No fill: it slides over the emptied sidebar, so it looks just like the sidebar it copies.
  return div().id("ghost-frame").size_full().relative().overflow_hidden()
    .child(el.id("ghost-root").absolute().top(0).left(ghostOff()).w_full().h_full().transition("left", { duration: GHOST_MS, easing: "ease-in-out" })
      // It fades as it goes: in while sliding in, out while sliding out.
      .opacity(shared("sidebar.ghost") === "shown" ? 1 : 0).transition("opacity", { duration: GHOST_MS, easing: "ease-in-out" }));
};
const ghostOff = () => (shared("sidebar.ghost") === "shown" ? 0 : -((shared("sidebar.width") ?? 300) + 8));
const GHOST_MS = 200;
// Where the toggle went last ("x,y"). A reload can open it before the window's facts are in (no
// platform yet), which puts it where the traffic lights are; the top row reopens it once they differ.
let toggleAt = null;
function openToggle() {
  if (!window()) return;
  const z = settings().zoom || 1, mac = window().platform === "macos" && !window().fullscreen;
  const at = { x: (mac ? 82 : 10) * z, y: 10 * z };
  if (toggleAt === `${at.x},${at.y}`) return;
  toggleAt = `${at.x},${at.y}`;
  // No `key`: a keyed window remembers where it was last dropped and reopens there, ignoring `at`, so
  // one stray drag left the toggle on the traffic lights for good. The open one is closed by its id instead.
  const old = shared("like-rex-chrome.toggle");
  if (old) closeOverlay(old);
  setShared("like-rex-chrome.toggle", openOverlay({ mod: "like-rex-chrome", kind: "window", frame: "none", at, props: { floatToggle: true } }));
}
async function animateSidebar(cx) {
  const node = find(layout(), "sidebar");
  if (!node || sliding()) return;
  setShared("sidebar.animating", Date.now());
  const hidden = Boolean(node.hidden);
  const S = hidden ? (shared("sidebar.width") ?? node.size?.px ?? 268) : (node.size?.px ?? 268);
  setShared("sidebar.width", S);
  // The copy: the sidebar's own blocks, without its size, paint or hidden flag.
  const copy = JSON.parse(JSON.stringify(node));
  delete copy.size; delete copy.hidden; delete copy.background; delete copy.min; delete copy.max;
  copy.id = "sidebar-ghost";
  // The copy slides over an emptied sidebar, never over the panes: the window is see-through and nothing
  // blurs under an overlay, so panes under the copy would show. The panes resize once, before (opening)
  // or after (closing) the slide.
  const parts = (node.children ?? []).map((c) => c.id);
  const each = (cmd) => parts.forEach((id) => run(cmd, { id }));
  if (hidden) { each("layout.hide"); run("layout.hide", { id: "left-gap" }); run("layout.show", { id: "sidebar" }); }
  setShared("sidebar.ghost", hidden ? "away" : "shown");
  const id = openOverlay({ kind: "window", frame: "none", at: { x: 0, y: 0 }, width: S, height: 1, layout: copy });
  await cx.sleep(60);   // let the copy draw before anything under it changes
  if (!hidden) { each("layout.hide"); await cx.sleep(16); }
  setShared("sidebar.ghost", hidden ? "shown" : "away");
  await cx.sleep(GHOST_MS + 16);
  if (hidden) each("layout.show");
  else { run("layout.hide", { id: "sidebar" }); run("layout.show", { id: "left-gap" }); each("layout.show"); }
  await cx.sleep(32);
  closeOverlay(id);
  setShared("sidebar.ghost", null);
  setShared("sidebar.animating", 0);
}

export default class WorkspaceChrome extends View {
  // The top row's copy opens the floating toggle: a frameless window at the row's toggle spot, above the
  // layout, so neither the sidebar nor the panes ever cover or move it. openToggle replaces the open one.
  init() {
    if (checking() || props()) return;
    openToggle();
  }
  button(id, label, action) {
    const t = glassy(theme());
    return div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  // Files / Changes as icons beside search; open, the button keeps the selected fill.
  panelButton(id, label, icon) {
    const t = glassy(theme()), root = layout();
    const panel = find(root, "panel"), body = find(root, "panel-body");
    const on = Boolean(panel && !panel.hidden && body?.active === id);
    return this.button(`panel-${id}`, svg(icon).size(15), () => {
      if (on) run("layout.hide", { id: "panel" });
      else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
    }).tooltip(label).when(on, el => el.bg(t.selected).border_1().border_color(t.edge).text_color(t.foreground));
  }
  render() {
    const t = glassy(theme());
    const collapsed = narrow();
    // The fixed 8px margins beside the work area (left-gap, right-gap): nothing to draw.
    if (props()?.spacer) return div().size_full();
    if (props()?.floatToggle) {
      // Pressing it must not drag the window it lives in (button() stops the press).
      return this.button("sidebar-toggle", svg("mods/like-rex-chrome/sidebar.svg").size(15), (_e, cx) => cx.spawn((cx) => animateSidebar(cx)))
        .tooltip("Toggle sidebar");
    }
    const panels = shared("workspace.panels") ?? ["files", "changes"];
    if (props()?.footer) {
      // Settings, Appearance and Add machine on the left; Go to, Files and Changes on the right. Names show as tooltips.
      // On the rail only those three stay, stacked.
      const icon = (id, name, label, action) => div().id(id).relative().size(28).flex_none().flex().items_center().justify_center().rounded(7)
        .text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
        .tooltip(label).on_click(action).child(svg(`mods/like-rex-chrome/${name}.svg`).size(15));
      const ready = div().absolute().top(4).right(4).size(6).rounded_full().bg(t.accent);
      return ghost((collapsed ? v_flex().items_center().gap(2) : h_flex().px(10).gap(4).items_center())
        .size_full().bg(t.chrome)
        .child(icon("settings", "settings", "Settings", () => run("app.settings"))
          .when(Boolean(updates().app.ready), el => el.child(ready)))
        // Appearance: a popup with the glass switch (mods/like-rex-appearance).
        // It opens just above the button, where it was pressed.
        .child(icon("appearance", "appearance", "Appearance", () => openOverlay({ mod: "like-rex-appearance", kind: "popup", frame: "none", width: 260, height: 104,
          at: this.pressedAt ? { x: Math.max(8, this.pressedAt.x - 20), y: Math.max(8, this.pressedAt.y - 104 - 24) } : "pointer" }))
          .on_mouse_down("left", (e) => { this.pressedAt = e.position; }))
        .child(icon("machine", "server", "Add machine", () => run("mod.open", { name: "machine-add" })))
        .when(!collapsed, el => el.child(div().flex_1())
          .child(this.button("search", svg("mods/like-rex-chrome/search.svg").size(15), () => run("mod.open", { name: "like-rex-picker" })).tooltip("Go to"))
          .when(panels.includes("files"), el => el.child(this.panelButton("files", "Files", "mods/files/file.svg")))
          .when(panels.includes("changes"), el => el.child(this.panelButton("changes", "Changes", "mods/changes/changes.svg")))));
    }
    if (!checking() && !props()) openToggle();
    // The top row: the sidebar toggle on the left (after the macOS window buttons), the command palette and new tab on the right.
    return ghost(h_flex().size_full().bg(t.chrome).pl(collapsed ? 6 : 10).pr(10).gap(4).items_center().text_size(13.5)
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(82))
      // On the macOS rail the traffic lights fill the row; the tree's » unfolds it.
      // The sidebar toggle isn't in this row: it floats in a window of its own (floatToggle), so it stays
      // put while the sidebar slides under it. This spacer keeps its place.
      .when(!collapsed && !props()?.overlay, el => el.child(div().w(26).flex_none()))
      // In the sliding copy the floating toggle is covered, so the copy draws one at the same spot that
      // moves against the slide: on screen it stays put.
      .when(!collapsed && Boolean(props()?.overlay), el => el.child(div().id("ghost-toggle").size(26).flex_none().flex().items_center().justify_center()
        .text_color(t.muted).relative().left(-ghostOff()).transition("left", { duration: GHOST_MS, easing: "ease-in-out" })
        .child(svg("mods/like-rex-chrome/sidebar.svg").size(15))))
      .when(!collapsed, el => el.child(div().flex_1())
        // The command palette (cmd-shift-p) toggles: pressing again closes it.
        .child(this.button("palette", svg("mods/like-rex-chrome/command.svg").size(15), () => run("app.palette")).tooltip("Commands ⌘⇧P"))
        .child(this.button("tab-new", svg("mods/like-rex-chrome/plus.svg").size(15), () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 })).tooltip("New tab"))));
  }
}

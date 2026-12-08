// A pane's header, for layouts that frame their panes:
//   { "tab": "active", "pane": { "header": { "content": { "mod": "like-rex-pane" } } } }
// Shows the program's icon (the app's program table), the agent's name or
// the terminal's title, the folder, and the agent's status; buttons split, zoom and close
// this pane. Props from the app: { pane, terminal }. Click: focus the pane.

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, home, layout, window, shared, setShared, focused, nextCommand, openOverlay, closeOverlay, settings } from "herdr";

// Glass: the window blurs what's behind it (layout window_blur), so the sidebar paints no fill of its own
// and hovers and selections are the text color at low alpha: they read on the blur in light and dark alike.
// Popovers stay nearly solid, since nothing blurs under an overlay.
const veil = (c, a) => (/^#[0-9a-f]{6}$/i.test(c) ? c + a : c);
const glassy = (t) => ({ ...t, chrome: "#00000000", hover: veil(t.foreground, "14"), selected: veil(t.foreground, "1f"), popover: veil(t.popover.slice(0, 7), "eb"), edge: "#ffffff24" });
// edge: the glass rim, a faint white hairline on cards, popovers and the selected row.

// Match the first visible tab frame, including the active child of a stack.
function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const frame = paneFrame(child);
    if (frame) return frame;
  }
  return null;
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar is mid-slide: "sidebar.animating" holds when it started; a slide cut short (a reload)
// goes stale after a second instead of blocking the next toggle.
const sliding = () => { const at = shared("sidebar.animating"); return typeof at === "number" && Date.now() - at < 1000; };
// Slides the sidebar shut or open the way Rex does: the panes resize once, and a copy of the sidebar
// slides over them in an overlay window (Herdr lays blocks side by side, so only a window can overlap).
// Closing empties the real sidebar under the copy, slides the copy out, then hides the sidebar; opening
// shows an empty sidebar, slides the copy in over it, then fills it and closes the copy. Shut, the panes
// keep an 8px left margin ("left-gap"). The copy draws the toggle in place (it counter-slides), so it never seems to move.
const GHOST_MS = 200;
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

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

export default class Pane extends View {
  // cmd-b in the like-rex layout sends like-rex-pane.sidebar. Every pane header hears it, so only the
  // focused tab's first pane acts. The loop touches its cx, so a reload ends the old listener.
  init(_props, cx) {
    this.hovered = false;
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        const first = panes().find((x) => x.tab === focused()?.tab)?.pane;
        if (c === "sidebar" && first === props()?.pane) await animateSidebar(cx);
        cx.notify();
      }
    });
  }

  me() {
    return panes().find((p) => p.pane === props()?.pane);
  }

  button(t, id, icon, command, args) {
    return div()
      .id(id)
      .p(3)
      .rounded(4)
      .text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg(`mods/like-rex-pane/${icon}.svg`).size(14));
  }

  render(cx) {
    const t = glassy(theme());
    const p = this.me();
    if (!p) return div();
    const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name || "shell";
    const pic = icon(p.program, 14, t.dim);
    const st = p.status;
    const pane = p.pane;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    // The tab's first pane keeps clear of the macOS window buttons and the floating sidebar toggle whenever
    // the sidebar is too narrow to cover them. The gap follows the sidebar's actual width, so while it
    // slides the title stays put instead of jumping under them.
    const sb = find(layout(), "sidebar");
    const first = !bottom && panes().find((x) => x.tab === p.tab)?.pane === pane;
    const lights = window()?.platform === "macos" && !window()?.fullscreen;
    const sw = !sb || sb.hidden ? 0 : (sb.size?.px ?? 0);
    // Where this header's content starts: the left margin (shut) or the sidebar and its edge (open), then the pane's inset.
    const left = (!sb || sb.hidden ? 8 : sw + 1) + 18;
    // The window buttons, then the floating sidebar toggle (like-rex-chrome) and a little air.
    const clear = (lights ? 82 : 10) + 34;
    const gap = first ? Math.max(0, clear - left) : 0;
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(8)
      .items_center()
      // No fill: the header is part of the card, tinted by the pane frame's background in the layout.
      .text_size(12)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .when(gap > 0, (el) => el.child(div().w(gap).flex_none()))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_none().truncate().max_w(260).font_medium().text_color(t.foreground).child(name))
      .child(div().flex_1().truncate().text_color(t.dim).child(folder(p.cwd)))
      .when(st === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
      .when(st === "blocked", el => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you")))
      .when(st === "done", el => el.child(div().size(7).flex_none().rounded(4).bg(t.done)))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}

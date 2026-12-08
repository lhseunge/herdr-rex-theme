// Spaces and their tabs as one foldable tree; a tab with several panes is one row whose hover lists them.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Popover } from "gpui-base";
import { spaces, machines, agents, panes, terminals, focused, run, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, window, layout } from "herdr";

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

// The sidebar's rail goes by its width, as in the shipped sidebar mods.
// The sidebar is mid-slide: "sidebar.animating" holds when it started; a slide cut short (a reload)
// goes stale after a second instead of blocking the next toggle.
const sliding = () => { const at = shared("sidebar.animating"); return typeof at === "number" && Date.now() - at < 1000; };
const narrow = () => !sliding() && (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

// Same tile colors and avatar rule as the shipped spaces mod, so a space looks the same in both.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const avatar = (name) => /^\p{Extended_Pictographic}️?/u.exec(name)?.[0] ?? ([...name][0]?.toUpperCase() ?? "?");

// Drops a status glyph or spinner an agent puts before its title.
const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]️?(?=\s)|(?!(?:\p{Emoji}️|[#*]⃣))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
const top = (list) => list.reduce((m, s) => ((RANK[s] ?? 0) > (RANK[m] ?? 0) ? s : m), null);

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// A program icon; a shell glyph for programs the table has no picture for.
function paneIcon(p, size, color) {
  return icon(p, size, color) ?? svg("icons/shell.svg").size(size).flex_none().text_color(color);
}

// Any pane's label, as agentLabel does for agents. A shell's title is its prompt's noise: it goes by its program.
function paneLabel(p) {
  if (p.terminal && !p.program?.agent) return p.name || p.program?.name || p.title || "";
  const live = clean(p.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test(live);
  const telling = live && !path && live !== p.terminal && live.toLowerCase() !== p.program?.key;
  return p.name || (telling ? live : p.program?.name || p.title || "");
}

// The group list opens after the pointer rests on its row a moment, and fades in and out quickly.
const POP_DELAY = 350;
const POP_ANIM = 120;
const hoveringPop = (tabId) => shared("like-rex-tree.row") === tabId || shared("like-rex-tree.popHover") === tabId;

// The open group list closes once the pointer is on neither its row nor the list: it fades out first,
// and coming back during the fade keeps it.
async function closePopIfLeft(tabId, cx) {
  const open = shared("like-rex-tree.pop");
  if (!open || open.tab !== tabId || hoveringPop(tabId)) return;
  setShared("like-rex-tree.popClosing", tabId);
  await cx.sleep(POP_ANIM);
  if (shared("like-rex-tree.popClosing") !== tabId) return;
  setShared("like-rex-tree.popClosing", null);
  if (hoveringPop(tabId) || shared("like-rex-tree.pop")?.id !== open.id) return;
  closeOverlay(open.id);
  setShared("like-rex-tree.pop", null);
}

// While the sidebar slides (animateSidebar), a copy of it rides in an overlay window over the panes.
// Only that copy's rows move: they slide in from the left or out to it ("sidebar.ghost").
const GHOST_MS = 200;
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
const FADE = 200;
// A light gray for machine rows: the theme's text color, a little see-through, so it sits between
// the white space names and the muted rows and follows light and dark themes alike.
const light = (t) => (/^#[0-9a-f]{6}$/i.test(t.foreground) ? `${t.foreground}b8` : t.muted);

// How a machine shows here: a name and an icon of the person's choosing, kept in shared state.
// An icon is "svg:<name>", drawn from this mod's icons/ (2.5px strokes, bolder than the shipped glyphs).
const ICONS = ["monitor", "laptop", "server", "hard-drive", "cpu", "database", "cloud", "globe", "home", "building", "terminal", "code",
  "box", "layers", "folder", "git-branch", "flask", "rocket", "zap", "wifi", "shield", "star"].map((n) => `svg:${n}`);
const ICON_NAME = { monitor: "Monitor", laptop: "Laptop", server: "Server", "hard-drive": "Drive", cpu: "Chip", database: "Database",
  cloud: "Cloud", globe: "Globe", home: "Home", building: "Office", terminal: "Terminal", code: "Code", box: "Box", layers: "Layers",
  folder: "Folder", "git-branch": "Branch", flask: "Lab", rocket: "Rocket", zap: "Bolt", wifi: "Network", shield: "Shield", star: "Star" };
const machineLook = (m) => {
  const own = (shared("like-rex-tree.machines") ?? {})[m] ?? {};
  const icon = own.icon?.startsWith("svg:") ? own.icon : (m ? "svg:server" : "svg:monitor");
  return { name: own.name || m || "This computer", icon };
};
const machineIcon = (icon, size) => {
  return svg(`mods/like-rex-tree/icons/${icon.slice(4)}.svg`).size(size).flex_none();
};
const WORD = { working: "Working", blocked: "Needs you", done: "Done", idle: "Idle" };
const short = (cwd) => (cwd ?? "").replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^[A-Za-z]:\\Users\\[^\\]+/, "~");

// A label that says something: the pane's name, the agent's own title, else the program.
function agentLabel(a) {
  const live = clean(a.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test(live);
  const telling = live && !path && live !== a.address && live.toLowerCase() !== a.program?.key;
  return a.pane_name || (telling ? live : a.program?.name || a.address);
}

export default class SpaceTree extends View {
  init(_props, cx) {
    if (props() && "editMachine" in props()) return this.initEdit(cx);
    if (props()?.pop) {
      // Mounted hidden, shown a frame later: that change is what the fade-in animates.
      this.shown = false;
      cx.spawn(async (cx) => { await cx.sleep(16); this.shown = true; cx.notify(); });
      return;
    }
    // Folded node ids (space, tab, agent), kept across restarts.
    try { this.folded = new Set(JSON.parse(localStorage.getItem("folded") ?? "[]")); } catch { this.folded = new Set(); }
    this.entering = new Set();
    this.leaving = new Map();
  }

  toggle(id, cx) {
    this.folded.has(id) ? this.folded.delete(id) : this.folded.add(id);
    localStorage.setItem("folded", JSON.stringify([...this.folded]));
    cx.notify();
  }

  // Rows slide in and out. Each render is compared with the last: a new row mounts squeezed shut and
  // opens a frame later; a removed row stays in its old place as a ghost, folds shut, then goes.
  // Folding a machine or space takes the same path, its rows simply leave.
  slide(entries, cx) {
    const keys = new Set(entries.map((e) => e.key));
    const prev = this.prev;
    this.prev = entries;
    const entering = [], leaving = [];
    if (prev) {
      const before = new Set(prev.map((e) => e.key));
      for (const e of entries) {
        this.leaving.delete(e.key);
        if (e.make && !before.has(e.key)) { this.entering.add(e.key); entering.push(e.key); }
      }
      prev.forEach((e, i) => {
        if (!e.make || keys.has(e.key)) return;
        let after = null;
        for (let j = i - 1; j >= 0; j--) if (keys.has(prev[j].key)) { after = prev[j].key; break; }
        this.leaving.set(e.key, { entry: e, after });
        leaving.push(e.key);
      });
    }
    if (entering.length) cx.spawn(async (cx) => { await cx.sleep(32); entering.forEach((k) => this.entering.delete(k)); cx.notify(); });
    if (leaving.length) cx.spawn(async (cx) => { await cx.sleep(FADE); leaving.forEach((k) => this.leaving.delete(k)); cx.notify(); });
    const ghosts = [...this.leaving.values()];
    const out = ghosts.filter((g) => g.after === null).map((g) => ({ ...g.entry, gone: true }));
    for (const e of entries) {
      out.push(e);
      for (const g of ghosts) if (g.after === e.key) out.push({ ...g.entry, gone: true });
    }
    const motion = { duration: FADE, easing: "ease-in-out" };
    return out.map((e) => {
      if (!e.make) return e.el;
      const shut = e.gone || this.entering.has(e.key);
      return e.make().overflow_hidden().h(shut ? 0 : e.h).opacity(shut ? 0 : 1).transition("height", motion).transition("opacity", motion);
    });
  }

  status(t, s, compact = true) {
    if (s === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
    if (s === "blocked" && compact) return div().size(14).flex_none().rounded(4).bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (s === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    if (s === "done") return div().size(7).mx(3).flex_none().rounded(4).bg(t.done);
    if (s === "idle") return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).mx(3).flex_none();
  }

  // The fold chevron in front of a row, or an empty slot of the same width when there's nothing to fold.
  chevron(t, id, can) {
    const open = !this.folded.has(id);
    return div().id(`fold-${id}`).size(16).flex_none().flex().items_center().justify_center().rounded(4).text_color(t.dim)
      .when(can, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.toggle(id, cx); })
        .child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(11)));
  }

  // One tree row: indent (pad overrides it), chevron (unless the row draws its own at its end), then the content.
  row(t, { id, depth, can, on, onClick, children, lead = true, pad }) {
    return h_flex().id(`row-${id}`).h(depth === 0 ? 32 : 28).flex_none().pl(pad ?? 4 + depth * 16).pr(8).gap(6).rounded(8).border_1().border_color(on ? t.edge : "#00000000").items_center().cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click(onClick)
      .when(lead, (el) => el.child(this.chevron(t, id, can)))
      .children(children);
  }

  // Live sub-agents of an agent, depth first.
  kids(all, addr, depth) {
    return all.filter((k) => k.parent === addr && k.state === "live")
      .flatMap((k) => [{ k, depth }, ...this.kids(all, k.address, depth + 1)]);
  }

  agentRow(t, a, depth, all, shown) {
    const subs = this.kids(all, a.address, depth + 1);
    const open = !this.folded.has(a.address);
    const rows = [this.row(t, {
      id: a.address, depth, can: subs.length > 0, on: a.focused,
      onClick: () => run("pane.focus", { pane: a.pane }),
      children: [
        icon(a.program, 15, t.foreground) ?? div().size(15).flex_none(),
        div().flex_1().min_w(0).truncate().text_color(a.status === "idle" && !a.focused ? t.muted : t.foreground).child(agentLabel(a)),
        ...(subs.length && !open ? [div().text_size(11).text_color(t.dim).child(String(subs.length))] : []),
        this.status(t, a.status, depth > 1),
      ],
    })];
    if (!open) return rows;
    return [...rows, ...subs.map(({ k, depth: d }) => {
      const st = k.status === "error" ? "blocked" : k.status === "done" ? "idle" : k.status;
      return this.row(t, {
        id: k.address, depth: d, can: false, on: k.address === shown,
        onClick: () => run("terminal.peek", { terminal: k.address }),
        children: [
          icon(k.program, 13, t.muted) ?? div().size(13).flex_none(),
          div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(k.name || k.template || k.program?.name || k.address),
          this.status(t, st),
        ],
      });
    })];
  }

  // A tab's row. One pane: that agent or terminal. Several: one grouped row; hovering it lists them.
  tabRows(t, sp, tab, byTab, byTabPanes, all, order) {
    const list = byTab.get(tab.id) ?? [];
    order.push(...list.map((a) => a.address));
    const select = () => { run("space.select", { id: sp.id }); run("tab.select", { id: tab.id }); };
    const on = sp.active && tab.active;
    const ps = byTabPanes.get(tab.id) ?? [];
    if (ps.length > 1) return [this.groupRow(t, sp, tab, ps, on, select)];
    const a = list[0];
    if (a) {
      const subs = this.kids(all, a.address, 1);
      const open = !this.folded.has(a.address);
      const head = this.row(t, {
        id: a.address, depth: 1, can: subs.length > 0, on, lead: false, pad: 8,
        onClick: () => { select(); run("pane.focus", { pane: a.pane }); },
        children: [
          paneIcon(a.program, 15, t.foreground),
          div().flex_1().min_w(0).truncate().text_color(a.status === "idle" && !on ? t.muted : t.foreground).child(tab.named ? tab.name : agentLabel(a)),
          ...(subs.length && !open ? [div().text_size(11).text_color(t.dim).child(String(subs.length))] : []),
          this.status(t, a.status),
          ...(subs.length ? [this.chevron(t, a.address, true)] : []),
        ],
      });
      // Reuse agentRow's sub-agent rows by rendering it and dropping its own head.
      return [head, ...(open ? this.agentRow(t, a, 0, all, focused()?.agent).slice(1) : [])];
    }
    const pane = ps[0];
    return [this.row(t, {
      id: tab.id, depth: 1, can: false, on, lead: false, pad: 8,
      onClick: select,
      children: [
        paneIcon(pane?.program, 15, t.muted),
        div().flex_1().min_w(0).truncate().text_color(on ? t.foreground : t.muted).child(tab.named || !pane ? tab.name : paneLabel(pane)),
        this.status(t, tab.status),
      ],
    })];
  }

  groupRow(t, sp, tab, ps, on, select) {
    // The pane last focused in this tab leads (its icon in front, its name), else the first agent.
    const last = (shared("like-rex-tree.focus") ?? {})[tab.id];
    const lead = ps.find((p) => p.pane === last) ?? ps.find((p) => p.program?.agent) ?? ps[0];
    return this.row(t, {
      id: tab.id, depth: 1, can: false, on, lead: false, pad: 8,
      onClick: select,
      children: [
        // Two icons, one behind the other: the tab holds several panes.
        div().relative().w(15).h(15).flex_none()
          .child(div().absolute().left(4).top(-3).opacity(0.4).child(paneIcon(ps.find((p) => p !== lead)?.program ?? lead.program, 13, t.muted)))
          .child(div().absolute().left(0).top(0).child(paneIcon(lead.program, 15, t.foreground))),
        div().flex_1().min_w(0).truncate().text_color(on ? t.foreground : t.muted).child(tab.named ? tab.name : paneLabel(lead)),
        this.status(t, tab.status),
      ],
    })
      .on_mouse_move((e, cx) => this.enterGroup(e, sp, tab, cx))
      .on_hover((inside, cx) => { if (!inside) this.leaveGroup(tab.id, cx); });
  }

  // The list opens as a window beside the row: windows don't take the keyboard from the terminal.
  // It opens only once the pointer has rested on the row for POP_DELAY, so passing over rows opens nothing.
  enterGroup(e, sp, tab, cx) {
    if (shared("like-rex-tree.row") !== tab.id) setShared("like-rex-tree.row", tab.id);
    this.popBounds = e.bounds;
    const open = shared("like-rex-tree.pop");
    if (open?.tab === tab.id) {
      if (shared("like-rex-tree.popClosing") === tab.id) setShared("like-rex-tree.popClosing", null);
      return;
    }
    if (this.popPending === tab.id) return;
    this.popPending = tab.id;
    cx.spawn(async (cx) => {
      await cx.sleep(POP_DELAY);
      this.popPending = null;
      if (shared("like-rex-tree.row") !== tab.id || shared("like-rex-tree.pop")?.tab === tab.id) return;
      const old = shared("like-rex-tree.pop");
      if (old) closeOverlay(old.id);
      const b = this.popBounds;
      const id = openOverlay({ mod: "like-rex-tree", kind: "window", frame: "none", width: 300, at: { x: b.x + b.width + 12, y: Math.max(8, b.y - 8) }, props: { pop: tab.id, space: sp.id } });
      setShared("like-rex-tree.popClosing", null);
      setShared("like-rex-tree.pop", { id, tab: tab.id });
      cx.notify();
    });
  }

  // Leaving the row gives the pointer a moment to reach the list before it closes.
  leaveGroup(tabId, cx) {
    if (shared("like-rex-tree.row") === tabId) setShared("like-rex-tree.row", null);
    cx.spawn(async (cx) => { await cx.sleep(250); await closePopIfLeft(tabId, cx); });
  }

  // A machine's header: click folds its spaces; hovered, the chevron shows at the end as on space rows.
  machineRow(t, m, list, later) {
    const id = `machine:${m}`;
    const open = !this.folded.has(id);
    const hover = this.hovered === id;
    return h_flex().id(`machine-${m || "here"}`).h(33).pt(6).px(8).flex_none().when(later, (el) => el.mt(16)).items_center().gap(7).rounded(7).text_size(13).font_bold().text_color(light(t)).cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => this.toggle(id, cx))
      // Right-click: rename it or pick its icon (shown here only; the machine itself keeps its name).
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({ mod: "like-rex-tree", kind: "dialog", width: 380, height: 196, props: { editMachine: m } });
      })
      .on_hover((on, cx) => {
        if (on) this.hovered = id;
        else if (this.hovered === id) this.hovered = null;
        cx.notify();
      })
      .child(machineIcon(machineLook(m).icon, 18))
      .child(div().truncate().child(machineLook(m).name))
      .child(div().flex_1())
      // Folded, it says the most urgent state inside.
      .when(!open, (el) => el.child(this.status(t, top(list.map((x) => x.status)))))
      // Hovered: + makes a space on this machine ("" is this computer), then the fold chevron.
      .when(hover, (el) => el.child(div().id(`space-new-${m || "here"}`).size(20).flex_none().flex().items_center().justify_center().rounded(5).text_color(t.dim)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip("New space")
        .on_click((_e, cx) => { cx.stop_propagation(); run("space.new", { machine: m }); })
        .child(svg("mods/workspace-chrome/plus.svg").size(13))))
      .when(hover && list.length > 0, (el) => el.child(this.chevron(t, id, true)));
  }

  spaceRow(t, sp) {
    const open = !this.folded.has(sp.id);
    const tabs = sp.tabs.filter((tab) => !tab.settled || tab.active);
    // Hovered, the row shows its git branch beside the name, then + (new tab) and the fold chevron.
    const hover = this.hovered === sp.id;
    return this.row(t, {
      id: sp.id, depth: 0, can: tabs.length > 0, on: sp.active && (!open || tabs.length === 0), lead: false,
      onClick: () => run("space.select", { id: sp.id }),
      children: [
        div().flex_initial().min_w(0).pl(4).truncate().font_medium().text_color(t.foreground).child(sp.name),
        ...(hover && sp.branch ? [div().flex_initial().min_w(0).truncate().text_size(11).text_color(t.dim).child(sp.branch)] : []),
        div().flex_1(),
        // Folded, the space still says what's most urgent inside.
        ...(open || hover ? [] : [this.status(t, sp.status)]),
        // The layout has no tab bar: a space's new-tab menu sits on its row.
        ...(hover ? [div().id(`tab-new-${sp.id}`).size(20).flex_none().flex().items_center().justify_center().rounded(5).text_color(t.dim)
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .tooltip("New tab")
          .on_click((_e, cx) => {
            cx.stop_propagation();
            run("space.select", { id: sp.id });
            openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 });
          })
          .child(svg("mods/workspace-chrome/plus.svg").size(13))] : []),
        ...(hover && tabs.length > 0 ? [this.chevron(t, sp.id, true)] : []),
      ],
    }).on_hover((on, cx) => {
      if (on) this.hovered = sp.id;
      else if (this.hovered === sp.id) this.hovered = null;
      cx.notify();
    });
  }

  rail(t, sp, colors) {
    return v_flex().flex_1().min_h(0).items_center().gap(4).pt(6).children(sp.map((s) => {
      const color = colors[s.id] ?? "ansi6";
      const fill = color.startsWith("#") ? color : (MARK[color] ?? t[color]);
      return div().id(`rail-${s.id}`).relative().size(30).flex_none().flex().items_center().justify_center().rounded(7)
        .when(s.active, (el) => el.bg(t.selected))
        .when(!s.active, (el) => el.hover((st) => st.bg(t.hover)))
        .tooltip(s.name)
        .on_click(() => run("space.select", { id: s.id }))
        .child(h_flex().size(20).rounded(5).bg(fill).items_center().justify_center().text_size(11).font_bold().text_color("#ffffff").child(avatar(s.name)))
        .when(s.status === "blocked" || s.status === "done" || s.status === "working", (el) =>
          el.child(div().absolute().top(2).right(2).size(7).rounded(4).bg(t[s.status])));
    }));
  }

  // The hover list of a grouped tab: every pane with its folder and state; a click goes there.
  pop(t) {
    const { pop, space, overlay } = props();
    const tab = spaces().find((s) => s.id === space)?.tabs.find((x) => x.id === pop);
    const ps = panes().filter((p) => p.tab === pop);
    const last = (shared("like-rex-tree.focus") ?? {})[pop];
    const close = () => { closeOverlay(overlay); setShared("like-rex-tree.pop", null); setShared("like-rex-tree.popHover", null); };
    const MAX = 12;
    // Its own frame (the window has none) so the whole list fades and slides in, and out again while closing.
    const visible = this.shown && shared("like-rex-tree.popClosing") !== pop;
    const motion = { duration: POP_ANIM, easing: "ease-out" };
    return v_flex().id("pop").relative().w_full().p(6).text_size(13)
      .bg(t.popover).rounded(14).border_1().border_color(t.edge).shadow_lg()
      .left(visible ? 0 : -6).opacity(visible ? 1 : 0).transition("left", motion).transition("opacity", motion)
      .on_hover((inside, cx) => {
        if (inside) { setShared("like-rex-tree.popHover", pop); return; }
        if (shared("like-rex-tree.popHover") === pop) setShared("like-rex-tree.popHover", null);
        cx.spawn(async (cx) => { await cx.sleep(250); await closePopIfLeft(pop, cx); });
      })
      .child(div().px(8).pt(2).pb(6).text_size(12).font_semibold().text_color(t.foreground).truncate().child(tab?.name && tab.named ? tab.name : `${ps.length} panes`))
      .children(ps.slice(0, MAX).map((p) => h_flex().id(`pop-${p.pane}`).px(8).py(5).gap(8).rounded(8).border_1().border_color(p.pane === last ? t.edge : "#00000000").items_start().cursor_pointer()
        .when(p.pane === last, (el) => el.bg(t.selected))
        .hover((s) => s.bg(t.hover))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => {
          run("space.select", { id: space });
          run("tab.select", { id: pop });
          run("pane.focus", { pane: p.pane });
          close();
        })
        .child(div().mt(2).child(paneIcon(p.program, 14, t.foreground)))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().font_medium().text_color(t.foreground).child(paneLabel(p)))
          .when(Boolean(p.cwd), (el) => el.child(div().truncate().text_size(11.5).text_color(t.dim).child(short(p.cwd)))))
        .child(div().flex_none().text_size(11.5).text_color(p.status === "blocked" ? t.blocked : t.dim).child(WORD[p.status] ?? ""))))
      .when(ps.length > MAX, (el) => el.child(div().px(8).pt(2).pb(2).text_size(11.5).text_color(t.dim).child(`+${ps.length - MAX} more`)));
  }

  initEdit(cx) {
    const m = props().editMachine;
    const own = (shared("like-rex-tree.machines") ?? {})[m] ?? {};
    this.pick = machineLook(m).icon;
    this.input = InputState.new({ value: own.name ?? "", placeholder: m || "This computer" });
    this.input.on("submit", () => this.saveEdit());
    this.input.focus();
    cx.timer.after(300, () => this.input.focus());
    this.handle = cx.focus_handle();
  }

  saveEdit(reset = false) {
    const { editMachine: m, overlay } = props();
    const all = { ...(shared("like-rex-tree.machines") ?? {}) };
    const name = this.input.value().trim();
    if (reset) delete all[m];
    else all[m] = { name, icon: this.pick };
    setShared("like-rex-tree.machines", all);
    closeOverlay(overlay);
  }

  // The rename dialog: a name field (empty: the machine's own name) and an icon grid.
  edit(t) {
    const { editMachine: m, overlay } = props();
    const button = (id, text, primary, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
      .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().id("edit-machine").track_focus(this.handle)
      .on_key_down((e, cx) => { if (e.key === "escape") { closeOverlay(overlay); cx.stop_propagation(); } })
      .w_full().p(18).bg(t.popover).text_color(t.foreground).text_size(13)
      .child(div().text_size(15).font_semibold().child(m || "This computer"))
      .child(div().pt(14).pb(7).text_size(11.5).text_color(t.dim).child("Icon and name"))
      // The icon is a dropdown beside the name: a button showing the pick, a list under it while open.
      .child(h_flex().gap(8).items_center()
        .child(Popover.new("me-icon").open(Boolean(this.iconOpen)).anchor("top_left")
          .on_open_change((open, cx) => { this.iconOpen = open; cx.notify(); })
          .trigger(h_flex().id("me-icon-button").h(34).px(9).gap(6).flex_none().items_center().rounded(8).cursor_pointer()
            .bg(this.iconOpen ? t.selected : t.background).text_color(t.foreground)
            .hover((s) => s.bg(t.hover))
            .child(machineIcon(this.pick, 18))
            .child(svg("mods/workspace-chrome/chevron-down.svg").size(11).flex_none().text_color(t.dim)))
          // A fixed-height frame: a scroll area needs a definite height to scroll inside the popover layer.
          .content(div().w(200).h(248).p(4).rounded(12).border_1().border_color(t.edge).shadow_lg().bg(t.popover).child(v_flex().id("me-icon-list").size_full()
            .overflow_y_scrollbar()
            .children(ICONS.map((icon) => h_flex().id(`icon-${icon}`).h(32).px(8).gap(9).flex_none().items_center().rounded(6).cursor_pointer()
              .text_color(icon === this.pick ? t.foreground : t.muted)
              .when(icon === this.pick, (el) => el.bg(t.selected))
              .hover((s) => s.bg(t.hover).text_color(t.foreground))
              .on_click((_e, cx) => { this.pick = icon; this.iconOpen = false; cx.notify(); })
              .child(machineIcon(icon, 18))
              .child(div().flex_1().text_size(12.5).child(ICON_NAME[icon.slice(4)] ?? icon.slice(4)))
              .when(icon === this.pick, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(13).flex_none())))))))
        .child(Input.new(this.input).flex_1().h(34).px(10).rounded(8).bg(t.background).text_size(12.8)))
      .child(h_flex().pt(18).gap(8)
        .child(button("me-reset", "Reset", false, () => this.saveEdit(true)))
        .child(div().flex_1())
        .child(button("me-cancel", "Cancel", false, () => closeOverlay(overlay)))
        .child(button("me-save", "Save", true, () => this.saveEdit())));
  }

  render(cx) {
    const t = glassy(theme());
    if (props() && "editMachine" in props()) return this.edit(t);
    if (props()?.pop) return this.pop(t);
    // Herdr only reports the window's focused pane: remember each tab's last one, for grouped rows and their list.
    const f = focused();
    const seen = shared("like-rex-tree.focus") ?? {};
    if (f?.pane && f.tab && seen[f.tab] !== f.pane) {
      const live = new Set(spaces().flatMap((s) => s.tabs.map((x) => x.id)));
      setShared("like-rex-tree.focus", Object.fromEntries([...Object.entries(seen).filter(([k]) => live.has(k)), [f.tab, f.pane]]));
    }
    const sp = spaces();
    const colors = shared("space.colors") ?? {};
    const collapsed = narrow();
    if (collapsed) {
      return v_flex().size_full().min_h(0).bg(t.chrome).text_size(13)
        .child(this.rail(t, sp, colors))
        .child(h_flex().h(28).flex_none().items_center().justify_center()
          .child(div().id("expand").text_color(t.dim).hover((s) => s.text_color(t.foreground)).on_click(toggleSidebar).child("»")));
    }

    const list = agents();
    const all = terminals();
    const byTab = new Map();
    for (const a of list) byTab.set(a.tab, [...(byTab.get(a.tab) ?? []), a]);
    const byTabPanes = new Map();
    for (const p of panes()) byTabPanes.set(p.tab, [...(byTabPanes.get(p.tab) ?? []), p]);

    // Every machine gets a header (its + makes a space there), even one with no spaces yet:
    // this computer first, then the others by name, as Herdr orders spaces.
    const names = [...new Set(["", ...machines().map((x) => x.name ?? ""), ...sp.map((x) => x.machine ?? "")])]
      .sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
    const order = [];
    // Rows as entries: a key that stays the same across renders, the row's height, and how to draw it
    // (kept so a row that just went can still be drawn while it folds away).
    const entries = [];
    names.forEach((m, i) => {
      const mine = sp.filter((x) => (x.machine ?? "") === m);
      entries.push({ key: `machine:${m}`, el: this.machineRow(t, m, mine, i > 0) });
      // A folded machine hides its spaces; their agents stay in agent.next order.
      if (this.folded.has(`machine:${m}`)) {
        order.push(...mine.flatMap((s) => s.tabs.flatMap((tab) => (byTab.get(tab.id) ?? []).map((a) => a.address))));
        return;
      }
      for (const s of mine) {
        entries.push({ key: s.id, h: 32, make: () => this.spaceRow(t, s) });
        if (this.folded.has(s.id)) {
          order.push(...s.tabs.flatMap((tab) => (byTab.get(tab.id) ?? []).map((a) => a.address)));
          continue;
        }
        for (const tab of s.tabs) {
          if (tab.settled && !tab.active) continue;
          this.tabRows(t, s, tab, byTab, byTabPanes, all, order).forEach((_r, j) => entries.push({
            key: j === 0 ? tab.id : `${tab.id}#${j}`, h: 28,
            make: () => this.tabRows(t, s, tab, byTab, byTabPanes, all, [])[j],
          }));
        }
      }
    });
    const rows = this.slide(entries, cx);
    // agent.next / agent.prev walk the tree top to bottom.
    setAgentOrder(order);

    return ghost(v_flex().size_full().min_h(0).bg(t.chrome).text_size(12)
      .child(v_flex().id("tree").flex_1().min_h(0).px(8).pt(4).pb(14).overflow_y_scrollbar().mode("always").children(rows)));
  }
}

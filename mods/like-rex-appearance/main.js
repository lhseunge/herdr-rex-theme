// The like-rex layout's glass, as one switch. On: the window is see-through and blurred (sidebar and margins
// at 35%, pane cards a dark 30% tint over it). Off: the theme's solid colors, as before the glass.
// Opened as a popup from the sidebar footer's Appearance button; flipping it rewrites layouts/like-rex.json.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, appHome, readTextFile, writeTextFile, checking } from "herdr";

const veil = (c, a) => (/^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) + a : c);
const EDGE = "#ffffff24";
// The tuned glass: window 35% ("59"), the cards' tint 30% ("4c"). The window's color is the dark theme's.
const GLASS = { background: "#17191d59", canvas: "#00000000", pane: "#0000004c" };

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}
const file = () => `${appHome()}/layouts/like-rex.json`;
// Glass is on while the window's background has an alpha.
const isOn = (d) => /^#[0-9a-f]{8}$/i.test(d.colors?.background ?? "");

export default class Appearance extends View {
  init(_props, cx) {
    this.on = true;
    if (checking()) return;
    cx.spawn(async (cx) => {
      this.on = isOn(JSON.parse((await readTextFile(file())) ?? "{}"));
      cx.notify();
    });
  }

  // Rewrites only the look; the rest of the layout stays as it is. A file changed in between is read again.
  async apply(on) {
    for (let tries = 0; tries < 2; tries++) {
      const text = await readTextFile(file());
      if (!text) return;
      const d = JSON.parse(text);
      const pane = find(d, "main")?.content?.pane;
      const colors = { ...(d.colors ?? {}) };
      if (on) {
        Object.assign(colors, { background: GLASS.background, canvas: GLASS.canvas });
        if (pane) pane.background = GLASS.pane;
        d.window_blur = true;
      } else {
        delete colors.background; delete colors.canvas;
        if (pane) pane.background = "background";
        delete d.window_blur;
      }
      d.terminal_opacity = on ? 0 : 1;
      if (Object.keys(colors).length) d.colors = colors; else delete d.colors;
      try { await writeTextFile(file(), JSON.stringify(d, null, 2) + "\n", text); return; } catch {}
    }
  }

  render() {
    const t = theme();
    const toggle = div().id("glass-switch").relative().w(38).h(22).flex_none().rounded(11).cursor_pointer()
      .bg(this.on ? t.accent : veil(t.foreground, "26"))
      .on_click((_e, cx) => {
        this.on = !this.on;
        const on = this.on;
        cx.spawn(() => this.apply(on));
        cx.notify();
      })
      .child(div().id("glass-knob").absolute().top(2).left(this.on ? 18 : 2).size(18).rounded(9).bg("#ffffff").shadow_sm()
        .transition("left", { duration: 160, easing: "ease-out" }));
    return v_flex().id("appearance").size_full().px(16).py(14).gap(12)
      .bg(veil(t.popover, "eb")).rounded(14).border_1().border_color(EDGE)
      .child(div().text_size(13.5).font_semibold().text_color(t.foreground).child("Appearance"))
      .child(h_flex().items_center().gap(10)
        .child(v_flex().flex_1().gap(2)
          .child(div().text_size(12.5).font_medium().text_color(t.foreground).child("Glass"))
          .child(div().text_size(11).text_color(t.dim).child("See-through, blurred window")))
        .child(toggle));
  }
}

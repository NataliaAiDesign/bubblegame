/* The studio template's buttons in place of the game's: every Button, Icon button and Close of a screen becomes an instance of
   the template page's component (Btn_green, Btn_ad, Btn_close...), unchanged but for its label, scaled to the game's button box.
   The template's components are found by name on its page, so this works in any file that has that page. */
const BUBBLE_TEMPLATE_ROLES = ["Button", "Icon button", "Close"];

function bubbleDescriptorTexts(node) {
  const out = node.kind === "text" && node.text ? [node.text.trim()] : [];
  for (const child of node.children || []) out.push(...bubbleDescriptorTexts(child));
  return out.filter(Boolean);
}

async function bubbleTemplateButtons(figma, templatePageName = "Page  template") {
  const page = figma.root.children.find((entry) => entry.name === templatePageName);
  if (!page) throw new Error(`The template page "${templatePageName}" is missing.`);
  await page.loadAsync();
  const components = page.children.filter((node) => node.type === "COMPONENT");
  const byName = (name, wide) => {
    const matches = components.filter((node) => node.name === name);
    if (!matches.length) throw new Error(`The template has no component "${name}".`);
    return matches.sort((a, b) => wide ? b.width - a.width : a.width - b.width)[0];
  };
  const pick = {
    green: byName("Btn_green"), play: byName("Btn_Play"), ad: byName("Btn_ad"), get: byName("Btn_get"),
    blue: byName("Btn_settings", true), short: byName("Btn_short"), close: byName("Btn_close"),
    pause: byName("Btn_pause"), gear: byName("Btn_settings", false), back: byName("Btn_back"),
  };

  async function loadFonts(text) {
    const fonts = text.getStyledTextSegments(["fontName"]).map((segment) => segment.fontName);
    for (const font of fonts) await figma.loadFontAsync(font);
  }

  // A new label in the template's text layer: the same font and box, smaller only when the words would not fit the box. Layers in
  // an instance cannot move or change their sizing, so the words are measured on a scratch text layer outside it.
  async function relabel(instance, label) {
    const text = instance.findOne((node) => node.type === "TEXT");
    if (!text || label === undefined) return;
    await loadFonts(text);
    const room = text.width;
    text.characters = label;
    if (typeof text.fontSize !== "number" || typeof text.fontName !== "object") return;
    const probe = figma.createText();
    probe.fontName = text.fontName;
    probe.fontSize = text.fontSize;
    if (typeof text.letterSpacing === "object") probe.letterSpacing = text.letterSpacing;
    probe.characters = label;
    const needed = probe.width;
    probe.remove();
    if (needed > room) text.fontSize = Math.floor(text.fontSize * room / needed * 10) / 10;
  }

  // Btn_Play's "Level\n16": only the number changes, so the two lines keep their own styles.
  async function setLevel(instance, level) {
    const text = instance.findOne((node) => node.type === "TEXT" && /\d/.test(node.characters));
    if (!text) return;
    await loadFonts(text);
    const match = /\d+/.exec(text.characters);
    text.insertCharacters(match.index + match[0].length, level, "BEFORE");
    text.deleteCharacters(match.index, match.index + match[0].length);
  }

  async function replaceNode(descriptor) {
    if (!BUBBLE_TEMPLATE_ROLES.includes(descriptor.role)) return null;
    const variants = descriptor.roleVariants || {};
    const texts = bubbleDescriptorTexts(descriptor).filter((text) => text !== "AD");
    const label = texts.join(" ");
    let component, apply = null;
    if (descriptor.role === "Close") component = pick.close;
    else if (descriptor.role === "Icon button") {
      component = { Pause: pick.pause, Settings: pick.gear, "Back to title": pick.back }[variants.Icon] || pick.gear;
    } else if (/^Play level (\d+)$/i.test(label)) {
      component = pick.play;
      const level = /(\d+)$/.exec(label)[1];
      apply = (instance) => setLevel(instance, level);
    } else {
      const kind = variants.Kind, small = variants.Size === "Small";
      if (small) component = pick.short;
      else if (kind === "Ad") component = pick.ad;
      else if (kind === "Gold") component = pick.get;
      else if (kind === "Secondary" || kind === "Danger") component = pick.blue;
      else component = pick.green;
      const words = kind === "Gold" && !small ? texts.find((text) => /^\d[\d,]*$/.test(text)) || label : label;
      apply = (instance) => relabel(instance, words);
    }
    const instance = component.createInstance();
    const scale = Math.min(descriptor.w / component.width, descriptor.h / component.height);
    instance.rescale(scale);
    if (apply) await apply(instance);
    return instance;
  }

  return { replaceNode, replacedRoles: BUBBLE_TEMPLATE_ROLES };
}

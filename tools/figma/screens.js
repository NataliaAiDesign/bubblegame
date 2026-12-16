/* Write captured frames into a Figma page as plain screens, the way the studio draws its own: one frame per screen at the app's
   393 x 873 points (1 CSS px = 1 Figma pt, so every size is the app's; a page that scrolls, as tall as its list),
   absolutely placed layers (no auto layout), the painted art as image fills, Baloo 2 text on the palette's text styles, every
   colour bound to the palette's variables. A popup frame keeps the screen under it as its own layers, then the scrim and the popup.
   Runs in the Plugin API with paints.js and render.js's colour helpers loaded first: tools/figma/screens_pack.py packs them. */

const SCREENS_KIND = { f: "frame", t: "text", s: "svg", i: "image" };

async function screensTokens(figma, tokens, scale) {
  const fonts = { 700: { family: "Baloo 2", style: "Bold" }, 800: { family: "Baloo 2", style: "ExtraBold" } };
  await Promise.all(Object.values(fonts).map((font) => figma.loadFontAsync(font)));

  // The palette: the file's "Bubble Burst / Palette" collection, with any colour tokens.json has and it lacks added.
  const api = figma.variables;
  const collectionName = "Bubble Burst / Palette";
  let collection = (await api.getLocalVariableCollectionsAsync()).find((entry) => entry.name === collectionName);
  if (!collection) collection = api.createVariableCollection(collectionName);
  const mode = collection.defaultModeId;
  const byName = new Map((await api.getLocalVariablesAsync("COLOR"))
    .filter((variable) => variable.variableCollectionId === collection.id).map((variable) => [variable.name, variable]));
  const colors = new Map();
  for (const token of tokens.palette) {
    const color = bubbleColor(token.value);
    if (!color) continue;
    let variable = byName.get(token.name);
    if (!variable) {
      variable = api.createVariable(token.name, collection, "COLOR");
      variable.scopes = ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
      variable.setValueForMode(mode, color);
      variable.description = token.usage || "";
      variable.setVariableCodeSyntax("WEB", `var(--p-${token.name.replace(/\//g, "-")})`);
    }
    const actual = variable.valuesByMode[mode];
    if (actual && "r" in actual && bubbleColorKey(actual) === bubbleColorKey(color) && !colors.has(bubbleColorKey(color))) {
      colors.set(bubbleColorKey(color), variable);
    }
  }
  function boundColor(value) {
    const color = bubbleColor(value);
    if (!color) return null;
    const { r, g, b, a } = color;
    const exact = colors.get(bubbleColorKey(color));
    const variable = exact || colors.get(bubbleColorKey({ r, g, b }));
    const paint = { type: "SOLID", color: { r, g, b }, opacity: exact ? 1 : a };
    if (!variable) return paint;
    return { ...figma.variables.setBoundVariableForPaint(paint, "color", variable), opacity: paint.opacity };
  }

  // The type styles, by their tokens.json names, made or brought in line with tokens.json at the canvas's scale (1: the app's points).
  const local = await figma.getLocalTextStylesAsync();
  const styles = new Map();
  for (const token of tokens.type.styles) {
    const style = local.find((entry) => entry.name === token.name) || figma.createTextStyle();
    style.name = token.name;
    style.fontName = fonts[token.weight];
    style.fontSize = Math.round(token.size * scale * 100) / 100;
    style.lineHeight = { unit: "PIXELS", value: Math.round(token.line * scale * 100) / 100 };
    style.description = (token.usage || "") + (scale === 1 ? "" : ` ${token.size} pt in the app; ${style.fontSize} here.`);
    styles.set(token.class, style);
  }
  return { fonts, boundColor, styles };
}

async function renderScreens(figma, data) {
  const page = await figma.getNodeByIdAsync(data.pageId);
  await figma.setCurrentPageAsync(page);
  const { fonts, boundColor, styles } = await screensTokens(figma, data.tokens, data.scale);
  const context = { boundColor, imageHash: (key) => data.hashes[key] || null };
  const report = { frames: [], missingArt: [], fallbackText: 0 };

  async function text(d, css) {
    const layer = figma.createText();
    const weight = bubblePixels(css.fontWeight, 700) >= 750 ? 800 : 700;
    layer.fontName = fonts[weight];
    const style = styles.get(d.textStyle);
    const size = bubblePixels(css.fontSize, 16 * data.scale);
    const line = bubblePixels(css.lineHeight, style ? style.lineHeight.value : Math.round(size * 1.25));
    if (style && style.fontName.style === fonts[weight].style) await layer.setTextStyleIdAsync(style.id);
    else {
      report.fallbackText++;
      layer.fontSize = size;
      layer.lineHeight = { unit: "PIXELS", value: line };
    }
    const tracking = bubblePixels(css.letterSpacing, 0);
    if (tracking) layer.letterSpacing = { unit: "PIXELS", value: tracking };
    layer.characters = d.text || "";
    if (/underline/.test(css.textDecorationLine || "")) {   // a text link (the shop's See all offers): the style stays on
      layer.textDecoration = "UNDERLINE";
      const offset = bubblePixels(css.textUnderlineOffset, 0);
      if (offset) layer.textDecorationOffset = { unit: "PIXELS", value: offset };
    }
    const align = { center: "CENTER", right: "RIGHT", end: "RIGHT", justify: "JUSTIFIED" }[css.textAlign] || "LEFT";
    layer.textAlignHorizontal = align;
    bubbleAssignPaints(layer, "fills", [boundColor(css.webkitTextFillColor || css.color) || boundColor("#ffffff")]);
    const strokeWidth = bubblePixels(css.webkitTextStrokeWidth, 0);
    const strokeColor = bubbleColor(css.webkitTextStrokeColor);
    if (strokeWidth && strokeColor?.a > 0) {
      const outside = /^stroke(?:\s|$)/.test(css.paintOrder || "");
      bubbleAssignPaints(layer, "strokes", [boundColor(strokeColor)]);
      layer.strokeAlign = outside ? "OUTSIDE" : "CENTER";
      layer.strokeWeight = outside ? strokeWidth / 2 : strokeWidth;
    }
    // One line: the text sizes itself, kept where the app draws it. More: the app's width, a little slack, growing down.
    const oneLine = css.whiteSpace === "nowrap" || d.h < line * 1.5;
    if (oneLine) layer.textAutoResize = "WIDTH_AND_HEIGHT";
    else {
      layer.resize(d.w * 1.04 + 2, Math.max(d.h, 1));
      layer.textAutoResize = "HEIGHT";
    }
    return { layer, align, oneLine };
  }

  async function renderNode(d, parent, originX, originY) {
    const kind = SCREENS_KIND[d.k];
    const css = d.css || {};
    const width = Math.max(d.w, 0.01), height = Math.max(d.h, 0.01);
    const descriptor = { kind, css, w: width, h: height, backgroundAssets: d.ba, name: d.n };
    let layer, placed = null;
    if (kind === "text") {
      const made = await text(d, css);
      layer = made.layer;
      parent.appendChild(layer);
      const left = d.x - originX, top = d.y - originY;
      if (made.oneLine) {
        const x = made.align === "CENTER" ? left + (width - layer.width) / 2 : made.align === "RIGHT" ? left + width - layer.width : left;
        placed = [x, top + (height - layer.height) / 2];
      } else {
        placed = [made.align === "CENTER" ? left - (layer.width - width) / 2 : made.align === "RIGHT" ? left - (layer.width - width) : left, top];
      }
    } else if (kind === "svg") {
      layer = figma.createNodeFromSvg(bubbleSvgColors(d.svg));
      parent.appendChild(layer);
      layer.resize(width, height);
    } else if (kind === "image") {
      layer = figma.createRectangle();
      parent.appendChild(layer);
      layer.resize(width, height);
      const hash = data.hashes[d.a];
      if (hash) layer.fills = [{ type: "IMAGE", imageHash: hash, scaleMode: css.objectFit === "contain" ? "FIT" : "FILL" }];
      else report.missingArt.push(d.a);
    } else {
      layer = figma.createFrame();
      layer.fills = [];
      parent.appendChild(layer);
      layer.resizeWithoutConstraints(width, height);
    }
    layer.name = d.n || kind;
    await applyVisuals(figma, layer, descriptor, context);
    if (kind === "frame") for (const child of d.c || []) await renderNode(child, layer, d.x, d.y);
    const x = placed ? placed[0] : d.x - originX, y = placed ? placed[1] : d.y - originY;
    layer.x = x;
    layer.y = y;
    if (d.matrix) {
      const [a, b, c, e] = d.matrix;
      const w = layer.width, h = layer.height, cx = x + w / 2, cy = y + h / 2;
      layer.relativeTransform = [[a, c, cx - (a * w + c * h) / 2], [b, e, cy - (b * w + e * h) / 2]];
    }
    return layer;
  }

  // Each group's title, as the studio's pages have them: the biggest text style (Baloo 2/ExtraBold/52), above its row.
  for (const title of data.titles || []) {
    let node = page.children.find((entry) => entry.type === "TEXT" && entry.name === title.text);
    if (!node) {
      node = figma.createText();
      page.appendChild(node);
      node.fontName = fonts[800];
      node.characters = title.text;
      node.name = title.text;
      node.fills = [boundColor(data.titleColor)];
    }
    await node.setTextStyleIdAsync(styles.get("t-extrabold-52").id);
    node.x = title.x;
    node.y = title.y;
  }

  for (const frame of data.frames) {
    for (const old of page.children.filter((entry) => entry.type === "FRAME" && entry.name === frame.name)) old.remove();
    const [stage, ...rest] = frame.nodes;
    const screen = await renderNode(stage, page, 0, 0);
    for (const node of rest) await renderNode(node, screen, 0, 0);
    screen.name = frame.name;
    screen.clipsContent = true;
    screen.effects = [];   // the stage's shadow is the website's, round the phone
    screen.cornerRadius = 0;
    screen.x = frame.px;
    screen.y = frame.py;
    report.frames.push({ id: screen.id, name: screen.name, layers: screen.findAll(() => true).length });
  }
  report.missingArt = [...new Set(report.missingArt)];
  return report;
}

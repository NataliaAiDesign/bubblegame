/* Render the web capture as native Figma screens. Artwork is imported as image
   fills, while text, icons, containers, sections and components remain editable. */
const BUBBLE_CAPTURE_KEY = "bubbleBurstCapture";
const BUBBLE_SCREEN_WIDTH = 393;
const BUBBLE_SCREEN_HEIGHT = 852;

function bubbleColor(value) {
  if (value && typeof value === "object" && [value.r, value.g, value.b].every(Number.isFinite)) {
    return { r: value.r, g: value.g, b: value.b, a: value.a ?? value.opacity ?? 1 };
  }
  if (typeof value !== "string") return null;
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  // Chrome serialises color-mix() as color(srgb r g b / a); the paint parser reads it.
  if (/^color\(/i.test(value.trim())) return typeof parsePaintColor === "function" ? parsePaintColor(value) : null;
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value);
  if (hex) {
    const normalized = hex[1].length < 5 ? Array.from(hex[1], (c) => c + c).join("") : hex[1];
    const [r, g, b, a = 1] = normalized.match(/../g).map((part) => parseInt(part, 16) / 255);
    return { r, g, b, a };
  }
  const rgb = /^rgba?\((.+)\)$/i.exec(value);
  if (!rgb) return null;
  const [r, g, b, a = "1"] = rgb[1].trim().split(/\s*[,/]\s*|\s+/);
  if ([r, g, b, a].some((part) => !Number.isFinite(parseFloat(part)))) return null;
  const channel = (v) => v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v) / 255;
  return { r: channel(r), g: channel(g), b: channel(b), a: a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a) };
}

/** Figma's SVG import reads rgb()/rgba() but not CSS color(srgb ...), which it draws black. */
function bubbleSvgColors(svg) {
  return String(svg).replace(/color\(srgb\s+([\d.e+-]+)\s+([\d.e+-]+)\s+([\d.e+-]+)(?:\s*\/\s*([\d.e+-]+%?))?\s*\)/gi,
    (_, r, g, b, a) => {
      const alpha = a === undefined ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a);
      const channel = (v) => Math.round(Math.min(1, Math.max(0, parseFloat(v))) * 255);
      return `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${+alpha.toFixed(4)})`;
    });
}

function bubbleColorKey({ r, g, b, a = 1 }) {
  return [r, g, b, a].map((channel) => Math.round(channel * 255)).join("/");
}

function bubblePixels(value, fallback) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function assertBubbleCapture(capture, expectedFrameCount) {
  if (!Array.isArray(capture?.frames) || !capture.frames.length || !capture.assets || typeof capture.assets !== "object") {
    throw new Error("The Bubble Burst capture must include screens and source assets.");
  }
  if (expectedFrameCount && capture.frames.length !== expectedFrameCount) {
    throw new Error(`Expected ${expectedFrameCount} Bubble Burst screens, found ${capture.frames.length}.`);
  }
  if (capture.libraryFrames && !Array.isArray(capture.libraryFrames)) {
    throw new Error("Bubble Burst library samples must be a list of frames.");
  }

  function validate(node, frameId) {
    if (!["frame", "text", "svg", "image"].includes(node?.kind)
        || ![node.x, node.y, node.w, node.h].every(Number.isFinite)
        || node.w < 0 || node.h < 0 || (node.children && !Array.isArray(node.children))) {
      throw new Error(`Invalid layer geometry or kind in "${frameId}".`);
    }
    if (node.kind === "svg" && !/^\s*<svg(?:\s|>)/i.test(node.svg || "")) {
      throw new Error(`Invalid SVG artwork in "${frameId}" on "${node.name}".`);
    }
    for (const key of [node.asset, ...Object.values(node.backgroundAssets || {})].filter(Boolean)) {
      if (typeof capture.assets[key] !== "string" || !capture.assets[key]) {
        throw new Error(`Missing source artwork "${key}" in "${frameId}".`);
      }
    }
    for (const child of node.children || []) validate(child, frameId);
  }

  const ids = new Set();
  for (const frame of [...capture.frames, ...(capture.libraryFrames || [])]) {
    if (!frame?.id || !frame.name || !frame.group || !Array.isArray(frame.nodes) || ids.has(frame.id)) {
      throw new Error("Bubble Burst screens require a unique id, name, group and layer list.");
    }
    for (const node of frame.nodes) validate(node, frame.id);
    ids.add(frame.id);
  }
}

async function prepareBubbleTokens(figma, tokens, created) {
  const weightAliases = {
    normal: 400, regular: 400, medium: 500, semibold: 600,
    bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900,
  };
  const availableFonts = await figma.listAvailableFontsAsync();
  const fonts = new Map();
  for (const { fontName } of availableFonts) {
    if (!["Nunito", "Nunito Variable"].includes(fontName.family)) continue;
    const weight = weightAliases[fontName.style.toLowerCase().replace(/[\s-]/g, "")];
    if (!weight || (fonts.has(weight) && fonts.get(weight).family === "Nunito")) continue;
    fonts.set(weight, fontName);
  }
  if (!fonts.size) throw new Error("Nunito is required for editable Bubble Burst text. Enable the font and run the plugin again.");

  const fontLoads = new Map();
  async function fontFor(weight) {
    const nearest = [...fonts.keys()].sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0];
    const font = fonts.get(nearest);
    if (!fontLoads.has(nearest)) fontLoads.set(nearest, figma.loadFontAsync(font));
    await fontLoads.get(nearest);
    return font;
  }

  const colors = new Map();
  if (tokens?.palette?.length) {
    const api = figma.variables;
    const name = "Bubble Burst / Palette";
    const collections = await api.getLocalVariableCollectionsAsync();
    let collection = collections.find((entry) => [name, name + " (capture)"].includes(entry.name)
      && entry.getSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY) === "palette");
    if (!collection) {
      collection = api.createVariableCollection(collections.some((entry) => entry.name === name) ? name + " (capture)" : name);
      collection.setSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY, "palette");
      created.collection = collection;
    }
    const variables = await api.getLocalVariablesAsync("COLOR");
    const byName = new Map(variables.filter((variable) => variable.variableCollectionId === collection.id).map((variable) => [variable.name, variable]));
    const mode = collection.defaultModeId;
    for (const token of tokens.palette) {
      const color = bubbleColor(token.value);
      if (!color) continue;
      let variable = byName.get(token.name);
      if (!variable) {
        variable = api.createVariable(token.name, collection, "COLOR");
        if (!created.collection) created.variables.push(variable);
        variable.scopes = ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
        variable.setValueForMode(mode, color);
        if (variable.setVariableCodeSyntax) variable.setVariableCodeSyntax("WEB", `var(--p-${token.name.replace(/\//g, "-")})`);
      }
      const actual = variable.valuesByMode[mode];
      if (actual && "r" in actual && bubbleColorKey(actual) === bubbleColorKey(color) && !colors.has(bubbleColorKey(color))) {
        colors.set(bubbleColorKey(color), variable);
      }
    }
  }

  function boundColor(colorValue) {
    const color = bubbleColor(colorValue);
    if (!color) return null;
    const { r, g, b, a } = color;
    const exact = colors.get(bubbleColorKey(color));
    const variable = exact || colors.get(bubbleColorKey({ r, g, b }));
    const paint = { type: "SOLID", color: { r, g, b }, opacity: exact ? 1 : a };
    return variable ? figma.variables.setBoundVariableForPaint(paint, "color", variable) : paint;
  }

  const styles = new Map();
  const localStyles = await figma.getLocalTextStylesAsync();
  for (const token of tokens?.type?.styles || []) {
    const font = await fontFor(token.weight);
    const matches = (style) => style.fontName.family === font.family && style.fontName.style === font.style
      && style.fontSize === token.size && style.lineHeight.unit === "PIXELS" && style.lineHeight.value === token.line
      && style.letterSpacing?.value === 0;
    const candidates = localStyles.filter((style) => style.name === token.name || style.name === `Bubble Burst/${token.name}`);
    let style = candidates.find(matches);
    if (!style) {
      style = figma.createTextStyle();
      created.styles.push(style);
      style.name = candidates.some((entry) => entry.name === token.name) ? `Bubble Burst/${token.name}` : token.name;
      style.fontName = font;
      style.fontSize = token.size;
      style.lineHeight = { unit: "PIXELS", value: token.line };
      style.description = token.usage || "";
    }
    styles.set(`${token.weight}/${token.size}/${token.line}`, style);
  }
  return { boundColor, fontFor, styles };
}

function inspectBubblePage(page) {
  const count = { FRAME: 0, TEXT: 0, INSTANCE: 0, VECTOR: 0, RECTANGLE: 0 };
  const screens = [];
  function walk(node) {
    if (Object.prototype.hasOwnProperty.call(count, node.type)) count[node.type]++;
    for (const child of node.children || []) walk(child);
  }
  for (const section of page.children) {
    if (section.type !== "SECTION") continue;
    for (const screen of section.children) {
      const screenId = screen.getSharedPluginData("bubbleburst", "bubbleBurstFrame");
      if (!screenId) continue;
      screens.push({ id: screenId, nodeId: screen.id, name: screen.name, width: screen.width, height: screen.height });
      walk(screen);
    }
  }
  return { pageId: page.id, sections: page.children.filter((node) => node.type === "SECTION").length, screens, counts: count };
}

async function renderBubbleCapture(figma, capture, options = {}) {
  assertBubbleCapture(capture, options.expectedFrameCount);
  if (options.expectedFileKey && figma.fileKey && options.expectedFileKey !== figma.fileKey) {
    throw new Error("Open the intended Figma file before running the Bubble Burst import.");
  }

  const runId = options.runId || "bubble-burst-dragon-rescue-v1";
  const pageName = options.pageName || "Bubble Burst / Screens";
  const existing = figma.root.children.find((entry) => entry.name === pageName);
  if (existing) {
    if (existing.getSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY) !== runId || existing.getSharedPluginData("bubbleburst", "bubbleBurstStatus") !== "complete") {
      throw new Error(`A page named "${pageName}" already exists. The importer leaves existing pages untouched.`);
    }
    await existing.loadAsync();
    const report = inspectBubblePage(existing);
    if (report.screens.length !== capture.frames.length || capture.frames.some((frame) => !report.screens.some((item) => item.id === frame.id))) {
      throw new Error("The prior Bubble Burst import has changed. The importer leaves edited pages untouched.");
    }
    const libraryPageId = existing.getSharedPluginData("bubbleburst", "bubbleBurstLibraryPage") || null;
    if (libraryPageId && !figma.root.children.some((entry) => entry.id === libraryPageId)) {
      throw new Error("The prior Bubble Burst component page is missing. The importer leaves edited pages untouched.");
    }
    await figma.setCurrentPageAsync(existing);
    return { ...report, libraryPageId, reused: true };
  }

  const originalPage = figma.currentPage;
  const created = { collection: null, variables: [], styles: [] };
  let page;
  let library;
  try {
    const { boundColor, fontFor, styles } = await prepareBubbleTokens(figma, options.tokens, created);
    const images = new Map();
    function imageHash(key) {
      if (!images.has(key)) {
        const data = capture.assets[key];
        if (!data) throw new Error(`Bubble Burst artwork "${key}" is missing.`);
        images.set(key, figma.createImage(figma.base64Decode(data.replace(/^data:[^,]+,/, ""))).hash);
      }
      return images.get(key);
    }
    const context = { figma, assets: capture.assets, imageHash, boundColor, runId };
    const visuals = options.applyVisuals || (typeof applyVisuals === "function" ? applyVisuals : null);
    if (!visuals) throw new Error("The Bubble Burst import is missing its visual renderer.");

    async function renderNode(descriptor, parent, settings = {}) {
      const { kind, css = {}, children = [], x, y, w, h, asset } = descriptor;
      const { originX = 0, originY = 0, skipComponent = false,
        instanceFactory = library?.instantiate } = settings;
      const width = Math.max(w, 0.01), height = Math.max(h, 0.01);
      let layer = !skipComponent && instanceFactory ? await instanceFactory(descriptor) : null;
      if (layer) {
        parent.appendChild(layer);
        if (Math.abs(layer.width - width) > 0.1 || Math.abs(layer.height - height) > 0.1) {
          layer.resizeWithoutConstraints(width, height);
        }
      } else {
        if (kind === "frame") {
          layer = figma.createFrame();
          layer.fills = [];
        } else if (kind === "text") {
          layer = figma.createText();
          const weight = bubblePixels(css.fontWeight, 400);
          const size = bubblePixels(css.fontSize, 16);
          const line = bubblePixels(css.lineHeight, Math.round(size * 1.2));
          const tracking = bubblePixels(css.letterSpacing, 0);
          const font = await fontFor(weight);
          layer.fontName = font;
          const style = styles.get(`${weight}/${size}/${line}`);
          if (style && !tracking) await layer.setTextStyleIdAsync(style.id);
          else {
            layer.fontSize = size;
            layer.lineHeight = { unit: "PIXELS", value: line };
            layer.letterSpacing = { unit: "PIXELS", value: tracking };
          }
          layer.textAutoResize = "NONE";
          layer.characters = descriptor.text || "";
          const align = css.textAlign === "justify" ? "JUSTIFIED" : css.textAlign?.toUpperCase();
          if (["LEFT", "RIGHT", "CENTER", "JUSTIFIED"].includes(align)) layer.textAlignHorizontal = align;
          layer.fills = [boundColor(css.webkitTextFillColor || css.color) || boundColor("#000000")];
          const strokeWidth = bubblePixels(css.webkitTextStrokeWidth, 0);
          const strokeColor = bubbleColor(css.webkitTextStrokeColor);
          if (strokeWidth && strokeColor?.a > 0) {
            const outside = /^stroke(?:\s|$)/.test(css.paintOrder || "");
            layer.strokes = [boundColor(strokeColor)];
            layer.strokeAlign = outside ? "OUTSIDE" : "CENTER";
            layer.strokeWeight = outside ? strokeWidth / 2 : strokeWidth;
          }
        } else if (kind === "svg") {
          layer = figma.createNodeFromSvg(bubbleSvgColors(descriptor.svg));
        } else {
          layer = figma.createRectangle();
          if (!asset) throw new Error(`Missing asset for image layer "${descriptor.name}".`);
          const scaleMode = ["contain", "scale-down"].includes(css.objectFit) ? "FIT" : "FILL";
          layer.fills = [{ type: "IMAGE", imageHash: imageHash(asset), scaleMode }];
        }
        parent.appendChild(layer);
        if (kind === "svg") layer.resize(width, height);
        else layer.resizeWithoutConstraints(width, height);
        await visuals(figma, layer, descriptor, context);
        for (const child of children) {
          await renderNode(child, layer, { originX: x, originY: y, skipComponent: skipComponent === true, instanceFactory });
        }
      }
      layer.name = descriptor.name || kind;
      layer.x = x - originX;
      layer.y = y - originY;
      return layer;
    }

    if (typeof createCapturedComponentLibrary === "function") {
      library = await createCapturedComponentLibrary([...capture.frames, ...(capture.libraryFrames || [])], renderNode, context);
    }

    page = figma.createPage();
    page.name = pageName;
    page.setSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY, runId);
    page.setSharedPluginData("bubbleburst", "bubbleBurstStatus", "building");
    await figma.setCurrentPageAsync(page);

    const grouped = new Map();
    for (const frame of capture.frames) {
      if (!grouped.has(frame.group)) grouped.set(frame.group, []);
      grouped.get(frame.group).push(frame);
    }
    const margin = 48, gap = 56, strideX = BUBBLE_SCREEN_WIDTH + gap, strideY = BUBBLE_SCREEN_HEIGHT + gap;
    let sectionY = 0;
    for (const [group, frames] of grouped) {
      const columns = Math.min(5, frames.length);
      const rows = Math.ceil(frames.length / columns);
      const section = figma.createSection();
      section.name = group;
      section.x = 0;
      section.y = sectionY;
      const sectionHeight = rows * strideY - gap + margin * 2;
      section.resizeWithoutConstraints(columns * strideX - gap + margin * 2, sectionHeight);
      sectionY += sectionHeight + 160;

      for (const [index, descriptor] of frames.entries()) {
        const screen = figma.createFrame();
        section.appendChild(screen);
        screen.name = descriptor.name;
        screen.resizeWithoutConstraints(BUBBLE_SCREEN_WIDTH, BUBBLE_SCREEN_HEIGHT);
        screen.x = margin + (index % columns) * strideX;
        screen.y = margin + Math.floor(index / columns) * strideY;
        screen.fills = [];
        screen.clipsContent = true;
        screen.setSharedPluginData("bubbleburst", "bubbleBurstFrame", descriptor.id);
        for (const node of descriptor.nodes) await renderNode(node, screen);
      }
    }
    const report = inspectBubblePage(page);
    if (report.screens.length !== capture.frames.length || !report.counts.TEXT) {
      throw new Error("The Bubble Burst import did not create every screen with editable text.");
    }
    const libraryPageId = library?.page?.id || null;
    if (libraryPageId) page.setSharedPluginData("bubbleburst", "bubbleBurstLibraryPage", libraryPageId);
    page.setSharedPluginData("bubbleburst", "bubbleBurstStatus", "complete");
    figma.currentPage.selection = [];
    const firstScreen = page.children[0]?.children[0];
    if (firstScreen) figma.viewport.scrollAndZoomIntoView([firstScreen]);
    return {
      ...report,
      libraryPageId,
      componentIds: library?.componentIds || [],
      componentSetIds: library?.setIds || [],
      componentWarnings: library?.warnings || [],
      assetCount: images.size,
      reused: false,
    };
  } catch (error) {
    await figma.setCurrentPageAsync(originalPage);
    if (page) page.remove();
    if (library?.created && library.page) library.page.remove();
    for (const style of created.styles) style.remove();
    for (const variable of created.variables) variable.remove();
    if (created.collection) created.collection.remove();
    throw error;
  }
}

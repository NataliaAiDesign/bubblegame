/* Render the web capture as native Figma screens. Artwork is imported as image
   fills, while text, icons, containers, sections and components remain editable. */
const BUBBLE_CAPTURE_KEY = "bubbleBurstCapture";
// The studio template's screen sizes: the masters, then the two sizes the Visualization shows them at.
const BUBBLE_SCREEN_WIDTH = 1080;
const BUBBLE_SCREEN_HEIGHT = 1920;
const BUBBLE_PHONE_TALL = [1080, 2400];
const BUBBLE_TABLET = [1440, 1920];
const BUBBLE_TEMPLATE_PAGE = "Page  template";

/* The template's UI screens, in its order, each with the Bubble Burst frame that plays its part (Home: the journey map; Pause:
   leave; You won: complete; You failed: Continue? and Level failed; Drill: Buy powerup; Star Chest: the Egg Chest, and its opening).
   Frames the template has no screen for are listed separately, under Bubble Burst only. */
const BUBBLE_TEMPLATE_ROWS = [
  ["loading", "home", "settings", "game-start", "leave", "complete", "continue", "failed", "streak", "buy"],
  ["chest-info", "chest-opening", "chest-open", "chest-doubled", "rate", "exit"],
];
const BUBBLE_ONLY_ROWS = [
  ["game-tutorial", "game-aim", "game-eggs", "game-low", "game-picker", "game-fire", "game-obstacles", "game-hint"],
  ["home-first", "home-end", "chest-locked", "restart", "debug"],
];

/* A size of the capture's text, in the key the text styles are found by. */
function bubbleTypeKey(weight, size, line) {
  return `${weight}/${Number(size).toFixed(1)}/${Number(line).toFixed(1)}`;
}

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

async function prepareBubbleTokens(figma, tokens, created, scale = 1) {
  const weightAliases = {
    normal: 400, regular: 400, medium: 500, semibold: 600,
    bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900,
  };
  const availableFonts = await figma.listAvailableFontsAsync();
  const fonts = new Map();
  for (const { fontName } of availableFonts) {
    if (fontName.family !== "Baloo 2") continue;
    const weight = weightAliases[fontName.style.toLowerCase().replace(/[\s-]/g, "")];
    if (!weight || fonts.has(weight)) continue;
    fonts.set(weight, fontName);
  }
  if (!fonts.size) throw new Error("Baloo 2 is required for editable Bubble Burst text. Enable the font and run the plugin again.");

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
    if (!variable) return paint;
    // The bound paint keeps its own opacity (a palette colour at an opacity); bubbleAssignPaints makes Figma keep it too.
    return { ...figma.variables.setBoundVariableForPaint(paint, "color", variable), opacity: paint.opacity };
  }

  const styles = new Map();
  const localStyles = await figma.getLocalTextStylesAsync();
  for (const token of tokens?.type?.styles || []) {
    const font = await fontFor(token.weight);
    // The masters are drawn at 1080 / 393 of the app's points, so a style's size is the token's times that.
    const size = Math.round(token.size * scale * 100) / 100, line = Math.round(token.line * scale * 100) / 100;
    const matches = (style) => style.fontName.family === font.family && style.fontName.style === font.style
      && Math.abs(style.fontSize - size) < 0.01 && style.lineHeight.unit === "PIXELS" && Math.abs(style.lineHeight.value - line) < 0.01
      && style.letterSpacing?.value === 0;
    const candidates = localStyles.filter((style) => style.name === token.name || style.name === `Bubble Burst/${token.name}`);
    let style = candidates.find(matches);
    if (!style) {
      style = figma.createTextStyle();
      created.styles.push(style);
      style.name = candidates.some((entry) => entry.name === token.name) ? `Bubble Burst/${token.name}` : token.name;
      style.fontName = font;
      style.fontSize = size;
      style.lineHeight = { unit: "PIXELS", value: line };
      style.description = (token.usage ? token.usage + " " : "") + (scale === 1 ? "" :
        `${token.size} pt in the app (393 pt wide), ${size} on the 1080 canvas.`);
    }
    styles.set(bubbleTypeKey(token.weight, token.size * scale, token.line * scale), style);
  }
  return { boundColor, fontFor, styles };
}

/* The painted artwork's Figma names (design-system/components.md): a set and its variant, or a single component. */
const BUBBLE_ASSET_NAMES = {
  "dragon-idle": ["Dragon", "Mood=Idle, Pose=Standing, Eyes=Open"], "dragon-happy": ["Dragon", "Mood=Happy, Pose=Standing, Eyes=Open"],
  "dragon-sad": ["Dragon", "Mood=Sad, Pose=Standing, Eyes=Open"], "dragon-wondering": ["Dragon", "Mood=Wondering, Pose=Standing, Eyes=Open"],
  "dragon-flying": ["Dragon", "Mood=Happy, Pose=Flying, Eyes=Open"], "dragon-shooter": ["Dragon", "Mood=Idle, Pose=Shooter, Eyes=Open"],
  "dragon-idle-blink": ["Dragon", "Mood=Idle, Pose=Standing, Eyes=Closed"], "dragon-sad-blink": ["Dragon", "Mood=Sad, Pose=Standing, Eyes=Closed"],
  "dragon-wondering-blink": ["Dragon", "Mood=Wondering, Pose=Standing, Eyes=Closed"],
  "dragon-flying-blink": ["Dragon", "Mood=Happy, Pose=Flying, Eyes=Closed"], "dragon-shooter-blink": ["Dragon", "Mood=Idle, Pose=Shooter, Eyes=Closed"],
  "egg-red": ["Egg", "Tint=Red"], "egg-yellow": ["Egg", "Tint=Yellow"], "egg-teal": ["Egg", "Tint=Blue"],
  "chest-closed": ["Chest", "Open=False"], "chest-open": ["Chest", "Open=True"],
  "pu-swap": ["Powerup icon", "Kind=Swap"], "pu-rainbow": ["Powerup icon", "Kind=Rainbow"], "pu-fire": ["Powerup icon", "Kind=Fire"],
  "pu-mega": ["Powerup icon", "Kind=Mega"], "pu-plus10": ["Powerup icon", "Kind=Plus10"],
  "level-glass": ["Level bubble", "State=Open"], "level-gold": ["Level bubble", "State=Current"], "level-dim": ["Level bubble", "State=Locked"],
  coin: ["Coin"], star: ["Star"], "streak-fire": ["Flame"], "trail-light": ["Trail light"], ripple: ["Ripple"],
  "ribbon-pink": ["Ribbon"], confetti: ["Confetti"], "hatchling-bubble": ["Hatchling"], "studio-logo": ["Studio logo"],
  sky: ["Sky"], "title-wordmark": ["Logo"],
};

function inspectBubblePage(page) {
  const count = { FRAME: 0, TEXT: 0, INSTANCE: 0, VECTOR: 0, RECTANGLE: 0, COMPONENT: 0 };
  const screens = [];
  function walk(node) {
    if (Object.prototype.hasOwnProperty.call(count, node.type)) count[node.type]++;
    if (node.type !== "INSTANCE") for (const child of node.children || []) walk(child);
  }
  for (const screen of page.children) {
    const screenId = screen.getSharedPluginData("bubbleburst", "bubbleBurstFrame");
    if (!screenId || screen.type !== "COMPONENT") continue;  // instances in the Visualization carry the same data
    screens.push({ id: screenId, nodeId: screen.id, name: screen.name, width: screen.width, height: screen.height });
  }
  for (const node of page.children) walk(node);
  const visualizations = page.children.filter((node) => node.type === "GROUP" && node.name.startsWith("Visualization"));
  return { pageId: page.id, visualizations: visualizations.map((node) => node.id), screens, counts: count };
}

/* One page, laid out like the studio's template page: Assets to export (the painted artwork, one component each), Components
   (the game's components), UI screens (each screen a component, by group) and Visualization (every screen again, as instances). */
async function renderBubbleCapture(figma, capture, options = {}) {
  assertBubbleCapture(capture, options.expectedFrameCount);
  if (options.expectedFileKey && figma.fileKey && options.expectedFileKey !== figma.fileKey) {
    throw new Error("Open the intended Figma file before running the Bubble Burst import.");
  }

  const runId = options.runId || "bubble-burst-dragon-rescue-v1";
  const pageName = options.pageName || "Bubble Burst";
  const existing = figma.root.children.find((entry) => entry.name === pageName);
  if (existing) {
    if (existing.getSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY) !== runId
        || existing.getSharedPluginData("bubbleburst", "bubbleBurstStatus") !== "complete") {
      throw new Error(`A page named "${pageName}" already exists. The importer leaves existing pages untouched.`);
    }
    await existing.loadAsync();
    return { ...inspectBubblePage(existing), reused: true };
  }

  const originalPage = figma.currentPage;
  const created = { collection: null, variables: [], styles: [] };
  let page;
  try {
    const scale = options.scale || 1;
    const { boundColor, fontFor, styles } = await prepareBubbleTokens(figma, options.tokens, created, scale);
    const images = new Map();
    function imageHash(key) {
      if (!images.has(key)) {
        const data = capture.assets[key];
        if (!data) throw new Error(`Bubble Burst artwork "${key}" is missing.`);
        images.set(key, figma.createImage(figma.base64Decode(data.replace(/^data:[^,]+,/, ""))).hash);
      }
      return images.get(key);
    }
    const visuals = options.applyVisuals || (typeof applyVisuals === "function" ? applyVisuals : null);
    if (!visuals) throw new Error("The Bubble Burst import is missing its visual renderer.");

    page = figma.createPage();
    page.name = pageName;
    page.setSharedPluginData("bubbleburst", BUBBLE_CAPTURE_KEY, runId);
    page.setSharedPluginData("bubbleburst", "bubbleBurstStatus", "building");
    await figma.setCurrentPageAsync(page);

    /* The template page's chrome: its canvas colour, its zone titles (Baloo 2 ExtraBold 200, white) and the dashed panel round its
       Visualization. With the template in the file they are copied from it, so the two pages match. */
    const template = figma.root.children.find((entry) => entry.name === BUBBLE_TEMPLATE_PAGE) || null;
    if (template) await template.loadAsync();
    const templateTitle = template?.findOne((node) => node.type === "TEXT" && node.parent === template && node.characters === "UI screens");
    const templatePanel = template?.findOne((node) => node.type === "RECTANGLE" && node.name === "Frame" && node.parent?.name === "Visualization");
    if (template) page.backgrounds = template.backgrounds;
    const titleFont = await fontFor(800);
    if (templateTitle) await figma.loadFontAsync(templateTitle.fontName);
    function title(text, x, y, parent = page, size = 200) {
      const node = templateTitle ? templateTitle.clone() : figma.createText();
      parent.appendChild(node);
      if (!templateTitle) {
        node.fontName = titleFont;
        node.fontSize = size;
        node.fills = [boundColor("#ffffff") || { type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
      }
      node.characters = text;
      node.name = text;
      node.x = x;
      node.y = y;
      return node;
    }
    // The template's spacing: zones 1200 apart, their content 600 below the title, screens 110 apart in rows 536 apart.
    const left = 565, zoneGap = 1200, titleGap = 600, screenGap = 110, rowGap = 536;
    let zoneWidth = 0;
    for (const rows of [BUBBLE_TEMPLATE_ROWS, BUBBLE_ONLY_ROWS]) for (const row of rows) {
      zoneWidth = Math.max(zoneWidth, row.length * (BUBBLE_TABLET[0] + screenGap) - screenGap);
    }
    const bottom = () => page.children.reduce((max, node) => Math.max(max, node.y + node.height), 0);
    async function heading(text, y) {
      title(text, left, y);
      return y + titleGap;
    }

    // Assets to export: each painted picture once, as a component with its image fill; the screens use instances of them.
    let y = await heading("Assets to export", 0);
    const assetComponents = new Map();
    const assetGroups = new Map();
    for (const key of Object.keys(capture.assets).sort()) {
      const id = key.replace(/^.*\//, "").replace(/\.[a-z]+$/i, "");
      const [setName, variant] = BUBBLE_ASSET_NAMES[id] || [id];
      const hash = imageHash(key);
      const size = await figma.getImageByHash(hash).getSizeAsync();
      const component = figma.createComponent();
      page.appendChild(component);
      component.name = variant || setName;
      component.resizeWithoutConstraints(Math.round(size.width / 2 * scale), Math.round(size.height / 2 * scale));
      component.fills = [{ type: "IMAGE", imageHash: hash, scaleMode: "FIT" }];
      component.description = `Painted artwork app/art/${id}.png (design-system/art.json). An image fill, not tokens.`;
      assetComponents.set(key, component);
      if (!assetGroups.has(setName)) assetGroups.set(setName, []);
      assetGroups.get(setName).push(component);
    }
    const assetTiles = [];
    for (const [setName, members] of assetGroups) {
      if (members.length === 1 && members[0].name === setName) { assetTiles.push(members[0]); continue; }
      const set = figma.combineAsVariants(members, page);
      set.name = setName;
      bubbleSetGrid(set, 2400 * scale);
      assetTiles.push(set);
    }
    bubbleZoneGrid(assetTiles, zoneWidth, 0);
    for (const tile of assetTiles) { tile.x += left; tile.y += y; }

    // Components: the game's components, captured once each; buttons the studio template supplies are not drawn again.
    y = await heading("Components", bottom() + zoneGap);
    const context = { figma, assets: capture.assets, imageHash, boundColor, runId, libraryPageId: page.id, zoneWidth, zoneX: left, zoneY: y, setWidth: 2400 * scale,
      skipRoles: new Set(options.replacedRoles || []), replaceNode: options.replaceNode || null };
    let library = null;

    async function renderNode(descriptor, parent, settings = {}) {
      const { kind, css = {}, children = [], x, y, w, h, asset } = descriptor;
      const { originX = 0, originY = 0, skipComponent = false,
        instanceFactory = library?.instantiate } = settings;
      const width = Math.max(w, 0.01), height = Math.max(h, 0.01);
      const replaced = context.replaceNode && skipComponent !== "root" ? await context.replaceNode(descriptor) : null;
      if (replaced) {
        parent.appendChild(replaced);
        replaced.x = x - originX + (width - replaced.width) / 2;
        replaced.y = y - originY + (height - replaced.height) / 2;
        // A template button keeps its own size, so where the game's button would stretch it stays centred instead.
        const [horizontal, vertical] = descriptor.constraints || [];
        constrain(replaced, { constraints: horizontal && [horizontal === "STRETCH" ? "CENTER" : horizontal, vertical === "STRETCH" ? "CENTER" : vertical] });
        return replaced;
      }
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
          const style = styles.get(bubbleTypeKey(weight, size, line));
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
          bubbleAssignPaints(layer, "fills", [boundColor(css.webkitTextFillColor || css.color) || boundColor("#000000")]);
          const strokeWidth = bubblePixels(css.webkitTextStrokeWidth, 0);
          const strokeColor = bubbleColor(css.webkitTextStrokeColor);
          if (strokeWidth && strokeColor?.a > 0) {
            const outside = /^stroke(?:\s|$)/.test(css.paintOrder || "");
            bubbleAssignPaints(layer, "strokes", [boundColor(strokeColor)]);
            layer.strokeAlign = outside ? "OUTSIDE" : "CENTER";
            layer.strokeWeight = outside ? strokeWidth / 2 : strokeWidth;
          }
        } else if (kind === "svg") {
          layer = figma.createNodeFromSvg(bubbleSvgColors(descriptor.svg));
        } else {
          if (!asset) throw new Error(`Missing asset for image layer "${descriptor.name}".`);
          const art = assetComponents.get(asset);
          layer = art ? art.createInstance() : figma.createRectangle();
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
      if (layer.type !== "INSTANCE" || kind !== "image") layer.name = descriptor.name || kind;
      layer.x = x - originX;
      layer.y = y - originY;
      if (descriptor.matrix) {
        // Turn the layer about its centre, as CSS does: the capture's x, y, w, h are its own, unturned box.
        const [a, b, c, d] = descriptor.matrix;
        const cx = x - originX + width / 2, cy = y - originY + height / 2;
        layer.relativeTransform = [[a, c, cx - (a * width + c * height) / 2], [b, d, cy - (b * width + d * height) / 2]];
      }
      constrain(layer, descriptor);
      return layer;
    }

    /* How a layer follows its parent when an instance is resized to 1080 x 2400 or 1440 x 1920 (tools/figma/adapt.py). */
    function constrain(layer, descriptor) {
      const [horizontal, vertical] = descriptor.constraints || [];
      const parent = layer.parent;
      if (!horizontal || !parent || !["FRAME", "COMPONENT"].includes(parent.type) || (parent.layoutMode || "NONE") !== "NONE") return;
      layer.constraints = { horizontal, vertical };
    }

    if (typeof createCapturedComponentLibrary === "function") {
      library = await createCapturedComponentLibrary([...capture.frames, ...(capture.libraryFrames || [])], renderNode, context);
    }

    /* A row of masters: each screen a 1080 x 1920 component named as its frame, drawn from the 393 x 699 capture. */
    const byId = new Map(capture.frames.map((frame) => [frame.id, frame]));
    const listed = new Set([...BUBBLE_TEMPLATE_ROWS, ...BUBBLE_ONLY_ROWS].flat());
    const onlyRows = BUBBLE_ONLY_ROWS.map((row) => row.filter((id) => byId.has(id)));
    const unlisted = capture.frames.map((frame) => frame.id).filter((id) => !listed.has(id));
    if (unlisted.length) onlyRows.push(unlisted);
    const templateRows = BUBBLE_TEMPLATE_ROWS.map((row) => row.filter((id) => byId.has(id)));
    const screens = new Map();
    async function masters(rows, top) {
      let rowY = top;
      for (const row of rows.filter((entry) => entry.length)) {
        for (const [index, id] of row.entries()) {
          const descriptor = byId.get(id);
          const screen = figma.createComponent();
          page.appendChild(screen);
          screen.name = descriptor.name;
          screen.description = `Frame ${descriptor.id}: the app at ?frame=${descriptor.id} (design-system/frames.json), on a 16:9 phone `
            + `(393 x 699 pt, here 1080 x 1920). Its layers carry constraints, so an instance resizes like the app.`;
          screen.resizeWithoutConstraints(BUBBLE_SCREEN_WIDTH, BUBBLE_SCREEN_HEIGHT);
          screen.x = left + index * (BUBBLE_SCREEN_WIDTH + screenGap);
          screen.y = rowY;
          screen.fills = [];
          screen.clipsContent = true;
          screen.setSharedPluginData("bubbleburst", "bubbleBurstFrame", descriptor.id);
          for (const node of descriptor.nodes) await renderNode(node, screen);
          screens.set(id, screen);
        }
        rowY += BUBBLE_SCREEN_HEIGHT + rowGap;
      }
      return rowY - rowGap;
    }

    /* The Visualization: the dashed panel, then the masters as instances at 1080 x 2400 and at the tablet's 1440 x 1920. */
    function visualization(name, rows, top) {
      const nodes = [];
      let panel;
      if (templatePanel) panel = templatePanel.clone();
      else {
        panel = figma.createRectangle();
        panel.fills = [];
        panel.strokes = [boundColor("#ffc800") || { type: "SOLID", color: { r: 1, g: 0.78, b: 0 } }];
        panel.strokeWeight = 20;
        panel.strokeAlign = "INSIDE";
        panel.dashPattern = [100, 50];
        panel.cornerRadius = 350;
      }
      page.appendChild(panel);
      panel.name = "Frame";
      panel.x = 0;
      panel.y = top;
      nodes.push(panel);
      let y = top + 363, right = 0;
      for (const [label, [width, height]] of [["1080x2400", BUBBLE_PHONE_TALL], ["Tablets", BUBBLE_TABLET]]) {
        nodes.push(title(label, left - 66, y));
        y += 509;
        for (const row of rows.filter((entry) => entry.length)) {
          for (const [index, id] of row.entries()) {
            const instance = screens.get(id).createInstance();
            page.appendChild(instance);
            instance.resize(width, height);
            instance.x = left + index * (width + screenGap);
            instance.y = y;
            right = Math.max(right, instance.x + width);
            nodes.push(instance);
          }
          y += height + rowGap;
        }
        y += 1071 - rowGap;
      }
      panel.resizeWithoutConstraints(right + 773, y - 1071 + rowGap - top);
      const group = figma.group(nodes, page);
      group.name = name;
      return group;
    }

    /* Figma draws a colour variable at the variable's own alpha inside a resized instance, not at the paint's opacity (a scrim
       turns opaque). Give each such layer of an instance its master's paints again: the palette colour at its opacity. */
    async function keepPaintOpacity() {
      const faded = (paints) => Array.isArray(paints) && paints.some((paint) => paint.boundVariables?.color && (paint.opacity ?? 1) < 1);
      const sources = new Map();
      for (const node of page.findAll((entry) => !entry.id.includes(";"))) {
        if (("fills" in node && faded(node.fills)) || ("strokes" in node && faded(node.strokes))) sources.set(node.id, node);
      }
      const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((paint, i) => Math.abs((paint.opacity ?? 1) - (b[i].opacity ?? 1)) < 0.001);
      let fixed = 0;
      for (const node of page.findAll((entry) => entry.id.includes(";") && sources.has(entry.id.split(";").pop()))) {
        const source = sources.get(node.id.split(";").pop());
        for (const key of ["fills", "strokes"]) {
          if (!(key in source) || !faded(source[key]) || same(node[key], source[key])) continue;
          if (node.type === "TEXT" && node.fontName !== figma.mixed) await figma.loadFontAsync(node.fontName);
          node[key] = source[key];
          node[key] = source[key];
          fixed++;
        }
      }
      return fixed;
    }

    // UI screens: the template's screens, in its order; then the Visualization of them.
    y = await heading("UI screens", bottom() + zoneGap);
    let end = await masters(templateRows, y);
    const shown = visualization("Visualization", templateRows, end + 1124);

    // Bubble Burst only: the frames the template has no screen for, as masters and as their own Visualization.
    y = await heading("Bubble Burst only", shown.y + shown.height + zoneGap);
    end = await masters(onlyRows, y);
    visualization("Visualization - Bubble Burst only", onlyRows, end + 1124);
    const repainted = await keepPaintOpacity();

    const report = inspectBubblePage(page);
    if (report.screens.length !== capture.frames.length || !report.counts.TEXT) {
      throw new Error("The Bubble Burst import did not create every screen with editable text.");
    }
    page.setSharedPluginData("bubbleburst", "bubbleBurstStatus", "complete");
    figma.currentPage.selection = [];
    return {
      ...report,
      componentIds: library?.componentIds || [],
      componentSetIds: library?.setIds || [],
      componentWarnings: library?.warnings || [],
      repaintedInstanceLayers: repainted,
      assetCount: images.size,
      reused: false,
    };
  } catch (error) {
    await figma.setCurrentPageAsync(originalPage);
    if (page) page.remove();
    for (const style of created.styles) style.remove();
    for (const variable of created.variables) variable.remove();
    if (created.collection) created.collection.remove();
    throw error;
  }
}

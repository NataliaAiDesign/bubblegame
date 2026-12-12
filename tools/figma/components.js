// Native component masters and instances for the editable Bubble Burst capture.
const bubbleOwnTextRoles = new Set([
  "Banner ad", "Button", "Capsule", "Game/Hint", "Game/Powerup", "Game/Shooter", "Game/Top bar",
  "Game/Tutorial", "Home/Chest bar", "Map/Current level shortcut", "Map/Island header", "Map/Node",
  "Popup/Coin amount", "Popup/Reward tile",
]);

const bubbleTextPropertyNames = {
  "Banner ad": ["Label"],
  Button: ["Label"],
  Capsule: ["Value"],
  "Game/Hint": ["Title", "Text"],
  "Game/Powerup": ["Count"],
  "Game/Shooter": ["Swap label", "Shots left", "Counter label"],
  "Game/Top bar": ["Level", "Difficulty"],
  "Game/Tutorial": ["Title", "Instructions"],
  "Home/Chest bar": ["Title", "Time", "Eggs"],
  "Map/Current level shortcut": ["Level"],
  "Map/Island header": ["Name"],
  "Map/Node": ["Level", "Difficulty"],
  "Popup/Coin amount": ["Amount"],
  "Popup/Reward tile": ["Amount"],
};

const bubbleGraphicSlots = {
  Button: { Icon: ["Icon"] },
  Capsule: { Coin: ["Icon"], Icon: ["Icon"] },
  "Icon button": { Icon: ["Icon"] },
  "Game/Shooter": { Bubble: ["Loaded bubble", "Next bubble"] },
  "Game/Hint": { "Powerup icon": ["Artwork"] },
  "Game/Powerup": { "Powerup icon": ["Artwork"] },
  "Map/Island header": { Island: ["Landmark"] },
  "Popup/Art stage": { Chest: ["Artwork"], Dragon: ["Artwork"], "Powerup icon": ["Artwork"] },
  "Popup/Coin amount": { Coin: ["Icon"] },
  "Popup/Reward tile": { Coin: ["Icon"], "Powerup icon": ["Icon"] },
};

const bubbleVisibilitySlots = {
  Button: [["Show ad tag", /^Ad tag$/i]],
  Capsule: [["Show plus", /^Cap plus$/i]],
  "Game/Top bar": [["Show difficulty", /^Hard$/i]],
  "Map/Node": [["Show difficulty", /^Hard$/i]],
  Popup: [["Show close", /^Close$/i]],
};

/** A component property's name without the "#id" Figma appends to its key. */
function bubblePropertyName(key) {
  return String(key).replace(/#[^#]*$/, "");
}

function bubbleChildNodes(node) {
  return Array.isArray(node?.children) ? node.children : [];
}

function bubbleCaptureRoots(frame) {
  if (Array.isArray(frame)) return frame;
  const nodes = frame?.nodes || frame?.root || frame?.tree || frame?.children;
  return Array.isArray(nodes) ? nodes : nodes ? [nodes] : frame?.kind ? [frame] : [];
}

function bubbleRounded(n) {
  return Math.round((Number(n) || 0) * 50) / 50;
}

function bubbleCanonical(value) {
  if (Array.isArray(value)) return value.map(bubbleCanonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, bubbleCanonical(value[key])]));
  }
  return typeof value === "number" ? bubbleRounded(value) : value;
}

function bubbleDescriptorText(node) {
  const value = node.text ?? node.characters ?? node.content;
  return node.kind === "text" && typeof value === "string" ? value : null;
}

function bubbleCaptureStyle(css, allowOwnText) {
  const { position, zIndex, transform, ...visual } = css || {};
  // Stage boxes already include translation; keep the linear transform if it affects a visual.
  const matrix = /^matrix\(([^)]+)\)$/.exec(transform || "");
  if (matrix) {
    const linear = matrix[1].split(",").slice(0, 4).map(value => Number(value));
    if (linear.join(",") !== "1,0,0,1") visual.transform = linear;
  } else if (transform && transform !== "none") visual.transform = transform;
  if (allowOwnText) delete visual.sourceText;
  return bubbleCanonical(visual);
}

function bubbleSvgIdentity(svg) {
  if (typeof svg !== "string") return null;
  // Generated gradients and masks can use a unique DOM id on each render.
  const ids = new Map();
  for (const match of svg.matchAll(/\bid="([^"]+)"/g)) {
    if (!ids.has(match[1])) ids.set(match[1], "capture-" + (ids.size + 1));
  }
  return svg.replace(/(\bid="|#)([a-zA-Z_][\w-]*)(?=["\s);])/g,
    (literal, prefix, id) => ids.has(id) ? prefix + ids.get(id) : literal);
}

function bubbleComponentSignature(root) {
  function record(node, allowOwnText) {
    const text = bubbleDescriptorText(node);
    const asset = node.asset?.id || node.asset?.key || node.asset || bubbleSvgIdentity(node.svg);
    return [
      node.kind, node.role, node.roleVariants ? bubbleCanonical(node.roleVariants) : null,
      bubbleRounded(node.x - root.x), bubbleRounded(node.y - root.y), bubbleRounded(node.w), bubbleRounded(node.h),
      bubbleCaptureStyle(node.css, allowOwnText), bubbleCanonical(asset), node.clip ?? null, node.visible ?? null,
      allowOwnText ? null : text, node.textAlign ?? null,
      bubbleChildNodes(node).map(child => record(child, allowOwnText && !child.role)),
    ];
  }
  return JSON.stringify(record(root, bubbleOwnTextRoles.has(root.role)));
}

function bubbleOwnTexts(root) {
  const values = [];
  function traverse(node) {
    const text = bubbleDescriptorText(node);
    if (text !== null) values.push(text);
    for (const child of bubbleChildNodes(node)) if (!child.role) traverse(child);
  }
  traverse(root);
  return values;
}

function bubbleNativeChildren(root) {
  const native = { texts: [], named: [], instances: [] };
  function traverse(node) {
    if (node.type === "INSTANCE") {
      native.instances.push(node);
      return;
    }
    if (node.type === "TEXT") native.texts.push(node);
    native.named.push(node);
    for (const child of bubbleChildNodes(node)) traverse(child);
  }
  for (const child of bubbleChildNodes(root)) traverse(child);
  return native;
}

function bubbleTextPropertyName(role, content, index) {
  if (role === "Button") return content.trim() === "AD" ? "Ad text" : "Label";
  if (role === "Game/Shooter") {
    if (/^\d+$/.test(content)) return "Shots left";
    if (content === "Shots left") return "Counter label";
  }
  if (role === "Home/Chest bar") {
    if (/^\d+\s*\/\s*\d+$/.test(content)) return "Eggs";
    if (content.startsWith("Unlocks after")) return "Unlock message";
  }
  return bubbleTextPropertyNames[role]?.[index] || "Text";
}

function bubbleVariantLabel(value) {
  if (typeof value === "boolean") return value ? "On" : "Off";
  return String(value).replace(/[,=]/g, " ").trim() || "Default";
}

function bubbleVariantValues(role, source) {
  const values = {};
  for (const [key, value] of Object.entries(source.roleVariants || {})) {
    if (value == null || value === "" || (role === "Icon button" && key === "Icon")) continue;
    values[bubbleVariantLabel(key === "Color" ? "Colour" : key)] = bubbleVariantLabel(value);
  }
  return values;
}

function bubbleLibraryGrid(nodes, maxWidth, padding = 0) {
  const columnGap = 28;
  const rowGap = 36;
  let x = padding;
  let y = padding;
  let rowHeight = 0;
  let width = padding;
  for (const node of nodes) {
    if (x > padding && x + node.width + padding > maxWidth) {
      x = padding;
      y += rowHeight + rowGap;
      rowHeight = 0;
    }
    node.x = x;
    node.y = y;
    width = Math.max(width, x + node.width);
    x += node.width + columnGap;
    rowHeight = Math.max(rowHeight, node.height);
  }
  return { width: width + padding, height: y + rowHeight + padding };
}

// A set's variants sit in one row until the row passes maxWidth, so a set of tall variants grows sideways, not down.
function bubbleSetGrid(set, maxWidth = 2400, padding = 24) {
  const children = [...set.children];
  const row = children.reduce((sum, node) => sum + node.width + 28, padding * 2 - 28);
  const size = bubbleLibraryGrid(children, Math.min(Math.max(row, 720), maxWidth), padding);
  set.resizeWithoutConstraints(size.width, size.height);
  return size;
}

// A zone of tiles packed tallest first, each into the highest free spot across the zone's width (a skyline), so small
// tiles fill the room beside tall ones instead of starting below them.
function bubbleZoneGrid(nodes, maxWidth, padding = 0) {
  const gapX = 28, gapY = 36, inner = maxWidth - padding * 2;
  let skyline = [{ x: 0, w: inner, y: 0 }];
  let width = 0, height = 0;
  for (const node of [...nodes].sort((a, b) => b.height - a.height || b.width - a.width)) {
    const w = Math.min(node.width + gapX, inner);
    let best = null;
    for (const start of skyline) {
      if (start.x + w > inner && start.x > 0) continue;
      const top = Math.max(...skyline.filter(s => s.x < start.x + w && s.x + s.w > start.x).map(s => s.y));
      if (!best || top < best.y) best = { x: start.x, y: top };
    }
    node.x = padding + best.x;
    node.y = padding + best.y;
    width = Math.max(width, best.x + node.width);
    height = Math.max(height, best.y + node.height);
    const bottom = best.y + node.height + gapY, end = best.x + w;
    const next = [];
    for (const s of skyline) {
      if (s.x + s.w <= best.x || s.x >= end) { next.push(s); continue; }
      if (s.x < best.x) next.push({ x: s.x, w: best.x - s.x, y: s.y });
      if (s.x + s.w > end) next.push({ x: end, w: s.x + s.w - end, y: s.y });
    }
    next.push({ x: best.x, w, y: bottom });
    skyline = next.sort((a, b) => a.x - b.x);
  }
  return { width: width + padding * 2, height: height + padding * 2 };
}

function bubbleNameVariants(role, entries) {
  const counts = new Map();
  const values = entries.map(entry => bubbleVariantValues(role, entry.source));
  const axes = [...new Set(values.flatMap(variant => Object.keys(variant)))];
  const names = values.map(variant => axes.map(key => key + "=" + (variant[key] || "Default")).join(", "));
  for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
  const layouts = new Map();
  const hasDuplicate = [...counts.values()].some(count => count > 1);
  entries.forEach((entry, index) => {
    const name = names[index];
    const layout = (layouts.get(name) || 0) + 1;
    layouts.set(name, layout);
    const suffix = "Layout=" + layout;
    entry.component.name = name && hasDuplicate ? name + ", " + suffix : name || suffix;
  });
}

async function createCapturedComponentLibrary(frames, renderNode, context = {}) {
  const api = context.figma || figma;
  const entries = new Map();
  const byNode = new WeakMap();
  const byInstance = new WeakMap();
  const groups = new Map();
  const warnings = [];
  const sets = [];
  const presetMasterIds = context.componentIdsBySignature || {};
  const requestPage = context.libraryPageId ? await api.getNodeByIdAsync(context.libraryPageId) : null;
  if (context.libraryPageId && requestPage?.type !== "PAGE") throw new Error("Could not resolve the Bubble Burst component page.");

  function collect(node) {
    if (context.skipRoles?.has(node?.role)) return;
    for (const child of bubbleChildNodes(node)) collect(child);
    if (typeof node?.role !== "string" || !node.role || !(node.w > 0) || !(node.h > 0)) return;
    const signature = bubbleComponentSignature(node);
    let entry = entries.get(signature);
    if (!entry) {
      entry = { signature, source: node, role: node.role, component: null, labels: [], labelNames: [], values: {}, created: false };
      entries.set(signature, entry);
      if (!groups.has(node.role)) groups.set(node.role, []);
      groups.get(node.role).push(entry);
    }
    byNode.set(node, entry);
  }

  for (const frame of frames) for (const root of bubbleCaptureRoots(frame)) collect(root);
  if (!entries.size) return { page: null, created: false, instantiate: () => null, componentIds: [], setIds: [], warnings };

  const originalPage = api.currentPage;
  const page = requestPage || api.createPage();
  const created = !requestPage;
  if (created) {
    const name = context.libraryName || "Bubble Burst · Components";
    const names = new Set(api.root.children.filter(entry => entry !== page).map(entry => entry.name));
    let candidate = name;
    for (let number = 2; names.has(candidate); number++) candidate = `${name} (${number})`;
    page.name = candidate;
  }
  const createdNodes = [];
  const placed = [];

  // Combining components into a variant set gives each property one set-wide key and default, and resets the overrides of
  // instances made before. So every instance carries the values it needs by property name, applied with its current keys,
  // and those made before the sets are combined (instances nested in masters) get them again afterwards.
  function applyOverrides(record) {
    const updates = {};
    const current = record.instance.componentProperties;
    for (const key of Object.keys(current)) {
      if (current[key].type === "VARIANT") continue;
      const name = bubblePropertyName(key);
      if (!Object.prototype.hasOwnProperty.call(record.values, name)) continue;
      if (current[key].value !== record.values[name]) updates[key] = record.values[name];
    }
    if (!Object.keys(updates).length) return true;
    try {
      record.instance.setProperties(updates);
      return true;
    } catch (error) {
      warnings.push(record.entry.role + " overrides: " + String(error.message || error));
      return false;
    }
  }

  function instantiate(node) {
    if (!node?.role) return null;
    const entry = byNode.get(node) || entries.get(bubbleComponentSignature(node));
    if (!entry?.component) return null;
    const labels = bubbleOwnTexts(node);
    // Keep capture text exact even when a renderer had to flatten or omit a text layer in the master.
    if (entry.source !== node && labels.some((value, index) => value !== entry.defaults[index] && !entry.labels[index])) return null;
    const instance = entry.component.createInstance();
    byInstance.set(instance, entry);
    const values = { ...entry.values };
    entry.labelNames.forEach((name, index) => {
      if (name && labels[index] !== undefined) values[name] = labels[index];
    });
    const record = { instance, entry, values };
    if (!applyOverrides(record)) {
      instance.remove();
      return null;
    }
    placed.push(record);
    return instance;
  }

  function bindLabels(entry, native) {
    if (!bubbleOwnTextRoles.has(entry.role) || native.texts.length !== entry.defaults.length) return;
    const used = new Set();
    native.texts.forEach((node, index) => {
      if (node.characters !== entry.defaults[index]) return;
      const preferred = bubbleTextPropertyName(entry.role, node.characters, index);
      let name = preferred;
      for (let serial = 2; used.has(name); serial++) name = preferred + " " + serial;
      used.add(name);
      const key = entry.component.addComponentProperty(name, "TEXT", node.characters);
      node.componentPropertyReferences = { ...(node.componentPropertyReferences || {}), characters: key };
      entry.labels[index] = key;
      entry.labelNames[index] = name;
    });
  }

  function bindSlots(entry, native) {
    const slots = bubbleGraphicSlots[entry.role];
    const byRole = new Map();
    const used = new Set();
    for (const node of slots ? native.instances : []) {
      const child = byInstance.get(node);
      if (!child?.component) continue;
      const index = byRole.get(child.role) || 0;
      byRole.set(child.role, index + 1);
      const label = slots[child.role]?.[index];
      if (!label || used.has(label)) continue;
      used.add(label);
      const mainComponent = entry.component.addComponentProperty(label, "INSTANCE_SWAP", child.component.id);
      entry.values[label] = child.component.id;
      const refs = { ...(node.componentPropertyReferences || {}), mainComponent };
      if (entry.role === "Button" || entry.role === "Capsule") {
        refs.visible = entry.component.addComponentProperty("Show icon", "BOOLEAN", node.visible);
        entry.values["Show icon"] = node.visible;
      }
      node.componentPropertyReferences = refs;
    }
    for (const [label, name] of bubbleVisibilitySlots[entry.role] || []) {
      const node = native.named.find(child => name.test(child.name)) || native.instances.find(child => name.test(child.name));
      if (!node) continue;
      const visible = entry.component.addComponentProperty(label, "BOOLEAN", node.visible);
      entry.values[label] = node.visible;
      node.componentPropertyReferences = { ...(node.componentPropertyReferences || {}), visible };
    }
  }

  try {
    // Figma creates scene nodes on the current page before they are parented.
    await api.setCurrentPageAsync(page);
    for (const entry of entries.values()) {
      const { source } = entry;
      entry.defaults = bubbleOwnTexts(source);
      const preset = presetMasterIds[entry.signature] ? await api.getNodeByIdAsync(presetMasterIds[entry.signature]) : null;
      if (preset?.type === "COMPONENT") {
        entry.component = preset;
        // Reused masters have different property IDs. Substitutions with differing copy fall back to native rendering.
        continue;
      }
      const component = api.createComponent();
      createdNodes.push(component);
      page.appendChild(component);
      component.name = entry.role;
      component.description = "Bubble Burst · " + entry.role + " from the game design system.";
      component.fills = [];
      component.clipsContent = false;
      component.resize(Math.max(0.01, source.w), Math.max(0.01, source.h));
      await renderNode(source, component, {
        skipComponent: "root",
        instanceFactory: instantiate,
        originX: source.x,
        originY: source.y,
      });
      const native = bubbleNativeChildren(component);
      try {
        entry.component = component;
        bindLabels(entry, native);
        bindSlots(entry, native);
      } catch (error) {
        warnings.push(entry.role + " properties: " + String(error.message || error));
      }
      entry.created = true;
    }

    const displayed = [];
    for (const [role, variants] of groups) {
      const fresh = variants.filter(entry => entry.created);
      if (fresh.length === 1) {
        displayed.push(fresh[0].component);
      } else if (fresh.length > 1) {
        bubbleNameVariants(role, fresh);
        const set = api.combineAsVariants(fresh.map(entry => entry.component), page);
        createdNodes.push(set);
        set.name = role;
        set.description = "Captured Bubble Burst " + role.toLowerCase() + " variants and layouts.";
        bubbleSetGrid(set, context.setWidth || 2400);
        sets.push(set.id);
        displayed.push(set);
      }
    }
    for (const record of placed) if (!record.instance.removed) applyOverrides(record);
    // Reused libraries retain existing layouts. New component sets are placed below existing sections.
    const displayedIds = new Set(displayed.map(node => node.id));
    const previousHeight = page.children.reduce((bottom, node) => displayedIds.has(node.id) ? bottom : Math.max(bottom, node.y + node.height), 0);
    bubbleZoneGrid(displayed, context.zoneWidth || 1600, context.zoneY == null ? 36 : 0);
    if (context.zoneY != null) for (const item of displayed) { item.x += context.zoneX || 0; item.y += context.zoneY; }
    else if (previousHeight) for (const item of displayed) item.y += previousHeight + 48;
  } catch (error) {
    if (originalPage !== page) await api.setCurrentPageAsync(originalPage);
    if (created) page.remove();
    else for (const node of [...createdNodes].reverse()) if (!node.removed) node.remove();
    throw error;
  }

  return {
    page,
    created,
    instantiate,
    componentIds: [...entries.values()].map(entry => entry.component.id),
    setIds: sets,
    warnings,
  };
}

/* Convert the app's computed CSS paints into native Figma fills and effects. */
function cssParts(value, separator = ",") {
  if (!value) return [];
  let quote = "", depth = 0, start = 0;
  const values = [];
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (quote) {
      if (c === quote && value[i - 1] !== "\\") quote = "";
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === "(") {
      depth++;
    } else if (c === ")") {
      depth--;
    } else if (depth === 0 && (separator === " " ? /\s/.test(c) : c === separator)) {
      const part = value.slice(start, i).trim();
      if (part) values.push(part);
      start = i + 1;
    }
  }
  const tail = value.slice(start).trim();
  if (tail) values.push(tail);
  return values;
}

function paintClamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

/** Figma gives a newly bound colour variable's alpha to the paint as its opacity. Assigning the same paints a second time keeps
    each paint's own opacity, so a palette colour at an opacity (CSS color-mix) stays the variable with that opacity. */
function bubbleAssignPaints(node, key, paints) {
  node[key] = paints;
  if (paints.some(paint => paint?.boundVariables?.color && (paint.opacity ?? 1) !== 1)) node[key] = paints;
}

function parsePaintColor(value) {
  if (!value) return null;
  const input = value.trim().toLowerCase();
  if (input === "transparent") return {r: 0, g: 0, b: 0, a: 0};
  if (input === "black") return {r: 0, g: 0, b: 0, a: 1};
  if (input === "white") return {r: 1, g: 1, b: 1, a: 1};
  let match = /^#([\da-f]{3,8})$/.exec(input);
  if (match) {
    const hex = match[1].length < 5 ? [...match[1]].map(ch => ch + ch).join("") : match[1];
    if (hex.length !== 6 && hex.length !== 8) return null;
    const channels = hex.match(/../g).map(channel => parseInt(channel, 16) / 255);
    return {r: channels[0], g: channels[1], b: channels[2], a: channels[3] ?? 1};
  }
  match = /^(rgba?|color)\((.*)\)$/.exec(input);
  if (!match) return null;
  const raw = match[2].split(/\s+|,|\//).filter(Boolean);
  const isColor = match[1] === "color";
  if (isColor && raw.shift() !== "srgb") return null;
  if (raw.length < 3) return null;
  const scale = isColor ? 1 : 255;
  const nums = raw.map((part, i) => paintClamp(parseFloat(part) / (
    part.endsWith("%") ? 100 : i < 3 ? scale : 1
  )));
  if (nums.some(n => !Number.isFinite(n))) return null;
  return {r: nums[0], g: nums[1], b: nums[2], a: nums[3] ?? 1};
}

function fraction(value, size, fallback) {
  if (typeof value !== "string") return fallback;
  if (value.endsWith("%")) return parseFloat(value) / 100;
  if (value.endsWith("px")) return parseFloat(value) / Math.max(1, size);
  if (value === "0") return 0;
  return fallback;
}

function interpolateStops(items, length) {
  const stops = [];
  for (const item of items) {
    const parts = cssParts(item, " ");
    const color = parsePaintColor(parts.shift());
    if (!color) continue;
    if (!parts.length) stops.push({color, position: null});
    else for (const part of parts) stops.push({color, position: fraction(part, length, null)});
  }
  if (stops.length < 2) return [];
  stops[0].position ??= 0;
  stops[stops.length - 1].position ??= 1;
  let anchor = 0;
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].position === null) continue;
    stops[i].position = Math.max(stops[i].position, stops[anchor].position);
    for (let j = anchor + 1; j < i; j++) {
      const t = (j - anchor) / (i - anchor);
      stops[j].position = stops[anchor].position * (1 - t) + stops[i].position * t;
    }
    anchor = i;
  }
  // Preserve the hue at transparent ends of CSS gradients.
  for (let i = 0; i < stops.length; i++) {
    const {color} = stops[i];
    if (color.a !== 0 || color.r || color.g || color.b) continue;
    const near = stops[i - 1]?.color?.a ? stops[i - 1].color : stops[i + 1]?.color;
    if (near) stops[i].color = {...near, a: 0};
  }
  return stops.map(stop => ({...stop, position: paintClamp(stop.position)}));
}

function directionAngle(header, fallback) {
  const angle = /(-?[\d.]+)(deg|turn|rad)/.exec(header);
  if (angle) {
    const value = Number(angle[1]);
    return angle[2] === "deg" ? value * Math.PI / 180 : angle[2] === "turn" ? value * 2 * Math.PI : value;
  }
  if (header.startsWith("to ")) {
    const right = header.includes("right"), left = header.includes("left");
    const top = header.includes("top"), bottom = header.includes("bottom");
    return Math.atan2(Number(right) - Number(left), Number(top) - Number(bottom));
  }
  return fallback;
}

function nativeGradient(value, width, height) {
  const match = /^(linear|radial|conic)-gradient\((.*)\)$/.exec(value);
  if (!match) return null;
  const type = match[1];
  const parts = cssParts(match[2]);
  const firstPaint = parsePaintColor(cssParts(parts[0], " ")[0]);
  const header = firstPaint ? "" : parts.shift() || "";
  if (type === "linear") {
    const a = directionAngle(header, Math.PI);
    const dx = Math.sin(a), dy = -Math.cos(a);
    const segment = Math.max(1, Math.abs(dx) * width + Math.abs(dy) * height);
    const x = dx * width / segment, y = dy * height / segment;
    const stops = interpolateStops(parts, segment);
    if (!stops.length) return null;
    return {type: "GRADIENT_LINEAR", gradientStops: stops,
      gradientTransform: [[x, y, (1 - x - y) / 2], [-y, x, (1 + y - x) / 2]]};
  }
  const coords = cssParts(header.split(/\bat\b/)[1], " ");
  const cx = fraction(coords[0], width, .5), cy = fraction(coords[1], height, .5);
  if (type === "conic") {
    const a = directionAngle(header, 0) + Math.PI / 2;
    const x = Math.cos(a), y = Math.sin(a);
    const stops = interpolateStops(parts, 1);
    if (!stops.length) return null;
    return {type: "GRADIENT_ANGULAR", gradientStops: stops,
      gradientTransform: [[x, y, .5 - cx * x - cy * y], [-y, x, .5 + cx * y - cy * x]]};
  }
  const sideX = Math.max(cx, 1 - cx), sideY = Math.max(cy, 1 - cy);
  const isCircle = header.startsWith("circle");
  const radius = Math.hypot(sideX * width, sideY * height);
  const rx = isCircle ? radius / Math.max(1, width) : sideX * Math.SQRT2;
  const ry = isCircle ? radius / Math.max(1, height) : sideY * Math.SQRT2;
  const x = .5 / Math.max(.01, rx), y = .5 / Math.max(.01, ry);
  const stops = interpolateStops(parts, rx * width);
  if (!stops.length) return null;
  return {type: "GRADIENT_RADIAL", gradientStops: stops,
    gradientTransform: [[x, 0, .5 - x * cx], [0, y, .5 - y * cy]]};
}

function nativeShadow(segment, fallbackColor) {
  const parts = cssParts(segment, " ");
  const values = parts.filter(part => /^-?[\d.]+(?:px)?$/.test(part)).map(parseFloat);
  if (values.length < 2) return null;
  const color = parts.map(parsePaintColor).find(Boolean) || parsePaintColor(fallbackColor);
  if (!color || color.a <= 0) return null;
  return {type: parts.includes("inset") ? "INNER_SHADOW" : "DROP_SHADOW",
    color, offset: {x: values[0], y: values[1]}, radius: Math.max(0, values[2] || 0),
    spread: values[3] || 0, visible: true, blendMode: "NORMAL"};
}

function nativeEffects(css, isText) {
  const property = isText ? css.textShadow : css.boxShadow;
  const effects = cssParts(property).map(value => nativeShadow(value, css.color)).filter(Boolean);
  for (const filter of cssParts(css.filter, " ")) {
    const match = /^drop-shadow\((.*)\)$/.exec(filter);
    if (match) {
      const shadow = nativeShadow(match[1], css.color);
      if (shadow) effects.push(shadow);
    }
    const blur = /^blur\(([\d.]+)px\)$/.exec(filter);
    if (blur && +blur[1]) effects.push({type: "LAYER_BLUR", radius: +blur[1] * 2, visible: true});
  }
  const blur = /blur\(([\d.]+)px\)/.exec(css.backdropFilter || "");
  if (blur && +blur[1]) effects.push({type: "BACKGROUND_BLUR", radius: +blur[1] * 2, visible: true});
  return effects;
}

function nativeCorners(node, css, width, height) {
  if (!("cornerRadius" in node)) return;
  const radius = key => {
    const value = css[key] || css.borderRadius || "0";
    const horizontal = value.trim().split(/[\s/]/)[0];
    return Math.max(0, Math.min(width / 2, height / 2,
      horizontal.endsWith("%") ? +horizontal.slice(0, -1) * Math.min(width, height) / 100 : parseFloat(horizontal) || 0));
  };
  const corners = ["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"];
  const values = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"].map(radius);
  if (values.every(value => value === values[0])) node.cornerRadius = values[0];
  else for (let i = 0; i < corners.length; i++) node[corners[i]] = values[i];
}

/* A clip-path drawn as its shape, filled with the background: polygon(), circle(), ellipse() and inset(), as the bubbles' shape marks
   use them (app/ui.css: .shapes .b-*::after). */
function clipShapeBackground(figma, node, clip, paint, width, height) {
  const match = /^(polygon|circle|ellipse|inset)\((.*)\)$/.exec((clip || "").trim());
  if (!match || !paint) return false;
  const [, kind, body] = match;
  const length = (value, size) => value === undefined ? 0 : fraction(value, size, 0) * size;
  let shape;
  if (kind === "polygon") {
    const points = cssParts(body).map(point => {
      const [x, y] = cssParts(point, " ");
      return [fraction(x, width, 0) * width, fraction(y, height, 0) * height];
    });
    if (points.length < 3) return false;
    shape = figma.createVector();
    node.insertChild(0, shape);
    shape.vectorPaths = [{windingRule: "NONZERO",
      data: points.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" ") + " Z"}];
    shape.x = shape.y = 0;
  } else if (kind === "inset") {
    const [edges, round] = body.split(/\s+round\s+/);
    const values = cssParts(edges, " ");
    const [top, right = top, bottom = top, left = right] = values;
    const x = length(left, width), y = length(top, height);
    const w = width - x - length(right, width), h = height - y - length(bottom, height);
    if (w <= 0 || h <= 0) return false;
    shape = figma.createRectangle();
    node.insertChild(0, shape);
    shape.resize(w, h);
    shape.x = x;
    shape.y = y;
    if (round) shape.cornerRadius = Math.min(w / 2, h / 2, length(cssParts(round, " ")[0], Math.min(width, height)));
  } else {
    const [radii, at = "50% 50%"] = body.split(/\s+at\s+/);
    const [cx, cy] = cssParts(at, " ");
    const sizes = cssParts(radii, " ");
    const diagonal = Math.sqrt(width * width + height * height) / Math.SQRT2;
    const side = Math.min(width, height) / 2;   // closest-side, the default
    const rx = kind === "circle" ? (sizes[0] && sizes[0] !== "closest-side" ? length(sizes[0], diagonal) : side)
      : (sizes[0] && sizes[0] !== "closest-side" ? length(sizes[0], width) : width / 2);
    const ry = kind === "circle" ? rx : (sizes[1] && sizes[1] !== "closest-side" ? length(sizes[1], height) : height / 2);
    if (rx <= 0 || ry <= 0) return false;
    shape = figma.createEllipse();
    node.insertChild(0, shape);
    shape.resize(rx * 2, ry * 2);
    shape.x = length(cx, width) - rx;
    shape.y = length(cy, height) - ry;
  }
  shape.name = "Shape";
  shape.constraints = { horizontal: "SCALE", vertical: "SCALE" };
  shape.strokes = [];
  bubbleAssignPaints(shape, "fills", [paint]);
  return true;
}

function backgroundPosition(value, size, start, end) {
  if (value === start) return 0;
  if (value === end) return 1;
  return fraction(value, size, .5);
}

async function nativeImagePaint(figma, url, index, descriptor, context) {
  const key = descriptor.backgroundAssets?.[url];
  if (!key) return null;
  const hash = await context.imageHash(key);
  if (!hash) return null;
  const css = descriptor.css || {};
  const size = cssParts(css.backgroundSize)[index] || "auto";
  const paint = {type: "IMAGE", imageHash: hash, scaleMode: "FILL"};
  if (size === "contain") return {...paint, scaleMode: "FIT"};
  if (size === "100% 100%") return {...paint, scaleMode: "CROP", imageTransform: [[1, 0, 0], [0, 1, 0]]};
  const position = cssParts(cssParts(css.backgroundPosition)[index], " ");
  if (size !== "cover" || !position.length || position.every(pos => pos === "50%" || pos === "center")) return paint;
  const image = figma.getImageByHash(hash);
  if (!image) return paint;
  context.imageSizes ||= new Map();
  if (!context.imageSizes.has(hash)) context.imageSizes.set(hash, await image.getSizeAsync());
  const imageSize = context.imageSizes.get(hash);
  const scale = Math.max(descriptor.w / imageSize.width, descriptor.h / imageSize.height);
  const sx = descriptor.w / (imageSize.width * scale);
  const sy = descriptor.h / (imageSize.height * scale);
  const x = backgroundPosition(position[0], descriptor.w, "left", "right");
  const y = backgroundPosition(position[1], descriptor.h, "top", "bottom");
  return {...paint, scaleMode: "CROP", imageTransform: [[sx, 0, (1 - sx) * x], [0, sy, (1 - sy) * y]]};
}

async function applyVisuals(figma, node, descriptor, context) {
  const css = descriptor.css || {};
  const width = Math.max(.01, descriptor.w), height = Math.max(.01, descriptor.h);
  const isText = descriptor.kind === "text";
  const layers = [];
  if (descriptor.kind === "frame") {
    const images = cssParts(css.backgroundImage);
    for (let i = 0; i < images.length; i++) {
      const value = images[i];
      const match = /^url\((.*)\)$/.exec(value);
      const url = match ? match[1].replace(/^['"]|['"]$/g, "") : "";
      const paint = match ? await nativeImagePaint(figma, url, i, descriptor, context) : nativeGradient(value, width, height);
      if (paint) layers.unshift({paint, name: match ? (url.split("/").pop() || "Artwork").replace(/\.[^.]+$/, "") : "Gradient"});
    }
    const base = parsePaintColor(css.backgroundColor);
    if (base?.a > 0) layers.unshift({paint: context.boundColor(base), name: "Base color"});
    const first = layers.shift();
    const isShape = first && !layers.length && clipShapeBackground(figma, node, css.clipPath, first.paint, width, height);
    bubbleAssignPaints(node, "fills", first && !isShape ? [first.paint] : []);
    // Figma child order is explicit here, so multi-layer CSS glazes stay in order.
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const rectangle = figma.createRectangle();
      rectangle.name = layer.name;
      node.insertChild(i, rectangle);
      rectangle.x = rectangle.y = 0;
      rectangle.resize(width, height);
      rectangle.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };  // a background layer fills its box at any size
      nativeCorners(rectangle, css, width, height);
      bubbleAssignPaints(rectangle, "fills", [layer.paint]);
    }
    const sides = ["Top", "Right", "Bottom", "Left"];
    const borders = sides.map(side => {
      const fallback = css.borderWidth ?? "0";
      const value = css["border" + side + "Width"] || fallback;
      const color = parsePaintColor(css["border" + side + "Color"] || css.borderColor);
      const weight = color?.a > 0 && !["none", "hidden"].includes(css["border" + side + "Style"]) ? parseFloat(value) || 0 : 0;
      return {side, weight, color};
    });
    const firstBorder = borders.find(border => border.weight > 0);
    if (firstBorder) {
      bubbleAssignPaints(node, "strokes", [context.boundColor(firstBorder.color)]);
      node.strokeAlign = "INSIDE";
      if (borders.every(border => border.weight === firstBorder.weight)) node.strokeWeight = firstBorder.weight;
      else if ("strokeTopWeight" in node) for (const border of borders) node["stroke" + border.side + "Weight"] = border.weight;
      else node.strokeWeight = firstBorder.weight;
    }
    if ("clipsContent" in node) {
      const overflow = [css.overflow, css.overflowX, css.overflowY].join(" ");
      node.clipsContent = /\b(hidden|clip|auto|scroll)\b/.test(overflow);
    }
  }
  if (descriptor.kind === "image" && Array.isArray(node.fills)) {
    const grayscale = /grayscale\(([\d.]+)(%)?\)/.exec(css.filter || "");
    if (grayscale) {
      const saturation = -paintClamp(+grayscale[1] / (grayscale[2] ? 100 : 1));
      node.fills = node.fills.map(fill => fill.type === "IMAGE" ? {...fill, filters: {...fill.filters, saturation}} : fill);
    }
  }
  if (!isText) nativeCorners(node, css, width, height);
  const effects = nativeEffects(css, isText);
  if (effects.length && "effects" in node) node.effects = [...(Array.isArray(node.effects) ? node.effects : []), ...effects];
  const opacity = parseFloat(css.opacity);
  if (Number.isFinite(opacity) && "opacity" in node) node.opacity = paintClamp(opacity);
  const blendModes = {"screen": "SCREEN", "multiply": "MULTIPLY", "overlay": "OVERLAY", "lighten": "LIGHTEN", "darken": "DARKEN", "soft-light": "SOFT_LIGHT", "hard-light": "HARD_LIGHT"};
  const blend = blendModes[css.mixBlendMode];
  if (blend && "blendMode" in node) node.blendMode = blend;
}

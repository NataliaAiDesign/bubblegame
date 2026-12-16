({frameId,iconNames}) => {
  const stage = document.querySelector("#stage");
  const stageRect = stage.getBoundingClientRect();
  const props = [
    "display", "position", "zIndex", "visibility", "opacity", "overflow", "overflowX", "overflowY",
    "backgroundColor", "backgroundImage", "backgroundSize", "backgroundPosition", "backgroundRepeat",
    "backgroundOrigin", "backgroundClip", "backgroundBlendMode", "backdropFilter", "borderRadius",
    "borderTopWidth", "borderTopColor", "borderTopStyle", "borderRightWidth", "borderRightColor",
    "borderRightStyle", "borderBottomWidth", "borderBottomColor", "borderBottomStyle",
    "borderLeftWidth", "borderLeftColor", "borderLeftStyle", "borderTopLeftRadius", "borderTopRightRadius",
    "borderBottomLeftRadius", "borderBottomRightRadius", "boxShadow", "filter", "mixBlendMode", "isolation",
    "clipPath", "maskImage", "maskSize", "maskPosition", "maskRepeat", "transform", "transformOrigin",
    "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "textAlign",
    "textTransform", "textDecorationLine", "textUnderlineOffset", "textShadow", "whiteSpace", "webkitTextStroke",
    "webkitTextStrokeColor", "webkitTextStrokeWidth", "webkitTextFillColor", "paintOrder", "direction",
    "color", "objectFit", "objectPosition"
  ];
  const svgProps = [
    "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap",
    "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "stop-color",
    "stop-opacity", "color", "vector-effect", "clip-path", "filter", "opacity", "paint-order"
  ];
  const pseudoGeometry = [
    "width", "height", "minWidth", "minHeight", "maxWidth", "maxHeight", "top", "right", "bottom",
    "left", "boxSizing", "marginTop", "marginRight", "marginBottom", "marginLeft", "paddingTop",
    "paddingRight", "paddingBottom", "paddingLeft", "translate", "rotate", "scale", "alignSelf",
    "justifySelf", "transformBox", "contain"
  ];
  const typeProps = [
    "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "textAlign",
    "textTransform", "textDecorationLine", "textUnderlineOffset", "textShadow", "whiteSpace", "webkitTextStroke",
    "webkitTextStrokeColor", "webkitTextStrokeWidth", "webkitTextFillColor", "paintOrder", "direction", "color"
  ];
  const semantic = [
    [".btn", "Button"], [".ad-tag", "Ad tag"], [".close-x", "Close"], [".ibtn", "Icon button"],
    [".coins", "Coin capsule"], [".bubble", "Bubble"], [".toggle", "Toggle"], [".divider", "Divider"], [".badge", "Badge"],
    [".banner-ad", "Banner ad"], ["svg.icon", "Icon"], [".dragon", "Dragon"],
    [".art.egg", "Egg"], [".art.coin", "Coin"], [".art.star", "Star"], [".art.chest", "Chest"],
    [".art.pu-icon", "Powerup icon"], [".level-bubble", "Level bubble"], [".trail-light", "Trail light"], [".ripple", "Ripple"],
    [".confetti", "Confetti"], [".ribbon-art", "Ribbon"], [".hatchling", "Hatchling"], [".chains", "Chains"],
    [".ice", "Ice"], [".shift", "Shift"], [".hard", "Difficulty tag"],
    [".game-name,.sp-logo", "Logo"], [".studio-logo", "Studio logo"],
    [".node", "Map/Level"], [".chest-bar", "Map/Chest bar"],
    [".game-top", "Game/Top bar"], [".egg-hud", "Game/Egg bar"], [".shooter", "Game/Shooter"],
    [".guide", "Game/Aim line"], [".pu-bar button", "Game/Powerup slot"],
    [".picker", "Game/Colour picker"], [".hint-card", "Game/Hint"], [".tutorial", "Game/Tutorial"],
    [".popup", "Popup"], [".reward", "Popup/Reward"]
  ];
  const colorNames = {r:"Red",o:"Orange",y:"Yellow",g:"Green",b:"Blue",p:"Purple",w:"Rainbow",m:"Mega",x:"Rock",t:"Thorns",v:"Vine"};
  const round = value => Number(value.toFixed(3));
  const number = value => Number.parseFloat(value) || 0;
  const rect = r => ({x:round(r.x - stageRect.x), y:round(r.y - stageRect.y), w:round(r.width), h:round(r.height)});
  const pick = (style, keys = props) => Object.fromEntries(keys.map(k => [k,style[k]]).filter(([,v])=>v));
  const label = s => s.replace(/-/g, " ").replace(/^./, c => c.toUpperCase());
  const assets = new Set();
  const classes = e => Array.from(e.classList);
  const srcUrl = e => e.currentSrc || e.src;
  const authoredAsset = e => (e.getAttribute("src") || "").split("/").at(-1).replace(/\.png$/i, "");
  const caps = e => classes(e).filter(c => /^t-(bold|extrabold|black)-\d+$/.test(c))[0];

  function appearance(e) {
    const role = semantic.find(([selector]) => e.matches(selector))?.[1];
    const c = e.classList, all = classes(e);
    let variants;
    switch (role) {
      case "Button":
        variants = {Kind:label(all.find(k=>/^btn-(primary|secondary|ad|gold|danger)$/.test(k))?.slice(4) || "primary"), Size:c.contains("btn-small")?"Small":"Large"};
        break;
      case "Icon button": variants = {Icon:e.getAttribute("aria-label") || "Icon"}; break;
      case "Icon": variants = {Name:label(e.dataset.icon || iconNames[e.querySelector("path")?.getAttribute("d")] || "icon")}; break;
      case "Bubble": variants = {Color:colorNames[all.find(k=>/^b-[roygbpwmxtv]$/.test(k))?.slice(2)] || "Red", Chained:!!e.querySelector(".chains"), Cracked:!!e.querySelector(".chains.cracked"), Frozen:!!e.querySelector(".ice"), Shifting:!!e.querySelector(".shift"), Shape:!!e.closest(".shapes")}; break;
      case "Shift": variants = {Next:colorNames[classes(e.querySelector(".shift-next") || e).find(k=>/^b-[roygbp]$/.test(k))?.slice(2)] || "None"}; break;
      case "Difficulty tag": variants = {Kind:c.contains("super")?"Super hard":"Hard", Size:caps(e) === "t-extrabold-16"?"Large":"Small"}; break;
      case "Toggle": variants = {On:c.contains("on")}; break;
      case "Dragon": variants = {Mood:label(authoredAsset(e).match(/dragon-(idle|happy|sad)/)?.[1] || "idle")}; break;
      case "Egg": variants = {State:c.contains("grey")?"Grey":c.contains("empty")?"Empty":"Lit", Tint:label(authoredAsset(e).replace("egg-","") || "Unspecified")}; break;
      case "Chest": variants = {Open:c.contains("open")}; break;
      case "Island": variants = {Kind:label(authoredAsset(e).split("-").at(-1) || "dawn"), Landmark:c.contains("landmark-art")}; break;
      case "Powerup icon": variants = {Kind:label(authoredAsset(e).replace("pu-","") || "powerup")}; break;
      case "Map/Path": variants = {Kind:c.contains("done")?"Done":"Trail", Direction:c.contains("left")?"Left":"Right"}; break;
      case "Map/Node": variants = {State:c.contains("current")?"Current":c.contains("locked")?"Locked":"Done"}; break;
      case "Home/Chest bar": variants = {State:e.querySelector(".cb-lock")?"Locked":"Filling"}; break;
      case "Game/Aim line": variants = {Kind:c.contains("fire")?"Fire":"Dots"}; break;
      case "Game/Powerup": variants = {Kind:e.getAttribute("aria-label")?.split(",")[0] || "Powerup", State:label(all.find(k=>/^(locked|armed|dim|owned|buy)$/.test(k)) || "owned")}; break;
      case "Popup": variants = {Tone:label(all.find(k=>/^(win|warn|lose|debug)$/.test(k)) || "info")}; break;
      case "Popup/Art stage": variants = {Kind:c.contains("big")?"Large":c.contains("powerup")?"Powerup":"Standard"}; break;
    }
    return {role, variants};
  }

  function sourceName(e, role, kind) {
    if (role) return role;
    if (kind === "image") return label(authoredAsset(e) || "Artwork");
    const cls = classes(e).find(c => !c.startsWith("t-") && c !== "wide" && c !== "on");
    if (cls) return label(cls);
    const aria = e.getAttribute("aria-label");
    return aria || label(e.localName);
  }

  function backgroundAssets(css) {
    const keys = [];
    for (const match of (css.backgroundImage || "").matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]*))\s*\)/g)) {
      const url = match[1] || match[2] || match[3].trim();
      keys.push(url);
      assets.add(url);
    }
    return keys.length ? Object.fromEntries(keys.map(url => [url,url])) : undefined;
  }

  function intersect(a, b) {
    const x = Math.max(a.x,b.x), y = Math.max(a.y,b.y), xr = Math.min(a.x+a.w,b.x+b.w), yb = Math.min(a.y+a.h,b.y+b.h);
    return {x,y,w:Math.max(0,xr-x),h:Math.max(0,yb-y)};
  }
  function intersects(r, clip) {
    const i = intersect(r,clip);
    return i.w > .05 && i.h > .05;
  }
  function clippingBox(e, r, style, clip) {
    const clipsX = /^(auto|scroll|hidden|clip)$/.test(style.overflowX);
    const clipsY = /^(auto|scroll|hidden|clip)$/.test(style.overflowY);
    if (!clipsX && !clipsY) return clip;
    return intersect(clip, {
      x:clipsX?r.x+e.clientLeft:clip.x, y:clipsY?r.y+e.clientTop:clip.y,
      w:clipsX?e.clientWidth:clip.w, h:clipsY?e.clientHeight:clip.h
    });
  }
  function scalarLevel(css) {
    return css?.position === "static" ? 0 : Number.parseInt(css?.zIndex, 10) || 0;
  }
  function hasVisual(css) {
    return css.backgroundImage !== "none" || !["transparent", "rgba(0, 0, 0, 0)"].includes(css.backgroundColor)
      || css.boxShadow !== "none" || ["Top","Right","Bottom","Left"].some(side=>number(css["border"+side+"Width"]) > 0);
  }
  function fontClass(e) {
    for (let current=e; current && current!==stage; current=current.parentElement) {
      const value = caps(current);
      if (value) return value;
    }
  }

  function textNode(e, value, bounds, style, clip, multipleLines = false) {
    const string = /^(pre|pre-wrap|break-spaces)$/.test(style.whiteSpace) ? value : value.replace(/\s+/g," ").trim();
    if (!string || !intersects(bounds, clip)) return null;
    const lineHeight = number(style.lineHeight) || number(style.fontSize)*1.2;
    const css=pick(style,typeProps);
    if (css.textAlign === "start" || css.textAlign === "end") css.textAlign = (css.textAlign === "start") === (css.direction !== "rtl") ? "left" : "right";
    if (style.textTransform === "uppercase") css.sourceText = string;
    const height = Math.max(lineHeight, bounds.h + lineHeight - (number(style.fontSize) * 1.36));
    const measured = e.getBoundingClientRect();
    const available = Math.max(0, measured.width - number(style.paddingLeft) - number(style.paddingRight) - number(style.borderLeftWidth) - number(style.borderRightWidth));
    const boxLeft = measured.x-stageRect.x+number(style.paddingLeft)+number(style.borderLeftWidth);
    const useBox = multipleLines && available >= bounds.w && ["center","right","left"].includes(css.textAlign);
    const width = useBox ? available : bounds.w + .7;
    return {kind:"text",name:string.length>48?string.slice(0,45)+"…":string, x:round(useBox?boxLeft:bounds.x-(css.textAlign==="center"?.35:css.textAlign==="right"?.7:0)),y:round(bounds.y+(bounds.h - height)/2),w:round(width),h:round(height),css,text:style.textTransform==="uppercase"?string.toUpperCase():string, textStyle:fontClass(e)};
  }

  function textRun(e, nodes, style, clip) {
    const first=nodes[0], last=nodes.at(-1), range=document.createRange();
    const raw=nodes.map(n=>n.data).join("");
    if (!raw.trim()) return null;
    range.setStart(first,0);
    range.setEnd(last,last.length);
    const boxes=[...range.getClientRects()].filter(r=>r.width>0 && r.height>0);
    const multiple = new Set(boxes.map(r=>Math.round(r.y))).size>1;
    return textNode(e,raw,rect(range.getBoundingClientRect()),style,clip,multiple);
  }

  function formText(e, r, style, clip) {
    if (!e.matches('input:not([type=range],[type=checkbox],[type=radio]),select,textarea')) return null;
    const text = e.matches("select") ? e.selectedOptions[0]?.label || "" : e.value || e.placeholder || "";
    if (!text) return null;
    const inset = number(style.paddingLeft) + number(style.borderLeftWidth);
    const css=pick(style,typeProps);
    const lineHeight=number(style.lineHeight)||number(style.fontSize)*1.2;
    return {kind:"text",name:"Value",x:round(r.x+inset),y:round(r.y+(r.h-lineHeight)/2),w:round(r.w-2*inset-(e.matches("select")?15:0)),h:round(lineHeight),text,css,textStyle:fontClass(e)};
  }

  function svgMarkup(e, r) {
    const copy=e.cloneNode(true);
    const a=[e,...e.querySelectorAll("*")], b=[copy,...copy.querySelectorAll("*")];
    a.forEach((original,i)=>{
      const style=getComputedStyle(original);
      for (const prop of svgProps) {
        if (i===0 && ["clip-path","filter","opacity"].includes(prop)) continue;
        let value=style.getPropertyValue(prop);
        if (value) {
          value=value.replace(/url\(["'](?:[^#()"']*)#([^)"']+)["']\)/g,"url(#$1)");
          b[i].style.setProperty(prop,value);
          if (b[i].hasAttribute(prop)) b[i].setAttribute(prop,value);
        }
      }
    });
    copy.removeAttribute("class");
    copy.removeAttribute("style");
    const style=getComputedStyle(e);
    for (const prop of svgProps) {
      if (["clip-path","filter","opacity"].includes(prop)) continue;
      const value=style.getPropertyValue(prop);
      if (value) copy.style.setProperty(prop,value.replace(/url\(["'](?:[^#()"']*)#([^)"']+)["']\)/g,"url(#$1)"));
    }
    copy.setAttribute("width",r.w);
    copy.setAttribute("height",r.h);
    if (!copy.hasAttribute("viewBox")) copy.setAttribute("viewBox","0 0 "+r.w+" "+r.h);
    return new XMLSerializer().serializeToString(copy);
  }

  /* A rotated layer (a bubble's highlight, a rock's crack): its own size, placed so its centre is the centre of the box it turns
     in, and the rotation as a 2 x 2 matrix. getBoundingClientRect gives only the box around the turned shape. */
  function rotation(box,transform,width,height) {
    const m=/^matrix\(([^)]*)\)$/.exec(transform||"");
    if (!m || !width || !height) return null;
    const [a,b,c,d]=m[1].split(",").map(Number);
    if (Math.abs(b)<1e-4 && Math.abs(c)<1e-4) return null;
    const cx=box.x+box.w/2, cy=box.y+box.h/2;
    return {x:round(cx-width/2),y:round(cy-height/2),w:round(width),h:round(height),matrix:[a,b,c,d]};
  }

  /* A picture turned by its own transform or a parent's (the egg's cap flipping off, the dragon leaning as it flies): the turn of all
     of them together (the 2 x 2 part, which no transform-origin changes), its scale taken into the size so the matrix is a turn only,
     centred where the turned picture is. Pictures only: a turned frame's children are placed from boxes already turned. */
  function turnedPicture(box,e) {
    let m=new DOMMatrix();
    for (let n=e;n && n.nodeType===1 && n!==document.body;n=n.parentElement) {
      const t=getComputedStyle(n).transform;
      if (t && t!=="none") { const k=new DOMMatrix(t); m=new DOMMatrix([k.a,k.b,k.c,k.d,0,0]).multiply(m); }
    }
    if (Math.abs(m.b)<1e-4 && Math.abs(m.c)<1e-4) return {};
    const sx=Math.hypot(m.a,m.b), sy=Math.hypot(m.c,m.d), w=e.offsetWidth*sx, h=e.offsetHeight*sy;
    const cx=box.x+box.w/2, cy=box.y+box.h/2;
    return {x:round(cx-w/2),y:round(cy-h/2),w:round(w),h:round(h),matrix:[m.a/sx,m.b/sx,m.c/sy,m.d/sy]};
  }

  function pseudo(e, pseudoName, clip) {
    const source = getComputedStyle(e,pseudoName);
    if (["none","normal"].includes(source.content) || source.display==="none" || source.visibility==="hidden" || Number(source.opacity)===0) return null;
    if (!["absolute","fixed"].includes(source.position)) return null;
    const css=pick(source);
    const geom=pick(source,pseudoGeometry);
    const surrogate=document.createElement("span");
    for (const [key,value] of Object.entries({...css,...geom})) surrogate.style[key]=value;
    surrogate.setAttribute("aria-hidden","true");
    surrogate.style.pointerEvents="none";
    surrogate.style.transition="none";
    surrogate.style.animation="none";
    const text = source.content.match(/^(?:"([^"]+)"|'([^']+)')$/)?.slice(1).find(Boolean);
    if (text) surrogate.textContent=text;
    e.append(surrogate);
    const b=rect(surrogate.getBoundingClientRect());
    const children=text?[textNode(surrogate,text,b,source,clip)].filter(Boolean):[];
    const turned=text?null:rotation(b,css.transform,surrogate.offsetWidth,surrogate.offsetHeight);
    surrogate.remove();
    if (!intersects(b,clip)) return null;
    return {kind:"frame",name:pseudoName==="::before"?"Surface highlight":"Surface detail",...b,...turned,css,backgroundAssets:backgroundAssets(css),children};
  }

  function scan(e, clip) {
    if (["script","style","br","defs"].includes(e.localName)) return null;
    const style=getComputedStyle(e);
    if (style.display==="none" || style.visibility==="hidden" || style.visibility==="collapse" || Number(style.opacity)===0) return null;
    const css=pick(style);
    const r=rect(e.getBoundingClientRect());
    const usable=intersects(r,clip);
    const kind=e.matches("svg")?"svg":e.matches("img")?"image":"frame";
    const {role,variants}=appearance(e);
    const node={kind,name:sourceName(e,role,kind),role,roleVariants:variants,...r,css};
    if (kind==="image") {
      if (!usable || !e.complete || !e.naturalWidth) return null;
      Object.assign(node,turnedPicture(r,e));
      node.asset=srcUrl(e);
      node.intrinsicWidth=e.naturalWidth;
      node.intrinsicHeight=e.naturalHeight;
      assets.add(node.asset);
      return node;
    }
    if (kind==="svg") {
      if (!usable) return null;
      node.svg=svgMarkup(e,r);
      return node;
    }
    const innerClip=clippingBox(e,r,style,clip);
    if (innerClip.w===0 || innerClip.h===0) return null;
    const children=[];
    const before=pseudo(e,"::before",innerClip);
    if (before) children.push(before);
    const direct=[...e.childNodes];
    for (let i=0;i<direct.length;i++) {
      const child=direct[i];
      let out;
      if (child.nodeType===Node.ELEMENT_NODE) out=scan(child,innerClip);
      else if (child.nodeType===Node.TEXT_NODE) {
        const run=[child];
        while (direct[i+1]?.nodeType===Node.TEXT_NODE) run.push(direct[++i]);
        out=textRun(e,run,style,innerClip);
      }
      if (out) children.push(out);
    }
    const value=formText(e,r,style,innerClip);
    if (value) children.push(value);
    const after=pseudo(e,"::after",innerClip);
    if (after) children.push(after);
    if (!children.length && (!usable || !hasVisual(css))) return null;
    if (role === "Game/Shooter" && children.length) {
      const left=Math.min(...children.map(n=>n.x)), top=Math.min(...children.map(n=>n.y));
      Object.assign(node,{x:left,y:top,w:round(Math.max(...children.map(n=>n.x+n.w))-left),h:round(Math.max(...children.map(n=>n.y+n.h))-top)});
    }
    node.children=children.sort((a,b)=>scalarLevel(a.css)-scalarLevel(b.css));
    node.backgroundAssets=backgroundAssets(css);
    return node;
  }

  const stageBounds={x:0,y:0,w:stageRect.width,h:stageRect.height};
  const layers=frameId==="loading" ? [document.querySelector("#splash")] :
    [document.querySelector("#layers > .layer:last-child > .screen"),document.querySelector("#overlay")];
  const active=layers.filter(Boolean).map(e=>scan(e,stageBounds)).filter(Boolean);
  if (!active.length) throw new Error("No visible layers for "+frameId);
  const offscreen=pick(getComputedStyle(stage));
  return JSON.parse(JSON.stringify({nodes:[{kind:"frame",name:"Stage",...stageBounds,css:offscreen,children:active}], urls:[...assets]}));
}

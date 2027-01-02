// Run in the page (console or a browser tool). Changes nothing and returns what to look at.
(() => {
  const LIMIT = 25;
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (color) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  };
  const luminance = (color) => {
    const [r, g, b] = color.map((value) => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  const isVisible = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    getComputedStyle(el).clipPath !== "inset(50%)" && // sr-only
    el.getBoundingClientRect().width > 1 && el.getBoundingClientRect().height > 1;
  const describe = (el) => {
    const text = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().replace(/\s+/g, " ");
    return `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}> ${text.slice(0, 50)}`.trim();
  };
  const all = (selector) => [...document.querySelectorAll(selector)].filter(isVisible);
  const list = (items) => (items.length > LIMIT ? [...items.slice(0, LIMIT), `and ${items.length - LIMIT} more`] : items);

  // The solid color behind an element, or null when an image, gradient or transparency is in the way.
  const backdrop = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none" || Number(style.opacity) < 1) return null;
      const color = rgba(style.backgroundColor);
      if (color[3] === 255) return color;
      if (color[3] > 0) return null;
    }
    return [255, 255, 255, 255];
  };

  const lowContrast = [];
  const contrastUnknown = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!walker.currentNode.data.trim() || seen.has(el) || !isVisible(el) || el.closest("script,style,noscript,:disabled,[aria-disabled=true]")) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const color = rgba(style.color);
    const behind = backdrop(el);
    if (!behind || color[3] < 255) {
      contrastUnknown.push(describe(el));
      continue;
    }
    const size = parseFloat(style.fontSize);
    const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const ratio = contrast(color, behind);
    if (ratio < (isLarge ? 3 : 4.5)) lowContrast.push(`${ratio.toFixed(2)}:1 ${describe(el)}`);
  }

  const targets = all("a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=menuitem],[role=radio],[role=checkbox]");
  // A wrapping or linked label is part of the target.
  const area = (el) => {
    const boxes = [el, ...(el.labels || [])].map((node) => node.getBoundingClientRect());
    return [Math.max(...boxes.map((box) => box.width)), Math.max(...boxes.map((box) => box.height))];
  };
  const isInline = (el) => el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement.textContent.trim() !== el.textContent.trim();
  const sized = targets.filter((el) => !isInline(el)).map((el) => [el, ...area(el).map(Math.round)]);
  const size = ([el, width, height]) => `${width}x${height} ${describe(el)}`;

  const nameOf = (el) =>
    (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.title || "").trim() ||
    (el.matches("input,select,textarea")
      ? [...(el.labels || [])].map((label) => label.textContent).join("").trim() || (/^(submit|button|reset)$/.test(el.type) && el.value)
      : el.textContent.trim() || [...el.querySelectorAll("img[alt],svg[aria-label],svg title")].map((node) => node.getAttribute("alt") || node.getAttribute("aria-label") || node.textContent).join("").trim());

  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  const levels = all("h1,h2,h3,h4,h5,h6").map((el) => Number(el.tagName[1]));
  const width = document.documentElement.clientWidth;
  const scrollsInside = (el) => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement)
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(node).overflowX)) return true;
    return false;
  };

  return {
    page: `${location.pathname} at ${width}px`,
    sidewaysScroll: document.documentElement.scrollWidth > width
      ? list(all("body *").filter((el) => (el.getBoundingClientRect().right > width + 1 || el.getBoundingClientRect().left < -1) && !scrollsInside(el)).map(describe))
      : [],
    targetsUnder24: list(sized.filter(([, w, h]) => w < 24 || h < 24).map(size)),
    targetsUnder44: list(sized.filter(([, w, h]) => w >= 24 && h >= 24 && (w < 44 || h < 44)).map(size)),
    lowContrast: list(lowContrast),
    contrastUnknown: list(contrastUnknown),
    withoutName: list(targets.filter((el) => !nameOf(el)).map((el) => el.outerHTML.slice(0, 120))),
    imagesWithoutAlt: list(all("img:not([alt])").map((el) => el.src.slice(0, 100))),
    inputsUnder16px: width < 640 ? list(all("input:not([type=checkbox],[type=radio],[type=range],[type=file]),select,textarea").filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map(describe)) : [],
    structure: [
      document.querySelectorAll("main,[role=main]").length !== 1 && "Not exactly one main",
      levels.filter((level) => level === 1).length !== 1 && "Not exactly one h1",
      levels.some((level, index) => index > 0 && level > levels[index - 1] + 1) && "Heading level skipped",
      !document.documentElement.lang && "No lang on html",
      !document.title && "No title",
      ids.length !== new Set(ids).size && `Repeated ids: ${[...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))].slice(0, 5).join(", ")}`,
    ].filter(Boolean),
  };
})();

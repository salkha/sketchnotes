// Cleans HTML before it's shown in the notes. Saved and pasted HTML can contain
// scripts, styles or layouts, so only basic formatting is kept.

const KEEP = new Set([
  'A', 'B', 'BR', 'DIV', 'EM', 'H2', 'H3', 'I', 'LI', 'OL', 'P', 'S', 'STRONG', 'U', 'UL',
]);
const RENAME = { H1: 'H2', H4: 'H3', H5: 'H3', H6: 'H3' };
const DROP = new Set([
  'IFRAME', 'LINK', 'MATH', 'META', 'NOSCRIPT', 'OBJECT', 'SCRIPT', 'STYLE', 'SVG', 'TEMPLATE', 'TITLE',
]);

export function cleanNotesHtml(html) {
  const source = new DOMParser().parseFromString(html, 'text/html');
  const result = document.createElement('div');
  copyChildren(source.body, result);
  return result.innerHTML;
}

function copyChildren(from, to) {
  for (const child of from.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      to.append(child.textContent);
      continue;
    }
    const name = child.nodeName.toUpperCase();
    if (child.nodeType !== Node.ELEMENT_NODE || DROP.has(name)) continue;
    const tag = RENAME[name] ?? name;
    if (!KEEP.has(tag)) {
      copyChildren(child, to); // Keep the text, but not the element around it.
      continue;
    }
    // New elements have no attributes, so styles and event handlers are left out.
    const copy = document.createElement(tag);
    if (tag === 'A') {
      const href = child.getAttribute('href') ?? '';
      if (/^(https?:|mailto:)/i.test(href)) copy.setAttribute('href', href);
      copy.title = 'Ctrl+click to open';
    }
    copyChildren(child, copy);
    to.append(copy);
  }
}

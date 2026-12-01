var section = document.querySelector("section");
var editable = document.querySelector(".editable");
var textareaHTML = document.querySelector(".playable-html");
var textareaCSS = document.querySelector(".playable-css");
var reset = document.getElementById("reset");
var htmlCode = textareaHTML.value;
var cssCode = textareaCSS.value;

// The HTML textarea is re-rendered on every input, so its contents must be
// treated as untrusted. Markup is parsed into an inert DOMParser document
// (where no script runs and no event handler fires) and then rebuilt from an
// allowlist of elements and attributes, so payloads such as
// <img src=x onerror="..."> can never execute in the page. The CSS textarea
// keeps its live-editing contract: its value is applied as plain text to the
// editable <style> element.
var ALLOWED_TAGS = new Set([
  "a", "abbr", "b", "blockquote", "br", "caption", "code", "col", "colgroup",
  "dd", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "h1", "h2",
  "h3", "h4", "h5", "h6", "header", "hr", "i", "img", "li", "main", "mark",
  "nav", "ol", "p", "pre", "q", "s", "section", "small", "span", "strong",
  "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "time", "u",
  "ul",
]);
var DROP_SUBTREE_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "noscript", "template",
  "noembed", "frameset", "frame", "applet", "meta", "link", "base", "title",
]);
var ALLOWED_ATTRS = new Set([
  "class", "id", "title", "style", "dir", "lang", "hidden", "alt",
  "colspan", "rowspan",
]);

function safeUrl(value, isImage) {
  try {
    var url = new URL(value, document.baseURI);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return true;
    }
    if (
      isImage &&
      url.protocol === "data:" &&
      /^data:image\/(png|jpe?g|gif|webp|avif);/i.test(value.trim())
    ) {
      return true;
    }
    if (!isImage && url.protocol === "mailto:") {
      return true;
    }
  } catch (e) {
    return false;
  }
  return false;
}

function copyAttributes(source, target) {
  Array.prototype.forEach.call(source.attributes, function (attr) {
    var name = attr.name.toLowerCase();
    if (ALLOWED_ATTRS.has(name)) {
      target.setAttribute(name, attr.value);
    } else if (name === "src" && target.tagName === "IMG" && safeUrl(attr.value, true)) {
      target.setAttribute("src", attr.value);
    } else if (name === "href" && target.tagName === "A" && safeUrl(attr.value, false)) {
      target.setAttribute("href", attr.value);
    }
    // Everything else — including every on* handler — is dropped.
  });
}

function copyNodes(source, target) {
  Array.prototype.forEach.call(source.childNodes, function (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(node.nodeValue));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return; // comments and other nodes are dropped
    }
    var tag = node.tagName.toLowerCase();
    if (DROP_SUBTREE_TAGS.has(tag)) {
      return;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      copyNodes(node, target); // unknown wrappers: keep their children
      return;
    }
    var element = document.createElement(tag);
    copyAttributes(node, element);
    copyNodes(node, element);
    target.appendChild(element);
  });
}

function renderFixture(markup) {
  var inert = new DOMParser().parseFromString(markup, "text/html");
  var safe = document.createDocumentFragment();
  copyNodes(inert.body, safe);
  section.replaceChildren(safe);
}

function fillCode() {
  editable.textContent = textareaCSS.value;
  renderFixture(textareaHTML.value);
}

reset.addEventListener("click", function () {
  textareaHTML.value = htmlCode;
  textareaCSS.value = cssCode;
  fillCode();
});

textareaHTML.addEventListener("input", fillCode);
textareaCSS.addEventListener("input", fillCode);
window.addEventListener("load", fillCode);

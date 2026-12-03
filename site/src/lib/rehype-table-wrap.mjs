// Small HTML passes over rendered Markdown:
// - every <table> gets a <div class="table-wrap">: the wrapper scrolls on narrow screens and
//   carries the card look, so the table itself stays display: table and fills the width;
// - short inline code never breaks inside (long code may still wrap);
// - a paragraph that is only a label ("Reported:") right before a list becomes a list label.
const SHORT_CODE = 28;

const text = (node) =>
  node.type === "text" ? node.value : (node.children ?? []).map(text).join("");

const isElement = (node, tag) => node?.type === "element" && node.tagName === tag;

export function rehypeTableWrap() {
  return (tree) => {
    const visit = (node) => {
      if (!node.children) return;
      const elements = node.children.filter((c) => c.type === "element");
      node.children = node.children.map((child) => {
        if (isElement(child, "table")) {
          return { type: "element", tagName: "div", properties: { className: ["table-wrap"] }, children: [child] };
        }
        if (isElement(child, "code") && !isElement(node, "pre") && text(child).length <= SHORT_CODE) {
          child.properties = { ...child.properties, className: [...(child.properties?.className ?? []), "nowrap"] };
        }
        if (isElement(child, "p") && child.children.every((c) => c.type === "text")) {
          const next = elements[elements.indexOf(child) + 1];
          if (/^[^.:]{1,40}:$/.test(text(child).trim()) && (isElement(next, "ul") || isElement(next, "ol"))) {
            child.properties = { ...child.properties, className: ["list-label"] };
          }
        }
        visit(child);
        return child;
      });
    };
    visit(tree);
  };
}

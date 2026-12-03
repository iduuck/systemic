import type { ESTree } from "@oxlint/plugins";

/** Handlers that make an element clickable. */
export const CLICK_HANDLERS = new Set(["onClick", "onPointerDown", "onPointerUp", "onMouseDown", "onMouseUp"]);

/** Props a component passes its classes through (`className={className}`): what they hold isn't visible here. */
const PASSTHROUGH = /^(className|class|classes|classNames)$/;

export function attribute(element: ESTree.JSXOpeningElement, name: string): ESTree.JSXAttribute | null {
  for (const attr of element.attributes) {
    if (attr.type === "JSXAttribute" && attr.name.type === "JSXIdentifier" && attr.name.name === name) return attr;
  }
  return null;
}

export function stringAttribute(element: ESTree.JSXOpeningElement, name: string): string | null {
  const value = attribute(element, name)?.value;
  return value?.type === "Literal" && typeof value.value === "string" ? value.value : null;
}

export function hasClickHandler(element: ESTree.JSXOpeningElement): boolean {
  return element.attributes.some((attr) => attr.type === "JSXAttribute" && attr.name.type === "JSXIdentifier" && CLICK_HANDLERS.has(attr.name.name));
}

/** Whether an expression passes classes through from props (`className`, `props.className`), anywhere but as a callee. */
export function passesThrough(node: ESTree.Node | null | undefined): boolean {
  if (!node || typeof node !== "object") return false;
  if (node.type === "Identifier") return PASSTHROUGH.test(node.name);
  if (node.type === "MemberExpression") return (!node.computed && node.property.type === "Identifier" && PASSTHROUGH.test(node.property.name)) || passesThrough(node.object);
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent" || key === "loc" || key === "range" || key === "callee") continue;
    const children = Array.isArray(value) ? value : [value];
    if (children.some((child) => child && typeof child === "object" && typeof child.type === "string" && passesThrough(child))) return true;
  }
  return false;
}

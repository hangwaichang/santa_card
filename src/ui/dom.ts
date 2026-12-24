type Props = { testid?: string; className?: string; text?: string; type?: string; html?: never };

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.testid) node.dataset.testid = props.testid;
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = props.text;
  if (props.type) node.setAttribute('type', props.type);
  node.append(...children);
  return node;
}

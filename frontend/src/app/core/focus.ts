/**
 * F-SHELL-06: true when nothing took the focus since `before` was the focused element, so that a focus move that was planned earlier may still happen.
 * False when the visitor reached another element (an input, a button, a link) in the meantime: the focus then stays where the visitor put it.
 */
export function focusIsFree(doc: Document, before: Element | null): boolean {
  const now = doc.activeElement;
  return !now || now === before || now === doc.body || now === doc.documentElement || !now.isConnected;
}

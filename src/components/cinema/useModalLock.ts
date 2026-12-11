"use client";

import { useEffect, type RefObject } from "react";

/**
 * Makes everything outside `dialog` inert, so neither the keyboard nor a
 * screen reader's browse mode can reach the page behind it. `aria-modal`
 * alone only asks assistive tech to stay inside; `inert` makes it so.
 *
 * Walks from the dialog up to <body> and marks each ancestor's other children,
 * which covers the header, the skip link, the rest of the page and the footer
 * without the dialog having to live outside the page's tree. Scripts are left
 * alone, and so is anything already inert. Returns the undo.
 */
function inertOthers(dialog: Element): () => void {
  const changed: Element[] = [];
  for (let node: Element = dialog; node.parentElement && node !== document.body; ) {
    const parent: Element = node.parentElement;
    for (const sibling of Array.from(parent.children)) {
      if (sibling === node || sibling.tagName === "SCRIPT" || sibling.hasAttribute("inert")) {
        continue;
      }
      sibling.setAttribute("inert", "");
      changed.push(sibling);
    }
    node = parent;
  }
  return () => changed.forEach((element) => element.removeAttribute("inert"));
}

/**
 * While `active`: the page behind `dialog` is inert and does not scroll, focus
 * sits on `focusRef`, and Escape calls `onEscape`. The scrollbar's gutter
 * stays, so nothing behind shifts sideways when it goes and comes back.
 *
 * The lock is on <html>, which stops the browser's own scrolling. Lenis scrolls
 * the page itself, so the dialog also needs `data-lenis-prevent`.
 */
export function useModalLock(
  dialog: RefObject<HTMLElement | null>,
  focusRef: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape: () => void,
): void {
  useEffect(() => {
    const element = dialog.current;
    if (!active || !element) return;

    const root = document.documentElement;
    const previous = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "stable";
    const restoreInert = inertOthers(element);
    focusRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      restoreInert();
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.gutter;
    };
  }, [dialog, focusRef, active, onEscape]);
}

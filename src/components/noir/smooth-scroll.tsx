"use client";

import { useEffect } from "react";

/**
 * Eased wheel scrolling for the storefront: a turn of the wheel sets a destination and the page
 * glides to it, as the template's scroll library does. Mount it once, in the site layout. It
 * renders nothing.
 *
 * It moves the real page scroll (window.scrollTo), so sticky elements, anchors, find-in-page and
 * the scroll bar all keep working. It only ever acts on a plain vertical wheel event, and stands
 * aside whenever something else should decide:
 * - no fine pointer (phones, tablets) or reduced motion: it never switches on;
 * - Ctrl, Cmd, Shift or Alt held (zoom, sideways scroll): native;
 * - the wheel is over something that scrolls by itself (a drawer body, a menu, a text area, a
 *   select, anything marked `data-native-scroll`): native;
 * - a dialog or sheet is open, or the page is scroll-locked: native;
 * - a key or a pointer is pressed while it is gliding (keyboard scrolling, the scroll bar, a link
 *   to an anchor), or the page is moved by a script: it lets go at once and the other movement wins.
 * Keyboard, touch, scroll-bar dragging and anchor jumps are never intercepted.
 */

/**
 * How fast the page closes on its destination: the remaining distance shrinks by 1/e every 1/RATE
 * seconds. At 11 a wheel turn has settled in about a quarter of a second: smooth, but it follows
 * the hand instead of trailing behind it (6, the usual library default, felt sluggish).
 */
const RATE = 11;
/** Pixels for one "line" of wheel movement (browsers that report lines send three per notch). */
const LINE = 100 / 3;

/** Set while one instance is running, so a second one mounted by mistake does nothing. */
let running = false;

function overlayOpen(): boolean {
  const body = document.body;
  if (body.hasAttribute("data-scroll-locked")) return true;
  if (getComputedStyle(body).overflowY === "hidden" || getComputedStyle(document.documentElement).overflowY === "hidden") return true;
  return document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], dialog[open]') !== null;
}

/** True when the wheel is over something between the target and the page that has its own vertical scrolling. */
function scrollsItself(target: EventTarget | null): boolean {
  for (let element = target instanceof Element ? target : null; element && element !== document.body && element !== document.documentElement; element = element.parentElement) {
    if (element.hasAttribute("data-native-scroll")) return true;
    const tag = element.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT" || tag === "IFRAME") return true;
    // A few pixels of overflow is not a scrolling region: a sideways scroller often has one or two from its line height.
    if (element.scrollHeight > element.clientHeight + 8) {
      const overflow = getComputedStyle(element).overflowY;
      if (overflow === "auto" || overflow === "scroll" || overflow === "overlay") return true;
    }
  }
  return false;
}

export function SmoothScroll() {
  useEffect(() => {
    if (running) return;
    running = true;

    const finePointer = window.matchMedia("(pointer: fine)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let destination = 0;
    let current = 0;
    /** Where the page was left by the last frame. If it is somewhere else, someone else moved it. */
    let expected = 0;
    let frameId = 0;
    let lastTime = 0;
    let attached = false;

    const limit = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const stop = () => {
      cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const frame = (now: number) => {
      frameId = 0;
      if (Math.abs(window.scrollY - expected) > 2 || overlayOpen()) return;
      const elapsed = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      destination = Math.min(destination, limit());
      current += (destination - current) * (1 - Math.exp(-RATE * elapsed));
      if (Math.abs(destination - current) < 0.5) current = destination;
      // "instant" overrides the stylesheet's smooth scrolling, which would otherwise ease every step again.
      window.scrollTo({ top: current, behavior: "instant" });
      expected = window.scrollY;
      if (current !== destination) frameId = requestAnimationFrame(frame);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.deltaY === 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (scrollsItself(event.target) || overlayOpen()) return;
      const end = limit();
      if (end <= 0) return;

      const gliding = frameId !== 0 && Math.abs(window.scrollY - expected) <= 2;
      const from = gliding ? destination : window.scrollY;
      const distance = event.deltaY * (event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? window.innerHeight : 1);
      const next = Math.max(0, Math.min(end, from + distance));
      // Already at the top or bottom: leave the event alone, so the browser can do what it does there.
      if (!gliding && Math.abs(next - window.scrollY) < 1) return;

      event.preventDefault();
      if (!gliding) {
        stop();
        current = expected = window.scrollY;
        lastTime = performance.now();
      }
      destination = next;
      if (!frameId) frameId = requestAnimationFrame(frame);
    };

    // A key or a press means the visitor is about to move the page another way (Page Down, the
    // scroll bar, a link to an anchor). Let go first: writing one more frame would cancel the
    // browser's own eased scroll and leave the page stuck between the two.
    const letGo = () => stop();

    const sync = () => {
      const wanted = finePointer.matches && !reduceMotion.matches;
      if (wanted === attached) return;
      attached = wanted;
      if (wanted) {
        window.addEventListener("wheel", onWheel, { passive: false });
        window.addEventListener("keydown", letGo, true);
        window.addEventListener("pointerdown", letGo, true);
        window.addEventListener("hashchange", letGo);
      } else {
        window.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", letGo, true);
        window.removeEventListener("pointerdown", letGo, true);
        window.removeEventListener("hashchange", letGo);
        stop();
      }
    };

    sync();
    finePointer.addEventListener("change", sync);
    reduceMotion.addEventListener("change", sync);

    return () => {
      finePointer.removeEventListener("change", sync);
      reduceMotion.removeEventListener("change", sync);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", letGo, true);
      window.removeEventListener("pointerdown", letGo, true);
      window.removeEventListener("hashchange", letGo);
      stop();
      running = false;
    };
  }, []);

  return null;
}

"use client";

import { MotionConfig, animate, motion, useInView, useReducedMotion, useScroll, useTransform, type Variants } from "framer-motion";
import { Children, createContext, isValidElement, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

/**
 * Storefront motion. Entrances happen once: text sharpens into focus word by word, blocks rise
 * into place, glows drift in, figures count up. They are quick (see `TEMPO`): motion should help
 * the eye along, never make anyone wait for the content. Nothing here loops (the two loops on the
 * site are the Ticker and the star twinkle, both in components/noir).
 *
 * Wrap a page in `MotionRoot`. It honours the visitor's "reduce motion" setting: nothing moves and
 * nothing waits to be scrolled to. The markup is the same either way, so server and browser always
 * agree when the page hydrates.
 *
 * Every element that starts invisible carries `data-reveal`. The stylesheet shows all of them from
 * the first paint under reduced motion, and the root layout's <noscript> style does the same when
 * JavaScript is off.
 */

export const EASE_SOFT = [0.44, 0, 0.56, 1] as const;

/**
 * The site's tempo. Every delay and stagger is written at the template's timing and multiplied by
 * this, so entrances keep their order and rhythm but finish quickly: content is there by the time
 * the eye reaches it, and nothing makes a visitor wait. Pass any delay you compute by hand through
 * `pace()` as well.
 */
export const TEMPO = 0.5;
export const pace = (seconds: number) => Math.round(seconds * TEMPO * 1000) / 1000;

export const springSlow = { type: "spring", duration: 0.7, bounce: 0.1 } as const;
export const springSlide = { type: "spring", duration: 0.75, bounce: 0.15 } as const;
export const springMed = { type: "spring", duration: 0.5, bounce: 0.15 } as const;
export const springSnap = { type: "spring", duration: 0.35, bounce: 0.15 } as const;

/** Word and letter steps of BlurText, at the same tempo as everything else. */
const WORD_STEP = pace(0.05);
const CHAR_STEP = pace(0.03);

/** The springs a `Reveal` can ride. "slow" is the long rise; "snap" the short one (30px, 0.35s). */
const SPRINGS = { slow: springSlow, slide: springSlide, med: springMed, snap: springSnap } as const;
export type RevealSpring = keyof typeof SPRINGS;
/** How long the CSS rise of an `onLoad` block runs for the shorter springs; the others keep the stylesheet's 0.7s. */
const LOAD_SECONDS: Partial<Record<RevealSpring, number>> = { med: 0.5, snap: 0.35 };

/** Reduced motion: the stylesheet already shows every block, so this only stops the hidden values from springing. */
const FADE_ONLY = { duration: 0.2, ease: "linear" } as const;
/** A block that takes keyboard focus is shown this quickly, whatever its own timing. */
const SHOW_NOW = { duration: 0.12, ease: "linear" } as const;

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

type Tag = "div" | "section" | "ul" | "ol" | "li" | "p" | "span" | "article";

/**
 * True once the element has been seen. "Seen" is `amount` of it on screen, or, for something
 * taller than the screen (a long product grid on a phone can never be 15% visible), its top
 * passing the lower quarter of the screen. Without the second test such a block would stay
 * invisible for ever. Both fire early on purpose: the entrance is under way as the block comes
 * into view, so a visitor scrolling quickly never meets an empty space.
 */
function useSeen(ref: RefObject<Element | null>, amount: number): boolean {
  const enough = useInView(ref, { once: true, amount });
  const wellIn = useInView(ref, { once: true, margin: "0px 0px -25% 0px" });
  return enough || wellIn;
}

/**
 * Focus must never land on something invisible. Tabbing into a block that has not been revealed
 * yet (or is still waiting out its delay) shows it at once: the returned handler goes on the
 * block as `onFocusCapture`, and `focused` then counts as "seen".
 *
 * The direct `animate` call is needed for a block that is already on its way in: its target does
 * not change, so Framer Motion would not start over with the quick timing by itself.
 */
function useShowOnFocus(ref: RefObject<HTMLElement | null>, shown: { opacity: number; x?: number; y?: number }) {
  const [focused, setFocused] = useState(false);
  const onFocusCapture = () => {
    if (focused) return;
    setFocused(true);
    if (ref.current) animate(ref.current, shown, SHOW_NOW);
  };
  return [focused, onFocusCapture] as const;
}

/**
 * Block reveal: fades and rises into place the first time it scrolls into view (or straight
 * away with `onLoad`, for things already on screen when the page opens).
 *
 * The defaults: a soft spring that starts a moment (`pace(0.3)`) after a tenth of the block is on
 * screen.
 *
 * With `onLoad` the entrance is a CSS animation (`rise-in`), not Framer Motion: it starts as soon
 * as the HTML and stylesheet are there, so on a slow connection the hero's buttons do not wait
 * for the scripts. Reduced motion shows the block at once (handled globally in the stylesheet).
 *
 * `spring` picks the timing: "slow" (default, 0.7s), "slide", "med" (0.5s) or "snap" (0.35s). The
 * short rise used in the closing card and the footer is `spring="snap"` with `y={30}`. `delay` is
 * given at the template's timing and paced (see `TEMPO`).
 */
export function Reveal({
  children,
  className,
  as = "div",
  delay = 0.3,
  y = 32,
  amount = 0.1,
  onLoad = false,
  spring = "slow",
}: {
  children: ReactNode;
  className?: string;
  as?: Tag;
  delay?: number;
  y?: number;
  amount?: number;
  onLoad?: boolean;
  spring?: RevealSpring;
}) {
  const Component = motion[as];
  const Plain = as;
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref, amount);
  const reduce = useReducedMotion();
  const [focused, onFocusCapture] = useShowOnFocus(ref, { opacity: 1, y: 0 });
  const wait = pace(delay);
  if (onLoad) {
    const seconds = LOAD_SECONDS[spring];
    return (
      <Plain
        ref={ref as RefObject<never>}
        data-reveal=""
        className={cn("rise-in", className)}
        style={{ animationDelay: `${wait}s`, "--rise-y": `${y}px`, ...(seconds ? { animationDuration: `${seconds}s` } : null) } as CSSProperties}
      >
        {children}
      </Plain>
    );
  }
  return (
    <Component
      // One ref type serves every tag in `Tag`.
      ref={ref as RefObject<never>}
      data-reveal=""
      className={className}
      onFocusCapture={onFocusCapture}
      initial={{ opacity: 0, y }}
      animate={seen || focused ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={focused ? SHOW_NOW : reduce ? FADE_ONLY : { ...SPRINGS[spring], delay: wait }}
    >
      {children}
    </Component>
  );
}

/** Where a `RevealItem` sits in its group, and the group's timing. */
const GroupContext = createContext<{ index: number; delay: number; stagger: number }>({ index: 0, delay: 0.05, stagger: 0.08 });

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  shown: (delay: number) => ({ opacity: 1, y: 0, transition: { ...springSlow, delay } }),
  shownReduced: { opacity: 1, y: 0, transition: FADE_ONLY },
  shownNow: { opacity: 1, y: 0, transition: SHOW_NOW },
};

/**
 * A row or grid whose items arrive one after another. Children must be `RevealItem`s, passed
 * directly (an array from `.map()` is fine). The first four are staggered and the rest arrive
 * with the fourth, so a long grid never keeps anyone waiting. Each item watches for itself, so
 * rows further down a tall grid appear as they are reached.
 */
export function RevealGroup({ children, className, as = "div", delay = 0.05, stagger = 0.08 }: { children: ReactNode; className?: string; as?: Tag; delay?: number; stagger?: number }) {
  const Component = as;
  return (
    <Component className={className}>
      {Children.toArray(children).map((child, index) => (
        <GroupContext.Provider key={isValidElement(child) && child.key != null ? child.key : index} value={{ index, delay, stagger }}>
          {child}
        </GroupContext.Provider>
      ))}
    </Component>
  );
}

export function RevealItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: Tag }) {
  const Component = motion[as];
  const { index, delay, stagger } = useContext(GroupContext);
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref, 0.1);
  const reduce = useReducedMotion();
  const [focused, onFocusCapture] = useShowOnFocus(ref, { opacity: 1, y: 0 });
  return (
    <Component
      ref={ref as RefObject<never>}
      data-reveal=""
      className={className}
      onFocusCapture={onFocusCapture}
      variants={itemVariants}
      custom={pace(delay + Math.min(index, 3) * stagger)}
      initial="hidden"
      animate={focused ? "shownNow" : seen ? (reduce ? "shownReduced" : "shown") : "hidden"}
    >
      {children}
    </Component>
  );
}

type TextTag = "span" | "p" | "h1" | "h2" | "h3";

/**
 * Text that sharpens into focus word by word (blur 8px, 6px on phones; 8px rise; 0.3s; words
 * `pace(0.05)` apart). The animation is the CSS class `blur-in-word`, so it runs on the
 * compositor and, in "load" mode, paints before JavaScript arrives.
 *
 * - `mode="load"`: starts `pace(delay)` seconds after the page opens. For the hero.
 * - `mode="view"` (default): the words wait until a quarter of the block is on screen, once.
 *
 * Use it for headings and short leads only: never for product names, prices, answers or form text.
 *
 * `unit="char"` staggers the letters and is for short labels only (a card title, a widget label):
 * every letter is a layer while it animates.
 *
 * Gradient text: do NOT put `text-gilt` or `text-foil` on a word-by-word BlurText. Each word is
 * its own layer while it animates, and a background clipped to text does not reach into layers,
 * so the words would be invisible. Pass `unit="block"` and the whole text animates as one piece
 * that carries the gradient itself.
 */
export function BlurText({
  text,
  className,
  as = "span",
  id,
  mode = "view",
  delay = 0,
  unit = "word",
}: {
  text: string;
  className?: string;
  as?: TextTag;
  id?: string;
  mode?: "view" | "load";
  delay?: number;
  /**
   * "word" staggers the words; "block" moves the whole text as one piece (needed for gradient text);
   * "char" staggers the letters (`pace(0.03)` apart, 0.25s each), which the template uses for small card
   * titles and widget labels only. Below 640px "char" animates by word.
   */
  unit?: "word" | "block" | "char";
}) {
  const Component = as;
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref, 0.25);
  const view = mode === "view";
  const start = pace(delay);
  // Real spaces stay between the word spans, so the text wraps, copies and reads aloud as written.
  const words = text.split(" ").filter(Boolean);
  // In block mode the moving span must carry the gradient itself, so gradient classes move down to it.
  const classes = (className ?? "").split(/\s+/).filter(Boolean);
  const gradient = unit === "block" ? classes.filter((name) => GRADIENT_TEXT.has(name)) : [];
  const outer = unit === "block" ? classes.filter((name) => !GRADIENT_TEXT.has(name)).join(" ") : className;

  if (unit === "char") {
    // Letters are split by code point, so an accented letter or the naira sign stays whole.
    const letters = words.map((word) => Array.from(word));
    // How many letters come before each word: the stagger runs on through the whole text.
    const before = letters.map((_, index) => letters.slice(0, index).reduce((sum, word) => sum + word.length, 0));
    return (
      <Component ref={ref as RefObject<never>} id={id} className={className} data-blur={mode} data-inview={!view || seen ? "" : undefined} data-reveal={view ? "" : undefined}>
        {/* Read aloud as the plain text; the letter-by-letter copy is for the eye only. */}
        <span className="sr-only">{text}</span>
        <span aria-hidden="true">
          {letters.map((word, index) => (
            <span key={index}>
              <span className="blur-char-word" data-reveal={view ? "" : undefined} style={{ "--word-delay": `${(start + index * WORD_STEP).toFixed(3)}s` } as CSSProperties}>
                {word.map((character, position) => (
                  <span
                    key={position}
                    className="blur-char"
                    data-reveal={view ? "" : undefined}
                    style={{ "--char-delay": `${(start + ((before[index] ?? 0) + position) * CHAR_STEP).toFixed(3)}s` } as CSSProperties}
                  >
                    {character}
                  </span>
                ))}
              </span>
              {index < letters.length - 1 ? " " : null}
            </span>
          ))}
        </span>
      </Component>
    );
  }

  return (
    <Component ref={ref as RefObject<never>} id={id} className={outer || undefined} data-blur={mode} data-inview={!view || seen ? "" : undefined} data-reveal={view ? "" : undefined}>
      {unit === "block" ? (
        <span className={cn("blur-in-word", gradient)} data-reveal={view ? "" : undefined} style={{ animationDelay: `${start.toFixed(3)}s` }}>
          {text}
        </span>
      ) : (
        words.map((word, index) => (
          <span key={index}>
            <span className="blur-in-word" data-reveal={view ? "" : undefined} style={{ animationDelay: `${(start + index * WORD_STEP).toFixed(3)}s` }}>
              {word}
            </span>
            {index < words.length - 1 ? " " : null}
          </span>
        ))
      )}
    </Component>
  );
}

const GRADIENT_TEXT = new Set(["text-gilt", "text-foil", "text-foil-numeral"]);

/**
 * Glow entrance for the hero orb and centre glow: drifts in from the top left over 0.9s as the
 * page opens. Centre the glow with a wrapper, not with a transform on this element (it animates
 * its own transform).
 *
 * It is a CSS animation (`glow-in`), not Framer Motion, so it starts with the first paint: in the
 * template the glows are the first thing to appear, before any word of the headline, and a
 * scripted entrance would wait for the scripts and arrive last. Under reduced motion the glow is
 * simply there (the stylesheet cuts every animation short).
 */
export function GlowEnter({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <div className={cn("glow-in", className)} style={delay > 0 ? { animationDelay: `${pace(delay)}s` } : undefined}>
      {children}
    </div>
  );
}

/**
 * Moves its children vertically with the scroll: from 0 to `distance` pixels while the element
 * passes through the screen (use a negative distance to drift upward). For star layers.
 * With reduced motion it does not move at all.
 */
export function Parallax({ children, className, distance }: { children: ReactNode; className?: string; distance: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // The style is always present so the server and browser markup match; with reduced motion it simply stays at 0.
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : distance]);
  return (
    <motion.div ref={ref} className={className} style={{ y }}>
      {children}
    </motion.div>
  );
}

/** How many decimal places a figure is shown with: none for whole numbers, at most two otherwise. */
function decimalPlaces(value: number): number {
  if (Number.isInteger(value)) return 0;
  const text = String(value);
  const point = text.indexOf(".");
  return point === -1 ? 0 : Math.min(2, text.length - point - 1);
}

/** "1250" becomes "1,250". Written by hand so the server and every browser print the same thing. */
function formatFigure(value: number, places: number): string {
  const [whole = "0", fraction] = Math.abs(value).toFixed(places).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${value < 0 ? "-" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/**
 * A figure that counts up from zero the first time it scrolls into view (0.9 seconds unless
 * `duration` says otherwise), once. The server sends the final figure, so it is there without
 * JavaScript, and with reduced motion it never counts. Screen readers are given only the final
 * figure; the moving digits are hidden from them.
 *
 * `value` must be a real figure from the database or settings. `prefix` and `suffix` are fixed
 * text around it ("₦", "+", "hr"). Put the type and gradient classes in `className`.
 */
export function CountUp({ value, prefix = "", suffix = "", duration = 0.9, className }: { value: number; prefix?: string; suffix?: string; duration?: number; className?: string }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  /** The number on screen now, so a changed `value` counts on from it and not from zero again. */
  const shown = useRef(0);
  const seen = useInView(wrap, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const places = decimalPlaces(value);
  const final = formatFigure(value, places);

  // A layout effect, so the zero is in place before the browser paints the hydrated page.
  useLayoutEffect(() => {
    const node = figure.current;
    if (!node) return;
    if (reduce) {
      shown.current = value;
      node.textContent = formatFigure(value, places);
      return;
    }
    if (!seen) {
      shown.current = 0;
      node.textContent = formatFigure(0, places);
      return;
    }
    const controls = animate(shown.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        shown.current = latest;
        node.textContent = formatFigure(latest, places);
      },
    });
    return () => controls.stop();
  }, [seen, reduce, value, places, duration]);

  return (
    <span ref={wrap} className={className}>
      <span className="sr-only">
        {prefix}
        {final}
        {suffix}
      </span>
      <span aria-hidden="true">
        {prefix}
        <span ref={figure}>{final}</span>
        {suffix}
      </span>
    </span>
  );
}

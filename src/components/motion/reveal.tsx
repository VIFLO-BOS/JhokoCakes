"use client";

import { MotionConfig, motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Storefront motion, modelled on arenixtech.com.ng: things rise into place as they enter the
 * screen with a long, soft settle (expo-out, about a second), heading lines slide up from behind
 * a mask, groups arrive one after another, and the hero image breathes slowly.
 *
 * Wrap a page in `MotionRoot`. It honours the visitor's "reduce motion" setting: movement and
 * looping stop and only gentle fades remain. The markup is the same either way, so server and
 * browser always agree when the page hydrates.
 */

export const EASE_EXPO = [0.19, 1, 0.22, 1] as const;

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

type Tag = "div" | "section" | "ul" | "li" | "p" | "span" | "article";

/** Fades and rises into place the first time it scrolls into view. */
export function Reveal({ children, className, delay = 0, y = 40, as = "div" }: { children: ReactNode; className?: string; delay?: number; y?: number; as?: Tag }) {
  const Component = motion[as];
  return (
    <Component className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.9, delay, ease: EASE_EXPO }}>
      {children}
    </Component>
  );
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 36, scale: 0.97 },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.9, ease: EASE_EXPO },
  },
};

/** A list whose items arrive one after another. Children must be `RevealItem`s. */
export function RevealGroup({ children, className, as = "div", delay = 0 }: { children: ReactNode; className?: string; as?: Tag; delay?: number }) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: 0.08, delayChildren: delay } },
      }}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.12 }}
    >
      {children}
    </Component>
  );
}

export function RevealItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: Tag }) {
  const Component = motion[as];
  return (
    <Component className={className} variants={itemVariants}>
      {children}
    </Component>
  );
}

/**
 * Heading lines that slide up from behind their own mask, one after another. Each entry of
 * `lines` is one line; the text stays a single heading for assistive technology.
 */
export function LineReveal({ lines, className, delay = 0, onLoad = false }: { lines: ReactNode[]; className?: string; delay?: number; onLoad?: boolean }) {
  return (
    <span className={cn("block", className)}>
      {lines.map((line, index) => (
        // Padding and a matching negative margin leave room for descenders inside the mask.
        <span key={index} className="-mb-[0.12em] block overflow-hidden pb-[0.12em]">
          <motion.span
            className="block"
            initial={{ y: "110%" }}
            {...(onLoad ? { animate: { y: "0%" } } : { whileInView: { y: "0%" }, viewport: { once: true } })}
            transition={{
              duration: 1.1,
              delay: delay + index * 0.12,
              ease: EASE_EXPO,
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** The hero picture: settles in from a slight zoom, then breathes in and out very slowly. */
export function HeroDrift({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, delay: 0.15, ease: EASE_EXPO }}>
      <motion.div
        className="relative h-full w-full"
        animate={{ scale: [1, 1.035, 1] }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1.6,
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** Fades in on page load (not on scroll), for the hero's own pieces. */
export function Enter({ children, className, delay = 0, y = 28 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay, ease: EASE_EXPO }}>
      {children}
    </motion.div>
  );
}

/** Turns slowly, for the round "same day delivery" badge. */
export function SlowSpin({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} animate={{ rotate: 360 }} transition={{ duration: 24, repeat: Infinity, ease: "linear" }}>
      {children}
    </motion.div>
  );
}

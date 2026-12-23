"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { pace, springSlide, springSnap } from "@/components/motion/reveal";

/**
 * One part of a drawing in the "How it works" panels. It fades in once when the panel is
 * scrolled to, each part a little after the one before (the template's 0.4s spring, delays from
 * 0.2s). With `from`, it also slides 50px in from that side on the slower spring, as the
 * template's badges do. With reduced motion every part simply fades in together.
 *
 * It carries `data-reveal`, so the page's no-JavaScript rule shows it.
 */
export function DrawIn({
  children,
  className,
  style,
  delay = 0.2,
  from,
  as = "div",
}: {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  from?: "left" | "right";
  as?: "div" | "span" | "li";
}) {
  const Component = motion[as];
  const reduce = useReducedMotion();
  const x = from === "left" ? -50 : from === "right" ? 50 : 0;
  return (
    <Component
      data-reveal=""
      className={className}
      style={style}
      initial={{ opacity: 0, x }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={reduce ? { duration: 0.2, ease: "linear" } : { ...(from ? springSlide : springSnap), delay: pace(delay) }}
    >
      {children}
    </Component>
  );
}

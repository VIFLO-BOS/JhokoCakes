"use client";

import { useRef, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { pace, springSlow } from "@/components/motion/reveal";

/**
 * The entrance of the glow behind the occasion tiles: it fades in while growing from 90% to full
 * size, once, when a fifth of it is on screen (the template's start state for this glow). With
 * reduced motion it only fades. It carries `data-reveal`, so it is shown without JavaScript.
 */
export function OccasionsGlow({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.1 });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-reveal=""
      className={className}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={seen ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
      transition={reduce ? { duration: 0.3, ease: "linear" } : { ...springSlow, delay: pace(0.3) }}
    >
      {children}
    </motion.div>
  );
}

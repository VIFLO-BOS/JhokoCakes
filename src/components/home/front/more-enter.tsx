"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { pace, springSlow } from "@/components/motion/reveal";

/**
 * Entrance of the drifting card row: it comes in once from 50px to the right and 50px below, as
 * the template's row does. With reduced motion it only fades. The section around it clips
 * sideways, so the offset never widens the page.
 */
export function MoreEnter({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.1 });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-reveal=""
      className={className}
      initial={{ opacity: 0, x: 50, y: 50 }}
      animate={seen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 50, y: 50 }}
      transition={reduce ? { duration: 0.2, ease: "linear" } : { ...springSlow, delay: pace(0.3) }}
    >
      {children}
    </motion.div>
  );
}

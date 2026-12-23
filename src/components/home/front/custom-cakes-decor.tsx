"use client";

import { motion, useReducedMotion } from "framer-motion";
import { pace, springSlow } from "@/components/motion/reveal";

/**
 * The light outside the custom-cake panel, at the right edge of the screen: a soft diagonal beam
 * with a faint square grid and a few dots over it. Decorative, wide screens only. It drifts in
 * once from the top right (100px across and up, as in the template); with reduced motion it only
 * fades. The section around it clips sideways, so it never widens the page.
 */
export function CustomCakesDecor() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      data-reveal=""
      className="pointer-events-none absolute top-0 right-0 hidden h-[23rem] w-[17rem] xl:block"
      initial={{ opacity: 0, x: 100, y: -100 }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={reduce ? { duration: 0.2, ease: "linear" } : { ...springSlow, delay: pace(0.3) }}
    >
      {/* The haze around the beam, strongest at the screen edge. Every layer fades out before the box ends, so no edge shows. */}
      <div className="absolute inset-0 bg-[radial-gradient(75%_42%_at_100%_44%,rgb(var(--glow)/0.13),transparent_100%)]" />
      {/* The beam: a narrow bright streak running from the top right down to the left. */}
      <div className="absolute inset-0 bg-[linear-gradient(122deg,transparent_44%,rgb(var(--glow)/0.07)_56%,rgb(var(--glow)/0.3)_67%,rgb(var(--glow)/0.1)_76%,transparent_92%)] [mask-image:radial-gradient(82%_50%_at_92%_50%,#000_22%,transparent_100%)]" />
      {/* The grid: 30px cells, seen only where the beam is brightest. */}
      <div className="absolute inset-0 bg-[linear-gradient(rgb(246_227_161/0.11)_1px,transparent_1px),linear-gradient(90deg,rgb(246_227_161/0.11)_1px,transparent_1px)] bg-[length:30px_30px] bg-[position:right_10px_top_6px] [mask-image:radial-gradient(34%_26%_at_82%_60%,#000_35%,transparent_100%)]" />
      {/* A few dots scattered over the grid: two sparse lattices that do not line up with it. */}
      <div className="absolute inset-0 bg-[radial-gradient(circle,rgb(246_227_161/0.75)_0.9px,transparent_1.5px),radial-gradient(circle,rgb(246_227_161/0.5)_0.9px,transparent_1.5px)] bg-[length:70px_52px,46px_88px] bg-[position:right_17px_top_21px,right_3px_top_44px] [mask-image:radial-gradient(40%_30%_at_82%_60%,#000_30%,transparent_100%)]" />
    </motion.div>
  );
}

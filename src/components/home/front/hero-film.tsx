"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useHeroPaused } from "@/components/home/front/hero-paused";
import phoneStill from "./assets/hero-still-phone.webp";
import wideStill from "./assets/hero-still-wide.webp";

/**
 * The film beside the hero's text: a cake being made, on the right, melting into the page's black
 * toward the words. Three shots, 11 seconds: she spoons chocolate onto the cake, her hands close up,
 * then icing sugar falling on the finished cake.
 *
 * To change it, replace three files: the film at FILM (1200 x 1296, no more than about 5 MB, with an
 * end that runs into its start; its left third is #0a0703, the page's black, and its subject sits
 * right of the middle and above the lowest quarter, which the photographs cover; give it a new name,
 * because browsers keep the old one), `assets/hero-still-wide.webp` (its first frame exactly: the
 * film takes over from it with no fade) and `assets/hero-still-phone.webp` (an upright picture that
 * fills the space behind the words, with the cake near its foot).
 *
 * The still is what everyone sees first and what phones keep. The film is fetched only once the page
 * has finished loading, on screens 810px wide and up, and never for visitors who ask for reduced
 * motion or data saving, or who are on a very slow connection. It has no sound.
 *
 * Clips: by Any Lane, pexels.com/video/5727372, 5727377 and 5727370, Pexels licence (business use
 * and editing allowed, no credit needed; never present the people in them as staff or customers).
 */
const FILM = "/hero/chocolate-cake-2.mp4";

type Connection = { saveData?: boolean; effectiveType?: string };

function filmSuits(): boolean {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return false;
  return window.matchMedia("(min-width: 50.625rem) and (prefers-reduced-motion: no-preference)").matches;
}

/** `repeat` off: the film plays once and rests on its still. For a hero with no pause button. */
export function HeroFilm({ repeat }: { repeat: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const paused = useHeroPaused() === true;
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(true);
  const [showing, setShowing] = useState(false);

  // Everything the visitor needs comes first; the film waits for the page to finish loading.
  useEffect(() => {
    const start = () => setWanted(filmSuits());
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    const query = window.matchMedia("(min-width: 50.625rem) and (prefers-reduced-motion: no-preference)");
    const change = () => {
      if (document.readyState === "complete") setWanted(filmSuits());
      if (!query.matches) {
        setReady(false);
        setShowing(false);
      }
    };
    query.addEventListener("change", change);
    return () => {
      window.removeEventListener("load", start);
      query.removeEventListener("change", change);
    };
  }, []);

  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = film.current;
    if (!video || !ready) return;
    // A browser may refuse to start it (low power mode, for example): the still simply stays.
    if (inView && !paused) video.play().catch(() => setShowing(false));
    else video.pause();
  }, [ready, inView, paused]);

  return (
    <div ref={box} aria-hidden="true" className="home-hero-film pointer-events-none absolute inset-x-0 top-0 overflow-hidden">
      <picture>
        <source media="(max-width: 50.5625rem)" srcSet={phoneStill.src} />
        <img src={wideStill.src} alt="" fetchPriority="high" draggable={false} className="home-hero-frame" />
      </picture>
      {wanted ? (
        <video
          ref={film}
          src={FILM}
          muted
          loop={repeat}
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          className={cn("home-hero-frame", showing ? "opacity-100" : "opacity-0")}
          onCanPlayThrough={() => setReady(true)}
          onPlaying={() => setShowing(true)}
        />
      ) : null}
      <div className="home-hero-scrim absolute inset-0" />
    </div>
  );
}

// Background of stats.html: the uibrik Halftone component (files under components/uibrik, unmodified),
// mounted in #bg behind the dashboard.
//
// Tuned for weak laptop GPUs (the page stuttered on a Chromebook): every frame the shader redraws,
// each glass surface on top has to be blurred again. So, from the usage side only:
// - 30 fps: the dots drift slowly, and this halves both the shader and the blur work;
// - 1x resolution: a quarter of the pixels on a 2x screen; the dots sit under a scrim and glass;
// - the motion pauses while the page scrolls, so scrolling only pays for the blur.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Halftone } from "@/components/uibrik/halftone/halftone";

const FPS = 30;
// maxDpr is a ShaderSurface prop that Halftone fixes at 2 but lets later props override; it is
// not in HalftoneProps, hence the untyped spread
const RESOLUTION = { maxDpr: 1 } as object;
const SCROLL_IDLE_MS = 160;

function Background() {
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setScrolling(true);
      clearTimeout(timer);
      timer = window.setTimeout(() => setScrolling(false), SCROLL_IDLE_MS);
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, []);
  return (
    <Halftone
      className="size-full"
      colors={["#1b2533", "#5c7a9a", "#c9d6e0", "#f6ecdc"]}
      background="#050608"
      spacing={7}
      dotSize={0.95}
      minDot={0.3}
      angle={0}
      frequency={1.3}
      flow={1.2}
      bandWidth={1}
      contrast={1.1}
      glow={0.5}
      softness={0}
      fade={0}
      fadeFrom="edges"
      speed={1}
      seed={0}
      animate={!scrolling}
      interactive
      radius={70}
      trailStrength={0.85}
      trailLength={0.9}
      follow={0.55}
      maxFps={FPS}
      {...RESOLUTION}
    />
  );
}

const el = document.getElementById("bg");
if (el) createRoot(el).render(<Background />);

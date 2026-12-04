// Background of stats.html: the uibrik Halftone component (files under components/uibrik, unmodified),
// mounted in #bg behind the dashboard.
import { createRoot } from "react-dom/client";
import { Halftone } from "@/components/uibrik/halftone/halftone";

const el = document.getElementById("bg");
if (el) {
  createRoot(el).render(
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
      animate
      interactive
      radius={70}
      trailStrength={0.85}
      trailLength={0.9}
      follow={0.55}
    />
  );
}

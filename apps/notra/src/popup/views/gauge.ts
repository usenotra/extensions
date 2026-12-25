import { gaugeArc as arc } from "../../constants/gauge.ts";
import { svg } from "../dom.ts";

/**
 * A half circle from red to green, bright up to the score and with a marker on it. It's
 * decorative, so the score has to be written next to it.
 */
export const scoreGauge = (score: number): Element => {
  const value = Math.max(0, Math.min(100, score));
  const angle = Math.PI * (1 - value / 100);
  const x = (arc.x + arc.radius * Math.cos(angle)).toFixed(2);
  const y = (arc.y - arc.radius * Math.sin(angle)).toFixed(2);
  const left = arc.x - arc.radius;
  const right = arc.x + arc.radius;
  const path = `d="M ${left} ${arc.y} A ${arc.radius} ${arc.radius} 0 0 1 ${right} ${arc.y}" pathLength="100" stroke="url(#gauge-colors)" stroke-width="${arc.stroke}"`;
  // The gradient runs left to right while the score follows the arc, so the stops sit where the
  // arc reaches the failing, warning and passing scores.
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${arc.width} ${arc.height}" fill="none">
      <defs>
        <linearGradient id="gauge-colors" gradientUnits="userSpaceOnUse" x1="${left}" y1="0" x2="${right}" y2="0">
          <stop class="gauge-low" offset="0.2"/>
          <stop class="gauge-middle" offset="0.62"/>
          <stop class="gauge-high" offset="0.92"/>
        </linearGradient>
      </defs>
      <path class="gauge-track" ${path}/>
      <path class="gauge-value" ${path} stroke-dasharray="${value} 200"/>
      <circle class="gauge-marker" cx="${x}" cy="${y}" r="${arc.stroke / 2 - 2.5}"/>
    </svg>`,
    "gauge",
  );
};

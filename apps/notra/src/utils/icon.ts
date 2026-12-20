import type { HugeIcon } from "../types/icon.ts";

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Renders a Hugeicons icon to SVG markup that draws in `currentColor`. */
export const hugeicon = (icon: HugeIcon): string => {
  const children = icon
    .map(([tag, attributes]) => {
      const attrs = Object.entries(attributes)
        .filter(([name]) => name !== "key")
        .map(([name, value]) => `${kebab(name)}="${value}"`)
        .join(" ");
      return `<${tag} ${attrs}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">${children}</svg>`;
};

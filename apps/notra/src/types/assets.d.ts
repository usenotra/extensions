/** SVG files are bundled as markup strings (esbuild's text loader). */
declare module "*.svg" {
  const markup: string;
  export default markup;
}

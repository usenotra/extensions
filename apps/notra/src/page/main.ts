// Entry for page.js, which the popup injects into the inspected tab before calling it.
import { collectPage } from "./collect.ts";
import { probeCrawlers } from "./probe.ts";

globalThis.__notraPage = { collectPage, probeCrawlers };

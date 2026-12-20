import type { ProbeResult } from "../types/page.ts";

const challengeTitle =
  /<title>\s*(just a moment|attention required|access denied|verifying you are human|please wait)/i;
const challengeMarkers = /cf-chl-|challenge-platform|_incapsula_|px-captcha|datadome/i;

/**
 * Whether a live-test response is a bot challenge (Cloudflare, Imperva, DataDome, …). Pages that
 * load fine also embed these vendors' scripts, so the markup only counts on an error response.
 */
export const isChallenge = (probe: Extract<ProbeResult, { ok: true }>): boolean =>
  probe.mitigated === "challenge" ||
  (probe.status >= 400 && (challengeTitle.test(probe.head) || challengeMarkers.test(probe.head)));

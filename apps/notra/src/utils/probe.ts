import type { ProbeResult } from "../types/page.ts";

const challengeTitle =
  /<title>\s*(just a moment|attention required|access denied|verifying you are human|please wait)/i;
const challengeMarkers = /cf-chl-|challenge-platform|_incapsula_|px-captcha|datadome/i;

/** Whether a live-test response is a bot challenge (Cloudflare, Imperva, DataDome, …). */
export const isChallenge = (probe: Extract<ProbeResult, { ok: true }>): boolean =>
  probe.mitigated === "challenge" ||
  challengeTitle.test(probe.head) ||
  challengeMarkers.test(probe.head);

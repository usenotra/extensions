import { welcomeUrl } from "../constants/links.ts";

const api = globalThis.browser ?? chrome;

// Open the getting-started page on a fresh install only, not on updates or browser updates.
api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    void api.tabs.create({ url: welcomeUrl(api.i18n.getUILanguage()) });
  }
});

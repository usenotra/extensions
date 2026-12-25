import {
  allSites,
  robotsMatches,
  robotsScriptFile,
  robotsScriptId,
  robotsStyleFile,
  robotsViewKey,
} from "../constants/robots-view.ts";

const api = globalThis.browser ?? chrome;

const isOn = async () => {
  const stored = await api.storage.local.get(robotsViewKey);
  return (
    stored[robotsViewKey] === true &&
    (await api.permissions.contains({ origins: allSites.map((origin) => `${origin}/*`) }))
  );
};

/** Registers the robots.txt view while it's turned on and allowed on every site, else removes it. */
const sync = async () => {
  const wanted = await isOn();
  const registered = await api.scripting.getRegisteredContentScripts({ ids: [robotsScriptId] });
  if (wanted && !registered.length) {
    await api.scripting.registerContentScripts([
      {
        id: robotsScriptId,
        matches: [...robotsMatches],
        js: [robotsScriptFile],
        css: [robotsStyleFile],
        runAt: "document_end",
      },
    ]);
  } else if (!wanted && registered.length) {
    await api.scripting.unregisterContentScripts({ ids: [robotsScriptId] });
  }
};

// One at a time: turning it on changes the setting and the permission at almost the same moment.
let last = Promise.resolve();
const queueSync = () => {
  last = last.then(sync).catch((error: unknown) => console.error(error));
};

/**
 * Keeps the robots.txt view in step with its setting. This lives in the background because the
 * browser can close the popup while it asks for permission.
 */
export const watchRobotsView = () => {
  // An update clears registered scripts, so they're registered again.
  api.runtime.onInstalled.addListener(queueSync);
  api.runtime.onStartup.addListener(queueSync);
  api.permissions.onAdded.addListener(queueSync);
  api.permissions.onRemoved.addListener(queueSync);
  api.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && robotsViewKey in changes) {
      queueSync();
    }
  });
};

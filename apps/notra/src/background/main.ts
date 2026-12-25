import { Option, Schema } from "effect";
import { welcomeUrl } from "../constants/links.ts";
import { checkLinkMenuId, pendingLinkPrefix } from "../constants/menu.ts";
import { activeUserAgentPrefix } from "../constants/user-agent.ts";
import { ActiveUserAgent } from "../schemas/user-agent.ts";
import type { PendingLink } from "../types/popup.ts";
import { watchRobotsView } from "./robots-view.ts";

const api = globalThis.browser ?? chrome;

watchRobotsView();

// Open the getting-started page on a fresh install only, not on updates or browser updates.
// The link context menu is set up again on every install and update.
api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    void api.tabs.create({ url: welcomeUrl(api.i18n.getUILanguage()) });
  }
  void api.contextMenus.removeAll().then(() =>
    api.contextMenus.create({
      id: checkLinkMenuId,
      title: "Test this link against robots.txt",
      contexts: ["link"],
      targetUrlPatterns: ["http://*/*", "https://*/*"],
    }),
  );
});

const openInNewTab = (url: string, tab: chrome.tabs.Tab) =>
  api.tabs.create({ url, index: tab.index + 1, openerTabId: tab.id });

// Same-site links open the popup with the path tester filled in. The extension can only read
// the current site's robots.txt, so links to other sites open in a new tab, where clicking the
// extension checks them fully. openPopup has to run straight from the click, before any await.
api.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== checkLinkMenuId || !info.linkUrl || tab?.id === undefined) {
    return;
  }
  const link = info.linkUrl;
  const sameSite = Boolean(info.pageUrl) && new URL(link).origin === new URL(info.pageUrl!).origin;
  if (!sameSite) {
    void openInNewTab(link, tab);
    return;
  }
  const key = `${pendingLinkPrefix}${tab.id}`;
  const pending: PendingLink = { url: link, at: Date.now() };
  void api.storage.session.set({ [key]: pending });
  api.action.openPopup().catch(() => {
    void api.storage.session.remove(key);
    void openInNewTab(link, tab);
  });
});

const decodeActiveUserAgent = Schema.decodeUnknownOption(ActiveUserAgent);

// A switched user agent belongs to its tab: closing the tab removes its rule.
api.tabs.onRemoved.addListener((tabId) => {
  const key = `${activeUserAgentPrefix}${tabId}`;
  void api.storage.session.get(key).then(async (stored) => {
    const active = decodeActiveUserAgent(stored[key]);
    if (Option.isSome(active)) {
      await api.declarativeNetRequest.updateSessionRules({ removeRuleIds: [active.value.ruleId] });
      await api.storage.session.remove(key);
    }
  });
});

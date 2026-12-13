import { createClerkClient } from '@clerk/chrome-extension/background';
import { CLERK_PUBLISHABLE_KEY, SYNC_HOST, hasClerkPublishableKey } from './lib/clerk.js';
import { MAX_DESCRIPTION } from './lib/opportunityFields.js';

const SAVE_MENU_ID = 'ft-save-listing';

function enableSidePanelOnActionClick() {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => {
      console.warn('FutureTracker: could not bind the toolbar icon to the side panel', error);
    });
}

enableSidePanelOnActionClick();
chrome.runtime.onInstalled.addListener(() => {
  enableSidePanelOnActionClick();
  chrome.contextMenus.create({
    id: SAVE_MENU_ID,
    title: 'Save to FutureTracker',
    contexts: ['page', 'selection'],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== SAVE_MENU_ID || tab?.windowId == null || tab.id == null) return;

  if (info.selectionText?.trim()) {
    chrome.storage.session.set({
      ft_pending_selection: {
        tabId: tab.id,
        url: info.pageUrl || tab.url,
        text: info.selectionText.slice(0, MAX_DESCRIPTION),
        ...(info.selectionText.length > MAX_DESCRIPTION ? { truncated: true } : {}),
      },
    }).catch((error) => console.warn('FutureTracker: could not store page selection', error));
  }

  chrome.sidePanel.open({ windowId: tab.windowId }).catch((error) => {
    console.warn('FutureTracker: could not open the side panel', error);
  });
});

async function initClerk() {
  if (!hasClerkPublishableKey(CLERK_PUBLISHABLE_KEY)) return;
  try {
    await createClerkClient({
      publishableKey: CLERK_PUBLISHABLE_KEY,
      syncHost: SYNC_HOST,
      __experimental_syncHostListener: true,
    });
    console.log('FutureTracker: Clerk loaded');
  } catch (err) {
    console.error('FutureTracker: Clerk failed to load', err);
  }
}

initClerk();

import { useCallback, useEffect, useRef, useState } from 'react';
import { applyExtractedJob, detectCategory, detectSite, listingKey } from '../lib/extractJob.js';
import { appendListingSelection, appendPendingSelection } from '../lib/pageSelection.js';
import { loadDraft } from '../lib/draft.js';
import { createDraftPersistence } from '../lib/draftPersistence.js';
import { extractFromTab, getActiveTab, getPageSelection } from '../lib/tab.js';
import { MAX_DESCRIPTION, MAX_TITLE } from '../lib/opportunityFields.js';

const EMPTY_FORM = {
  title: '',
  description: '',
  link: '',
  company: '',
  location: '',
  site: '',
  source: '',
  category: 'internship',
  status: 'applied',
  campus_mode: '',
  deadline: '',
  applied_on: '',
  notes: '',
};

const EMPTY_DIRTY = {
  title: false,
  description: false,
  link: false,
  category: false,
  deadline: false,
  applied_on: false,
  notes: false,
  status: false,
  campus_mode: false,
};

function emptyDirty() {
  return { ...EMPTY_DIRTY };
}

function sameListing(current, nextTab) {
  if (!current?.id || current.id !== nextTab?.id) return false;
  return listingKey(current.url || '') === listingKey(nextTab.url || '');
}

export function useListing() {
  const [tab, setTab] = useState(null);
  const [data, setData] = useState(EMPTY_FORM);
  const [dirty, setDirty] = useState(emptyDirty);
  const [metadataState, setMetadataState] = useState('loading');
  const [selectionMessage, setSelectionMessage] = useState('');
  const tabRef = useRef(null);
  const dataTabRef = useRef(null);
  const dataRef = useRef(data);
  const dirtyRef = useRef(dirty);
  const windowIdRef = useRef(null);
  const generationRef = useRef(0);
  const readingRef = useRef(false);
  const selectionInFlightRef = useRef(false);
  const selectionContextRef = useRef(null);
  const persistenceRef = useRef(null);
  if (!persistenceRef.current) {
    persistenceRef.current = createDraftPersistence();
  }
  const persistence = persistenceRef.current;

  const consumeSelection = useCallback(async () => {
    if (readingRef.current || selectionInFlightRef.current) return;
    const active = tabRef.current;
    const storage = chrome.storage.session;
    if (!storage || selectionContextRef.current?.deferPending || !sameListing(active, selectionContextRef.current?.tab)) return;
    selectionInFlightRef.current = true;
    try {
      const { ft_pending_selection: selection } = await storage.get('ft_pending_selection');
      const context = selectionContextRef.current;
      if (readingRef.current || context?.deferPending
        || !sameListing(active, tabRef.current) || !sameListing(active, context?.tab)) return;
      const addition = appendPendingSelection(active, dataRef.current, selection, dirtyRef.current, context.saved);
      if (!addition) return;
      if (addition.noSpace) {
        setSelectionMessage('No room in Description or Notes. Shorten either field to add the pending selection.');
        return;
      }
      const { next, field, truncated } = addition;
      const nextDirty = { ...dirtyRef.current, [field]: true };
      dataRef.current = next;
      dirtyRef.current = nextDirty;
      setData(next);
      setDirty(nextDirty);
      setSelectionMessage(truncated ? `Added part of the selection to ${field === 'notes' ? 'Notes' : 'Description'}. The text was truncated to fit.`
        : field === 'notes' ? 'Added page selection to Notes.' : 'Added from the page selection.');
      persistence.allowPersist();
      persistence.persist(active, next, nextDirty);
      await storage.remove('ft_pending_selection');
    } catch (error) {
      console.warn('FutureTracker: could not read the saved selection', error);
    } finally {
      selectionInFlightRef.current = false;
    }
  }, [persistence]);

  const setSelectionContext = useCallback((context) => {
    selectionContextRef.current = context;
    if (context) consumeSelection();
  }, [consumeSelection]);

  const loadListing = useCallback(async (nextTab) => {
    if (!nextTab?.id) {
      setMetadataState('idle');
      return;
    }

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    const keepInMemory = sameListing(dataTabRef.current, nextTab);
    if (!keepInMemory && sameListing(dataTabRef.current, tabRef.current)) {
      persistence.persist(dataTabRef.current, dataRef.current, dirtyRef.current);
    }
    readingRef.current = true;

    tabRef.current = nextTab;
    setTab(nextTab);
    setSelectionMessage('');
    setMetadataState('loading');

    if (!keepInMemory) {
      persistence.allowPersist();
      const draft = await loadDraft(nextTab.id, nextTab.url || '');
      if (generation !== generationRef.current) return;
      const restored = {
        ...EMPTY_FORM,
        link: nextTab.url || '',
        ...(draft?.data || {}),
      };
      const restoredDirty = { ...emptyDirty(), ...(draft?.dirty || {}) };
      setData(restored);
      setDirty(restoredDirty);
      dataRef.current = restored;
      dirtyRef.current = restoredDirty;
      dataTabRef.current = nextTab;
    }

    const extracted = await extractFromTab(nextTab.id);
    if (generation !== generationRef.current) return;

    const link = extracted?.link || nextTab.url || dataRef.current.link;
    const site = detectSite(link);
    const merged = applyExtractedJob(
      dataRef.current,
      {
        ...(extracted || {}),
        link,
        site,
        category: extracted?.category || detectCategory(site, extracted?.title, link),
      },
      dirtyRef.current,
    );
    setData(merged);
    dataRef.current = merged;
    persistence.persist(nextTab, merged, dirtyRef.current);
    readingRef.current = false;
    setMetadataState(extracted ? 'idle' : 'unread');
  }, [persistence]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const active = await getActiveTab();
      if (cancelled || !active) {
        setMetadataState('idle');
        return;
      }
      windowIdRef.current = active.windowId ?? null;
      await loadListing(active);
    })();

    const onActivated = (info) => {
      if (windowIdRef.current != null && info.windowId !== windowIdRef.current) return;
      chrome.tabs.get(info.tabId, (nextTab) => {
        if (chrome.runtime.lastError || !nextTab) return;
        loadListing(nextTab);
      });
    };

    const onUpdated = (tabId, changeInfo, updatedTab) => {
      if (tabId !== tabRef.current?.id) return;
      if (changeInfo.status === 'complete' || changeInfo.url) {
        loadListing(updatedTab || tabRef.current);
      }
    };

    const onStorageChanged = (changes, areaName) => {
      if (areaName === 'session' && changes.ft_pending_selection?.newValue) consumeSelection();
    };

    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.storage.onChanged.addListener(onStorageChanged);

    return () => {
      cancelled = true;
      generationRef.current += 1;
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.storage.onChanged.removeListener(onStorageChanged);
    };
  }, [consumeSelection, loadListing]);

  useEffect(() => {
    if (!tab?.id || metadataState === 'loading') return undefined;
    persistence.schedulePersist(tab, data, dirty);
    return () => persistence.cancelTimer();
  }, [tab, data, dirty, metadataState, persistence]);

  function updateField(name, value) {
    persistence.allowPersist();
    const next = { ...dataRef.current, [name]: value };
    dataRef.current = next;
    setData(next);
    if (name in EMPTY_DIRTY) {
      const nextDirty = { ...dirtyRef.current, [name]: true };
      dirtyRef.current = nextDirty;
      setDirty(nextDirty);
    }
    setSelectionMessage((message) => message.startsWith('No room') ? message : '');
  }

  async function applySelection(field, mode = 'replace') {
    const active = tabRef.current;
    if (!active?.id) {
      setSelectionMessage('Open a job listing tab first.');
      return false;
    }

    const selected = (await getPageSelection(active.id)).trim();
    if (!sameListing(active, tabRef.current)) return false;
    if (!selected) {
      setSelectionMessage('Select text on the page, then try again.');
      return false;
    }

    if (mode === 'append') {
      const context = selectionContextRef.current;
      if (!sameListing(active, context?.tab)) return false;
      updateField(field, appendListingSelection(dataRef.current, dirtyRef.current, context.saved, field, selected));
    } else {
      updateField(field, selected.slice(0, field === 'title' ? MAX_TITLE : MAX_DESCRIPTION));
    }
    setSelectionMessage('Added from the page selection.');
    return true;
  }

  async function reread() {
    const active = await getActiveTab();
    if (!active) return;
    await loadListing(active);
  }

  async function forgetDraft(savedTab, submittedDraft) {
    if (!sameListing(tabRef.current, savedTab) || dataRef.current !== submittedDraft) return;
    const nextDirty = emptyDirty();
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
    await persistence.forget(savedTab);
  }

  return {
    tab,
    data,
    dirty,
    metadataState,
    selectionMessage,
    updateField,
    applySelection,
    setSelectionContext,
    retryPendingSelection: consumeSelection,
    reread,
    forgetDraft,
  };
}

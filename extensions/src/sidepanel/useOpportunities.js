import { useCallback, useEffect, useState } from 'react';
import { listOpportunities, updateOpportunity } from '../lib/api.js';
import { findDuplicateOpportunity } from '../lib/extractJob.js';

export function useOpportunities(getToken, link, title, ready) {
  const [items, setItems] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [scan, setScan] = useState(null);

  const getSessionToken = useCallback(async () => {
    const token = await getToken();
    if (!token) throw new Error('Session expired. Sign in again at futuretracker.online.');
    return token;
  }, [getToken]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort('timeout'), 30000);
    (async () => {
      try {
        const token = await getSessionToken();
        const page = await listOpportunities(token, {}, controller.signal);
        if (controller.signal.aborted) return;
        setItems(page.items);
        setCursor(page.nextCursor);
      } catch (error) {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setLoadError(controller.signal.aborted ? 'Request timed out. Try again.' : error.message);
        }
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt, getSessionToken]);

  const recentMatch = ready && findDuplicateOpportunity(items, link, title);
  const currentScan = scan?.link === link && scan.title === title && scan.cursor === cursor ? scan : null;

  useEffect(() => {
    if (!ready || !cursor || recentMatch || (!link && !title)) return undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort('timeout'), 30000);
    (async () => {
      try {
        const token = await getSessionToken();
        let next = cursor;
        while (next && !controller.signal.aborted) {
          const page = await listOpportunities(token, { cursor: next }, controller.signal);
          const match = findDuplicateOpportunity(page.items, link, title);
          if (match || !page.nextCursor) {
            if (!controller.signal.aborted) setScan({ link, title, cursor, match });
            return;
          }
          next = page.nextCursor;
        }
      } catch (error) {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setScan({ link, title, cursor, error: 'Could not check older opportunities.' });
        }
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt, cursor, getSessionToken, link, ready, recentMatch, title]);

  function record(item, created = false) {
    setItems((previous) => {
      const list = previous || [];
      if (created) return [item, ...list.filter((entry) => entry.id !== item.id)].slice(0, 50);
      return list.map((entry) => entry.id === item.id ? item : entry);
    });
    setScan((previous) => previous?.match?.id === item.id ? { ...previous, match: item } : previous);
  }

  async function changeStatus(id, status) {
    const token = await getSessionToken();
    const item = await updateOpportunity(token, id, { status }, AbortSignal.timeout(30000));
    record(item);
  }

  function reload() {
    setLoadError('');
    setScan(null);
    setAttempt((value) => value + 1);
  }

  return {
    items,
    duplicate: recentMatch || currentScan?.match || null,
    checking: ready && ((!items && !loadError) || Boolean(cursor && !recentMatch && !currentScan)),
    error: loadError || currentScan?.error,
    loadError,
    reload,
    record,
    changeStatus,
    getSessionToken,
  };
}

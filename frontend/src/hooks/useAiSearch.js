// Member 2 - Feature 7: AI Visual & Natural-Language Search (React hook).
//
// Holds what the shopper typed, the photo they added, and the latest answer from
// POST /api/v1/discovery/ai-search. Only the newest search may change the page: starting a
// search cancels the one before it. The photo itself is sent only when the server says
// Gemini is on; otherwise only its colour grid is sent.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, aiSearch, errorText, getAiSearchStatus } from '../services/discoveryService';
import { checkQuery } from '../discovery/aiSearchModel';
import { prepareImageQuery } from '../discovery/imageQuery';

const IDLE = { phase: 'idle', data: null, error: '' }; // phase: idle | loading | done | error

/** @param refreshKey change this value to repeat the last search (e.g. after a price change) */
export function useAiSearch({ refreshKey } = {}) {
  const [draft, setDraft] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState(null); // { enabled, provider, model, reason } once known
  const [result, setResult] = useState(IDLE);
  const controller = useRef(null);
  const lastRequest = useRef(null);

  useEffect(() => {
    const c = new AbortController();
    getAiSearchStatus({ signal: c.signal })
      .then((s) => setAiStatus(s.ai))
      .catch(() => {}); // unknown status: photos are treated as "AI off" and stay in the browser
    return () => c.abort();
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const sendPhoto = aiStatus?.enabled === true;

  const run = useCallback(
    async (request, { quiet = false } = {}) => {
      controller.current?.abort();
      const c = new AbortController();
      controller.current = c;
      lastRequest.current = request;
      if (!quiet) setResult((r) => ({ phase: 'loading', data: r.data, error: '' }));
      const p = request.photo;
      const payload = {
        ...(request.query ? { query: request.query } : {}),
        ...(p ? { colorSample: p.colorSample, sampleWidth: p.sampleWidth } : {}),
        ...(p && sendPhoto ? { imageType: p.imageType, imageData: p.imageData } : {}),
      };
      try {
        const data = await aiSearch(payload, { signal: c.signal });
        if (controller.current === c) setResult({ phase: 'done', data, error: '' });
      } catch (err) {
        if (err?.name === 'AbortError' || controller.current !== c) return;
        const error = err instanceof ApiError && err.status === 413 ? 'The photo is too large. Try a smaller one.' : errorText(err);
        setResult({ phase: 'error', data: null, error });
      }
    },
    [sendPhoto],
  );

  /** Search for `text` (default: what is typed), together with the photo if one is added. */
  const submit = useCallback(
    (text) => {
      const query = (text ?? draft).trim();
      if (text !== undefined) setDraft(text);
      const problem = checkQuery(query) || (!query && !photo ? 'Describe what you are looking for, or add a photo.' : '');
      if (problem) {
        setResult({ phase: 'error', data: null, error: problem });
        return false;
      }
      run({ query, photo });
      return true;
    },
    [draft, photo, run],
  );

  const addPhoto = useCallback(
    async (file) => {
      setPhotoBusy(true);
      try {
        const prepared = await prepareImageQuery(file);
        setPhoto(prepared);
        run({ query: draft.trim(), photo: prepared });
      } catch (err) {
        controller.current?.abort();
        setResult({ phase: 'error', data: null, error: err.message });
      } finally {
        setPhotoBusy(false);
      }
    },
    [draft, run],
  );

  const clear = useCallback(() => {
    controller.current?.abort();
    lastRequest.current = null;
    setDraft('');
    setPhoto(null);
    setResult(IDLE);
  }, []);

  const removePhoto = useCallback(() => {
    setPhoto(null);
    const query = draft.trim();
    if (query && !checkQuery(query)) run({ query, photo: null });
    else {
      controller.current?.abort();
      lastRequest.current = null;
      setResult(IDLE);
    }
  }, [draft, run]);

  // After a price or status change elsewhere, quietly repeat the last search.
  const firstRefresh = useRef(true);
  useEffect(() => {
    if (firstRefresh.current) {
      firstRefresh.current = false;
      return;
    }
    if (lastRequest.current) run(lastRequest.current, { quiet: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  return { draft, setDraft, photo, photoBusy, aiStatus, sendPhoto, ...result, submit, addPhoto, removePhoto, clear };
}

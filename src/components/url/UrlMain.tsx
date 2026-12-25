import { useState, useEffect } from 'react';
import { gerUrlList, addShortUrl, deleteShortUrl } from '../../services';
import { validOriginalUrl } from '../../services/contracts';
import { ApiRequestError } from '../../services/api';
import type { urlShortenerType } from '../../types';
import { useTranslations } from '../../i18n/utils';
import UrlList from './UrlList';

const t: (key: any) => any = useTranslations(document.documentElement.lang as any);

export const UrlMain = () => {
  const [url, setUrl] = useState('');
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(true);
  const [urlList, setUrlList] = useState<urlShortenerType[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [retryUntil, setRetryUntil] = useState(0);
  const blocked = loading || retryUntil > 0;
  useEffect(() => {
    if (!retryUntil) return;
    const timer = setTimeout(() => setRetryUntil(0), Math.max(0, retryUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [retryUntil]);
  const feedback = (error: unknown) => {
    if (!(error instanceof ApiRequestError) || error.status !== 429) return t('url').fetchError;
    if (!error.retryAfter) return t('url').rateLimited;
    setRetryUntil(Date.now() + error.retryAfter * 1000);
    return t('url').rateLimitedRetry.replace('{seconds}', String(error.retryAfter));
  };
  const recoverWrite = async (error: unknown) => {
    if (!(error instanceof ApiRequestError) || ![502, 503, 504].includes(error.status)) { setWarning(feedback(error)); return; }
    // A rejected response does not undo a write. Read once to reconcile; never
    // repeat the mutation or poll on failure/throttling. Preserve the input.
    try {
      const response = await gerUrlList();
      setUrlList(response.data);
      setNext(response.pagination.next);
    } catch (refreshError) {
      // A reconciliation read can itself be throttled. Respect its cooldown
      // while retaining the uncertainty warning and current rows.
      if (refreshError instanceof ApiRequestError && refreshError.status === 429) {
        setWarning(`${t('url').uncertainWrite} ${feedback(refreshError)}`);
        return;
      }
    }
    setWarning(t('url').uncertainWrite);
  };

  const fetchPage = async (after?: string) => {
    if (blocked) return;
    setLoading(true);
    setWarning('');
    try {
      const response = await gerUrlList(after);
      setUrlList(current => {
        const records = after ? [...current, ...response.data] : response.data;
        return records.filter((record, index) => records.findIndex(item => item.short_url === record.short_url) === index).sort((a, b) => a._id.localeCompare(b._id));
      });
      setNext(response.pagination.next);
    } catch (error) { setWarning(feedback(error)); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    let active = true;
    gerUrlList()
      .then(response => {
        if (!active) return;
        setUrlList(
          response.data
            .filter((record, index) => response.data.findIndex(item => item.short_url === record.short_url) === index)
            .sort((a, b) => a._id.localeCompare(b._id)),
        );
        setNext(response.pagination.next);
      })
      .catch(error => {
        if (!active) return;
        if (!(error instanceof ApiRequestError) || error.status !== 429) {
          setWarning(t('url').fetchError);
        } else if (!error.retryAfter) {
          setWarning(t('url').rateLimited);
        } else {
          setRetryUntil(Date.now() + error.retryAfter * 1000);
          setWarning(t('url').rateLimitedRetry.replace('{seconds}', String(error.retryAfter)));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const addUrl = async () => {
    if (blocked) return;
    setWarning('');
    if (!validOriginalUrl(url)) { setWarning(t('url').invalid); return; }
    if (urlList.some(item => item.original_url === url)) { setWarning(t('url').alreadyInList); return; }
    setLoading(true);
    try {
      const response = await addShortUrl(url);
      setUrl('');
      setUrlList(current => current.some(item => item.short_url === response.short_url) ? current : [...current, response]);
    } catch (error) { await recoverWrite(error); }
    finally { setLoading(false); }
  };
  const removeUrl = async (code: number) => {
    if (blocked) return;
    setLoading(true);
    setWarning('');
    try {
      await deleteShortUrl(code);
      setUrlList(current => current.filter(item => item.short_url !== code));
    } catch (error) { await recoverWrite(error); }
    finally { setLoading(false); }
  };

  return (
    <div className="flex flex-col justify-center items-center mb-6">
      <div className="mb-4 text-xl font-medium text-[var(--folio-text)] text-center">
        <h1><span className="text-[var(--folio-accent)]">URL</span> Shortener</h1>
        <p className="text-sm text-[var(--folio-secondary)]">{t('url').description}</p>
        <p className="text-sm text-[var(--folio-muted)]">{t('url').privacy}</p>
      </div>
      <div className="relative mb-10">
        <input className="w-[80vw] max-w-4xl min-h-14 pr-[110px] bg-[var(--folio-surface)] border border-[var(--folio-line)] text-[var(--folio-text)] placeholder-[var(--folio-muted)] text-sm rounded-lg focus:ring-2 focus:ring-[var(--folio-accent)] focus:border-[var(--folio-accent)] focus:outline-none block p-2.5 mb-2 disabled:opacity-50" type="text" id="search" value={url} placeholder={t('url').placeholder} onChange={event => setUrl(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') addUrl(); }} disabled={blocked} />
        <button onClick={addUrl} disabled={blocked} type="button" className="absolute end-2 bottom-4 max-w-60 text-[var(--folio-onaccent)] bg-[var(--folio-accent)] hover:bg-[var(--folio-accent-hover)] focus:ring-4 focus:outline-none focus:ring-[var(--folio-accent-border)] font-medium rounded-lg text-sm px-5 py-2.5 text-center disabled:opacity-50 transition-colors" aria-label={t('url').button}>{t('url').button}</button>
      </div>
      {warning && <p role="alert" className="text-red-500 text-sm mb-4">{warning}</p>}
      {loading && <p role="status">{t('url').loading}</p>}
      <UrlList urlList={urlList} onDelete={removeUrl} disabled={blocked} />
      {next && <button type="button" disabled={blocked} onClick={() => fetchPage(next)} className="mt-4 text-[var(--folio-text)] bg-[var(--folio-surface)] hover:bg-[var(--folio-raised)] border border-[var(--folio-line)] hover:border-[var(--folio-accent)] rounded-lg px-4 py-2 transition-colors">{t('url').loadMore}</button>}
      {!loading && (warning || (!next && urlList.length === 0)) && <button type="button" disabled={blocked} onClick={() => fetchPage()}>{t('url').retry}</button>}
    </div>
  );
};
export default UrlMain;

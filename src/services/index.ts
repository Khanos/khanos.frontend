import { apiJson, ApiRequestError, backendBase, URL_LIST_BYTES, URL_RECORD_BYTES } from './api';
import { isGithubSearch, urlListForLimit, urlRecordForCode, urlRecordForOriginal, normalizedCode, validOriginalUrl } from './contracts';

export interface GithubSearchOptions {
  signal?: AbortSignal;
  page?: number;
  perPage?: number;
}

export const searchGithubCommits = async (
  search: string,
  signalOrOptions?: AbortSignal | GithubSearchOptions,
) => {
  const options =
    signalOrOptions instanceof AbortSignal
      ? { signal: signalOrOptions }
      : signalOrOptions;
  const url = new URL(`github/getCommits/${encodeURIComponent(search)}`, backendBase());
  if (options?.page && options.page > 1) url.searchParams.set('page', String(options.page));
  if (options?.perPage) url.searchParams.set('per_page', String(options.perPage));
  return apiJson(url, { credentials: 'omit', signal: options?.signal }, isGithubSearch, 8000, 2 * 1024 * 1024);
};
export const getUrlData = async (urlId: string) => {
  const code = normalizedCode(urlId);
  if (code === null) throw new ApiRequestError(400);
  return apiJson(new URL(`url/${code}`, backendBase()), { credentials: 'omit' }, urlRecordForCode(code), 8000, URL_RECORD_BYTES);
};
// Existing export name retained. Administration goes through the authenticated frontend server.
export const gerUrlList = (after?: string) => apiJson(`/api/url-admin${after ? `?after=${encodeURIComponent(after)}` : ''}`,
  { credentials: 'same-origin' }, urlListForLimit(25), 8000, URL_LIST_BYTES);
export const addShortUrl = (url: string) => {
  if (!validOriginalUrl(url)) return Promise.reject(new ApiRequestError(400));
  return apiJson('/api/url-admin/create', {
  method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ original_url: url }),
}, urlRecordForOriginal(url), 8000, URL_RECORD_BYTES);
};
export const deleteShortUrl = (urlId: number) => {
  const code = normalizedCode(urlId);
  if (code === null) return Promise.reject(new ApiRequestError(400));
  return apiJson(`/api/url-admin/delete/${code}`, {
  method: 'DELETE', credentials: 'same-origin',
}, urlRecordForCode(code), 8000, URL_RECORD_BYTES);
};

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { searchGithubCommits } from '../../services';
import { ApiRequestError } from '../../services/api';
import type { GithubSearchResult } from '../../services/contracts';
import type { SupportedLang, githubCommitType } from '../../types';
import { ui } from '../../i18n/ui';

const DEFAULT_QUERY = 'cheese';
const PER_PAGE = 12;
const MAX_SEARCH_RESULTS = 1000;
const MAX_CACHE_ENTRIES = 20;
const CACHE_TTL_MS = 60_000;
// Mirrors backend guard in khanos.backend GithubService.
// oxlint-disable-next-line no-control-regex
const INVALID_QUERY_PATTERN = /[\u0000-\u001f\u007f"\\]/;

type Status = 'idle' | 'loading' | 'success' | 'empty' | 'error';

interface SearchState {
  query: string;
  page: number;
  requestId: number;
  status: Status;
  commits: githubCommitType[];
  totalCount: number;
  error: string | null;
  canRetry: boolean;
}

type SearchAction =
  | { type: 'SUBMIT'; query: string }
  | { type: 'SET_PAGE'; page: number }
  | { type: 'RETRY' }
  | { type: 'START_LOADING' }
  | { type: 'IDLE' }
  | { type: 'SUCCESS'; commits: githubCommitType[]; totalCount: number }
  | { type: 'ERROR'; message: string; canRetry: boolean };

const initialState: SearchState = {
  query: DEFAULT_QUERY,
  page: 1,
  requestId: 0,
  status: 'loading',
  commits: [],
  totalCount: 0,
  error: null,
  canRetry: false,
};

function reducer(state: SearchState, action: SearchAction): SearchState {
  switch (action.type) {
    case 'SUBMIT':
      return {
        ...state,
        query: action.query,
        page: 1,
        requestId: state.requestId + 1,
      };
    case 'SET_PAGE':
      return {
        ...state,
        page: action.page,
        requestId: state.requestId + 1,
      };
    case 'RETRY':
      return {
        ...state,
        requestId: state.requestId + 1,
      };
    case 'START_LOADING':
      return {
        ...state,
        status: 'loading',
        commits: [],
        totalCount: 0,
        error: null,
        canRetry: false,
      };
    case 'IDLE':
      return {
        ...state,
        status: 'idle',
        commits: [],
        totalCount: 0,
        error: null,
        canRetry: false,
      };
    case 'SUCCESS':
      return {
        ...state,
        status: action.commits.length === 0 ? 'empty' : 'success',
        commits: action.commits,
        totalCount: action.totalCount,
        error: null,
        canRetry: false,
      };
    case 'ERROR':
      return {
        ...state,
        status: 'error',
        commits: [],
        totalCount: 0,
        error: action.message,
        canRetry: action.canRetry,
      };
  }
}

export function useGithubCommits(lang: SupportedLang) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const cacheRef = useRef<Map<string, { value: GithubSearchResult; expiresAt: number }>>(new Map());

  useEffect(() => {
    const labels = ui[lang].github;
    const trimmed = state.query.trim();

    if (!trimmed) {
      dispatch({ type: 'IDLE' });
      return;
    }

    if (trimmed.length > 200 || INVALID_QUERY_PATTERN.test(trimmed)) {
      dispatch({ type: 'ERROR', message: labels.invalidInputError, canRetry: false });
      return;
    }

    const cacheKey = `${trimmed}\0${state.page}\0${PER_PAGE}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      dispatch({ type: 'SUCCESS', commits: cached.value.items, totalCount: cached.value.total_count });
      return;
    }

    if (cached) cacheRef.current.delete(cacheKey);
    const controller = new AbortController();
    dispatch({ type: 'START_LOADING' });

    searchGithubCommits(trimmed, {
      signal: controller.signal,
      page: state.page,
      perPage: PER_PAGE,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        const cache = cacheRef.current;
        if (cache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey !== undefined) cache.delete(oldestKey);
        }
        cache.set(cacheKey, { value: data, expiresAt: Date.now() + CACHE_TTL_MS });
        dispatch({ type: 'SUCCESS', commits: data.items, totalCount: data.total_count });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiRequestError) {
          if (error.status === 400) {
            dispatch({ type: 'ERROR', message: labels.invalidInputError, canRetry: false });
            return;
          }
          if (error.status === 429 || error.status === 503) {
            dispatch({ type: 'ERROR', message: labels.rateLimitError, canRetry: true });
            return;
          }
          if (error.status === 504) {
            dispatch({ type: 'ERROR', message: labels.timeoutError, canRetry: true });
            return;
          }
        }
        dispatch({ type: 'ERROR', message: labels.fetchError, canRetry: true });
      });

    return () => controller.abort();
  }, [lang, state.query, state.page, state.requestId]);

  const search = useCallback((query: string) => {
    dispatch({ type: 'SUBMIT', query });
  }, []);

  const retry = useCallback(() => {
    cacheRef.current.delete(`${state.query.trim()}\0${state.page}\0${PER_PAGE}`);
    dispatch({ type: 'RETRY' });
  }, [state.query, state.page]);

  const setPage = useCallback((page: number) => {
    dispatch({ type: 'SET_PAGE', page });
  }, []);

  const totalPages = Math.min(
    Math.ceil(Math.min(state.totalCount, MAX_SEARCH_RESULTS) / PER_PAGE),
    Math.ceil(MAX_SEARCH_RESULTS / PER_PAGE),
  );

  return {
    query: state.query,
    page: state.page,
    totalPages,
    totalCount: state.totalCount,
    status: state.status,
    loading: state.status === 'loading',
    empty: state.status === 'empty',
    commits: state.commits,
    error: state.error,
    canRetry: state.canRetry,
    search,
    retry,
    setPage,
  };
}

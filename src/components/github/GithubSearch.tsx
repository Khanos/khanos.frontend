import { useState, type FormEvent } from 'react';
import type { GithubSearchProps } from '../../types';
import { ui } from '../../i18n/ui';

const SUGGESTED_KEYWORDS = ['cheese', 'fix', 'refactor', 'todo'] as const;

const GithubSearch = ({
  lang,
  searchQuery,
  loading,
  error,
  canRetry,
  onSearch,
  onRetry,
}: GithubSearchProps) => {
  const labels = ui[lang].github;
  const [draft, setDraft] = useState(searchQuery);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(draft);
  };

  return (
    <div className="flex flex-col justify-center items-center mb-8">
      <img
        className="w-28 h-28 mb-4 rounded-full shadow-lg border border-[var(--folio-line)]"
        src="/img/github.png"
        alt={labels.logoAlt}
        width={112}
        height={112}
        decoding="async"
      />
      <h1 className="mb-3 text-2xl sm:text-3xl font-semibold text-[var(--folio-text)] text-center tracking-tight">
        <span className="text-[var(--folio-accent)]">G</span>itHub API{' '}
        <span className="text-[var(--folio-accent)]">D</span>emo
      </h1>
      <div className="text-xs sm:text-sm text-center mb-5 text-[var(--folio-muted)] max-w-md space-y-0.5">
        <p id="helper-text-explanation">{labels.descriptionpt1}</p>
        <p>{labels.descriptionpt2}</p>
      </div>

      <form onSubmit={handleSubmit} className="w-full max-w-md flex flex-col sm:flex-row gap-2 mb-3">
        <label htmlFor="search" className="sr-only">
          {labels.searchLabel}
        </label>
        <div className="relative flex-1">
          <input
            className="w-full bg-[var(--folio-surface)] border border-[var(--folio-line)] text-[var(--folio-text)] placeholder-[var(--folio-muted)] text-sm rounded-lg focus:ring-2 focus:ring-[var(--folio-accent)] focus:border-[var(--folio-accent)] focus:outline-none block p-2.5 pr-9"
            type="search"
            id="search"
            value={draft}
            maxLength={200}
            aria-describedby="helper-text-explanation"
            placeholder={labels.placeholder}
            onChange={(event) => setDraft(event.target.value)}
          />
          {draft && (
            <button
              type="button"
              onClick={() => {
                setDraft('');
                onSearch('');
              }}
              aria-label={labels.clearSearch}
              className="absolute inset-y-0 right-2 flex items-center px-1 text-[var(--folio-muted)] hover:text-[var(--folio-text)] transition-colors"
            >
              ×
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="text-[var(--folio-onaccent)] bg-[var(--folio-accent)] hover:bg-[var(--folio-accent-hover)] disabled:opacity-60 disabled:cursor-not-allowed focus:ring-4 focus:outline-none focus:ring-[var(--folio-accent-border)] font-medium rounded-lg text-sm px-5 py-2.5 text-center transition-colors shrink-0"
        >
          {loading ? labels.searching : labels.button}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-2 mb-4 text-xs">
        <span className="text-[var(--folio-muted)]">{labels.suggestionsLabel}</span>
        {SUGGESTED_KEYWORDS.map((keyword) => {
          const active = searchQuery.trim().toLowerCase() === keyword;
          return (
            <button
              key={keyword}
              type="button"
              onClick={() => {
                setDraft(keyword);
                onSearch(keyword);
              }}
              className={`px-2.5 py-1 rounded-full border transition-colors ${
                active
                  ? 'border-[var(--folio-accent)] bg-[var(--folio-accent-soft)] text-[var(--folio-accent)] font-medium'
                  : 'border-[var(--folio-line)] bg-[var(--folio-surface)] text-[var(--folio-secondary)] hover:border-[var(--folio-accent)]'
              }`}
            >
              {keyword}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="w-full max-w-md flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500"
        >
          <span>{error}</span>
          {canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="shrink-0 rounded-md border border-red-500/50 px-3 py-1 text-xs font-medium hover:bg-red-500/15 transition-colors"
            >
              {labels.retry}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default GithubSearch;

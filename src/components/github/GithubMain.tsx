import GithubSearch from './GithubSearch';
import GithubCardList from './GithubCardList';
import GithubWorkflow from './GithubWorkflow';
import { useGithubCommits } from './useGithubCommits';
import type { SupportedLang } from '../../types';
import { ui } from '../../i18n/ui';

interface GithubMainProps {
  lang?: SupportedLang;
}

const GithubMain = ({ lang = 'en' }: GithubMainProps) => {
  const labels = ui[lang].github;
  const {
    query,
    page,
    totalPages,
    totalCount,
    loading,
    empty,
    commits,
    error,
    canRetry,
    search,
    retry,
    setPage,
  } = useGithubCommits(lang);

  const formattedCount = new Intl.NumberFormat(lang).format(totalCount);

  return (
    <div className="w-full">
      <GithubWorkflow lang={lang} />
      <GithubSearch
        lang={lang}
        searchQuery={query}
        loading={loading}
        error={error}
        canRetry={canRetry}
        onSearch={search}
        onRetry={retry}
      />

      {empty && (
        <p role="status" className="text-center text-sm text-[var(--folio-muted)] my-8">
          {labels.noResults}
        </p>
      )}

      {!loading && !empty && !error && commits.length > 0 && (
        <p role="status" className="text-xs font-mono text-[var(--folio-muted)] mb-4">
          {labels.resultsSummary.replace('{count}', formattedCount)}
        </p>
      )}

      <GithubCardList lang={lang} loading={loading} commits={commits} searchQuery={query} />

      {!loading && !error && totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between gap-4 border-t border-[var(--folio-line)] pt-6 mt-8 text-sm text-[var(--folio-secondary)]"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="px-4 py-2 rounded-lg border border-[var(--folio-line)] bg-[var(--folio-surface)] hover:border-[var(--folio-accent)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            ← {labels.previous}
          </button>
          <span className="font-mono text-xs text-[var(--folio-muted)]">
            {labels.pageOf.replace('{page}', String(page)).replace('{total}', String(totalPages))}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="px-4 py-2 rounded-lg border border-[var(--folio-line)] bg-[var(--folio-surface)] hover:border-[var(--folio-accent)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {labels.next} →
          </button>
        </nav>
      )}
    </div>
  );
};

export default GithubMain;

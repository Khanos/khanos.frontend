import GithubCard from './GithubCard';
import type { GithubCardListProps } from '../../types';
import { ui } from '../../i18n/ui';

const SKELETON_COUNT = 6;

const GithubCardList = ({ lang, loading, commits, searchQuery }: GithubCardListProps) => {
  const labels = ui[lang].github;

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label={labels.loadingLabel}
        className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4"
      >
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="flex flex-row max-sm:flex-col gap-4 rounded-xl bg-[var(--folio-surface)] border border-[var(--folio-line)] p-4 animate-pulse"
          >
            <div className="w-16 h-16 rounded-full bg-[var(--folio-raised)] shrink-0" />
            <div className="flex-1 space-y-3 min-w-0">
              <div className="h-5 w-1/3 rounded bg-[var(--folio-raised)]" />
              <div className="h-4 w-2/3 rounded bg-[var(--folio-raised)]" />
              <div className="h-4 w-full rounded bg-[var(--folio-raised)]" />
              <div className="h-3 w-1/4 ml-auto rounded bg-[var(--folio-raised)]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4">
      {commits.map((commit) => (
        <GithubCard
          key={commit.sha || commit.html_url}
          lang={lang}
          commit={commit}
          searchQuery={searchQuery}
        />
      ))}
    </div>
  );
};

export default GithubCardList;

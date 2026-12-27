import type { GithubCardProps } from '../../types';
import { highlightParts } from '../../utils/github';
import { ui } from '../../i18n/ui';

const GithubCard = ({ lang, commit, searchQuery }: GithubCardProps) => {
  const labels = ui[lang].github;
  const {
    author,
    commit: {
      message,
      author: { date, name },
    },
    repository,
    html_url,
  } = commit;

  const messageParts = highlightParts(message, searchQuery);
  const avatarUrl = author
    ? author.avatar_url
    : `https://gravatar.com/avatar/${encodeURIComponent(name || html_url)}?s=160&d=robohash&r=x`;
  const parsedDate = Date.parse(date);
  const formattedDate = Number.isFinite(parsedDate)
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(parsedDate)
    : date;

  return (
    <article className="flex flex-row max-sm:flex-col items-start gap-4 rounded-xl bg-[var(--folio-surface)] border border-[var(--folio-line)] p-4 shadow-sm hover:border-[var(--folio-accent-border)] transition-colors min-w-0">
      <img
        className="w-16 h-16 rounded-full object-cover border border-[var(--folio-line)] shrink-0"
        src={avatarUrl}
        alt={labels.avatarAlt.replace('{name}', name)}
        width={64}
        height={64}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
      <div className="flex-1 flex flex-col justify-between min-w-0 w-full">
        <div className="flex flex-wrap items-baseline gap-x-2 mb-1">
          <h3 className="text-lg font-semibold text-[var(--folio-text)] break-words">
            {labels.authorLabel}: {name}
          </h3>
          {author?.login && (
            <span className="text-xs font-mono text-[var(--folio-muted)]">@{author.login}</span>
          )}
        </div>
        <div className="mb-3 break-words text-sm text-[var(--folio-secondary)]">
          <span className="font-medium text-[var(--folio-muted)]">{labels.repositoryLabel}: </span>
          <a
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--folio-accent)] hover:underline font-medium"
            href={repository.html_url}
          >
            {repository.name}
          </a>
          <span className="text-[var(--folio-muted)]">
            {' '}— {repository.description || labels.noDescription}
          </span>
        </div>
        <p className="mb-4 break-words text-sm sm:text-base leading-relaxed text-[var(--folio-secondary)]">
          {messageParts.map((part, index) =>
            part.match ? (
              <mark
                key={index}
                className="rounded px-1 bg-[var(--folio-accent-soft)] text-[var(--folio-accent)] font-semibold"
              >
                {part.text}
              </mark>
            ) : (
              <span key={index}>{part.text}</span>
            ),
          )}
        </p>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--folio-line)] text-xs text-[var(--folio-muted)]">
          <time dateTime={date}>{formattedDate}</time>
          <a
            href={html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--folio-accent)] hover:underline font-medium"
          >
            {labels.viewCommit} ↗
          </a>
        </div>
      </div>
    </article>
  );
};

export default GithubCard;

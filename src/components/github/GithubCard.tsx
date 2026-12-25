import type { GithubCardProps } from '../../types';
import { highlightParts } from '../../utils/github';

const GithubCard: React.FC<GithubCardProps> = (props) => {
  const { commit, searchQuery } = props;
  const { author, commit: { message, author: { date, name } }, repository, html_url } = commit;
  const messageParts = highlightParts(message, searchQuery);
  const getAvatar = () => {
    if (author) {
      return author.avatar_url;
    }
    const hash = Math.random().toString(36).substring(5);
    return `https://gravatar.com/avatar/${hash}?s=200&d=robohash&r=x`;
  }
  return (
    <div
      className="flex flex-row max-sm:flex-col items-start rounded-lg bg-[var(--folio-surface)] border border-[var(--folio-line)] shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)]">
      <img
        className="h-auto w-40 max-sm:w-30 max-xs:w-20 rounded-t-lg object-cover md:h-auto md:!rounded-none md:!rounded-l-lg"
        src={getAvatar()}
        alt="The avatar of an user" 
      />
      <div className="w-full flex flex-col justify-start p-4">
        <h3
          className="text-xl font-medium text-[var(--folio-text)]">
          Author: {name}
        </h3>
        <div
          className="mb-4 break-words text-sm text-ellipsis text-wrap font-medium text-[var(--folio-secondary)]">
            Repository: <a target="_blank" rel="noreferrer" className="text-[var(--folio-accent)] hover:underline" href={repository.html_url}>
            {repository.name}</a>, {repository.description || 'No description'}
        </div>
        <p 
          className="mb-4 break-words text-base text-[var(--folio-secondary)]"
        >
          {messageParts.map((part, index) => <span key={index} className={part.match ? 'text-[var(--folio-accent)] text-lg font-bold' : undefined}>{part.text}</span>)}
        </p>
        <p className="text-xs text-right text-[var(--folio-muted)]">
          <a href={html_url}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--folio-accent)] hover:underline">
            {new Date(date).toLocaleDateString()}
          </a>
        </p>
      </div>
    </div>
  )
}

export default GithubCard;
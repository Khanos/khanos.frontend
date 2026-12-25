import { useState, useEffect } from 'react';
import type { GithubSearchProps } from '../../types';
import { searchGithubCommits } from '../../services';
import { useTranslations } from '../../i18n/utils';

type tLang = (str: any) => any;

const t: tLang = useTranslations(document.documentElement.lang as any);

const  GithubSearch: React.FC<GithubSearchProps>  = (props) => {
  const { setLoading, searchQuery, setSearchQuery, setCommits } = props;
  const [search, setSearch] = useState(searchQuery);

  const [warning, setWarning] = useState('');
  const [empty, setEmpty] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setWarning('');
      setEmpty(false);
      setCommits([]);
      if (!searchQuery.trim()) { setLoading(false); return; }
      setLoading(true);
      searchGithubCommits(searchQuery, controller.signal).then(data => {
        if (controller.signal.aborted) return;
        setCommits(data.items);
        setEmpty(data.items.length === 0);
      }).catch(() => {
        if (!controller.signal.aborted) setWarning(t('github').fetchError);
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    });
    return () => controller.abort();
  }, [searchQuery, setLoading, setCommits]);

  return (
    <div className="flex flex-col justify-center items-center mb-6"> 
      <img className="w-40 h-40 mb-3 rounded-full shadow-lg" src="/img/github.png" alt="Bonnie image"/>
      <div className="mb-4 text-xl font-medium text-[var(--folio-text)] text-center">
        <h2><span className="text-[var(--folio-accent)]">G</span>itHub API</h2>
        <h2><span className="text-[var(--folio-accent)]">D</span>emo</h2>
      </div>
      {warning && <p role="alert" className="text-red-500 mb-4">{warning}</p>}
      {empty && <p role="status">{t('github').noResults}</p>}
      <input
        className="w-60 bg-[var(--folio-surface)] border border-[var(--folio-line)] text-[var(--folio-text)] placeholder-[var(--folio-muted)] text-sm rounded-lg focus:ring-2 focus:ring-[var(--folio-accent)] focus:border-[var(--folio-accent)] focus:outline-none block p-2.5 mb-2"
        type="text" 
        id="search" 
        aria-describedby="helper-text-explanation" 
        placeholder={t('github').placeholder}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter")
            setSearchQuery(search)
          }}
      />
      <div className="text-xs text-center mb-6 text-[var(--folio-muted)]">
        <p>{t('github').descriptionpt1}</p>
        <p>{t('github').descriptionpt2}</p>
      </div>
      <button onClick={() => setSearchQuery(search)} aria-label={t('github').placeholder} type="button" className="max-w-60 text-[var(--folio-onaccent)] bg-[var(--folio-accent)] hover:bg-[var(--folio-accent-hover)] focus:ring-4 focus:outline-none focus:ring-[var(--folio-accent-border)] font-medium rounded-lg text-sm px-5 py-2.5 text-center mb-2 transition-colors">{t('github').button}</button>
    </div>
  )
}

export default GithubSearch;

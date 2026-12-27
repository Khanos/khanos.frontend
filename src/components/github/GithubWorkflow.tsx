import type { SupportedLang } from '../../types';
import { ui } from '../../i18n/ui';

interface GithubWorkflowProps {
  lang: SupportedLang;
}

const GithubWorkflow = ({ lang }: GithubWorkflowProps) => {
  const labels = ui[lang].github;
  return (
    <div className="flex flex-col justify-center text-base sm:text-lg text-center text-[var(--folio-secondary)] mb-6">
      <p>{labels.workflowpt1}</p>
      <p>
        {labels.workflowpt2}
        <a
          href="https://github.com/Khanos/khanos.backend"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--folio-accent)] hover:underline"
        >
          GitHub
        </a>
      </p>
    </div>
  );
};

export default GithubWorkflow;

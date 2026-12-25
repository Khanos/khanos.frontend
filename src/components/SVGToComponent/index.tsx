import React, { useState } from 'react';
import { FaReact, FaVuejs, FaAngular, FaCode, FaCopy } from 'react-icons/fa';
import { 
  svgToReactComponent,
  svgToVueComponent,
  svgToAngularComponent,
  svgToSvelteComponent,
} from '../../utils/svg';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { monokai } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { useTranslations } from '../../i18n/utils';

type tLang = (str: any) => any;

const t: tLang = useTranslations(document.documentElement.lang as any);

const SvgToComponentConverter = () => {
  const [svgText, setSvgText] = useState('');
  const [selectedFramework, setSelectedFramework] = useState('react');
  const [result, setResult] = useState('');

  const handleTransform = async () => {
    let transformedText = '';
    switch (selectedFramework) {
      case 'react':
        transformedText = await svgToReactComponent(svgText);
        break;
      case 'vue':
        transformedText = await svgToVueComponent(svgText);
        break;
      case 'angular':
        transformedText = await svgToAngularComponent(svgText);
        break;
      case 'svelte':
        transformedText = await svgToSvelteComponent(svgText);
        break;
      default:
        break;
    }
    setResult(transformedText);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    alert('Code copied to clipboard!');
  };

  return (
    <div className="min-h-screen p-0 md:p-10 flex flex-col items-center">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-extrabold text-[var(--folio-text)] mb-2">
          {t('svgToComponent').title}
        </h1>
        <p className="text-lg text-[var(--folio-secondary)]">
          {t('svgToComponent').description}
        </p>
      </div>
      <div className="w-full bg-[var(--folio-surface)] border border-[var(--folio-line)] p-6 rounded-lg shadow-md">
        <div className="container mb-4">
          <label className="block text-[var(--folio-text)] text-sm font-bold mb-2" htmlFor="svgText">
            {t('svgToComponent').svgInputLabel}
          </label>
          <textarea
            value={svgText}
            onChange={(e) => setSvgText(e.target.value)}
            placeholder={t('svgToComponent').svgText.placeholder}
            className="w-full p-2 border border-[var(--folio-line)] rounded text-[var(--folio-text)] bg-[var(--folio-bg)] placeholder-[var(--folio-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--folio-accent)]"
            rows={6}
          />
        </div>
        <div className="container max-w-sm mx-auto mb-10">
          <div className="flex justify-around flex-wrap md:flex-nowrap mb-4 p-2">
            <label className="flex items-center p-2 md:p-0">
              <input
                type="radio"
                value="react"
                checked={selectedFramework === 'react'}
                onChange={(e) => setSelectedFramework(e.target.value)}
                className="mr-2"
              />
              <FaReact className="text-blue-500 mr-1" />
              {t('svgToComponent').framework.react}
            </label>
            <label className="flex items-center p-2 md:p-0">
              <input
                type="radio"
                value="vue"
                checked={selectedFramework === 'vue'}
                onChange={(e) => setSelectedFramework(e.target.value)}
                className="mr-2"
              />
              <FaVuejs className="text-green-500 mr-1" />
              {t('svgToComponent').framework.vue}
            </label>
            <label className="flex items-center p-2 md:p-0">
              <input
                type="radio"
                value="angular"
                checked={selectedFramework === 'angular'}
                onChange={(e) => setSelectedFramework(e.target.value)}
                className="mr-2"
              />
              <FaAngular className="text-red-500 mr-1" />
              {t('svgToComponent').framework.angular}
            </label>
            <label className="flex items-center p-2 md:p-0">
              <input
                type="radio"
                value="svelte"
                checked={selectedFramework === 'svelte'}
                onChange={(e) => setSelectedFramework(e.target.value)}
                className="mr-2"
              />
              <FaCode className="text-[var(--folio-accent)] mr-1" />
              {t('svgToComponent').framework.svelte}
            </label>
          </div>
          <button
            onClick={handleTransform}
            className="w-full text-[var(--folio-onaccent)] bg-[var(--folio-accent)] hover:bg-[var(--folio-accent-hover)] focus:ring-4 focus:outline-none focus:ring-[var(--folio-accent-border)] font-medium rounded-lg text-sm px-5 py-2.5 text-center transition-colors"
          >
            {t('svgToComponent').button}
          </button>
        </div>
        <div className="relative mb-4">
          {result && (
            <pre className="mt-4">
              <SyntaxHighlighter className="rounded-lg" language="javascript" style={monokai}>
                {result}
              </SyntaxHighlighter>
            </pre>
          )}
         {result && result !== 'Invalid SVG' &&  <button
            onClick={handleCopy}
            className="absolute top-4 right-4 text-[var(--folio-onaccent)] bg-[var(--folio-accent)] hover:bg-[var(--folio-accent-hover)] focus:ring-2 focus:outline-none focus:ring-[var(--folio-accent-border)] p-4 rounded-full group transition-colors"
          >
            <FaCopy />
            <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-max px-2 py-1 text-xs text-gray-100 bg-black rounded opacity-0 group-hover:opacity-100 transition-opacity dark:bg-gray-800 dark:text-gray-200">
              {t('svgToComponent').copy}
            </span>
          </button>}
        </div>
      </div>
    </div>
  );
};

export default SvgToComponentConverter;
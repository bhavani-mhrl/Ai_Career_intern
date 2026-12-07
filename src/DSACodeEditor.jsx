import { useEffect, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { oneDark } from '@codemirror/theme-one-dark';

export default function DSACodeEditor({ value, language, dark, onChange }) {
  const [languageExtension, setLanguageExtension] = useState(null);
  const [extensionError, setExtensionError] = useState('');

  useEffect(() => {
    let active = true;
    setLanguageExtension(null);
    setExtensionError('');
    const extensionPromise = language === 'Python'
      ? import('@codemirror/lang-python').then(({ python }) => python())
      : import('@codemirror/lang-javascript').then(({ javascript }) => javascript());
    extensionPromise
      .then((extension) => { if (active) setLanguageExtension(extension); })
      .catch(() => { if (active) setExtensionError(`Unable to load ${language} syntax highlighting.`); });
    return () => { active = false; };
  }, [language]);

  return (
    <>
      <CodeMirror
        className="dsa-code-editor"
        aria-label="Code editor"
        value={value}
        height="100%"
        theme={dark ? oneDark : 'light'}
        extensions={languageExtension ? [languageExtension] : []}
        onChange={onChange}
      />
      {extensionError && <p className="form-error" role="alert">{extensionError}</p>}
    </>
  );
}

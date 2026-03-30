import { useState, useEffect } from 'react';

function getTheme(): 'dark' | 'light' {
  const cls = document.body.className;
  return cls.includes('vscode-dark') || cls.includes('vscode-high-contrast')
    ? 'dark'
    : 'light';
}

export function useVsCodeTheme(): 'dark' | 'light' {
  const [theme, setTheme] = useState(getTheme);

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(getTheme()));
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return theme;
}

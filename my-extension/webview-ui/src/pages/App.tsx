import React from 'react';
import { createTheme, ThemeProvider, CssBaseline } from '@mui/material';
import { useVsCodeTheme } from '../useVsCodeTheme';
import Base64Page from './Base64Page';
import JwtDecoderPage from './JwtDecoderPage';
import FormatterPage from './FormatterPage';
import DiffCheckerPage from './DiffCheckerPage';
import QueryParserPage from './QueryParserPage';
import RegexTesterPage from './RegexTesterPage';
import SqlFormatterPage from './SqlFormatterPage';
import TokenExpiryPage from './TokenExpiryPage';
import CertInspectorPage from './CertInspectorPage';
import YamlLinterPage from './YamlLinterPage';
import FallbackPage from './FallbackPage';

declare global {
  interface Window {
    __TOOL_ID__?: string;
  }
}

const PAGE_MAP: Record<string, React.ComponentType> = {
  base64: Base64Page,
  jwtDecoder: JwtDecoderPage,
  formatter: FormatterPage,
  diffChecker: DiffCheckerPage,
  queryParser: QueryParserPage,
  regexTester: RegexTesterPage,
  sqlFormatter: SqlFormatterPage,
  tokenExpiry: TokenExpiryPage,
  certInspector: CertInspectorPage,
  yamlLinter: YamlLinterPage,
};

export default function App(): React.ReactElement {
  const themeMode = useVsCodeTheme();
  const theme = createTheme({ palette: { mode: themeMode } });
  const toolId = window.__TOOL_ID__ ?? 'unknown';
  const PageComponent = PAGE_MAP[toolId] ?? FallbackPage;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <PageComponent />
    </ThemeProvider>
  );
}

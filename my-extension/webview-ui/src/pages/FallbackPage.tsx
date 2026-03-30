import React from 'react';

const TOOL_NAMES = [
  'Base64 Encoder/Decoder',
  'JWT Decoder',
  'Formatter',
  'Diff Checker',
  'Query Parser (JQ)',
  'Regex Tester',
  'SQL Formatter',
  'Token Expiry Calculator',
  'Certificate Inspector',
  'YAML Linter & Converter',
];

export default function FallbackPage(): React.ReactElement {
  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--vscode-font-family)', color: 'var(--vscode-editor-foreground)' }}>
      <h2>Dev Tools</h2>
      <p>Unknown tool. Available tools:</p>
      <ul>
        {TOOL_NAMES.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}

export interface ToolEntry {
  id: string;           // e.g. "base64"
  commandId: string;    // e.g. "devtools.base64"
  displayName: string;  // e.g. "Base64 Encoder/Decoder"
  icon: string;         // ThemeIcon id or codicon name
  routeKey: string;     // key the React router uses, e.g. "base64"
}

export const TOOL_CATALOGUE: ToolEntry[] = [
  { id: "base64",           commandId: "devtools.base64",           displayName: "Base64 Encoder/Decoder",      icon: "symbol-string",   routeKey: "base64" },
  { id: "jwtDecoder",       commandId: "devtools.jwtDecoder",       displayName: "JWT Decoder",                 icon: "key",             routeKey: "jwtDecoder" },
  { id: "formatter",        commandId: "devtools.formatter",        displayName: "Formatter",                   icon: "json",            routeKey: "formatter" },
  { id: "diffChecker",      commandId: "devtools.diffChecker",      displayName: "Diff Checker",                icon: "diff",            routeKey: "diffChecker" },
  { id: "queryParser",      commandId: "devtools.queryParser",      displayName: "Query Parser (JQ)",           icon: "search",          routeKey: "queryParser" },
  { id: "regexTester",      commandId: "devtools.regexTester",      displayName: "Regex Tester",                icon: "regex",           routeKey: "regexTester" },
  { id: "sqlFormatter",     commandId: "devtools.sqlFormatter",     displayName: "SQL Formatter",               icon: "database",        routeKey: "sqlFormatter" },
  { id: "tokenExpiry",      commandId: "devtools.tokenExpiry",      displayName: "Token Expiry Calculator",     icon: "clock",           routeKey: "tokenExpiry" },
  { id: "certInspector",    commandId: "devtools.certInspector",    displayName: "Certificate Inspector",       icon: "shield",          routeKey: "certInspector" },
  { id: "yamlLinter",       commandId: "devtools.yamlLinter",       displayName: "YAML Linter & Converter",     icon: "symbol-misc",     routeKey: "yamlLinter" },
];

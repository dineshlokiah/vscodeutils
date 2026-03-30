export type DiffMode = 'text' | 'json' | 'xml' | 'yaml' | 'properties';

export interface DiffSetLeftMessage {
  command: 'diffChecker.setLeft';
  content: string;
  mode?: DiffMode;
}

export interface DiffSetRightMessage {
  command: 'diffChecker.setRight';
  content: string;
  mode?: DiffMode;
}

export interface CertSetInputMessage {
  command: 'certInspector.setInput';
  content: string;
}

export interface JwtSetInputMessage {
  command: 'jwtDecoder.setInput';
  content: string;
}

export interface FormatterSetInputMessage {
  command: 'formatter.setInput';
  content: string;
  fileExtension: string;
}

export interface Base64SetInputMessage {
  command: 'base64.setInput';
  content: string;
}

export type WebviewMessage =
  | DiffSetLeftMessage
  | DiffSetRightMessage
  | CertSetInputMessage
  | JwtSetInputMessage
  | FormatterSetInputMessage
  | Base64SetInputMessage;

export interface WebviewReadyMessage {
  command: 'webview.ready';
}

export const EXT_TO_DIFF_MODE: Record<string, DiffMode> = {
  json: 'json',
  xml: 'xml',
  xsd: 'xml',
  xsl: 'xml',
  svg: 'xml',
  pom: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
  properties: 'properties',
  cfg: 'properties',
  ini: 'properties',
  conf: 'properties',
  env: 'properties',
};

export const EXT_TO_FORMATTER_TAB: Record<string, number> = {
  json: 0,
  yaml: 0,
  yml: 0,
  xml: 1,
  txt: 0,
};

export type TokenKind = 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'tag' | 'attr';

export interface CodeToken {
  kind: TokenKind;
  value: string;
}

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'switch',
  'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'new', 'class',
  'extends', 'import', 'export', 'from', 'default', 'async', 'await', 'type', 'interface',
  'true', 'false', 'null', 'undefined', 'typeof', 'instanceof', 'of', 'in', 'void',
]);

const PY_KEYWORDS = new Set([
  'def', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue', 'pass',
  'try', 'except', 'finally', 'raise', 'class', 'import', 'from', 'as', 'with', 'lambda',
  'yield', 'async', 'await', 'and', 'or', 'not', 'in', 'is', 'True', 'False', 'None', 'print',
]);

function normalizeLang(language: string): 'js' | 'py' | 'html' | 'css' | 'plain' {
  const l = language.toLowerCase().trim();
  if (['js', 'jsx', 'ts', 'tsx', 'javascript', 'typescript', 'json'].includes(l)) return 'js';
  if (['py', 'python'].includes(l)) return 'py';
  if (['html', 'xml', 'svg', 'htm'].includes(l)) return 'html';
  if (['css', 'scss'].includes(l)) return 'css';
  return 'plain';
}

/**
 * Lightweight, XSS-safe tokenizer that returns typed token spans for rendering
 * syntax-highlighted code strictly through React elements.
 */
export function tokenizeCode(code: string, language: string): CodeToken[] {
  const mode = normalizeLang(language);
  if (mode === 'plain' || !code) {
    return [{ kind: 'plain', value: code }];
  }

  const tokens: CodeToken[] = [];
  let i = 0;
  const len = code.length;

  const pushPlain = (text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === 'plain') {
      prev.value += text;
    } else {
      tokens.push({ kind: 'plain', value: text });
    }
  };

  while (i < len) {
    const ch = code[i];

    // Comments
    if (mode === 'py' && ch === '#') {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      tokens.push({ kind: 'comment', value: slice });
      i += slice.length;
      continue;
    }
    if ((mode === 'js' || mode === 'css') && ch === '/' && code[i + 1] === '/') {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      tokens.push({ kind: 'comment', value: slice });
      i += slice.length;
      continue;
    }
    if ((mode === 'js' || mode === 'css') && ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      tokens.push({ kind: 'comment', value: slice });
      i += slice.length;
      continue;
    }
    if (mode === 'html' && code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 3);
      tokens.push({ kind: 'comment', value: slice });
      i += slice.length;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || (mode === 'js' && ch === '`')) {
      let j = i + 1;
      while (j < len) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === ch) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ kind: 'string', value: code.slice(i, j) });
      i = j;
      continue;
    }

    // HTML tag names
    if (mode === 'html' && ch === '<') {
      const match = code.slice(i).match(/^<\/?[a-zA-Z0-9-]+/);
      if (match) {
        tokens.push({ kind: 'tag', value: match[0] });
        i += match[0].length;
        continue;
      }
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z_]/.test(code[i - 1]))) {
      const match = code.slice(i).match(/^\d+(\.\d+)?/);
      if (match) {
        tokens.push({ kind: 'number', value: match[0] });
        i += match[0].length;
        continue;
      }
    }

    // Identifiers / keywords / CSS properties
    if (/[a-zA-Z_$]/.test(ch)) {
      const match = code.slice(i).match(/^[a-zA-Z_$-][a-zA-Z0-9_$-]*/);
      if (match) {
        const word = match[0];
        if (mode === 'js' && JS_KEYWORDS.has(word)) {
          tokens.push({ kind: 'keyword', value: word });
        } else if (mode === 'py' && PY_KEYWORDS.has(word)) {
          tokens.push({ kind: 'keyword', value: word });
        } else if (mode === 'css' && code[i + word.length] === ':') {
          tokens.push({ kind: 'attr', value: word });
        } else if (mode === 'html' && code[i + word.length] === '=') {
          tokens.push({ kind: 'attr', value: word });
        } else {
          pushPlain(word);
        }
        i += word.length;
        continue;
      }
    }

    pushPlain(ch);
    i += 1;
  }

  return tokens;
}

/**
 * Extracts fenced code blocks from markdown text for quick actions in Coding Studio.
 */
export function extractFirstCodeBlock(markdown: string): { language: string; code: string } | null {
  const match = markdown.match(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/);
  if (!match) return null;
  return {
    language: match[1] || 'text',
    code: match[2].trimEnd(),
  };
}

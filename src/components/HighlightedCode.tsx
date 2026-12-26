import { tokenizeCode, type TokenKind } from '../utils/syntaxHighlight';

interface HighlightedCodeProps {
  code: string;
  language: string;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: 'text-slate-200',
  keyword: 'text-violet-300 font-medium',
  string: 'text-cyan-300',
  comment: 'text-slate-500 italic',
  number: 'text-amber-300',
  tag: 'text-rose-300',
  attr: 'text-sky-300',
};

export function HighlightedCode({ code, language }: HighlightedCodeProps) {
  const tokens = tokenizeCode(code, language);

  return (
    <code className="font-mono">
      {tokens.map((token, idx) => (
        <span key={idx} className={TOKEN_CLASS[token.kind]}>
          {token.value}
        </span>
      ))}
    </code>
  );
}

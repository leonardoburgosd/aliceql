import { useMemo } from 'react';
import { tokenizeSql, type SqlTokenKind } from '../../../utils/sqlHighlight';

const TOKEN_CLASS: Record<SqlTokenKind, string> = {
  keyword: 'text-[#569CD6]',
  type: 'text-[#4EC9B0]',
  string: 'text-[#CE9178]',
  number: 'text-[#B5CEA8]',
  comment: 'text-[#6A9955] italic',
  identifier: 'text-[#9CDCFE]',
  punctuation: 'text-[#D4D4D4]',
  plain: '',
};

interface SqlCodeBlockProps {
  sql: string;
  id?: string;
}

/** Bloque de solo lectura con resaltado de sintaxis SQL estilo VSCode. */
export function SqlCodeBlock({ sql, id }: SqlCodeBlockProps) {
  const tokens = useMemo(() => tokenizeSql(sql), [sql]);

  return (
    <pre
      className="p-3 overflow-auto font-mono text-[12px] leading-5 text-[#D4D4D4] whitespace-pre"
      id={id}
    >
      <code>
        {tokens.map((token, index) => (
          <span key={index} className={TOKEN_CLASS[token.kind]}>
            {token.text}
          </span>
        ))}
      </code>
    </pre>
  );
}

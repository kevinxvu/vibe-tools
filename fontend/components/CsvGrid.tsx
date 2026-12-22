import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Column, Sort } from '../lib/csv';

const ROW_HEIGHT = 34;
const OVERSCAN = 10;

interface CsvGridProps {
  columns: Column[];
  rows: string[][];
  sort: Sort | null;
  onSort: (column: number) => void;
  onOpenRow: (index: number) => void;
}

/** Table that only renders the rows on screen, so large files stay responsive. */
export const CsvGrid: React.FC<CsvGridProps> = ({ columns, rows, sort, onSort, onOpenRow }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [{ width, height }, setSize] = useState({ width: 0, height: 600 });

  useEffect(() => {
    const element = scrollRef.current!;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Start from the top when the filter or order changes
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [rows]);

  const contentWidths = useMemo(
    () =>
      columns.map((column, i) => {
        const longest = rows.slice(0, 200).reduce((max, row) => Math.max(max, row[i].length), column.name.length + 3);
        return Math.min(340, Math.max(80, longest * 8 + 28));
      }),
    [columns, rows]
  );

  const indexWidth = String(rows.length).length * 8 + 28;
  // Data columns share the space left on wide screens; the row number stays narrow
  const contentWidth = contentWidths.reduce((sum, w) => sum + w, 0);
  const stretch = Math.max(1, (width - indexWidth) / contentWidth);
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + height) / ROW_HEIGHT) + OVERSCAN);

  return (
    <div ref={scrollRef} onScroll={e => setScrollTop(e.currentTarget.scrollTop)} className="h-full overflow-auto scrollbar-thin">
      <table
        className="border-separate border-spacing-0 text-sm table-fixed"
        style={{ width: indexWidth + contentWidth * stretch }}
        aria-rowcount={rows.length + 1}
      >
        <colgroup>
          <col style={{ width: indexWidth }} />
          {contentWidths.map((w, i) => <col key={i} style={{ width: w * stretch }} />)}
        </colgroup>
        <thead>
          <tr>
            <th className="sticky top-0 left-0 z-20 bg-slate-100 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-2 text-right text-xs font-medium text-slate-400">#</th>
            {columns.map((column, i) => {
              const active = sort?.column === i;
              const SortIcon = !active ? ArrowUpDown : sort.descending ? ArrowDown : ArrowUp;
              return (
                <th
                  key={i}
                  aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : 'none'}
                  className="sticky top-0 z-10 p-0 bg-slate-100 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700"
                >
                  <button
                    onClick={() => onSort(i)}
                    title={column.name}
                    className={`group/sort w-full h-9 px-3 flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 ${column.type === 'number' ? 'flex-row-reverse' : ''}`}
                  >
                    <span className="truncate">{column.name}</span>
                    <SortIcon size={14} className={`shrink-0 ${active ? 'text-indigo-600 dark:text-indigo-400' : 'opacity-40 group-hover/sort:opacity-80'}`} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {first > 0 && <tr style={{ height: first * ROW_HEIGHT }}><td colSpan={columns.length + 1} /></tr>}
          {rows.slice(first, last).map((row, offset) => {
            const index = first + offset;
            return (
              <tr
                key={index}
                style={{ height: ROW_HEIGHT }}
                onClick={() => {
                  // Selecting text to copy it must not open the row
                  if (!window.getSelection()?.toString()) onOpenRow(index);
                }}
                className={`group cursor-pointer hover:bg-indigo-50 dark:hover:bg-slate-800 ${index % 2 ? 'bg-slate-50 dark:bg-slate-800/40' : ''}`}
              >
                <td className="sticky left-0 z-[1] bg-slate-50 dark:bg-slate-900 border-b border-r border-slate-200 dark:border-slate-700 p-0 text-right text-xs">
                  <button
                    onClick={e => { e.stopPropagation(); onOpenRow(index); }}
                    className="w-full px-2 text-right tabular-nums text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                  >
                    {index + 1}
                  </button>
                </td>
                {columns.map((column, i) => {
                  const value = row[i];
                  return (
                    <td
                      key={i}
                      title={value.length > 30 ? value.slice(0, 1000) : undefined}
                      className={`px-3 border-b border-r border-slate-100 dark:border-slate-800 truncate text-slate-700 dark:text-slate-300 ${column.type === 'number' ? 'text-right tabular-nums' : ''}`}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {last < rows.length && <tr style={{ height: (rows.length - last) * ROW_HEIGHT }}><td colSpan={columns.length + 1} /></tr>}
        </tbody>
      </table>
    </div>
  );
};

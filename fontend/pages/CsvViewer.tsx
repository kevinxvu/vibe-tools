import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle, Braces, ChevronDown, ChevronUp, Download, Loader2,
  Maximize2, Minimize2, Search, Table2, Trash2, Upload, X,
} from 'lucide-react';
import { Button, Card, Input, Modal } from '../components/UI';
import { CsvGrid } from '../components/CsvGrid';
import { useToast } from '../context/ToastContext';
import { copyText } from '../lib/clipboard';
import { decodeCsv, DELIMITERS, parseCsv, searchKey, Sort, sortRows, toCsv, toJson } from '../lib/csv';
import { loadToolState } from '../lib/localStorage';
import { useToolState } from '../lib/useToolState';

const TOOL = 'csv-viewer';
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_SAVED_LENGTH = 500_000; // localStorage holds about 5 MB for all tools
const MAX_EDITABLE_LENGTH = 1_000_000; // Larger texts make a textarea sluggish

const SAMPLE = `Ngày,Khu vực,Sản phẩm,Số lượng,Doanh thu,Đã giao
2026-01-05,Hà Nội,Bàn phím,12,10800000,true
2026-01-12,Đà Nẵng,Chuột,30,7500000,true
2026-01-20,TP.HCM,Màn hình,8,31200000,false
2026-02-03,Hà Nội,Màn hình,5,19500000,true
2026-02-14,TP.HCM,Bàn phím,21,18900000,true
2026-02-25,Cần Thơ,"Tai nghe, có mic",16,12800000,false
2026-03-08,Đà Nẵng,Bàn phím,9,8100000,true
2026-03-17,TP.HCM,"Tai nghe, có mic",25,20000000,true
2026-03-29,Hà Nội,Chuột,40,10000000,true`;

const SELECT_CLASS =
  'h-8 max-w-[12rem] px-2 rounded-lg border bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500';

const downloadText = (text: string, name: string) => {
  // The BOM makes Excel read the file as UTF-8
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const CsvViewer: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showToast } = useToast();
  const format = (count: number) => count.toLocaleString(i18n.language);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [saved] = useState(() => loadToolState(TOOL));
  const [text, setText] = useState<string>(saved?.inputs.text ?? '');
  const [fileName, setFileName] = useState<string>(saved?.options?.fileName ?? '');
  const [delimiter, setDelimiter] = useState<string>(saved?.options?.delimiter ?? 'auto');
  const [hasHeader, setHasHeader] = useState<boolean | undefined>(saved?.options?.hasHeader);
  const [isSourceOpen, setIsSourceOpen] = useState(!text);
  const [isDragging, setIsDragging] = useState(false);
  const [query, setQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [wantsFullScreen, setWantsFullScreen] = useState(false);

  useToolState(TOOL, {
    inputs: { text: text.length <= MAX_SAVED_LENGTH ? text : '' },
    outputs: {},
    options: { fileName, delimiter, hasHeader },
  });

  // Parsing and searching large data is slow, so let typing go first
  const deferredText = useDeferredValue(text);
  const deferredQuery = useDeferredValue(query.trim());
  const isStale = deferredText !== text || deferredQuery !== query.trim();

  const table = useMemo(
    () => parseCsv(deferredText, { delimiter: delimiter === 'auto' ? undefined : delimiter, hasHeader }),
    [deferredText, delimiter, hasHeader]
  );

  // Positions of columns mean something else once the columns change
  const structure = table ? JSON.stringify(table.columns.map(column => column.name)) : '';
  useEffect(() => {
    setSort(null);
    setSearchColumn(null);
  }, [structure]);
  const width = table?.columns.length ?? 0;
  const activeSort = sort && sort.column < width ? sort : null;
  const activeColumn = searchColumn !== null && searchColumn < width ? searchColumn : null;

  const isSearching = deferredQuery !== '';
  const searchKeys = useMemo(
    () => (table && isSearching ? table.rows.map(row => searchKey(activeColumn === null ? row.join('\n') : row[activeColumn])) : null),
    [table, isSearching, activeColumn]
  );
  const rows = useMemo(() => {
    if (!table) return [];
    const key = searchKey(deferredQuery);
    const found = searchKeys ? table.rows.filter((_, i) => searchKeys[i].includes(key)) : table.rows;
    return activeSort ? sortRows(found, table.columns, activeSort) : found;
  }, [table, searchKeys, deferredQuery, activeSort?.column, activeSort?.descending]);

  useEffect(() => setOpenRow(null), [rows]);
  const isFullScreen = wantsFullScreen && !!table;
  // Esc closes the opened row first, then the full screen view
  useEffect(() => {
    if (openRow === null && !isFullScreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (openRow !== null) setOpenRow(null);
      else setWantsFullScreen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [openRow, isFullScreen]);
  useEffect(() => {
    if (!isFullScreen) return;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [isFullScreen]);

  const load = (nextText: string, nextName: string) => {
    setText(nextText);
    setFileName(nextName);
    setDelimiter('auto');
    setHasHeader(undefined);
    setQuery('');
    setSort(null);
    setIsSourceOpen(!nextText);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      showToast(t('tools.csvViewer.fileTooLarge'), 'error');
      return;
    }
    try {
      load(decodeCsv(await file.arrayBuffer()), file.name);
      showToast(t('tools.csvViewer.loadedFile', { filename: file.name }));
    } catch {
      showToast(t('tools.csvViewer.notText'), 'error');
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const file = e.clipboardData.files[0];
    if (file && !e.clipboardData.getData('text')) {
      e.preventDefault();
      readFile(file);
    }
  };

  const toggleSort = (column: number) =>
    setSort(current =>
      current?.column !== column ? { column, descending: false } : current.descending ? null : { column, descending: true }
    );

  const handleDownload = () => {
    if (!table) return;
    const base = fileName.replace(/\.[^.]+$/, '') || 'data';
    downloadText(toCsv(table.columns, rows, table.delimiter), `${base}_export.csv`);
    showToast(t('common.fileSaved'));
  };

  const handleCopyJson = async () => {
    if (!table) return;
    await copyText(toJson(table.columns, rows));
    showToast(t('tools.csvViewer.copiedJson', { count: rows.length }));
  };

  const delimiterName = (value: string) => t(`tools.csvViewer.delimiters.${{ ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' }[value] ?? 'other'}`);
  const warnings = [
    table?.unclosedQuote && t('tools.csvViewer.unclosedQuote'),
    table?.unevenRows && t('tools.csvViewer.unevenRows', { count: table.unevenRows }),
  ].filter(Boolean);
  const fullScreenLabel = t(isFullScreen ? 'tools.csvViewer.exitFullScreen' : 'tools.csvViewer.fullScreen');
  const isEditable = text.length <= MAX_EDITABLE_LENGTH;

  return (
    <div
      className="container mx-auto px-4 py-6 max-w-7xl flex flex-col gap-4"
      onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false); }}
      onDrop={e => { e.preventDefault(); setIsDragging(false); readFile(e.dataTransfer.files[0]); }}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Table2 className="text-indigo-600" />
          CSV Viewer
        </h1>
        <p className="text-sm text-slate-500">{t('tools.csvViewer.pageDescription')}</p>
      </div>

      {/* Source */}
      <Card className={`overflow-hidden ${isDragging ? 'ring-2 ring-indigo-500' : ''}`}>
        <div className="flex flex-wrap items-center gap-2 p-2">
          <input ref={fileInputRef} type="file" className="hidden" accept=".csv,.tsv,.tab,.txt,text/csv,text/tab-separated-values,text/plain"
            onChange={e => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
          <Button size="sm" className="gap-2" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} /> {t('tools.csvViewer.openFile')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => load(SAMPLE, 'sample.csv')}>{t('tools.csvViewer.sample')}</Button>
          {fileName && <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[12rem]" title={fileName}>{fileName}</span>}
          <div className="ml-auto flex gap-1">
            {text && (
              <Button size="sm" variant="ghost" title={t('common.clear')} aria-label={t('common.clear')} onClick={() => load('', '')}>
                <Trash2 size={16} className="text-red-500" />
              </Button>
            )}
            <Button size="sm" variant="ghost" className="gap-1" aria-expanded={isSourceOpen} onClick={() => setIsSourceOpen(open => !open)}>
              {t('tools.csvViewer.source')} {isSourceOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </Button>
          </div>
        </div>
        {isSourceOpen && (
          isEditable ? (
            <textarea
              value={text}
              onChange={e => { setText(e.target.value); if (!e.target.value) setFileName(''); }}
              onPaste={handlePaste}
              spellCheck={false}
              wrap="off"
              aria-label={t('tools.csvViewer.source')}
              placeholder={t('tools.csvViewer.placeholder')}
              className="block w-full h-44 p-4 resize-y bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 font-mono text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none scrollbar-thin"
            />
          ) : (
            <p className="p-4 border-t border-slate-200 dark:border-slate-700 text-sm text-slate-500">{t('tools.csvViewer.tooLargeToEdit')}</p>
          )
        )}
      </Card>

      {warnings.length > 0 && (
        <div className="p-3 rounded-lg border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-900/20 text-sm text-orange-700 dark:text-orange-300 flex items-start gap-2">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>{warnings.map((warning, i) => <p key={i}>{warning}</p>)}</div>
        </div>
      )}

      {/* Data */}
      {table ? (
        <Card className={`overflow-hidden flex flex-col dark:!bg-slate-900 ${isFullScreen ? 'fixed inset-0 z-50 !rounded-none !border-0' : ''}`}>
          <div className="flex flex-wrap items-center gap-2 p-2 border-b border-slate-200 dark:border-slate-700">
            <div className="relative flex-1 min-w-[10rem] max-w-xs">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('tools.csvViewer.search')} aria-label={t('tools.csvViewer.search')} className="!h-8 !pl-8 !pr-8" />
              {query && (
                <button onClick={() => setQuery('')} aria-label={t('common.clear')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                  <X size={14} />
                </button>
              )}
            </div>
            <select value={activeColumn ?? ''} onChange={e => setSearchColumn(e.target.value === '' ? null : +e.target.value)} aria-label={t('tools.csvViewer.searchIn')} className={SELECT_CLASS}>
              <option value="">{t('tools.csvViewer.allColumns')}</option>
              {table.columns.map((column, i) => <option key={i} value={i}>{column.name}</option>)}
            </select>
            <div className="flex gap-2 sm:ml-auto">
              <Button size="sm" variant="secondary" className="gap-2" onClick={handleCopyJson}><Braces size={14} /> {t('tools.csvViewer.copyJson')}</Button>
              <Button size="sm" variant="secondary" className="gap-2" onClick={handleDownload}><Download size={14} /> CSV</Button>
              <Button
                size="sm" variant="secondary" className="!px-2" aria-pressed={isFullScreen}
                title={fullScreenLabel} aria-label={fullScreenLabel}
                onClick={() => setWantsFullScreen(!isFullScreen)}
              >
                {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 border-b border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-medium flex items-center gap-1" aria-live="polite">
              {rows.length < table.rows.length
                ? t('tools.csvViewer.filteredSize', { shown: format(rows.length), rows: format(table.rows.length), columns: width })
                : t('tools.csvViewer.size', { rows: format(table.rows.length), columns: width })}
              {isStale && <Loader2 size={12} className="animate-spin" />}
            </span>
            <label className="flex items-center gap-2">
              {t('tools.csvViewer.delimiter')}
              <select value={delimiter} onChange={e => setDelimiter(e.target.value)} className={`${SELECT_CLASS} !h-7 !text-xs`}>
                <option value="auto">{t('tools.csvViewer.autoDelimiter', { name: delimiterName(table.delimiter) })}</option>
                {DELIMITERS.map(value => <option key={value} value={value}>{delimiterName(value)}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={table.hasHeader} onChange={e => setHasHeader(e.target.checked)} /> {t('tools.csvViewer.hasHeader')}
            </label>
          </div>

          <div className={isFullScreen ? 'flex-1 min-h-0' : 'h-[65vh] min-h-[340px]'}>
            {rows.length === 0 ? (
              <p className="h-full flex items-center justify-center text-sm text-slate-400">{t(isSearching ? 'tools.csvViewer.noMatches' : 'tools.csvViewer.noRows')}</p>
            ) : (
              <CsvGrid columns={table.columns} rows={rows} sort={activeSort} onSort={toggleSort} onOpenRow={setOpenRow} />
            )}
          </div>
        </Card>
      ) : (
        <button
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 py-16 px-4 flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400 transition-colors"
        >
          <Table2 size={40} className="opacity-40" />
          <span className="text-sm">{t('tools.csvViewer.emptyState')}</span>
        </button>
      )}

      <Modal isOpen={openRow !== null && !!rows[openRow]} onClose={() => setOpenRow(null)} title={t('tools.csvViewer.row', { number: (openRow ?? 0) + 1 })}>
        <dl className="max-h-[65vh] overflow-y-auto scrollbar-thin space-y-3">
          {openRow !== null && table?.columns.map((column, i) => (
            <div key={i}>
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 break-words">{column.name}</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words">{rows[openRow]?.[i] || '—'}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </div>
  );
};

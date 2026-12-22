
import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Code2, AlignLeft, Minimize2, Trash2, AlertTriangle, 
  ChevronRight, ChevronDown, ChevronUp, Copy, Link2, Search, Table2, Upload, Save
} from 'lucide-react';
import { Button, Card, Badge } from '../components/UI';
import { useToast } from '../context/ToastContext';
import { CodeEditor } from '../components/CodeEditor';
import { useToolState } from '../lib/useToolState';
import { copyText } from '../lib/clipboard';
import { childPath, csvToJson, formatJson, jsonToCsv, parseJsonExact, RawNumber, searchJson } from '../lib/json';
import { searchKey } from '../lib/csv';

type ViewMode = 'code' | 'tree' | 'csv';

interface TreeSearch {
  query: string;
  /** Path of the selected match and of the nodes to open to see it. */
  current: string;
  ancestors: Set<string>;
  onCopyPath: (path: string) => void;
  copyLabel: string;
}

const stripJsonComments = (json: string): string => {
  let result = '';
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < json.length; i += 1) {
    const char = json[i];
    const nextChar = json[i + 1];

    if (inLineComment) {
      if (char === '\n' || char === '\r') {
        inLineComment = false;
        result += char;
      }
      continue;
    }

    if (inBlockComment) {
      if (char === '*' && nextChar === '/') {
        inBlockComment = false;
        i += 1;
      } else if (char === '\n' || char === '\r') {
        result += char;
      }
      continue;
    }

    if (inString) {
      result += char;

      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }

      continue;
    }

    if (char === '"') {
      inString = true;
      result += char;
      continue;
    }

    if (char === '/' && nextChar === '/') {
      inLineComment = true;
      i += 1;
      continue;
    }

    if (char === '/' && nextChar === '*') {
      inBlockComment = true;
      i += 1;
      continue;
    }

    result += char;
  }

  return result;
};

const INDENT = '  ';

// --- Tree View Components ---
/** Marks the part of the text that matches the search. */
const Highlight: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const needle = searchKey(query.trim());
  // Positions only line up if removing accents keeps the length
  const start = needle && searchKey(text).length === text.length ? searchKey(text).indexOf(needle) : -1;
  if (start < 0) return <>{text}</>;
  const end = start + needle.length;
  return <>{text.slice(0, start)}<mark className="bg-yellow-200 dark:bg-yellow-600/60 text-inherit rounded-sm">{text.slice(start, end)}</mark>{text.slice(end)}</>;
};

const JsonValue: React.FC<{ value: any; query: string }> = ({ value, query }) => {
  if (value === null) return <span className="text-red-500"><Highlight text="null" query={query} /></span>;
  const isString = typeof value === 'string';
  const color = isString
    ? 'text-green-600 dark:text-green-400'
    : typeof value === 'boolean'
      ? 'text-purple-600 dark:text-purple-400'
      : 'text-blue-600 dark:text-blue-400';
  const text = value instanceof RawNumber ? value.source : String(value);
  return <span className={`${color} break-all`}>{isString && '"'}<Highlight text={text} query={query} />{isString && '"'}</span>;
};

const JsonNode: React.FC<{ name?: string, value: any, path?: string, search: TreeSearch, isLast?: boolean, depth?: number }> = ({ name, value, path = '$', search, isLast = true, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 2); // Auto expand top 2 levels
  const rowRef = useRef<HTMLDivElement>(null);
  const isCurrent = search.current === path;
  const leadsToMatch = search.ancestors.has(path);

  useEffect(() => {
    if (leadsToMatch) setExpanded(true);
  }, [leadsToMatch]);

  useEffect(() => {
    if (isCurrent) rowRef.current?.scrollIntoView({ block: 'center' });
  }, [isCurrent]);

  const isObject = typeof value === 'object' && value !== null && !(value instanceof RawNumber);
  const isArray = Array.isArray(value);
  const keys = isObject ? Object.keys(value) : [];
  const isEmpty = keys.length === 0;
  const isOpen = isObject && expanded && !isEmpty;
  const brackets = isArray ? ['[', ']'] : ['{', '}'];

  return (
    <div className="font-mono text-sm leading-6">
      <div
        ref={rowRef}
        className={`group flex items-start px-1 rounded ${isCurrent ? 'bg-indigo-100 dark:bg-indigo-900/40' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50'} ${isObject ? 'cursor-pointer select-none' : ''}`}
        style={{ paddingLeft: `${depth * 1.25}rem` }}
        onClick={() => isObject && !isEmpty && setExpanded(!expanded)}
      >
        <span className="w-4 h-6 mr-1 shrink-0 flex items-center text-slate-400">
          {isObject && !isEmpty && (expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        </span>
        <span className="text-slate-700 dark:text-slate-300 min-w-0">
          {name !== undefined && <span className="mr-1">"<Highlight text={name} query={search.query} />":</span>}
          {isObject ? (
            <span className="text-slate-500">
              {brackets[0]}
              {!isOpen && !isEmpty && <span className="text-slate-400 mx-1">...</span>}
              {!isOpen && brackets[1]}
            </span>
          ) : (
            <JsonValue value={value} query={search.query} />
          )}
          {!isLast && !isOpen && <span className="text-slate-500">,</span>}
          {isArray && !isOpen && !isEmpty && <span className="text-slate-400 text-xs ml-2">items: {keys.length}</span>}
        </span>
        <button
          onClick={e => { e.stopPropagation(); search.onCopyPath(path); }}
          className="ml-2 h-6 px-1 shrink-0 text-slate-400 hover:text-indigo-500 sm:opacity-0 group-hover:opacity-100 focus:opacity-100"
          title={`${search.copyLabel}: ${path}`}
          aria-label={`${search.copyLabel}: ${path}`}
        >
          <Link2 size={14} />
        </button>
      </div>

      {isOpen && (
        <>
          {keys.map((key, index) => (
            <JsonNode
              key={key}
              name={isArray ? undefined : key}
              value={value[key]}
              path={childPath(path, key, isArray)}
              search={search}
              isLast={index === keys.length - 1}
              depth={depth + 1}
            />
          ))}
          <div className="px-1" style={{ paddingLeft: `${depth * 1.25}rem` }}>
            <span className="text-slate-500 ml-5">{brackets[1]}</span>
            {!isLast && <span className="text-slate-500">,</span>}
          </div>
        </>
      )}
    </div>
  );
};

export const JsonFormatter: React.FC = () => {
  const [input, setInput] = useState('');
  const [parsedData, setParsedData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('code');
  const [fileName, setFileName] = useState('data.json');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { t } = useTranslation();

  // Load saved state on mount
  const { loadState } = useToolState('json-formatter', {
    inputs: { json: input, viewMode },
    outputs: {},
  });

  useEffect(() => {
    const saved = loadState();
    if (saved) {
      setInput(saved.inputs.json || '');
      setViewMode(saved.inputs.viewMode || 'code');
    }
  }, []);

  // Auto-save state
  useToolState('json-formatter', {
    inputs: { json: input, viewMode },
    outputs: {},
  });

  useEffect(() => {
    if (!input.trim()) {
      setParsedData(null);
      setError(null);
      return;
    }

    try {
      const parsed = parseJsonExact(stripJsonComments(input));
      setParsedData(parsed);
      setError(null);
    } catch (err: any) {
      setParsedData(null);
      // Clean up error message to be more readable
      setError(err.message);
    }
  }, [input]);

  const formattedJson = useMemo(() => {
    try {
      return formatJson(stripJsonComments(input), INDENT);
    } catch {
      return '';
    }
  }, [input]);
  const isValid = formattedJson !== '';

  // --- CSV ---
  const csv = useMemo(() => (viewMode === 'csv' && parsedData ? jsonToCsv(parsedData) : null), [viewMode, parsedData]);

  const convertCsv = (text: string): boolean => {
    const json = csvToJson(text);
    if (json) setInput(json);
    showToast(t(json ? 'tools.jsonFormatter.csvConverted' : 'tools.jsonFormatter.csvInvalid'), json ? 'success' : 'error');
    return !!json;
  };

  // --- Tree search ---
  const [query, setQuery] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const deferredQuery = useDeferredValue(query);
  const matches = useMemo(
    () => (viewMode === 'tree' && parsedData !== null ? searchJson(parsedData, deferredQuery) : []),
    [viewMode, parsedData, deferredQuery]
  );
  useEffect(() => setMatchIndex(0), [matches]);

  const match = matches[matchIndex];
  const search = useMemo<TreeSearch>(() => ({
    query: deferredQuery,
    current: match?.path ?? '',
    ancestors: new Set(match?.ancestors),
    onCopyPath: path => {
      copyText(path);
      showToast(t('tools.jsonFormatter.pathCopied', { path }));
    },
    copyLabel: t('tools.jsonFormatter.copyPath'),
  }), [deferredQuery, match, showToast, t]);
  const moveMatch = (step: number) =>
    matches.length && setMatchIndex((matchIndex + step + matches.length) % matches.length);

  const handleFormat = () => {
    if (isValid) {
      setInput(formatJson(stripJsonComments(input), INDENT));
      showToast(t('tools.jsonFormatter.jsonBeautified'));
    }
  };

  const handleMinify = () => {
    if (isValid) {
      setInput(formatJson(stripJsonComments(input)));
      showToast(t('tools.jsonFormatter.jsonMinified'));
    }
  };

  const handleClear = () => {
    setInput('');
    setParsedData(null);
    setError(null);
  };

  const handleCopy = () => {
    if (viewMode === 'csv') {
      if (!csv) return;
      copyText(csv);
      showToast(t('tools.jsonFormatter.csvCopied'));
    } else if (input) {
      copyText(input);
      showToast(t('tools.jsonFormatter.jsonCopied'));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (/\.(csv|tsv)$/i.test(file.name)) {
        if (convertCsv(text)) setFileName(file.name.replace(/\.\w+$/, '.json'));
        return;
      }
      setInput(text);
      setFileName(file.name);
      showToast(t('tools.jsonFormatter.loadedFile', { filename: file.name }));
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset so same file can be selected again
  };

  const handleDownload = () => {
    if (!input) return;
    try {
      // Use parsed data to stringify if valid, otherwise use raw input
      const content = csv ? `\uFEFF${csv}` : isValid ? formattedJson : input; // The mark tells Excel it is UTF-8
      const blob = new Blob([content], { type: csv ? 'text/csv' : 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = csv ? fileName.replace(/(\.\w+)?$/, '.csv') : fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(t('tools.jsonFormatter.fileSaved'));
    } catch (error) {
      showToast(t('common.failedToSaveFile'), 'error');
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl lg:h-[calc(100vh-4rem)] h-auto flex flex-col">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Code2 className="text-indigo-600" />
            JSON Formatter
          </h1>
          <p className="text-sm text-slate-500">{t('tools.jsonFormatter.pageDescription')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
           <Button variant="secondary" size="sm" onClick={() => convertCsv(input)} disabled={!input || !error} className="gap-2">
             <Table2 size={16} /> {t('tools.jsonFormatter.csvToJson')}
           </Button>
           <Button variant="secondary" size="sm" onClick={handleFormat} disabled={!!error || !input} className="gap-2">
             <AlignLeft size={16} /> {t('tools.jsonFormatter.beautify')}
           </Button>
           <Button variant="secondary" size="sm" onClick={handleMinify} disabled={!!error || !input} className="gap-2">
             <Minimize2 size={16} /> {t('tools.jsonFormatter.minify')}
           </Button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:flex-1 lg:min-h-0">
        {/* Input Pane */}
        <div className="lg:flex-1 flex flex-col lg:min-h-0 min-w-0">
          <Card className="h-[400px] lg:h-auto lg:flex-1 flex flex-col p-0 overflow-hidden border-2 border-transparent focus-within:border-indigo-500/50 transition-colors">
            <div className="bg-slate-50 dark:bg-slate-800/50 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase">{t('tools.jsonFormatter.inputLabel')}</span>
                {error ? (
                   <Badge color="red">{t('tools.jsonFormatter.invalidJson')}</Badge>
                ) : input ? (
                   <Badge color="green">{t('tools.jsonFormatter.validJson')}</Badge>
                ) : null}
              </div>
              <div className="flex gap-2">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept=".json,.txt,.csv,.tsv"
                  onChange={handleFileUpload} 
                />
                <button onClick={() => fileInputRef.current?.click()} className="text-slate-400 hover:text-indigo-500" title="Import JSON File">
                  <Upload size={16} />
                </button>
                <button onClick={handleDownload} className="text-slate-400 hover:text-indigo-500" title="Export JSON File">
                  <Save size={16} />
                </button>
                <div className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1"></div>
                <button onClick={handleClear} className="text-slate-400 hover:text-red-500" title="Clear">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            
            <CodeEditor 
              value={input} 
              onChange={setInput} 
              placeholder={t('tools.jsonFormatter.placeholder')} 
            />
          </Card>
          {error && (
            <div className="mt-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span className="font-mono text-xs">{error}</span>
            </div>
          )}
        </div>

        {/* Output Pane */}
        <div className="lg:flex-1 flex flex-col lg:min-h-0 min-w-0">
          <Card className="h-[400px] lg:h-auto lg:flex-1 flex flex-col p-0 overflow-hidden bg-slate-50 dark:bg-black/20">
             <div className="bg-white dark:bg-slate-800 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
               <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase">{t('tools.jsonFormatter.outputLabel')}</span>
               </div>
               <div className="flex items-center gap-2">
                 {input && !error && (
                    <button 
                      onClick={handleCopy}
                      className="p-1 text-slate-400 hover:text-indigo-500 transition-colors mr-2"
                      title="Copy JSON"
                    >
                      <Copy size={14} />
                    </button>
                 )}
                 <div className="flex bg-slate-100 dark:bg-slate-700 rounded-lg p-0.5">
                    <button 
                      onClick={() => setViewMode('code')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === 'code' ? 'bg-white dark:bg-slate-600 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      {t('tools.jsonFormatter.code')}
                    </button>
                    <button 
                      onClick={() => setViewMode('tree')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === 'tree' ? 'bg-white dark:bg-slate-600 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      {t('tools.jsonFormatter.tree')}
                    </button>
                    <button 
                      onClick={() => setViewMode('csv')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === 'csv' ? 'bg-white dark:bg-slate-600 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      CSV
                    </button>
                 </div>
               </div>
             </div>
             
             {viewMode === 'tree' && input && !error && (
               <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 dark:border-slate-800">
                 <Search size={14} className="text-slate-400 shrink-0" />
                 <input
                   value={query}
                   onChange={e => setQuery(e.target.value)}
                   onKeyDown={e => {
                     if (e.key === 'Enter') moveMatch(e.shiftKey ? -1 : 1);
                     if (e.key === 'Escape') setQuery('');
                   }}
                   placeholder={t('tools.jsonFormatter.search')}
                   aria-label={t('tools.jsonFormatter.search')}
                   className="flex-1 min-w-0 px-2 py-1 text-sm bg-transparent text-slate-900 dark:text-white outline-none"
                 />
                 {query.trim() && (
                   <span className="text-xs text-slate-500 whitespace-nowrap" aria-live="polite">
                     {matches.length ? `${matchIndex + 1}/${matches.length}${matches.length === 1000 ? '+' : ''}` : t('tools.jsonFormatter.noMatches')}
                   </span>
                 )}
                 <button onClick={() => moveMatch(-1)} disabled={!matches.length} className="p-1 text-slate-400 hover:text-indigo-500 disabled:opacity-40" title={t('tools.jsonFormatter.previousMatch')} aria-label={t('tools.jsonFormatter.previousMatch')}><ChevronUp size={16} /></button>
                 <button onClick={() => moveMatch(1)} disabled={!matches.length} className="p-1 text-slate-400 hover:text-indigo-500 disabled:opacity-40" title={t('tools.jsonFormatter.nextMatch')} aria-label={t('tools.jsonFormatter.nextMatch')}><ChevronDown size={16} /></button>
               </div>
             )}

             <div className="flex-1 overflow-auto p-4">
                {!input ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400">
                    <Code2 size={48} className="mb-4 opacity-20" />
                    <p>{t('tools.jsonFormatter.waitingForInput')}</p>
                  </div>
                ) : error ? (
                   <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-60">
                      <p>{t('tools.jsonFormatter.fixErrorsToPreview')}</p>
                   </div>
                ) : viewMode === 'code' ? (
                  <pre className="font-mono text-sm text-slate-800 dark:text-slate-300 whitespace-pre-wrap">
                    {formattedJson}
                  </pre>
                ) : viewMode === 'csv' ? (
                  csv ? (
                    <pre className="font-mono text-sm text-slate-800 dark:text-slate-300">{csv}</pre>
                  ) : (
                    <p className="h-full flex items-center justify-center text-center text-slate-400">{t('tools.jsonFormatter.csvUnavailable')}</p>
                  )
                ) : (
                  <div className="select-text">
                    <JsonNode value={parsedData} search={search} />
                  </div>
                )}
             </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

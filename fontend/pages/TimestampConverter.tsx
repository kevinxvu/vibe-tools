
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Copy } from 'lucide-react';
import { Input, Card } from '../components/UI';
import { useToast } from '../context/ToastContext';
import { useToolState } from '../lib/useToolState';
import { copyText } from '../lib/clipboard';
import { detectUnit, parseDate, parseTimestamp, toIso, toLocal, toUnits, type TimeUnit } from '../lib/timestamp';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const TimestampConverter: React.FC = () => {
  const [now, setNow] = useState(Date.now());
  const [inputTs, setInputTs] = useState('');
  const [unit, setUnit] = useState<TimeUnit | 'auto'>('auto');
  const [inputDate, setInputDate] = useState('');
  const { showToast } = useToast();
  const { t } = useTranslation();

  // Load saved state on mount
  const { loadState } = useToolState('timestamp-converter', {
    inputs: { inputTs, unit, inputDate },
    outputs: {},
  });

  useEffect(() => {
    const saved = loadState();
    if (saved) {
      setInputTs(saved.inputs.inputTs || '');
      setUnit(saved.inputs.unit || 'auto');
      setInputDate(saved.inputs.inputDate || '');
    }
  }, []);

  const usedUnit = unit === 'auto' ? detectUnit(inputTs) : unit;
  const fromTimestamp = inputTs.trim() ? parseTimestamp(inputTs, usedUnit) : undefined;
  const fromDate = inputDate.trim() ? parseDate(inputDate) : undefined;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const copyToClipboard = (text: string) => {
    copyText(text);
    showToast(t('tools.timestampConverter.copiedToClipboard'));
  };

  const unitLabels: Record<TimeUnit, string> = {
    s: t('tools.timestampConverter.seconds'),
    ms: t('tools.timestampConverter.milliseconds'),
    us: t('tools.timestampConverter.microseconds'),
    ns: t('tools.timestampConverter.nanoseconds'),
  };

  /** ns: undefined while the input is empty, null if it is invalid */
  const renderResults = (ns: bigint | null | undefined, rows: (ns: bigint) => [string, string][]) => (
    <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 min-h-[60px] space-y-3">
      {ns == null ? (
        <span className={`text-sm ${ns === null ? 'text-red-500' : 'text-slate-400'}`}>
          {t(ns === null ? 'tools.timestampConverter.invalid' : 'tools.timestampConverter.resultHint')}
        </span>
      ) : (
        rows(ns).map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs text-slate-500">{label}</div>
              <div className="font-mono text-sm text-slate-700 dark:text-slate-300 break-all">{value}</div>
            </div>
            <button onClick={() => copyToClipboard(value)} className="text-slate-400 hover:text-indigo-500 p-1" title={t('common.copy')} aria-label={`${t('common.copy')}: ${label}`}>
              <Copy size={16} />
            </button>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Clock className="text-indigo-600" />
          Timestamp Converter
        </h1>
        <p className="text-sm text-slate-500">{t('tools.timestampConverter.pageDescription')}</p>
      </div>

      {/* Current Time Banner */}
      <Card className="mb-8 p-6 flex flex-col md:flex-row items-center justify-between border-t-4 border-t-indigo-500">
         <div>
           <span className="text-slate-500 dark:text-slate-400 text-sm font-medium uppercase tracking-wider">{t('tools.timestampConverter.currentUnixTime')}</span>
           <div className="flex items-center gap-3 mt-1">
             <div className="text-4xl font-mono font-bold text-slate-900 dark:text-white">{Math.floor(now / 1000)}</div>
             <button 
               onClick={() => copyToClipboard(Math.floor(now / 1000).toString())}
               className="text-slate-400 hover:text-indigo-500 dark:text-slate-500 dark:hover:text-indigo-400 transition-colors p-1"
               title="Copy Seconds"
             >
               <Copy size={20} />
             </button>
           </div>
         </div>
         <div className="flex flex-col items-end mt-4 md:mt-0 gap-1">
           <div className="flex items-center gap-2">
             <div className="font-mono text-slate-600 dark:text-slate-300">{now} <span className="text-xs text-slate-400">ms</span></div>
             <button 
               onClick={() => copyToClipboard(now.toString())}
               className="text-slate-400 hover:text-indigo-500 dark:text-slate-600 dark:hover:text-indigo-400 transition-colors p-1"
               title="Copy Milliseconds"
             >
               <Copy size={14} />
             </button>
           </div>
           <div className="flex items-center gap-2">
             <div className="font-mono text-slate-600 dark:text-slate-300">{now}000000 <span className="text-xs text-slate-400">ns</span></div>
             <button 
               onClick={() => copyToClipboard(`${now}000000`)}
               className="text-slate-400 hover:text-indigo-500 dark:text-slate-600 dark:hover:text-indigo-400 transition-colors p-1"
               title="Copy Nanoseconds"
             >
               <Copy size={14} />
             </button>
           </div>
           <div className="flex items-center gap-2 mt-1">
             <div className="font-medium text-lg text-indigo-600 dark:text-indigo-400">{new Date(now).toISOString()}</div>
             <button 
               onClick={() => copyToClipboard(new Date(now).toISOString())}
               className="text-indigo-400 hover:text-indigo-600 dark:text-indigo-400/70 dark:hover:text-indigo-300 transition-colors p-1"
               title="Copy ISO Date"
             >
               <Copy size={16} />
             </button>
           </div>
         </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* TS -> Date */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">{t('tools.timestampConverter.timestampToDate')}</h2>
          <div className="flex gap-2 mb-4">
             <Input 
                placeholder="1696500000" 
                value={inputTs} 
                onChange={e => setInputTs(e.target.value)} 
                inputMode="decimal"
             />
             <select 
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                value={unit}
                aria-label={t('tools.timestampConverter.unit')}
                onChange={e => setUnit(e.target.value as TimeUnit | 'auto')}
             >
               <option value="auto">{t('tools.timestampConverter.auto')}</option>
               {(Object.keys(unitLabels) as TimeUnit[]).map(key => <option key={key} value={key}>{unitLabels[key]}</option>)}
             </select>
          </div>
          {unit === 'auto' && fromTimestamp != null && (
            <p className="text-xs text-slate-500 -mt-2 mb-4">{t('tools.timestampConverter.detected', { unit: unitLabels[usedUnit] })}</p>
          )}
          {renderResults(fromTimestamp, ns => [
            ['UTC', toIso(ns)],
            [t('tools.timestampConverter.localTime', { zone: timeZone }), toLocal(ns)],
          ])}
        </Card>

        {/* Date -> TS */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">{t('tools.timestampConverter.dateToTimestamp')}</h2>
          <div className="mb-4">
            <Input 
              placeholder="YYYY-MM-DDTHH:mm:ss.sssZ" 
              value={inputDate} 
              onChange={e => setInputDate(e.target.value)} 
            />
            <p className="text-xs text-slate-400 mt-1">{t('tools.timestampConverter.isoFormat')}</p>
          </div>
          {renderResults(fromDate, ns => {
            const units = toUnits(ns);
            return [
              [unitLabels.s, units.s],
              [unitLabels.ms, units.ms],
              [unitLabels.ns, units.ns],
              ['UTC', toIso(ns)],
              [t('tools.timestampConverter.localTime', { zone: timeZone }), toLocal(ns)],
            ];
          })}
        </Card>
      </div>
    </div>
  );
};


import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Hash, Copy, File as FileIcon, Upload } from 'lucide-react';
import { Button, Card, Input } from '../components/UI';
import { useToast } from '../context/ToastContext';
import { CodeEditor } from '../components/CodeEditor';
import CryptoJS from 'crypto-js';
import { useToolState } from '../lib/useToolState';
import { copyText } from '../lib/clipboard';
import { hashFile, hashText } from '../lib/hash';

export const StringHash: React.FC = () => {
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileHashes, setFileHashes] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [useHmac, setUseHmac] = useState(false);
  const [hmacKey, setHmacKey] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { t } = useTranslation();

  // Load saved state on mount. The HMAC key is a secret, so it is never persisted.
  const { loadState } = useToolState('string-hash', {
    inputs: { text: input },
    outputs: {},
  });

  useEffect(() => {
    const saved = loadState();
    if (saved) setInput(saved.inputs.text || '');
  }, []);

  const key = useHmac ? hmacKey : '';
  const needsKey = useHmac && !hmacKey;

  const textHashes = useMemo<Record<string, string>>(() => {
    if (!input || file) return {};
    const data = CryptoJS.enc.Utf8.parse(input);
    return {
      'Hex (Encode)': CryptoJS.enc.Hex.stringify(data),
      'Base64 (Encode)': CryptoJS.enc.Base64.stringify(data),
      ...(needsKey ? {} : hashText(input, key)),
    };
  }, [input, file, key, needsKey]);

  useEffect(() => {
    setFileHashes({});
    setProgress(null);
    if (!file || needsKey) return;
    const controller = new AbortController();
    // Wait for the key to be typed before reading the file again
    const timer = setTimeout(async () => {
      setProgress(0);
      try {
        setFileHashes(await hashFile(file, key, setProgress, controller.signal));
      } catch (e: any) {
        if (controller.signal.aborted) return;
        showToast(e.message, 'error');
      }
      setProgress(null);
    }, key ? 400 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [file, key, needsKey, showToast]);

  const hashes = file ? fileHashes : textHashes;
  const digestPrefix = useHmac ? 'HMAC-' : '';

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  };

  const copyToClipboard = (text: string, label: string) => {
    if (!text) return;
    copyText(text);
    showToast(t('common.copiedToClipboard'));
  };

  const HashRow = ({ label, value }: { label: string, value: string }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg group hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
      <div className="min-w-[140px] mb-2 sm:mb-0">
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">{label}</span>
      </div>
      <div className="flex-1 font-mono text-sm text-slate-700 dark:text-slate-300 break-all mr-4">
        {value || <span className="text-slate-400 italic">{progress !== null ? `${Math.round(progress * 100)}%` : t(needsKey && !label.includes('Encode') ? 'tools.stringHash.enterKey' : 'tools.stringHash.waiting')}</span>}
      </div>
      <button 
        onClick={() => copyToClipboard(value, label)}
        className="text-slate-400 hover:text-indigo-500 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 self-end sm:self-center"
        title="Copy"
        disabled={!value}
      >
        <Copy size={16} />
      </button>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl lg:h-[calc(100vh-4rem)] h-auto flex flex-col">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Hash className="text-indigo-600" />
          String Hash & Crypto
        </h1>
        <p className="text-sm text-slate-500">
          {t('tools.stringHash.pageDescription')}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:flex-1 lg:min-h-0">
        
        {/* Input Column */}
        <div className="lg:w-1/3 flex flex-col gap-6">
           <Card className="min-h-[240px] h-[380px] lg:h-full flex flex-col p-0 overflow-hidden border-2 border-transparent focus-within:border-indigo-500/50 transition-colors">
             <div className="bg-slate-50 dark:bg-slate-800/50 px-3 sm:px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
               <span className="text-xs font-semibold text-slate-500 uppercase">{t('tools.stringHash.inputText')}</span>
               <div className="flex">
                 <input
                   type="file"
                   ref={fileInputRef}
                   className="hidden"
                   onChange={e => {
                     if (e.target.files?.[0]) setFile(e.target.files[0]);
                     e.target.value = '';
                   }}
                 />
                 <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()} className="text-xs h-6 gap-1">
                   <Upload size={14} /> {t('tools.stringHash.chooseFile')}
                 </Button>
                 <Button variant="ghost" size="sm" onClick={() => { setInput(''); setFile(null); }} className="text-xs h-6">
                   {t('common.clear')}
                 </Button>
               </div>
             </div>
             <div className="flex-1 min-h-0 flex flex-col" onDragOver={e => e.preventDefault()} onDrop={handleDrop}>
               {file ? (
                 <div className="flex-1 flex flex-col items-center justify-center gap-2 p-4 text-center">
                   <FileIcon size={40} className="text-indigo-500" />
                   <p className="text-sm font-medium text-slate-700 dark:text-slate-200 break-all">{file.name}</p>
                   <p className="text-xs text-slate-500">{file.size.toLocaleString()} bytes</p>
                   <Button variant="secondary" size="sm" onClick={() => setFile(null)}>{t('tools.stringHash.backToText')}</Button>
                 </div>
               ) : (
                 <CodeEditor value={input} onChange={setInput} placeholder={t('tools.stringHash.placeholder')} />
               )}
             </div>
             <div className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2">
               <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                 <input type="checkbox" checked={useHmac} onChange={e => setUseHmac(e.target.checked)} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                 {t('tools.stringHash.useHmac')}
               </label>
               {useHmac && (
                 <Input value={hmacKey} onChange={e => setHmacKey(e.target.value)} placeholder={t('tools.stringHash.hmacKey')} className="font-mono text-sm" autoComplete="off" />
               )}
             </div>
           </Card>
        </div>

        {/* Output Column */}
        <div className="lg:w-2/3 flex flex-col lg:min-h-0 min-w-0">
          <Card className="h-full flex flex-col p-0 overflow-hidden bg-slate-50 dark:bg-slate-950/30">
            <div className="bg-white dark:bg-slate-800 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
               <span className="text-xs font-semibold text-slate-500 uppercase">{t('tools.stringHash.computedHashes')}</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
               {!file && (
               <div className="space-y-3">
                  <h3 className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-2">Encoding</h3>
                  <HashRow label="Hex (Encode)" value={hashes['Hex (Encode)']} />
                  <HashRow label="Base64 (Encode)" value={hashes['Base64 (Encode)']} />
               </div>
               )}

               <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/50">
                  <h3 className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-2">Message Digest</h3>
                  <HashRow label={digestPrefix + 'MD5'} value={hashes['MD5']} />
                  <HashRow label={digestPrefix + 'RIPEMD-160'} value={hashes['RIPEMD-160']} />
               </div>

               <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/50">
                  <h3 className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-2">Secure Hash Algorithms (SHA)</h3>
                  <HashRow label={digestPrefix + 'SHA-1'} value={hashes['SHA-1']} />
                  <HashRow label={digestPrefix + 'SHA-256'} value={hashes['SHA-256']} />
                  <HashRow label={digestPrefix + 'SHA-512'} value={hashes['SHA-512']} />
                  {!file && <HashRow label={digestPrefix + 'SHA-3 (Keccak)'} value={hashes['SHA-3 (Keccak)']} />}
               </div>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
};

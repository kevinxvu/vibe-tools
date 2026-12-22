
import React, { lazy, Suspense } from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SidebarProvider } from './context/SidebarContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { PageBoundary, PageLoading } from './components/PageBoundary';
import { Dashboard } from './pages/Dashboard';

// Each page is a separate download, fetched when it is first opened
const HttpClient = lazy(() => import('./pages/HttpClient').then(m => ({ default: m.HttpClient })));
const TextReplacer = lazy(() => import('./pages/TextReplacer').then(m => ({ default: m.TextReplacer })));
const JsonFormatter = lazy(() => import('./pages/JsonFormatter').then(m => ({ default: m.JsonFormatter })));
const StringEscaper = lazy(() => import('./pages/StringEscaper').then(m => ({ default: m.StringEscaper })));
const OcrTool = lazy(() => import('./pages/OcrTool').then(m => ({ default: m.OcrTool })));
const UuidGenerator = lazy(() => import('./pages/UuidGenerator').then(m => ({ default: m.UuidGenerator })));
const SnowflakeGenerator = lazy(() => import('./pages/SnowflakeGenerator').then(m => ({ default: m.SnowflakeGenerator })));
const TimestampConverter = lazy(() => import('./pages/TimestampConverter').then(m => ({ default: m.TimestampConverter })));
const PasswordGenerator = lazy(() => import('./pages/PasswordGenerator').then(m => ({ default: m.PasswordGenerator })));
const MultilineConverter = lazy(() => import('./pages/MultilineConverter').then(m => ({ default: m.MultilineConverter })));
const ChatToArticle = lazy(() => import('./pages/ChatToArticle').then(m => ({ default: m.ChatToArticle })));
const TextSummarizer = lazy(() => import('./pages/TextSummarizer').then(m => ({ default: m.TextSummarizer })));
const Base64Converter = lazy(() => import('./pages/Base64Converter').then(m => ({ default: m.Base64Converter })));
const UrlConverter = lazy(() => import('./pages/UrlConverter').then(m => ({ default: m.UrlConverter })));
const JwtTool = lazy(() => import('./pages/JwtTool').then(m => ({ default: m.JwtTool })));
const StringLengthCalculator = lazy(() => import('./pages/StringLengthCalculator').then(m => ({ default: m.StringLengthCalculator })));
const HtmlEncoder = lazy(() => import('./pages/HtmlEncoder').then(m => ({ default: m.HtmlEncoder })));
const StringHash = lazy(() => import('./pages/StringHash').then(m => ({ default: m.StringHash })));
const BcryptTool = lazy(() => import('./pages/BcryptTool').then(m => ({ default: m.BcryptTool })));
const TextCaseConverter = lazy(() => import('./pages/TextCaseConverter').then(m => ({ default: m.TextCaseConverter })));
const EmailGenerator = lazy(() => import('./pages/EmailGenerator').then(m => ({ default: m.EmailGenerator })));
const SmartChatReply = lazy(() => import('./pages/SmartChatReply').then(m => ({ default: m.SmartChatReply })));
const MarkdownViewer = lazy(() => import('./pages/MarkdownViewer').then(m => ({ default: m.MarkdownViewer })));
const HtmlViewer = lazy(() => import('./pages/HtmlViewer').then(m => ({ default: m.HtmlViewer })));
const XmlFormatter = lazy(() => import('./pages/XmlFormatter').then(m => ({ default: m.XmlFormatter })));
const AiTranscriber = lazy(() => import('./pages/AiTranscriber').then(m => ({ default: m.AiTranscriber })));
const AiTranslator = lazy(() => import('./pages/AiTranslator').then(m => ({ default: m.AiTranslator })));
const LogAnalyzer = lazy(() => import('./pages/LogAnalyzer').then(m => ({ default: m.LogAnalyzer })));
const MarkdownParser = lazy(() => import('./pages/MarkdownParser').then(m => ({ default: m.MarkdownParser })));
const MermaidGenerator = lazy(() => import('./pages/MermaidGenerator').then(m => ({ default: m.MermaidGenerator })));
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Donate = lazy(() => import('./pages/Donate').then(m => ({ default: m.Donate })));
const QrTool = lazy(() => import('./pages/QrTool').then(m => ({ default: m.QrTool })));
const CsvViewer = lazy(() => import('./pages/CsvViewer').then(m => ({ default: m.CsvViewer })));

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Router>
            <SidebarProvider>
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 flex flex-col">
              <Navbar />
              <div className="flex flex-1 min-h-[calc(100vh-4rem)]">
                <Sidebar />
                <main className="flex-1 min-w-0 flex flex-col">
                  <PageBoundary>
                  <Suspense fallback={<PageLoading />}>
                  <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/donate" element={<Donate />} />
                  <Route path="/tools/http-client" element={<HttpClient />} />
                  <Route path="/tools/text-replacer" element={<TextReplacer />} />
                  <Route path="/tools/multiline-converter" element={<MultilineConverter />} />
                  <Route path="/tools/json-formatter" element={<JsonFormatter />} />
                  <Route path="/tools/string-escaper" element={<StringEscaper />} />
                  <Route path="/tools/ocr" element={<OcrTool />} />
                  <Route path="/tools/chat-to-article" element={<ChatToArticle />} />
                  <Route path="/tools/text-summarizer" element={<TextSummarizer />} />
                  <Route path="/tools/string-length" element={<StringLengthCalculator />} />
                  <Route path="/tools/uuid-generator" element={<UuidGenerator />} />
                  <Route path="/tools/snowflake-generator" element={<SnowflakeGenerator />} />
                  <Route path="/tools/timestamp-converter" element={<TimestampConverter />} />
                  <Route path="/tools/password-generator" element={<PasswordGenerator />} />
                  <Route path="/tools/base64-converter" element={<Base64Converter />} />
                  <Route path="/tools/url-encoder" element={<UrlConverter />} />
                  <Route path="/tools/html-encoder" element={<HtmlEncoder />} />
                  <Route path="/tools/jwt" element={<JwtTool />} />
                  <Route path="/tools/string-hash" element={<StringHash />} />
                  <Route path="/tools/bcrypt" element={<BcryptTool />} />
                  <Route path="/tools/string-case-converter" element={<TextCaseConverter />} />
                  <Route path="/tools/email-generator" element={<EmailGenerator />} />
                  <Route path="/tools/smart-chat-reply" element={<SmartChatReply />} />
                  <Route path="/tools/markdown-viewer" element={<MarkdownViewer />} />
                  <Route path="/tools/html-viewer" element={<HtmlViewer />} />
                  <Route path="/tools/xml-formatter" element={<XmlFormatter />} />
                  <Route path="/tools/ai-transcriber" element={<AiTranscriber />} />
                  <Route path="/tools/ai-translator" element={<AiTranslator />} />
                  <Route path="/tools/log-analyzer" element={<LogAnalyzer />} />
                  <Route path="/tools/markdown-parser" element={<MarkdownParser />} />
                  <Route path="/tools/mermaid-generator" element={<MermaidGenerator />} />
                  <Route path="/tools/qr-tool" element={<QrTool />} />
                  <Route path="/tools/csv-viewer" element={<CsvViewer />} />
                  {/* Fallback route */}
                  <Route path="*" element={<Dashboard />} />
                </Routes>
                  </Suspense>
                  </PageBoundary>
                </main>
              </div>
            </div>
            </SidebarProvider>
          </Router>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;

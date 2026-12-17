import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  FileDown,
  Upload,
  Sparkles,
  Trash2,
  Copy,
  Check,
  BookOpen,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { parseWorkbook } from '../shared/parser.js';
import { SAMPLE_WHATSAPP_TEXT } from './sampleLesson.js';
import WorkbookPreview from './components/WorkbookPreview.jsx';

export default function App() {
  const [rawText, setRawText] = useState('');
  const [bookTitle, setBookTitle] = useState('ENGLISH WORKBOOK');
  const [edition, setEdition] = useState('Complete Edition');
  const [teacher, setTeacher] = useState('');
  const [level, setLevel] = useState('Intermediate to Advanced');
  const [answerKeyPlacement, setAnswerKeyPlacement] = useState('end');
  const [includeCover, setIncludeCover] = useState(false);
  const [includePageHeader, setIncludePageHeader] = useState(false);
  const [showLessonNumber, setShowLessonNumber] = useState(false);

  function applyPreset(mode) {
    if (mode === 'activity') {
      setIncludeCover(false);
      setIncludePageHeader(false);
      setShowLessonNumber(false);
      if (activeTab === 'cover') setActiveTab('all');
    } else {
      setIncludeCover(true);
      setIncludePageHeader(true);
      setShowLessonNumber(true);
    }
  }

  const [activeTab, setActiveTab] = useState('all');
  const [exportingType, setExportingType] = useState(null); // 'docx' | 'pdf' | null
  const [statusMsg, setStatusMsg] = useState(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef(null);
  const previewRef = useRef(null);

  const options = useMemo(
    () => ({
      bookTitle: bookTitle.trim() || 'ENGLISH WORKBOOK',
      edition: edition.trim() || 'Complete Edition',
      teacher: teacher.trim(),
      level: level.trim() || 'Intermediate to Advanced',
      answerKeyPlacement,
      includeCover,
      includePageHeader,
      showLessonNumber,
    }),
    [
      bookTitle,
      edition,
      teacher,
      level,
      answerKeyPlacement,
      includeCover,
      includePageHeader,
      showLessonNumber,
    ]
  );

  const workbook = useMemo(() => parseWorkbook(rawText, options), [rawText, options]);
  const hasContent = workbook.lessons.length > 0;

  async function handleExport(type) {
    if (!hasContent || exportingType) return;
    setExportingType(type);
    setStatusMsg(null);

    const endpoint = type === 'docx' ? '/api/export-docx' : '/api/export-pdf';
    const ext = type === 'docx' ? 'docx' : 'pdf';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText, options }),
      });

      if (!response.ok) {
        let errMessage = `Erro HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson?.error) errMessage = errJson.error;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeBase = includeCover
        ? `${options.bookTitle} - ${options.edition}`
        : workbook.lessons[0]?.title?.slice(0, 48) || 'atividade';
      const safeName = safeBase
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      a.href = url;
      a.download = `${safeName || 'apostila'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setStatusMsg({
        kind: 'success',
        text: `Arquivo .${ext.toUpperCase()} gerado e baixado com sucesso!`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'error',
        text: err.message || 'Falha ao gerar o arquivo. Tente novamente.',
      });
    } finally {
      setExportingType(null);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawText(String(ev.target?.result || ''));
      setActiveTab('all');
      setStatusMsg(null);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  async function handleCopyFormatted() {
    if (!previewRef.current) return;
    try {
      const html = previewRef.current.innerHTML;
      const plain = previewRef.current.innerText;
      if (navigator.clipboard && window.ClipboardItem) {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMsg({
        kind: 'error',
        text: 'Seu navegador bloqueou a cópia formatada. Use o botão Baixar em Word (.docx).',
      });
    }
  }

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <BookOpen size={20} />
            </div>
            <div>
              <div className="brand-title">Apostila Studio</div>
              <div className="brand-sub">Formatador WhatsApp → Word &amp; PDF</div>
            </div>
          </div>

          {hasContent && (
            <div className="stats-pills">
              <span className="pill pill-navy">
                {workbook.stats.lessons} {workbook.stats.lessons === 1 ? 'lição' : 'lições'}
              </span>
              <span className="pill pill-teal">{workbook.stats.questions} questões</span>
              {workbook.stats.vocabItems > 0 && (
                <span className="pill">{workbook.stats.vocabItems} vocábulos</span>
              )}
              {workbook.stats.tables > 0 && (
                <span className="pill">{workbook.stats.tables} tabelas</span>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="container">
        {/* Step 1: Input WhatsApp Text */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">1. Cole o texto do WhatsApp</h2>
              <p className="panel-subtitle">
                Aceita exportação completa do WhatsApp (<code>chat.txt</code>) ou lições coladas
                diretamente. Remove timestamps, <code>[Forwarded]</code>, mensagens de sistema e
                prompts de IA automaticamente.
              </p>
            </div>
            <div className="panel-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setRawText(SAMPLE_WHATSAPP_TEXT);
                  setActiveTab('all');
                  setStatusMsg(null);
                }}
              >
                <Sparkles size={15} />
                Carregar exemplo
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                Importar .txt
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,text/plain"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              {rawText && (
                <button
                  type="button"
                  className="btn btn-ghost btn-danger"
                  onClick={() => {
                    setRawText('');
                    setActiveTab('all');
                    setStatusMsg(null);
                  }}
                >
                  <Trash2 size={15} />
                  Limpar
                </button>
              )}
            </div>
          </div>

          <textarea
            className="whatsapp-input"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setStatusMsg(null);
            }}
            placeholder={`Cole aqui o texto do WhatsApp...\n\nExemplo:\n[12/14/26, 6:05:29 PM] Teacher: [Forwarded] ### *READING TEXT: NEW YEAR...*\n*Paragraph 1 - A Date We Take For Granted*\nEvery year, on December 31st...`}
            rows={10}
          />

          {/* Mode & Optional Header Controls */}
          <div className="mode-bar">
            <div className="mode-switch">
              <button
                type="button"
                className={`mode-btn ${!includeCover && !includePageHeader && !showLessonNumber ? 'active' : ''}`}
                onClick={() => applyPreset('activity')}
              >
                Atividade / Aula da semana
              </button>
              <button
                type="button"
                className={`mode-btn ${includeCover && includePageHeader && showLessonNumber ? 'active' : ''}`}
                onClick={() => applyPreset('book')}
              >
                Apostila / Book completo
              </button>
            </div>

            <div className="mode-toggles">
              <label className="field-checkbox">
                <input
                  type="checkbox"
                  checked={includeCover}
                  onChange={(e) => {
                    setIncludeCover(e.target.checked);
                    if (!e.target.checked && activeTab === 'cover') setActiveTab('all');
                  }}
                />
                <span>Capa e sumário</span>
              </label>

              <label className="field-checkbox">
                <input
                  type="checkbox"
                  checked={includePageHeader}
                  onChange={(e) => setIncludePageHeader(e.target.checked)}
                />
                <span>Cabeçalho e rodapé</span>
              </label>

              <label className="field-checkbox">
                <input
                  type="checkbox"
                  checked={showLessonNumber}
                  onChange={(e) => setShowLessonNumber(e.target.checked)}
                />
                <span>Numerar (Lesson 01)</span>
              </label>
            </div>

            <label className="field field-inline">
              <span>Gabarito:</span>
              <select
                value={answerKeyPlacement}
                onChange={(e) => setAnswerKeyPlacement(e.target.value)}
              >
                <option value="end">Separado no final</option>
                <option value="inline">Logo após a atividade</option>
              </select>
            </label>
          </div>

          {/* Book Metadata Fields (only shown when Cover or Page Header is enabled) */}
          {(includeCover || includePageHeader) && (
            <div className="settings-grid">
              <label className="field">
                <span>Título da Apostila</span>
                <input
                  type="text"
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="Ex: English Workbook"
                />
              </label>
              <label className="field">
                <span>Edição / Subtítulo</span>
                <input
                  type="text"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                  placeholder="Ex: Complete Edition"
                />
              </label>
              <label className="field">
                <span>Professor</span>
                <input
                  type="text"
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  placeholder="Opcional (nome do professor)"
                />
              </label>
              <label className="field">
                <span>Nível</span>
                <input
                  type="text"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  placeholder="Intermediate to Advanced"
                />
              </label>
            </div>
          )}
        </section>

        {/* Export Buttons Bar */}
        <section className="export-bar">
          <div className="export-bar-left">
            <button
              type="button"
              className="btn btn-word"
              disabled={!hasContent || exportingType !== null}
              onClick={() => handleExport('docx')}
            >
              {exportingType === 'docx' ? (
                <Loader2 size={18} className="spin" />
              ) : (
                <FileText size={18} />
              )}
              {exportingType === 'docx' ? 'Gerando Word...' : 'Converter para Word (.docx)'}
            </button>

            <button
              type="button"
              className="btn btn-pdf"
              disabled={!hasContent || exportingType !== null}
              onClick={() => handleExport('pdf')}
            >
              {exportingType === 'pdf' ? (
                <Loader2 size={18} className="spin" />
              ) : (
                <FileDown size={18} />
              )}
              {exportingType === 'pdf' ? 'Gerando PDF...' : 'Converter para PDF (.pdf)'}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-outline"
            disabled={!hasContent}
            onClick={handleCopyFormatted}
            title="Copiar visualização formatada para colar direto no Word Online ou Google Docs"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copiado!' : 'Copiar formatado'}
          </button>
        </section>

        {statusMsg && (
          <div className={`status-banner status-${statusMsg.kind}`}>
            {statusMsg.kind === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Step 2: Live Word-Ready Formatted Preview Square */}
        <section className="panel preview-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">2. Pré-visualização formatada (pronta para Word e PDF)</h2>
              <p className="panel-subtitle">
                Mesma diagramação editorial que será gerada nos arquivos finais.
              </p>
            </div>

            {hasContent && workbook.lessons.length > 1 && (
              <div className="preview-filter">
                <label htmlFor="lesson-filter">Exibir:</label>
                <select
                  id="lesson-filter"
                  value={activeTab}
                  onChange={(e) => setActiveTab(e.target.value)}
                >
                  <option value="all">Apostila completa ({workbook.lessons.length} lições)</option>
                  {includeCover && <option value="cover">Capa e Sumário</option>}
                  {workbook.lessons.map((l) => (
                    <option key={l.num} value={String(l.num)}>
                      Lição {String(l.num).padStart(2, '0')} — {l.title.slice(0, 46)}
                      {l.title.length > 46 ? '...' : ''}
                    </option>
                  ))}
                  {answerKeyPlacement === 'end' &&
                    workbook.lessons.some((l) => l.answerKey.length > 0) && (
                      <option value="answer-key">Gabarito / Answer Key</option>
                    )}
                </select>
              </div>
            )}
          </div>

          <div className="preview-viewport">
            {hasContent ? (
              <WorkbookPreview
                workbook={workbook}
                activeTab={activeTab}
                previewRef={previewRef}
              />
            ) : (
              <div className="empty-state">
                <BookOpen size={38} strokeWidth={1.5} />
                <h3>Cole o texto do WhatsApp acima para visualizar</h3>
                <p>
                  A formatação da apostila (banners, vocabulário, tabelas gramaticais, lacunas
                  padronizadas e gabarito) aparecerá automaticamente aqui neste quadro.
                </p>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setRawText(SAMPLE_WHATSAPP_TEXT)}
                >
                  <Sparkles size={15} />
                  Testar com exemplo agora
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

import React, { useState } from 'react';
import { FileUpload } from './components/FileUpload.tsx';
import { TextInput } from './components/TextInput.tsx';
import { ProcessingView } from './components/ProcessingView.tsx';
import { ResultsTable } from './components/ResultsTable.tsx';
import { readExcelFile, findEmailColumn, exportToExcel } from './services/excelService.ts';
import { correctEmailBatch } from './services/geminiService.ts';
import { AppState, EmailRecord } from './types.ts';
import { Wand2, AlertCircle, FileSpreadsheet, Type, ArrowLeft, CheckCircle2, Zap, Settings, Globe } from 'lucide-react';

const BATCH_SIZE = 15;
const APP_VERSION = "v2.0.0-PRO";

export default function App() {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [inputMode, setInputMode] = useState<'file' | 'text'>('file');
  const [rawData, setRawData] = useState<any[]>([]);
  const [emailColumn, setEmailColumn] = useState<string>('');
  const [processedData, setProcessedData] = useState<EmailRecord[]>([]);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileSelect = async (file: File) => {
    try {
      setAppState(AppState.PROCESSING);
      setProgress(0);
      const data = await readExcelFile(file);
      if (data.length === 0) throw new Error("El archivo está vacío.");
      setRawData(data);
      const col = findEmailColumn(data[0]);
      if (!col) throw new Error("No pudimos detectar una columna de emails automáticamente.");
      setEmailColumn(col);
      setAppState(AppState.PREVIEW);
    } catch (err: any) {
      setErrorMsg(err.message || "Error al leer archivo.");
      setAppState(AppState.ERROR);
    }
  };

  const handleTextSubmit = (text: string) => {
    try {
      const emails = text.split(/[\n,;]+/).map(t => t.trim()).filter(Boolean);
      if (emails.length === 0) throw new Error("No ingresaste datos válidos.");
      setRawData(emails.map(email => ({ 'Email': email })));
      setEmailColumn('Email');
      setAppState(AppState.PREVIEW);
    } catch (err: any) {
      setErrorMsg(err.message);
      setAppState(AppState.ERROR);
    }
  };

  const startProcessing = async () => {
    setAppState(AppState.PROCESSING);
    setProcessedData([]);
    setProgress(0);

    const allRecords: EmailRecord[] = [];
    const total = rawData.length;
    const emails = rawData.map(row => String(row[emailColumn] || '').trim());

    try {
      for (let i = 0; i < total; i += BATCH_SIZE) {
        const batch = emails.slice(i, i + BATCH_SIZE);
        const results = await correctEmailBatch(batch);
        
        const records: EmailRecord[] = results.map((res, index) => ({
          id: i + index + 1,
          original: res.original,
          corrected: res.corrected,
          isModified: res.isModified,
          rowOriginalData: rawData[i + index]
        }));

        allRecords.push(...records);
        setProcessedData([...allRecords]);
        setProgress(Math.min(i + BATCH_SIZE, total));
      }
      setAppState(AppState.COMPLETED);
    } catch (err: any) {
      console.error(err);
      if (err.message === "API_KEY_MISSING") {
        setErrorMsg("API_KEY no encontrada en el entorno.");
      } else {
        setErrorMsg("Error de conexión con el motor Gemini 3 Pro. Verifica tu cuota o llave.");
      }
      setAppState(AppState.ERROR);
    }
  };

  const handleExport = () => {
    if (processedData.length > 0 && emailColumn) exportToExcel(processedData, emailColumn);
  };

  const handleReset = () => {
    setAppState(AppState.IDLE);
    setRawData([]);
    setProcessedData([]);
    setErrorMsg(null);
    setProgress(0);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFDFF] text-slate-900 font-sans">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-50 px-8 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <div className="bg-indigo-600 p-2.5 rounded-2xl text-white shadow-lg shadow-indigo-100">
            <Zap className="w-6 h-6 fill-current" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900">EmailFix Pro</h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Deep Learning Cleaner</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-1.5 rounded-full text-xs font-bold border border-emerald-100">
            <CheckCircle2 className="w-4 h-4" /> Gemini 3 Pro Enabled
          </div>
          <span className="text-slate-300 font-mono text-[10px] bg-slate-50 px-2 py-1 rounded border border-slate-100">{APP_VERSION}</span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-6 py-12 w-full">
        {appState === AppState.ERROR && (
          <div className="max-w-2xl mx-auto bg-white border border-red-50 p-10 rounded-[2.5rem] shadow-2xl animate-in zoom-in-95">
            <div className="flex gap-8 items-start">
              <div className="bg-red-50 p-5 rounded-3xl">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-black text-slate-900 mb-3">Error de Configuración</h3>
                <p className="text-slate-500 mb-8 leading-relaxed font-medium">{errorMsg}</p>
                
                <div className="bg-slate-50 border border-slate-100 p-6 rounded-3xl mb-8 space-y-4">
                  <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-500" /> ¿Cómo solucionarlo?
                  </p>
                  <div className="text-xs text-slate-600 space-y-3 font-medium">
                    <p>Si estás en <strong>Netlify</strong> o <strong>Vercel</strong>, debes ir a:</p>
                    <code className="block bg-white p-3 border border-slate-200 rounded-xl text-indigo-600">
                      Settings {" > "} Environment Variables
                    </code>
                    <p>Y agregar una variable llamada <span className="font-bold text-slate-900">API_KEY</span> con tu valor de Google AI Studio.</p>
                  </div>
                </div>
                
                <button onClick={handleReset} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-xl active:scale-[0.98]">
                  Reintentar
                </button>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.IDLE && (
          <div className="animate-in fade-in duration-1000 slide-in-from-bottom-4">
            <div className="text-center mb-20">
              <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest mb-8 border border-indigo-100">
                <Zap className="w-3.5 h-3.5" /> Nueva IA: Gemini 3 Pro con Thinking
              </div>
              <h2 className="text-7xl font-black text-slate-900 mb-8 tracking-tighter leading-[0.95]">
                Limpieza Inteligente <br /> de <span className="text-indigo-600">Bases de Datos</span>
              </h2>
              <p className="text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed font-medium">
                Corrige automáticamente errores de truncamiento como <span className="text-slate-900 font-bold underline decoration-indigo-300">"@mil"</span> o <span className="text-slate-900 font-bold underline decoration-indigo-300">"@g"</span> usando modelos de razonamiento avanzado.
              </p>
            </div>

            <div className="max-w-md mx-auto mb-16 p-2 bg-slate-100/50 rounded-[2rem] border border-slate-200/50 backdrop-blur-sm flex gap-2">
              <button 
                onClick={() => setInputMode('file')}
                className={`flex-1 py-4 px-6 rounded-[1.5rem] text-sm font-black transition-all flex items-center justify-center gap-3 ${inputMode === 'file' ? 'bg-white text-indigo-600 shadow-sm border border-slate-100' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <FileSpreadsheet className="w-5 h-5" /> Excel / CSV
              </button>
              <button 
                onClick={() => setInputMode('text')}
                className={`flex-1 py-4 px-6 rounded-[1.5rem] text-sm font-black transition-all flex items-center justify-center gap-3 ${inputMode === 'text' ? 'bg-white text-indigo-600 shadow-sm border border-slate-100' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <Type className="w-5 h-5" /> Modo Texto
              </button>
            </div>

            <div className="max-w-3xl mx-auto">
              {inputMode === 'file' ? <FileUpload onFileSelect={handleFileSelect} /> : <TextInput onSubmit={handleTextSubmit} />}
            </div>
          </div>
        )}

        {appState === AppState.PREVIEW && (
          <div className="max-w-2xl mx-auto bg-white border border-slate-100 rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-500">
            <div className="p-12 border-b border-slate-50 bg-slate-50/30 flex justify-between items-center">
              <div>
                <h3 className="text-3xl font-black text-slate-900 mb-1">Vista Previa</h3>
                <p className="text-slate-400 font-bold text-sm">Detectada columna: <span className="text-indigo-600">{emailColumn}</span></p>
              </div>
              <div className="text-right">
                <div className="text-5xl font-black text-slate-900 tracking-tighter">{rawData.length}</div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Registros</div>
              </div>
            </div>
            <div className="p-12 space-y-10">
              <div className="flex gap-6 p-6 bg-indigo-50/50 border border-indigo-100/50 rounded-3xl items-start">
                <div className="bg-white p-3 rounded-2xl shadow-sm">
                  <Zap className="w-6 h-6 text-indigo-600" />
                </div>
                <p className="text-sm text-indigo-900/80 leading-relaxed font-semibold">
                  Se utilizará <strong>Gemini 3 Pro</strong> con un presupuesto de pensamiento alto para asegurar que los correos terminados en <span className="text-indigo-600">"mil"</span> o <span className="text-indigo-600">"g"</span> se conviertan correctamente a <span className="text-indigo-600">"gmail.com"</span>.
                </p>
              </div>
              <div className="flex gap-4">
                <button onClick={handleReset} className="px-8 py-5 bg-slate-50 hover:bg-slate-100 text-slate-400 rounded-2xl font-black transition-all flex items-center gap-2">
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button 
                  onClick={startProcessing}
                  className="flex-1 py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black shadow-2xl shadow-indigo-200 flex items-center justify-center gap-4 transition-all active:scale-[0.98] group"
                >
                  <Wand2 className="w-5 h-5 group-hover:rotate-12 transition-transform" /> Iniciar Limpieza Pro
                </button>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.PROCESSING && <ProcessingView progress={progress} total={rawData.length} />}
        {appState === AppState.COMPLETED && <ResultsTable data={processedData} onExport={handleExport} onReset={handleReset} />}
      </main>

      <footer className="py-8 text-center border-t border-slate-50">
        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.4em]">Powered by Gemini 3 Pro & Thinking Technology</p>
      </footer>
    </div>
  );
}
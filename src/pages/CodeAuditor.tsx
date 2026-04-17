import { useState, useCallback, useEffect } from 'react';
import { useData } from '@/context/DataContext';
import {
  analyzeCodeRequest,
  auditScoreFromSummary,
  mapAuditThreatsToUi,
} from '@/lib/aegisApi';
import { 
  Copy, Loader2, Shield, 
  Terminal,
  ShieldAlert, Zap, Cpu
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from 'react-simple-code-editor';
import { glassPanel, glassInset } from '@/lib/aegis-styles';

interface AuditResult {
  id: string;
  analysis: string;
  score: number;
  threats: {
    level: 'critical' | 'high' | 'medium' | 'low' | 'info';
    category: string;
    description: string;
    recommendation: string;
  }[];
  processingTime: number;
  model: string;
  createdAt: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 260, damping: 20 } }
};

export default function CodeAuditor() {
  const { token } = useData();
  const [code, setCode] = useState(`function processPayment(token, amount) {
  console.log("Processing payment for token: " + token);
  const query = \`UPDATE accounts SET balance = balance - \${amount} WHERE token = '\${token}'\`;
  return db.execute(query);
}`);

  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [error, setError] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('javascript');

  const scanSteps = [
    "Initializing Neural Engine...",
    "Tokenizing Source Code...",
    "Mapping Dependency Tree...",
    "Running Heuristic Analysis...",
    "Cross-referencing CVE Database...",
    "Finalizing Security Report..."
  ];

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isScanning) {
      setScanStep(0);
      interval = setInterval(() => {
        setScanStep((prev) => (prev < scanSteps.length - 1 ? prev + 1 : prev));
      }, 600);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isScanning]);

  const handleAudit = useCallback(async () => {
    if (!code.trim()) {
      setError('System requires source input to initiate audit.');
      return;
    }

    setIsScanning(true);
    setError('');
    setAuditResult(null);

    try {
      const lang =
        selectedLanguage === 'typescript' ? 'typescript' : selectedLanguage === 'python'
          ? 'python'
          : selectedLanguage === 'rust'
            ? 'rust'
            : 'javascript';

      const res = await analyzeCodeRequest(token, {
        code,
        language: lang,
        title: `Code audit (${lang})`,
      });

      const a = res.audit;
      const n = a.summary?.totalThreats ?? a.threats?.length ?? 0;
      const analysis =
        n === 0
          ? 'Analysis completed. The model did not report exploitable issues in this snippet (always verify with human review).'
          : `Analysis completed. ${n} finding(s) reported. Review each item and apply fixes in priority order.`;

      setAuditResult({
        id: String(a.id),
        score: auditScoreFromSummary(a.summary),
        analysis,
        threats: mapAuditThreatsToUi(a.threats),
        processingTime: (a.processingTime ?? 0) / 1000,
        model: a.aiModel ?? 'ollama',
        createdAt: a.createdAt ?? new Date().toISOString(),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Analysis failed. Is the backend up and Ollama running?');
    } finally {
      setIsScanning(false);
    }
  }, [code, selectedLanguage, token]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getSeverityStyles = (level: string) => {
    switch (level) {
      case 'critical': return 'text-[#ff3b30] border-[#ff3b30]/20 bg-[#ff3b30]/5';
      case 'high': return 'text-orange-400 border-orange-400/20 bg-orange-400/5';
      case 'medium': return 'text-yellow-400 border-yellow-400/20 bg-yellow-400/5';
      case 'info': return 'text-sky-400 border-sky-400/20 bg-sky-400/5';
      default: return 'text-[#00d4c3] border-[#00d4c3]/20 bg-[#00d4c3]/5';
    }
  };

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-100">Neural Code Auditor</h1>
          <p className="text-sm text-zinc-500">Advanced static analysis powered by Aegis-V4 models</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={selectedLanguage} onChange={(e) => setSelectedLanguage(e.target.value)} className="h-11 rounded-xl border border-white/[0.08] bg-[#111318]/80 px-4 text-xs font-bold uppercase tracking-widest text-zinc-400 outline-none transition-all focus:border-[#00d4c3]/40">
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="rust">Rust</option>
          </select>
          <button onClick={() => void handleAudit()} disabled={isScanning} className="group relative flex h-11 items-center gap-2 overflow-hidden rounded-xl bg-[#00d4c3] px-6 text-sm font-bold text-black transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50">
            {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            <span>{isScanning ? 'AUDITING...' : 'RUN SECURITY AUDIT'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <motion.div variants={itemVariants} className="lg:col-span-7">
          <div className={`${glassPanel} flex h-[650px] flex-col overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-white/[0.05] bg-white/[0.02] px-4 py-3">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-[#ff3b30]/40" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-400/40" />
                <div className="h-2.5 w-2.5 rounded-full bg-[#00d4c3]/40" />
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                <Terminal className="h-3 w-3" /> source_buffer.exe
              </div>
              <div className="w-12" />
            </div>
            <div className="flex-1 overflow-auto bg-[#050505]/30">
              <Editor value={code} onValueChange={setCode} highlight={(code) => code} padding={24} style={{ fontFamily: '"Fira Code", monospace', fontSize: 13, lineHeight: '1.6' }} className="min-h-full text-zinc-300" />
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-5">
          <AnimatePresence mode="wait">
            {!isScanning && !auditResult && !error && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`${glassPanel} flex h-full flex-col items-center justify-center p-12 text-center`}>
                <div className="mb-6 rounded-full bg-white/[0.02] p-6 text-zinc-700">
                  <Cpu className="h-12 w-12" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-zinc-200">System Idle</h3>
                <p className="max-w-[280px] text-sm text-zinc-500">Input source code and initiate the audit to begin neural security mapping.</p>
              </motion.div>
            )}

            {isScanning && (
              <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`${glassPanel} flex h-full flex-col items-center justify-center p-8`}>
                <div className="relative mb-8 h-24 w-24">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }} className="absolute inset-0 rounded-full border-2 border-dashed border-[#00d4c3]/30" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Shield className="h-10 w-10 animate-pulse text-[#00d4c3]" />
                  </div>
                </div>
                <div className="space-y-1 text-center">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-100">Audit in progress</h3>
                  <p className="font-mono text-[11px] text-[#00d4c3]">{scanSteps[scanStep]}</p>
                </div>
              </motion.div>
            )}

            {auditResult && (
              <motion.div key="results" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex h-full flex-col space-y-4">
                <div className={`${glassPanel} p-6`}>
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500">Security Score</h3>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className={`text-4xl font-black ${auditResult.score < 40 ? 'text-[#ff3b30]' : 'text-emerald-400'}`}>{auditResult.score}</span>
                        <span className="text-sm font-bold text-zinc-600">/ 100</span>
                      </div>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.03]"><ShieldAlert className="h-6 w-6 text-[#ff3b30]" /></div>
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-400">{auditResult.analysis}</p>
                  <button onClick={() => copyToClipboard(auditResult.analysis)} className="mt-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-[#00d4c3] transition-colors">
                    <Copy className="h-3 w-3" /> Copy Full Report
                  </button>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto pb-4 pr-2 custom-scrollbar">
                  {auditResult.threats.map((threat, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className={`${glassPanel} border-l-2 p-4 ${getSeverityStyles(threat.level)}`}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-tighter">{threat.category}</span>
                        <div className="flex items-center gap-1.5 rounded-full bg-black/20 px-2 py-0.5 text-[9px] font-black uppercase">
                          <span className={`h-1 w-1 rounded-full ${threat.level === 'critical' ? 'bg-[#ff3b30]' : 'bg-orange-400'}`} /> {threat.level}
                        </div>
                      </div>
                      <p className="mb-3 text-sm font-medium text-zinc-200">{threat.description}</p>
                      <div className={`rounded-lg border border-white/[0.05] bg-black/20 p-2.5 ${glassInset}`}>
                        <p className="text-[11px] leading-relaxed text-zinc-400"><span className="text-[#00d4c3] font-bold">FIX:</span> {threat.recommendation}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </motion.div>
  );
}
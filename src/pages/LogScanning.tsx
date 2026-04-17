import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  Upload,
  FileText,
  AlertTriangle,
  Shield,
  CheckCircle,
  Loader2,
  Trash2,
  ScanSearch,
  Radio,
  Activity,
  Clock,
  Hash,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { glassPanel, glassInset } from '@/lib/aegis-styles';
import { useData } from '@/context/DataContext';
import { analyzeLogsRequest, mapAuditThreatsToUi } from '@/lib/aegisApi';
import LiveLogAnalyzer from '@/components/LiveLogAnalyzer';

interface AnalysisResult {
  threats: {
    level: 'critical' | 'high' | 'medium' | 'low' | 'info';
    category: string;
    description: string;
    recommendation: string;
  }[];
  summary: string;
  processingTime: number;
  timestamp: string;
}

const springTap = { type: 'spring' as const, stiffness: 420, damping: 28 };
const springSoft = { type: 'spring' as const, stiffness: 320, damping: 26 };

const sectionVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: springSoft },
};

export default function LogScanning() {
  const { token } = useData();
  const [file, setFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const logLines = useMemo(() => {
    if (!fileContent) return [];
    return fileContent.split('\n');
  }, [fileContent]);

  const tableRows = useMemo(() => {
    return logLines.map((line, i) => ({
      id: i + 1,
      line: i + 1,
      raw: line.length > 180 ? `${line.slice(0, 177)}…` : line,
      full: line,
    }));
  }, [logLines]);

  const volumeChartData = useMemo(() => {
    const buckets = 10;
    if (logLines.length === 0) {
      return Array.from({ length: buckets }, (_, i) => ({ slot: `${i + 1}`, count: 0 }));
    }
    const size = Math.max(1, Math.ceil(logLines.length / buckets));
    return Array.from({ length: buckets }, (_, i) => {
      const slice = logLines.slice(i * size, (i + 1) * size);
      return { slot: `${i + 1}`, count: slice.length };
    });
  }, [logLines]);

  const threatChartData = useMemo(() => {
    if (!analysisResult?.threats.length) {
      return [
        { name: 'Critical', value: 0, fill: '#ff3b30' },
        { name: 'High', value: 0, fill: '#f97316' },
        { name: 'Medium', value: 0, fill: '#eab308' },
        { name: 'Low', value: 0, fill: '#00d4c3' },
      ];
    }
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const t of analysisResult.threats) {
      if (t.level === 'info') counts.low += 1;
      else counts[t.level] += 1;
    }
    return [
      { name: 'Critical', value: counts.critical, fill: '#ff3b30' },
      { name: 'High', value: counts.high, fill: '#f97316' },
      { name: 'Medium', value: counts.medium, fill: '#eab308' },
      { name: 'Low', value: counts.low, fill: '#00d4c3' },
    ];
  }, [analysisResult]);

  useEffect(() => {
    if (!isAnalyzing) {
      setAnalysisProgress(0);
      return;
    }
    const started = performance.now();
    const duration = 2000;
    let frame: number;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      setAnalysisProgress(Math.round(t * 100));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isAnalyzing]);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.type.includes('text') && !selectedFile.name.endsWith('.log')) {
        setError('Please select a text or log file');
        return;
      }

      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        return;
      }

      setFile(selectedFile);
      setError('');

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setFileContent(content);
        setAnalysisResult(null);
      };
      reader.readAsText(selectedFile);
    }
  };

  const handleAnalyze = async () => {
    if (!fileContent.trim()) {
      setError('No file content to analyze');
      return;
    }

    setIsAnalyzing(true);
    setError('');

    try {
      const res = await analyzeLogsRequest(token, {
        logs: fileContent,
        title: file?.name ? `Log file: ${file.name}` : 'Uploaded logs',
      });

      const a = res.audit;
      const threats = mapAuditThreatsToUi(a.threats);

      const n = a.summary?.totalThreats ?? threats.length;
      const summary =
        n === 0
          ? 'No threats parsed from model output. Raw model response may still be useful — check backend logs.'
          : `Identified ${n} issue(s). Severity mix: critical ${a.summary?.critical ?? 0}, high ${a.summary?.high ?? 0}, medium ${a.summary?.medium ?? 0}, low ${a.summary?.low ?? 0}.`;

      setAnalysisResult({
        threats,
        summary,
        processingTime: (a.processingTime ?? 0) / 1000,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      console.error('Log analysis error:', err);
      const message = err instanceof Error ? err.message : 'Failed to analyze logs with AI';
      setError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClear = useCallback(() => {
    setFile(null);
    setFileContent('');
    setAnalysisResult(null);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const getThreatColor = (level: string) => {
    switch (level) {
      case 'critical':
        return 'text-[#ff3b30] bg-[#ff3b30]/12 border-[#ff3b30]/35';
      case 'high':
        return 'text-orange-400 bg-orange-500/10 border-orange-500/30';
      case 'medium':
        return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/28';
      case 'low':
        return 'text-[#00d4c3] bg-[#00d4c3]/10 border-[#00d4c3]/30';
      default:
        return 'text-zinc-400 bg-white/[0.04] border-white/[0.1]';
    }
  };

  const getThreatIcon = (level: string) => {
    switch (level) {
      case 'critical':
        return AlertTriangle;
      case 'high':
        return AlertTriangle;
      case 'medium':
        return Shield;
      case 'low':
        return CheckCircle;
      default:
        return CheckCircle;
    }
  };

  const showLive = Boolean(fileContent.trim()) || isAnalyzing;

  return (
    <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-2">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[2rem]">
        <div className="absolute -left-32 top-0 h-72 w-72 rounded-full bg-[#00d4c3]/10 blur-[100px]" />
        <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-white/[0.04] blur-[110px]" />
      </div>

      <motion.div
        variants={sectionVariants}
        initial="hidden"
        animate="show"
        className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <motion.div variants={itemVariants} className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">Log scanning</h1>
            <motion.span
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0a0a0c]/70 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-zinc-300 backdrop-blur-xl"
              animate={
                showLive
                  ? { opacity: [0.75, 1, 0.75], boxShadow: ['0 0 0 0 rgba(0,212,195,0)', '0 0 24px 2px rgba(0,212,195,0.15)', '0 0 0 0 rgba(0,212,195,0)'] }
                  : { opacity: 0.5 }
              }
              transition={{ duration: 2.2, repeat: showLive ? Infinity : 0, ease: 'easeInOut' }}
            >
              <Radio className="h-3.5 w-3.5 text-[#00d4c3]" />
              Live
            </motion.span>
          </div>
          <p className="max-w-xl text-sm text-zinc-500">
            Ingest logs, monitor stream density, and run AI threat analysis with a dense, glass workspace.
          </p>
        </motion.div>
        <motion.div variants={itemVariants} className={`h-24 w-full sm:w-64 ${glassInset} p-3`}>
          <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            <span className="flex items-center gap-1">
              <Activity className="h-3 w-3 text-[#00d4c3]" />
              Volume
            </span>
            <span>{logLines.length} lines</span>
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={volumeChartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="slot" hide />
              <Tooltip
                contentStyle={{
                  background: 'rgba(10,10,12,0.92)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  fontSize: 11,
                  color: '#e4e4e7',
                }}
                labelStyle={{ color: '#a1a1aa' }}
                formatter={(value: number) => [`${value} lines`, 'Chunk']}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={18}>
                {volumeChartData.map((_, i) => (
                  <Cell key={i} fill={i % 2 === 0 ? 'rgba(0,212,195,0.55)' : 'rgba(0,212,195,0.28)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </motion.div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div variants={sectionVariants} initial="hidden" animate="show" className="space-y-6 xl:col-span-5">
          <motion.div variants={itemVariants} className={`${glassPanel} p-6`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight text-zinc-100">Upload log file</h2>
              <motion.button
                type="button"
                onClick={handleClear}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={springTap}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0a0a0c]/60 px-4 text-sm font-medium text-zinc-200 backdrop-blur-xl"
              >
                <ScanSearch className="h-4 w-4 text-[#00d4c3]" />
                New scan
              </motion.button>
            </div>

            <motion.div
              whileHover={{ scale: 1.01 }}
              transition={springTap}
              className="cursor-pointer rounded-xl border-2 border-dashed border-white/[0.08] bg-[#0a0a0c]/50 p-8 text-center backdrop-blur-2xl"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.log"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Upload className="mx-auto mb-4 h-11 w-11 text-zinc-500" />
              <p className="mb-2 text-sm text-zinc-200">
                {file ? file.name : 'Click to upload or drag and drop'}
              </p>
              <p className="text-xs text-zinc-500">Supports .txt and .log files (max 10MB)</p>
            </motion.div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={springSoft}
                  className="overflow-hidden"
                >
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#ff3b30]/35 bg-[#ff3b30]/10 p-3 text-sm text-[#ff3b30] backdrop-blur-xl">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {file && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={springSoft}
                  className={`mt-4 flex items-center justify-between rounded-xl border border-white/[0.08] p-3 ${glassInset}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-4 w-4 shrink-0 text-[#00d4c3]" />
                    <span className="truncate text-sm text-zinc-200">{file.name}</span>
                    <span className="shrink-0 text-xs text-zinc-500">({(file.size / 1024).toFixed(1)} KB)</span>
                  </div>
                  <motion.button
                    type="button"
                    onClick={handleClear}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    transition={springTap}
                    className="text-red-400"
                    aria-label="Remove file"
                  >
                    <Trash2 className="h-4 w-4" />
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {isAnalyzing && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 overflow-hidden"
                >
                  <div className={`space-y-2 rounded-xl border border-white/[0.08] p-4 ${glassInset}`}>
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00d4c3]" />
                        Analyzing stream
                      </span>
                      <span className="font-mono text-[#00d4c3]">{analysisProgress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-[#00d4c3] to-[#00a896]"
                        initial={{ width: 0 }}
                        animate={{ width: `${analysisProgress}%` }}
                        transition={{ type: 'spring', stiffness: 200, damping: 22 }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-6 flex flex-wrap gap-3">
              <motion.button
                type="button"
                onClick={handleAnalyze}
                disabled={!fileContent.trim() || isAnalyzing}
                whileHover={!fileContent.trim() || isAnalyzing ? undefined : { scale: 1.02 }}
                whileTap={!fileContent.trim() || isAnalyzing ? undefined : { scale: 0.98 }}
                transition={springTap}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00d4c3] to-[#00a896] px-6 py-3 text-sm font-semibold text-[#050505] shadow-lg shadow-[#00d4c3]/20 disabled:pointer-events-none disabled:opacity-45"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing
                  </>
                ) : (
                  <>
                    <Shield className="h-4 w-4" />
                    Analyze for threats
                  </>
                )}
              </motion.button>
              {file && (
                <motion.button
                  type="button"
                  onClick={handleClear}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  transition={springTap}
                  className={`rounded-xl border border-white/[0.08] px-6 py-3 text-sm font-medium text-zinc-200 ${glassInset}`}
                >
                  Clear
                </motion.button>
              )}
            </div>
          </motion.div>

          <AnimatePresence>
            {fileContent && (
              <motion.div
                variants={itemVariants}
                initial="hidden"
                animate="show"
                exit={{ opacity: 0, y: 10 }}
                className={`${glassPanel} p-6`}
              >
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">File preview</h3>
                <div className={`max-h-52 overflow-y-auto p-4 ${glassInset}`}>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-300">
                    {fileContent.substring(0, 1000)}
                    {fileContent.length > 1000 && '…'}
                  </pre>
                </div>
                <p className="mt-2 text-xs text-zinc-500">{fileContent.length} characters</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="space-y-6 xl:col-span-7">
          <motion.div
            variants={sectionVariants}
            initial="hidden"
            animate="show"
            className={`${glassPanel} overflow-hidden p-0`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 backdrop-blur-xl">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-zinc-100">Log matrix</h2>
                <p className="text-xs text-zinc-500">High-density rows · monospace stream</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Hash className="h-3.5 w-3.5 text-[#00d4c3]" />
                {tableRows.length} rows
              </div>
            </div>
            <div className="max-h-[min(52vh,520px)] overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-white/[0.08] bg-[#0a0a0c]/85 backdrop-blur-xl">
                  <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="w-14 px-3 py-2">Line</th>
                    <th className="px-3 py-2">Event</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence mode="popLayout">
                    {tableRows.length === 0 ? (
                      <motion.tr
                        key="empty"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="border-b border-white/[0.04]"
                      >
                        <td colSpan={2} className="px-5 py-16 text-center text-sm text-zinc-500">
                          <FileText className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
                          No log loaded. Upload a file to populate the matrix.
                        </td>
                      </motion.tr>
                    ) : (
                      tableRows.map((row, idx) => (
                        <motion.tr
                          key={row.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ ...springSoft, delay: Math.min(idx, 24) * 0.012 }}
                          whileHover={{
                            backgroundColor: 'rgba(255,255,255,0.03)',
                            transition: springTap,
                          }}
                          className="group border-b border-white/[0.05] bg-[#111318]/40 font-mono text-[11px] leading-tight text-zinc-300 backdrop-blur-md"
                        >
                          <td className="whitespace-nowrap px-3 py-1.5 align-top text-zinc-500 tabular-nums">{row.line}</td>
                          <td className="px-3 py-1.5 align-top text-zinc-200">{row.raw || ' '}</td>
                        </motion.tr>
                      ))
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            {analysisResult && (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={springSoft}
                className={`${glassPanel} p-6`}
              >
                <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-[#00d4c3]" />
                    <h2 className="text-lg font-semibold text-zinc-100">Analysis results</h2>
                  </div>
                  <div className="h-28 w-full sm:w-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={threatChartData} layout="vertical" margin={{ left: -8, right: 8, top: 4, bottom: 4 }}>
                        <XAxis type="number" hide />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={68}
                          tick={{ fill: '#a1a1aa', fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            background: 'rgba(10,10,12,0.92)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: 12,
                            fontSize: 11,
                            color: '#e4e4e7',
                          }}
                          formatter={(v: number) => [v, 'Count']}
                        />
                        <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={10}>
                          {threatChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <motion.div variants={sectionVariants} initial="hidden" animate="show" className="mb-6 space-y-3">
                  <motion.h3 variants={itemVariants} className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Summary
                  </motion.h3>
                  <motion.div variants={itemVariants} className={`p-4 ${glassInset}`}>
                    <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-zinc-300">
                      {analysisResult.summary}
                    </pre>
                  </motion.div>
                </motion.div>

                <motion.div variants={sectionVariants} initial="hidden" animate="show" className="space-y-3">
                  <motion.h3 variants={itemVariants} className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Identified threats ({analysisResult.threats.length})
                  </motion.h3>
                  <div className="space-y-2">
                    {analysisResult.threats.map((threat, index) => {
                      const Icon = getThreatIcon(threat.level);
                      return (
                        <motion.div
                          key={`${threat.level}-${index}`}
                          variants={itemVariants}
                          whileHover={{ scale: 1.01, transition: springTap }}
                          className={`rounded-xl border p-4 backdrop-blur-xl ${getThreatColor(threat.level)}`}
                        >
                          <div className="flex items-start gap-3">
                            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium capitalize text-zinc-100">{threat.category}</span>
                                <span className="text-[10px] font-bold uppercase tracking-wider">{threat.level}</span>
                              </div>
                              <p className="mb-2 text-sm text-zinc-200">{threat.description}</p>
                              {threat.recommendation && (
                                <p className="text-xs text-zinc-400">
                                  <span className="font-medium text-zinc-300">Recommendation:</span> {threat.recommendation}
                                </p>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#00d4c3]" />
                    Processing time: {analysisResult.processingTime}ms
                  </span>
                  <span>{new Date(analysisResult.timestamp).toLocaleString()}</span>
                </div>
              </motion.div>
            )}

            {!analysisResult && !isAnalyzing && (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={springSoft}
                className={`${glassPanel} p-12 text-center`}
              >
                <motion.div
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Shield className="mx-auto mb-4 h-14 w-14 text-zinc-600" />
                </motion.div>
                <h3 className="mb-2 text-base font-semibold text-zinc-200">Awaiting analysis</h3>
                <p className="mx-auto max-w-sm text-sm text-zinc-500">
                  Upload a log and run analysis. Threats, summary, and telemetry will appear here.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Live Log Analyzer (paste / URL) ──────────────────────────────── */}
      <motion.div
        variants={sectionVariants}
        initial="hidden"
        animate="show"
        className="mt-8"
      >
        <motion.div variants={itemVariants}>
          <LiveLogAnalyzer />
        </motion.div>
      </motion.div>
    </div>
  );
}

import { useState, useMemo } from 'react';
import {
  Globe,
  FileText,
  Loader2,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Activity,
  Radio,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { glassPanel } from '@/lib/aegis-styles';
import { useData } from '@/context/DataContext';
import {
  analyzeLiveLogsRaw,
  analyzeLiveLogsByUrl,
  type LiveLogAnalysisResponse,
  type LiveLogEntry,
  type LiveLogThreat,
} from '@/lib/aegisApi';

// ── Severity badge ──────────────────────────────────────────────────────────

const severityConfig: Record<string, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/30' },
  HIGH: { bg: 'bg-orange-500/15', text: 'text-orange-400', border: 'border-orange-500/30' },
  Success: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  Fail: { bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/30' },
};

function Badge({ label }: { label: string }) {
  const c = severityConfig[label] ?? severityConfig.HIGH;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${c.bg} ${c.text} ${c.border}`}>
      {label}
    </span>
  );
}

// ── Animation ───────────────────────────────────────────────────────────────

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 340, damping: 26 } },
};

// ── Main component ──────────────────────────────────────────────────────────

type InputMode = 'url' | 'paste';

export default function LiveLogAnalyzer() {
  const { token } = useData();

  const [mode, setMode] = useState<InputMode>('paste');
  const [url, setUrl] = useState('');
  const [rawLogs, setRawLogs] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LiveLogAnalysisResponse | null>(null);

  // ── Stat cards derived from result ─────────────────────────────────────
  const stats = useMemo(() => {
    if (!result) return null;
    return {
      total: result.summary.total_logs,
      threats: result.summary.threats_found,
      critical: result.summary.critical_count,
      safe: result.summary.total_logs - result.summary.threats_found,
    };
  }, [result]);

  // ── Analyze handler ────────────────────────────────────────────────────
  const handleAnalyze = async () => {
    setError('');
    setResult(null);

    if (mode === 'url' && !url.trim()) {
      setError('Please enter a valid URL');
      return;
    }
    if (mode === 'paste' && !rawLogs.trim()) {
      setError('Please paste log content');
      return;
    }

    setIsLoading(true);
    try {
      const res =
        mode === 'url'
          ? await analyzeLiveLogsByUrl(token, url.trim())
          : await analyzeLiveLogsRaw(token, rawLogs);

      setResult(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00d4c3]/20 bg-[#00d4c3]/10">
          <Radio className="h-5 w-5 text-[#00d4c3]" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Live Log Analyzer</h2>
          <p className="text-xs text-zinc-500">Paste raw logs or fetch from a live API endpoint</p>
        </div>
      </div>

      {/* ── Input mode toggle ──────────────────────────────────────────── */}
      <div className={`${glassPanel} p-4 space-y-4`}>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('paste')}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'paste'
                ? 'border-[#00d4c3]/40 bg-[#00d4c3]/10 text-[#00d4c3]'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Paste Logs
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'url'
                ? 'border-[#00d4c3]/40 bg-[#00d4c3]/10 text-[#00d4c3]'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" /> Fetch from URL
          </button>
        </div>

        {mode === 'url' ? (
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/logs"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-[#00d4c3]/40"
          />
        ) : (
          <textarea
            value={rawLogs}
            onChange={(e) => setRawLogs(e.target.value)}
            placeholder={'Paste raw logs here (syslog, auth.log, access.log, etc.)…\n\nExample:\nMar  5 14:22:01 server sshd[12345]: Failed password for root from 192.168.1.50 port 22\nMar  5 14:22:04 server sshd[12346]: Failed password for root from 192.168.1.50 port 22\nMar  5 14:22:07 server sshd[12347]: Failed password for root from 192.168.1.50 port 22\nMar  5 14:22:10 server sshd[12348]: Accepted password for root from 192.168.1.50 port 22'}
            rows={6}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 font-mono text-xs text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-[#00d4c3]/40"
          />
        )}

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={isLoading}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-br from-[#00d4c3] to-[#00a896] px-5 py-2.5 text-sm font-semibold text-[#050505] shadow-md shadow-[#00d4c3]/20 transition-all hover:scale-[1.02] disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing…
            </>
          ) : (
            <>
              <Activity className="h-4 w-4" /> Analyze Logs
            </>
          )}
        </button>
      </div>

      {/* ── Results ────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {result && stats && (
          <motion.div
            initial="hidden"
            animate="show"
            exit="hidden"
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
            className="space-y-6"
          >
            {/* Stat cards */}
            <motion.div variants={fadeUp} className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: 'Total Logs', value: stats.total, icon: FileText, color: 'text-zinc-300' },
                { label: 'Threats', value: stats.threats, icon: AlertTriangle, color: 'text-orange-400' },
                { label: 'Critical', value: stats.critical, icon: ShieldAlert, color: 'text-red-400' },
                { label: 'Clean', value: stats.safe, icon: CheckCircle, color: 'text-emerald-400' },
              ].map((s) => (
                <div key={s.label} className={`${glassPanel} flex items-center gap-3 p-4`}>
                  <s.icon className={`h-5 w-5 ${s.color}`} />
                  <div>
                    <p className="text-xl font-bold text-zinc-100">{s.value}</p>
                    <p className="text-[11px] text-zinc-500">{s.label}</p>
                  </div>
                </div>
              ))}
            </motion.div>

            {/* Threats panel */}
            {result.identified_threats.length > 0 && (
              <motion.div variants={fadeUp} className={`${glassPanel} p-4`}>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <ShieldAlert className="h-4 w-4 text-red-400" /> Identified Threats
                </h3>
                <div className="space-y-3">
                  {result.identified_threats.map((t: LiveLogThreat) => (
                    <div
                      key={t.id}
                      className={`rounded-lg border p-3 ${
                        t.severity === 'CRITICAL'
                          ? 'border-red-500/20 bg-red-500/5'
                          : 'border-orange-500/20 bg-orange-500/5'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-medium text-zinc-100">{t.type}</span>
                        <Badge label={t.severity} />
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-400">{t.description}</p>
                      <p className="mt-1.5 text-xs text-[#00d4c3]">
                        <strong>Action:</strong> {t.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Live logs table */}
            <motion.div variants={fadeUp} className={`${glassPanel} overflow-hidden p-0`}>
              <div className="border-b border-white/[0.06] px-4 py-3">
                <h3 className="text-sm font-semibold text-zinc-100">Parsed Log Entries</h3>
              </div>
              <div className="max-h-[420px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-white/[0.06] bg-[#111318]">
                    <tr className="text-zinc-500">
                      <th className="px-4 py-2 font-medium">Time</th>
                      <th className="px-4 py-2 font-medium">IP</th>
                      <th className="px-4 py-2 font-medium">Event</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.live_logs.map((entry: LiveLogEntry, i: number) => (
                      <tr
                        key={i}
                        className="border-b border-white/[0.04] transition-colors hover:bg-white/[0.02]"
                      >
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-zinc-400">{entry.time}</td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-zinc-300">{entry.ip}</td>
                        <td className="max-w-xs truncate px-4 py-2 text-zinc-300">{entry.event}</td>
                        <td className="px-4 py-2">
                          <Badge label={entry.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

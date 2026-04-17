import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield,
  FileSearch,
  Server,
  MessageSquare,
  Activity,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { glassPanel, glassInset } from '@/lib/aegis-styles';
import { useData } from '@/context/DataContext';
import { useAegisSocket } from '@/context/SocketContext';
import {
  fetchDashboardSummary,
  fetchHealth,
  fetchChatList,
  fetchSystemLogs,
  type DashboardSummaryResponse,
} from '@/lib/aegisApi';

const CHART_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#00d4c3', '#6366f1', '#a855f7'];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 200, damping: 25 },
  },
};

function formatNumber(n: number): string {
  return n.toLocaleString();
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { token } = useData();
  const { connected, lastNotification } = useAegisSocket();

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [uptime, setUptime] = useState(0);
  const [summary, setSummary] = useState<DashboardSummaryResponse['summary'] | null>(null);
  const [threatsChart, setThreatsChart] = useState<{ name: string; threats: number; audits: number }[]>([]);
  const [distributionData, setDistributionData] = useState<{ category: string; value: number; color: string }[]>(
    [],
  );
  const [backendOk, setBackendOk] = useState(false);
  const [aiOk, setAiOk] = useState(false);
  const [chatSessions, setChatSessions] = useState(0);
  const [liveLines, setLiveLines] = useState<{ tag: string; text: string; tone: 'ok' | 'muted' | 'warn' }[]>([]);

  const load = useCallback(async () => {
    setLoadError('');
    setIsLoading(true);
    try {
      const [dash, health, chats, logsRes] = await Promise.all([
        fetchDashboardSummary(token),
        fetchHealth(),
        fetchChatList(token).catch(() => ({ success: false, chats: [] as unknown[] })),
        fetchSystemLogs(token, 12).catch(() => ({ success: false, logs: [] as unknown[] })),
      ]);

      if (dash.success && dash.summary) {
        setSummary(dash.summary);
        const byDay = (dash.threatsByDay || []).map((d) => ({
          name: d._id?.slice(5) ?? d._id,
          threats: d.threats ?? 0,
          audits: d.audits ?? 0,
        }));
        setThreatsChart(byDay.length ? byDay : [{ name: '—', threats: 0, audits: 0 }]);

        const types = dash.auditsByType || {};
        const entries = Object.entries(types);
        setDistributionData(
          entries.length
            ? entries.map(([category, value], i) => ({
                category,
                value: Math.min(100, Number(value) * 5 + 10),
                color: CHART_COLORS[i % CHART_COLORS.length],
              }))
            : [{ category: 'code', value: 20, color: CHART_COLORS[0] }],
        );
      }

      setBackendOk(health.services?.database?.status === 'online');
      setAiOk(health.services?.ai?.status === 'online');
      setChatSessions(Array.isArray(chats.chats) ? chats.chats.length : 0);

      const logs = (logsRes.logs || []) as Array<{
        level?: string;
        action?: string;
        message?: string;
        createdAt?: string;
      }>;
      setLiveLines(
        logs.slice(0, 6).map((l) => ({
          tag: (l.action || l.level || 'LOG').slice(0, 24),
          text: (l.message || '').slice(0, 56),
          tone:
            l.level === 'security' || l.level === 'error'
              ? 'warn'
              : l.level === 'warn'
                ? 'warn'
                : 'muted',
        })),
      );

      if (import.meta.env.DEV) {
        console.debug('[Dashboard] loaded', { summary: dash.summary, health: health.status });
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const interval = setInterval(() => setUptime((p) => p + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (lastNotification) void load();
  }, [lastNotification, load]);

  const totalAudits = summary?.totalAudits ?? 0;
  const totalThreats = summary?.totalThreats ?? 0;
  const securityScore = summary?.securityScore ?? 100;

  const cards = [
    {
      id: 'logs',
      title: 'Log Scanner',
      icon: FileSearch,
      value: formatNumber(totalAudits),
      label: 'Total audits',
      path: '/logs',
      trend: summary?.todayAudits ? `+${summary.todayAudits} today` : '—',
    },
    {
      id: 'stream',
      title: 'Live Stream',
      icon: Server,
      value: connected ? 'Socket' : 'REST',
      label: connected ? 'Realtime online' : 'Polling mode',
      path: '/fetch-logs',
      trend: backendOk ? 'DB OK' : 'DB ?',
    },
    {
      id: 'audit',
      title: 'Code Auditor',
      icon: Shield,
      value: formatNumber(totalThreats),
      label: 'Threats indexed',
      path: '/audit',
      trend: `${securityScore} score`,
    },
    {
      id: 'chat',
      title: 'Security Chat',
      icon: MessageSquare,
      value: formatNumber(chatSessions),
      label: 'Chat sessions',
      path: '/chat',
      trend: aiOk ? 'AI up' : 'AI down',
    },
  ];

  if (isLoading && !summary) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="rounded-full border-b-2 border-[#00d4c3] p-4"
        >
          <Shield className="h-8 w-8 text-[#00d4c3]" />
        </motion.div>
        <p className="mt-4 text-xs text-zinc-500">Loading dashboard from API…</p>
      </div>
    );
  }

  return (
    <motion.div
      className="mx-auto max-w-7xl space-y-6 pb-10"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {loadError && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {loadError}
        </div>
      )}
      {lastNotification && (
        <div className="rounded-xl border border-[#00d4c3]/25 bg-[#00d4c3]/10 px-4 py-2 text-xs text-[#00d4c3]">
          {lastNotification}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-4">
        <div className="hidden flex-col items-end md:flex">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#00d4c3]">
              {connected ? 'Socket live' : 'API mode'}
            </span>
          </div>
          <span className="font-mono text-[9px] text-zinc-500">
            Score {securityScore} · Threats {totalThreats}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#111318]/80 text-zinc-200 backdrop-blur-xl transition-all hover:border-[#00d4c3]/40 hover:text-[#00d4c3]"
          aria-label="Refresh dashboard"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <motion.div
            key={card.id}
            variants={itemVariants}
            whileHover={{ y: -4 }}
            onClick={() => navigate(card.path)}
            className={`${glassPanel} group cursor-pointer p-5 transition-all hover:border-[#00d4c3]/30`}
          >
            <div className="flex items-start justify-between">
              <div className="rounded-lg bg-white/[0.03] p-2.5 text-[#00d4c3] transition-colors group-hover:bg-[#00d4c3]/10">
                <card.icon className="h-5 w-5" />
              </div>
              <span className="text-[10px] font-bold text-zinc-500">{card.trend}</span>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-bold tracking-tight text-zinc-100">{card.value}</h3>
              <p className="text-xs font-medium text-zinc-500">{card.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <motion.div variants={itemVariants} className={`${glassPanel} p-6 lg:col-span-2`}>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Threats vs audits (7d)</h2>
              <p className="text-xs text-zinc-500">From your MongoDB audit history</p>
            </div>
            <div className="flex gap-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00d4c3]" /> Audits
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b30]" /> Threats
              </div>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={threatsChart}>
                <defs>
                  <linearGradient id="colorAudits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00d4c3" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#00d4c3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6b7280', fontSize: 10 }}
                  dy={10}
                />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111318',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="audits"
                  stroke="#00d4c3"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorAudits)"
                />
                <Area
                  type="monotone"
                  dataKey="threats"
                  stroke="#ff3b30"
                  strokeWidth={2}
                  fill="transparent"
                  strokeDasharray="4 4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className={`${glassPanel} p-6`}>
          <h2 className="mb-6 text-lg font-semibold text-zinc-100">Audits by type</h2>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData}>
                <XAxis
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6b7280', fontSize: 10 }}
                />
                <Tooltip cursor={{ fill: 'transparent' }} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 space-y-3">
            {distributionData.map((item) => (
              <div key={item.category} className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">{item.category}</span>
                <div className="h-1 w-24 rounded-full bg-white/[0.05]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, item.value)}%` }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <motion.div variants={itemVariants} className={`${glassPanel} p-6`}>
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#00d4c3]" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-100">Recent system logs</h3>
          </div>
          <div className={`space-y-3 rounded-xl p-4 font-mono text-[10px] ${glassInset}`}>
            {liveLines.length === 0 ? (
              <div className="text-zinc-500">No log rows yet. Use the app to generate activity.</div>
            ) : (
              liveLines.map((line, i) => (
                <div
                  key={i}
                  className={`flex justify-between gap-2 ${
                    line.tone === 'warn'
                      ? 'text-[#ff3b30]'
                      : line.tone === 'ok'
                        ? 'text-emerald-400'
                        : 'text-zinc-500'
                  }`}
                >
                  <span>[{line.tag}]</span>
                  <span className="truncate text-right">{line.text}</span>
                </div>
              ))
            )}
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className={`${glassPanel} overflow-hidden p-0 lg:col-span-2`}>
          <div className="flex items-center justify-between border-b border-white/[0.05] bg-white/[0.01] px-6 py-4">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-100">Platform status</h3>
            </div>
            <span className="font-mono text-[10px] text-zinc-500">
              UPTIME UI {Math.floor(uptime / 60)}m {uptime % 60}s
            </span>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: 'MongoDB', val: backendOk ? 'Connected' : 'Check', status: 'optimal' },
                { label: 'Ollama', val: aiOk ? 'Online' : 'Offline', status: aiOk ? 'optimal' : 'warn' },
                { label: 'Socket.io', val: connected ? 'Connected' : 'Idle', status: connected ? 'optimal' : 'warn' },
                { label: 'Security score', val: String(securityScore), status: 'optimal' },
              ].map((s, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase text-zinc-500">{s.label}</span>
                  <span className="text-sm font-medium text-zinc-200">{s.val}</span>
                  <div className="mt-1 h-0.5 w-full bg-white/[0.05]">
                    <div
                      className={`h-full ${s.status === 'optimal' ? 'w-2/3 bg-[#00d4c3]' : 'w-1/3 bg-amber-500'}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

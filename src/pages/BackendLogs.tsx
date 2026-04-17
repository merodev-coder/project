import { useState, useEffect, useCallback, useMemo } from 'react';
import { Server, Download, RefreshCw, AlertCircle, CheckCircle, XCircle, Activity, Upload, Shield, Bug } from 'lucide-react';
import { glassPanel, glassInset } from '@/lib/aegis-styles';
import { useData } from '@/context/DataContext';
import { getApiBase, analyzeLogsRequest, auditScoreFromSummary, mapAuditThreatsToUi } from '@/lib/aegisApi';

interface LogEntry {
  id: string;
  timestamp: string;
  level: 'normal' | 'suspicious' | 'attack';
  message: string;
  source: string;
  details?: any;
}

interface AuditResult {
  id: string;
  analysis: string;
  threats: {
    level: 'critical' | 'high' | 'medium' | 'low';
    category: string;
    description: string;
    recommendation: string;
  }[];
  processingTime: number;
  model: string;
  createdAt: string;
}

function auditThreatCardClass(level: string) {
  switch (level) {
    case 'critical':
      return 'border-[#ff3b30]/35 bg-[#ff3b30]/10 text-[#f4f6fb] backdrop-blur-md';
    case 'high':
      return 'border-orange-500/30 bg-orange-500/10 backdrop-blur-md';
    case 'medium':
      return 'border-yellow-500/30 bg-yellow-500/10 backdrop-blur-md';
    case 'low':
      return 'border-[#00d4c3]/30 bg-[#00d4c3]/10 backdrop-blur-md';
    default:
      return 'border-white/[0.1] bg-white/[0.04] backdrop-blur-md';
  }
}

export default function BackendLogs() {
  const { token } = useData();
  const defaultLogsUrl = useMemo(() => `${getApiBase()}/logs`, []);
  const [apiUrl, setApiUrl] = useState(defaultLogsUrl);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isAutoRefresh, setIsAutoRefresh] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!apiUrl.trim()) {
      setError('Please enter a valid API endpoint URL');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      let response: Response;
      let logData: any;

      // Use proxy for any external API to bypass CORS
      if (!apiUrl.startsWith(getApiBase())) {
        try {
          // Use the generic public proxy for any external URL
          const proxyUrl = `${getApiBase()}/proxy/public?url=${encodeURIComponent(apiUrl)}`;
          const proxyResponse = await fetch(proxyUrl, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json'
            }
          });
          
          if (!proxyResponse.ok) {
            const errorData = await proxyResponse.json();
            throw new Error(errorData.message || 'Proxy request failed');
          }
          
          logData = await proxyResponse.json();
          response = { ok: true, status: 200, json: () => Promise.resolve(logData.data) } as Response;
        } catch (proxyError) {
          throw new Error(`Proxy request failed: ${(proxyError as Error).message}`);
        }
      } else {
        // Regular fetch for other URLs
        const headers: Record<string, string> = {};
        if (token && apiUrl.startsWith(getApiBase())) {
          headers.Authorization = `Bearer ${token}`;
        }
        response = await fetch(apiUrl, { headers });
      }

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        if (response.status === 404) {
          errorMessage = `HTTP 404: The logs endpoint was not found. Please check the URL or try a different endpoint.`;
        } else if (response.status === 401 || response.status === 403) {
          errorMessage = `HTTP ${response.status}: Authentication required or access denied. Please check your credentials.`;
        } else if (response.status >= 500) {
          errorMessage = `HTTP ${response.status}: Server error. The service may be temporarily unavailable.`;
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      
      let logEntries: LogEntry[] = [];
      
      if (Array.isArray(data)) {
        logEntries = data.map((log, index) => ({
          id: log.id || `log-${index}`,
          timestamp: log.timestamp || new Date().toISOString(),
          level: normalizeLogLevel(log.level, log.message),
          message: log.message || log.description || 'No message',
          source: log.source || log.service || 'Unknown',
          details: log.details || log.metadata
        }));
      } else if (data.logs && Array.isArray(data.logs)) {
        logEntries = data.logs.map((log: any, index: number) => ({
          id: log.id || `log-${index}`,
          timestamp: log.timestamp || new Date().toISOString(),
          level: normalizeLogLevel(log.level, log.message),
          message: log.message || log.description || 'No message',
          source: log.source || log.service || 'Unknown',
          details: log.details || log.metadata
        }));
      } else {
        logEntries = [{
          id: 'log-0',
          timestamp: new Date().toISOString(),
          level: 'normal',
          message: JSON.stringify(data),
          source: 'API Response'
        }];
      }

      setLogs(logEntries.slice(0, 100));
      
    } catch (err) {
      console.error('Failed to fetch logs:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch logs from the provided endpoint');
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    let interval: number;
    if (isAutoRefresh) {
      interval = window.setInterval(() => {
        void fetchLogs();
      }, 5000);
    }
    return () => window.clearInterval(interval);
  }, [isAutoRefresh, fetchLogs]);

  const auditLogs = async () => {
    if (!logs.length) {
      setError('No logs to audit. Please fetch logs first.');
      return;
    }

    setIsAuditing(true);
    setError('');
    setAuditResult(null);

    try {
      const logText = logs.map(log => 
        `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.source}: ${log.message}`
      ).join('\n');

      const res = await analyzeLogsRequest(token, { logs: logText, title: 'Live log batch audit' });
      const a = res.audit;
      const threats = mapAuditThreatsToUi(a.threats).filter(
        (t): t is AuditResult['threats'][number] =>
          t.level === 'critical' || t.level === 'high' || t.level === 'medium' || t.level === 'low',
      );

      setAuditResult({
        id: String(a.id),
        analysis: `Model reported ${a.threats?.length ?? 0} structured finding(s). Risk-oriented score ~${auditScoreFromSummary(a.summary)}/100.`,
        threats,
        processingTime: (a.processingTime ?? 0) / 1000,
        model: a.aiModel ?? 'ollama',
        createdAt: a.createdAt ?? new Date().toISOString(),
      });
    } catch (err: unknown) {
      console.error('Log audit error:', err);
      setError(err instanceof Error ? err.message : 'Failed to connect to the analysis service');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const parsedLogs = parseLogContent(content);
        setLogs(parsedLogs);
      };
      reader.readAsText(file);
    }
  };

  const parseLogContent = (content: string): LogEntry[] => {
    const lines = content.split('\n').filter(line => line.trim());
    return lines.map((line, index) => {
      const timestamp = new Date().toISOString();
      const isAttack = /attack|breach|intrusion|malware|unauthorized|forbidden|blocked/i.test(line);
      const isSuspicious = /warning|suspicious|anomaly|unusual|alert|detect/i.test(line);
      
      return {
        id: `log-${index}`,
        timestamp,
        level: isAttack ? 'attack' : isSuspicious ? 'suspicious' : 'normal',
        message: line,
        source: 'File Upload'
      };
    });
  };

  const normalizeLogLevel = (level?: string, message?: string): 'normal' | 'suspicious' | 'attack' => {
    if (!level && !message) return 'normal';
    
    const levelStr = (level || '').toLowerCase();
    const messageStr = (message || '').toLowerCase();
    
    const attackKeywords = ['attack', 'breach', 'intrusion', 'malware', 'unauthorized', 'forbidden', 'blocked'];
    const suspiciousKeywords = ['warning', 'suspicious', 'anomaly', 'unusual', 'alert', 'detect'];
    
    if (attackKeywords.some(keyword => levelStr.includes(keyword) || messageStr.includes(keyword))) {
      return 'attack';
    }
    
    if (suspiciousKeywords.some(keyword => levelStr.includes(keyword) || messageStr.includes(keyword))) {
      return 'suspicious';
    }
    
    if (levelStr === 'error' || levelStr === 'critical') {
      return 'attack';
    }
    
    if (levelStr === 'warn' || levelStr === 'warning') {
      return 'suspicious';
    }
    
    return 'normal';
  };

  const getLevelConfig = (level: 'normal' | 'suspicious' | 'attack') => {
    switch (level) {
      case 'attack':
        return {
          icon: XCircle,
          color: 'text-[#ff3b30]',
          bgColor: 'bg-[#ff3b30]/[0.08]',
          borderColor: 'border-[#ff3b30]/25',
          badge: 'bg-[#ff3b30]/15 text-[#ff3b30] border-[#ff3b30]/35',
        };
      case 'suspicious':
        return {
          icon: AlertCircle,
          color: 'text-yellow-400',
          bgColor: 'bg-yellow-500/[0.08]',
          borderColor: 'border-yellow-500/25',
          badge: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/35',
        };
      default:
        return {
          icon: CheckCircle,
          color: 'text-[#00d4c3]',
          bgColor: 'bg-[#00d4c3]/[0.06]',
          borderColor: 'border-[#00d4c3]/20',
          badge: 'bg-[#00d4c3]/12 text-[#00d4c3] border-[#00d4c3]/30',
        };
    }
  };

  const exportLogs = () => {
    const dataStr = JSON.stringify(logs, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `backend-logs-${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const clearLogs = () => {
    setLogs([]);
    setError('');
    setAuditResult(null);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div data-aegis-stagger className={`${glassPanel} mb-6 p-6`}>
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <label className="mb-2 block text-sm font-medium text-zinc-200">API endpoint URL</label>
              <input
                type="url"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://api.example.com/logs or http://localhost:5000/api/logs"
                className="w-full rounded-xl border border-white/[0.08] bg-[#111318]/80 px-4 py-3 text-zinc-100 outline-none transition-all focus:border-[#00d4c3]/40"
              />
            </div>
            
            <div className="flex items-end gap-3">
              <button
                type="button"
                onClick={() => void fetchLogs()}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00d4c3] to-[#00a896] px-6 py-3 font-semibold text-[#050505] shadow-md shadow-[#00d4c3]/15 transition-all hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Fetching...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Fetch Logs
                  </>
                )}
              </button>
              
              <button
                type="button"
                onClick={() => setIsAutoRefresh(!isAutoRefresh)}
                className={`flex items-center gap-2 rounded-xl border px-6 py-3 text-sm font-semibold transition-all ${
                  isAutoRefresh
                    ? 'border-[#00d4c3]/35 bg-[#00d4c3]/12 text-[#00d4c3]'
                    : 'border-white/[0.08] bg-[#111318]/80 text-zinc-200 backdrop-blur-xl hover:border-[#00d4c3]/25'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${isAutoRefresh ? 'animate-spin' : ''}`} />
                Auto Refresh
              </button>
            </div>
          </div>

          {/* Help Section */}
          <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="text-xs text-zinc-500">
              <strong>Expected response format:</strong> JSON with either an array of log objects or a "logs" property containing an array.
              Each log should have: timestamp, message, and optionally: level, source, details.
            </p>
          </div>

          {/* File Upload */}
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111318]/80 px-4 py-2 text-sm text-zinc-200 backdrop-blur-xl transition-all hover:scale-[1.02] hover:border-[#00d4c3]/30">
              <Upload className="h-4 w-4" />
              <span>Upload log file</span>
              <input
                type="file"
                accept=".log,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            
            {uploadedFile && <span className="text-sm text-zinc-500">Loaded: {uploadedFile.name}</span>}
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#ff3b30]/35 bg-[#ff3b30]/10 p-3 text-sm text-[#ff3b30] backdrop-blur-md">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}
        </div>

        {/* Audit Button */}
        {logs.length > 0 && (
          <div data-aegis-stagger className="mb-6">
            <button
              type="button"
              onClick={auditLogs}
              disabled={isAuditing}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00d4c3] to-[#00a896] px-6 py-3 font-semibold text-[#050505] shadow-md shadow-[#00d4c3]/15 transition-all hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100"
            >
              {isAuditing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Analyzing with Aegis AI...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  Analyze Logs for Threats
                </>
              )}
            </button>
          </div>
        )}

        {/* Audit Results */}
        {auditResult && (
          <div data-aegis-stagger className={`${glassPanel} mb-6 p-6`}>
            <h3 className="mb-4 flex items-center gap-2 text-xl font-semibold text-zinc-100">
              <Shield className="h-5 w-5 text-[#00d4c3]" />
              AI threat analysis
            </h3>

            <div className={`mb-4 p-4 ${glassInset}`}>
              <pre className="whitespace-pre-wrap font-mono text-sm text-zinc-300">
                {auditResult.analysis}
              </pre>
            </div>
            
            {auditResult.threats.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-lg font-medium text-zinc-200">Identified threats</h4>
                {auditResult.threats.map((threat, index) => (
                  <div key={index} className={`rounded-xl border p-3 ${auditThreatCardClass(threat.level)}`}>
                    <div className="flex items-start gap-3">
                      <Bug className="w-5 h-5 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-medium capitalize">{threat.category}</div>
                        <div className="text-sm mt-1">{threat.description}</div>
                        {threat.recommendation && (
                          <div className="text-xs mt-2 opacity-80">
                            <strong>Recommendation:</strong> {threat.recommendation}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div data-aegis-stagger className={`${glassPanel} overflow-hidden`}>
          <div className="border-b border-white/[0.08] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-semibold text-zinc-100">
                <Activity className="h-5 w-5 text-[#00d4c3]" />
                Live logs ({logs.length})
              </h2>

              <div className="flex items-center gap-3">
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={exportLogs}
                    className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111318]/80 px-4 py-2 text-sm text-zinc-200 backdrop-blur-xl transition-all hover:scale-[1.02] hover:border-[#00d4c3]/30"
                  >
                    <Download className="w-4 h-4" />
                    Export
                  </button>
                )}
                
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={clearLogs}
                    className="rounded-xl border border-[#ff3b30]/30 bg-[#ff3b30]/10 px-4 py-2 text-sm text-[#ff3b30] transition-all hover:scale-[1.02] hover:bg-[#ff3b30]/15"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {logs.length === 0 ? (
              <div className="p-12 text-center">
                <Server className="mx-auto mb-4 h-16 w-16 text-zinc-600 opacity-50" />
                <p className="text-sm text-zinc-500">
                  {error ? 'Failed to load logs' : 'No logs to display. Fetch logs from an API endpoint or upload a log file.'}
                </p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-[1] border-b border-white/[0.08] bg-[#111318]/90 backdrop-blur-xl">
                  <tr>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                      Level
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                      Timestamp
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                      Source
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                      Message
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {logs.map((log) => {
                    const config = getLevelConfig(log.level);
                    const Icon = config.icon;

                    return (
                      <tr
                        key={log.id}
                        className={`transition-colors hover:bg-white/[0.04] ${config.bgColor} border-l-2 border-l-transparent hover:border-l-[#00d4c3]/40`}
                      >
                        <td className="whitespace-nowrap px-4 py-2">
                          <div
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${config.badge} text-[10px] font-semibold uppercase tracking-wide backdrop-blur-sm`}
                          >
                            <Icon className="h-3 w-3" />
                            {log.level}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-zinc-500">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-xs text-zinc-400">{log.source}</td>
                        <td className="max-w-md px-4 py-2 text-xs leading-snug text-zinc-200">
                          <div className="line-clamp-2 font-mono" title={log.message}>
                            {log.message}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div data-aegis-stagger className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <div
                className={`h-2 w-2 rounded-full ${isAutoRefresh ? 'animate-pulse bg-[#00d4c3]' : 'bg-zinc-600'}`}
              />
              <span className="text-sm text-zinc-500">
                {isAutoRefresh ? 'Auto-refresh every 5s' : 'Manual refresh'}
              </span>
            </div>

            {logs.length > 0 && (
              <div className="flex items-center gap-4 text-sm">
                <span className="text-[#00d4c3]">{logs.filter((l) => l.level === 'normal').length} normal</span>
                <span className="text-yellow-400">
                  {logs.filter((l) => l.level === 'suspicious').length} suspicious
                </span>
                <span className="text-[#ff3b30]">{logs.filter((l) => l.level === 'attack').length} attacks</span>
              </div>
            )}
          </div>

          <div className="text-sm text-zinc-600">Last updated: {new Date().toLocaleTimeString()}</div>
        </div>
    </div>
  );
}

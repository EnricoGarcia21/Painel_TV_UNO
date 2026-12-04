import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowLeft,
  Calendar,
  Download,
  Eye,
  Filter,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  exportAuditLogsCsv,
  fetchAuditLogs,
  isAuditOwner,
  LOG_VIEWER_EMAIL,
  type AuditLogEntry,
} from '../api/auditLogger';
import { Card } from './ui/Card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/Dialog';
import { cn } from '../lib/utils';

interface SystemLogsProps {
  session: Session;
}

const PAGE_SIZE = 50;

const ACTION_BADGE_MAP: Record<string, string> = {
  INSERT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-blue-50 text-blue-700 border-blue-200',
  DELETE: 'bg-red-50 text-red-700 border-red-200',
  LOGIN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  LOGOUT: 'bg-slate-100 text-slate-700 border-slate-200',
  CREATE_ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
  RESET_DASHBOARD: 'bg-amber-50 text-amber-800 border-amber-300',
  TOGGLE_SIMULATION: 'bg-teal-50 text-teal-700 border-teal-200',
};

const ENTITY_LABEL_MAP: Record<string, string> = {
  consultants: 'Consultores',
  announcements: 'Recados',
  course_sales: 'Cursos',
  auth: 'Autenticação',
  system: 'Sistema',
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'medium',
    });
  } catch {
    return iso;
  }
}

export default function SystemLogs({ session }: SystemLogsProps) {
  const userEmail = session.user.email || '';
  const hasAccess = isAuditOwner(userEmail);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const loadLogs = useCallback(
    async (append = false, currentLength = 0) => {
      if (!hasAccess) return;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      const res = await fetchAuditLogs({
        search,
        entity: entityFilter,
        action: actionFilter,
        dateFrom,
        dateTo,
        offset: append ? currentLength : 0,
        limit: PAGE_SIZE,
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setLogs((prev) => (append ? [...prev, ...res.logs] : res.logs));
        setTotalCount(res.totalCount);
      }

      setLoading(false);
      setLoadingMore(false);
    },
    [hasAccess, search, entityFilter, actionFilter, dateFrom, dateTo]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLogs(false, 0);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const todayCount = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return logs.filter((l) => l.created_at.startsWith(todayPrefix)).length;
  }, [logs]);

  const clearFilters = () => {
    setSearch('');
    setEntityFilter('all');
    setActionFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    Boolean(search) ||
    entityFilter !== 'all' ||
    actionFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  if (!hasAccess) {
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-slate-950 p-6 font-sans">
        <div className="max-w-md w-full rounded-3xl bg-slate-900/80 border border-red-500/30 p-8 text-center space-y-5 shadow-2xl">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-white font-display">Acesso Restrito</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Os logs completos de auditoria do sistema são restritos exclusivamente ao usuário{' '}
              <span className="text-slate-200 font-semibold">{LOG_VIEWER_EMAIL}</span>.
            </p>
            <p className="text-xs text-slate-500">
              Sessão atual: <span className="font-mono text-slate-400">{userEmail || 'desconhecida'}</span>
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => (window.location.hash = '#/admin')}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase tracking-wider transition cursor-pointer"
            >
              Voltar ao Admin
            </button>
            <button
              onClick={() => (window.location.hash = '#/')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider transition cursor-pointer"
            >
              Ir ao Painel TV
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1920px] mx-auto p-6 space-y-6 min-h-screen flex flex-col">
      {/* Header */}
      <header className="glass-header rounded-2xl px-6 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm border border-white/60">
        <div className="flex items-center gap-3">
          <button
            onClick={() => (window.location.hash = '#/admin')}
            className="h-10 w-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center shadow-xs border border-slate-200 transition cursor-pointer active:scale-95"
            title="Voltar ao Painel Admin"
          >
            <ArrowLeft className="h-5 w-5 text-slate-700" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 font-display flex items-center gap-2">
              Logs do Sistema <span className="text-[#007b3f] font-medium">Auditoria Completa</span>
            </h1>
            <p className="text-xs text-slate-500 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Acesso exclusivo autenticado: <span className="font-mono text-slate-700">{userEmail}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => loadLogs(false, 0)}
            disabled={loading}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Atualizar
          </button>
          <button
            onClick={() => exportAuditLogsCsv(logs)}
            disabled={logs.length === 0}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <Download className="h-4 w-4" />
            Exportar CSV ({logs.length})
          </button>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 border-slate-200/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Encontrado (Filtros)
          </p>
          <p className="text-3xl font-black text-slate-900 font-display mt-1">{totalCount}</p>
          <p className="text-xs text-slate-500 mt-1">Registros imutáveis armazenados no Supabase</p>
        </Card>

        <Card className="p-5 border-slate-200/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Eventos Hoje (Carregados)
          </p>
          <p className="text-3xl font-black text-emerald-700 font-display mt-1">{todayCount}</p>
          <p className="text-xs text-slate-500 mt-1">Alterações e acessos registrados hoje</p>
        </Card>

        <Card className="p-5 border-slate-200/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Última Atividade
          </p>
          {logs[0] ? (
            <>
              <p className="text-sm font-extrabold text-slate-900 mt-1 truncate" title={logs[0].summary}>
                {logs[0].summary}
              </p>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {logs[0].actor_email} · {formatDateTime(logs[0].created_at)}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold text-slate-400 mt-2">Nenhum evento carregado</p>
          )}
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-5 border-slate-200/60 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-500" />
            Filtros de Auditoria
          </h2>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por usuário, consultor, curso, resumo ou ID..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">Todas as entidades</option>
            <option value="consultants">Consultores</option>
            <option value="announcements">Recados</option>
            <option value="course_sales">Cursos</option>
            <option value="auth">Autenticação</option>
            <option value="system">Sistema</option>
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">Todas as ações</option>
            <option value="INSERT">INSERT (Criação)</option>
            <option value="UPDATE">UPDATE (Alteração)</option>
            <option value="DELETE">DELETE (Exclusão)</option>
            <option value="LOGIN">LOGIN</option>
            <option value="LOGOUT">LOGOUT</option>
            <option value="CREATE_ADMIN">CREATE_ADMIN</option>
            <option value="RESET_DASHBOARD">RESET_DASHBOARD</option>
            <option value="TOGGLE_SIMULATION">TOGGLE_SIMULATION</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                title="Data inicial"
                className="w-full pl-8 pr-2 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="relative">
              <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                title="Data final"
                className="w-full pl-8 pr-2 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Não foi possível carregar os logs do Supabase</p>
            <p className="text-xs text-amber-800 font-mono">{errorMsg}</p>
            <p className="text-xs text-amber-800">
              Se ainda não aplicou o SQL de auditoria, execute o arquivo{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-bold">supabase/audit_logs.sql</code> no
              SQL Editor do seu projeto Supabase.
            </p>
          </div>
        </div>
      )}

      {/* Logs Table */}
      <Card className="border-slate-200/60 overflow-hidden flex-1 flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Data / Hora</th>
                <th className="py-3.5 px-4">Usuário</th>
                <th className="py-3.5 px-4">Ação</th>
                <th className="py-3.5 px-4">Entidade / Alvo</th>
                <th className="py-3.5 px-4">Resumo</th>
                <th className="py-3.5 px-4">Origem</th>
                <th className="py-3.5 px-4 text-right">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold">
                    Carregando registros de auditoria...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold">
                    Nenhum log encontrado para os filtros atuais.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-mono text-slate-600">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-slate-800">
                      {log.actor_email}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border',
                          ACTION_BADGE_MAP[log.action] || 'bg-slate-100 text-slate-700 border-slate-200'
                        )}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-800">
                          {ENTITY_LABEL_MAP[log.entity] || log.entity}
                        </span>
                        {(log.entity_label || log.entity_id) && (
                          <span className="text-[11px] text-slate-500 truncate max-w-[180px]">
                            {log.entity_label || `#${log.entity_id}`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 max-w-md">
                      <p className="font-medium line-clamp-2">{log.summary}</p>
                      {log.changed_fields && log.changed_fields.length > 0 && (
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          Campos: {log.changed_fields.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {log.source === 'db_trigger' ? 'Trigger BD' : 'App'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Ver
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {logs.length < totalCount && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-500">
              Exibindo {logs.length} de {totalCount} registros
            </span>
            <button
              onClick={() => loadLogs(true, logs.length)}
              disabled={loadingMore}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? 'Carregando...' : 'Carregar mais'}
            </button>
          </div>
        )}
      </Card>

      {/* Detail Diff Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        {selectedLog && (
          <DialogContent
            className="max-w-4xl max-h-[88vh] overflow-y-auto"
            onClose={() => setSelectedLog(null)}
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 flex-wrap">
                <span>Detalhes do Log #{selectedLog.id}</span>
                <span
                  className={cn(
                    'inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border',
                    ACTION_BADGE_MAP[selectedLog.action] || 'bg-slate-100 text-slate-700 border-slate-200'
                  )}
                >
                  {selectedLog.action}
                </span>
              </DialogTitle>
              <DialogDescription>{selectedLog.summary}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Data / Hora</span>
                  <p className="font-mono font-semibold text-slate-800 mt-0.5">
                    {formatDateTime(selectedLog.created_at)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Usuário</span>
                  <p className="font-semibold text-slate-800 mt-0.5 break-all">
                    {selectedLog.actor_email}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Entidade / ID</span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {ENTITY_LABEL_MAP[selectedLog.entity] || selectedLog.entity}{' '}
                    {selectedLog.entity_id ? `(#${selectedLog.entity_id})` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Origem</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedLog.source}</p>
                </div>
              </div>

              {selectedLog.changed_fields && selectedLog.changed_fields.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-600 mr-1">Campos alterados:</span>
                  {selectedLog.changed_fields.map((field) => (
                    <span
                      key={field}
                      className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-semibold"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <h4 className="font-extrabold text-red-700 uppercase text-[11px] tracking-wider">
                    Antes (old_data)
                  </h4>
                  <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-80 border border-slate-800">
                    {selectedLog.old_data ? JSON.stringify(selectedLog.old_data, null, 2) : 'null'}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-extrabold text-emerald-700 uppercase text-[11px] tracking-wider">
                    Depois (new_data)
                  </h4>
                  <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-80 border border-slate-800">
                    {selectedLog.new_data ? JSON.stringify(selectedLog.new_data, null, 2) : 'null'}
                  </pre>
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}


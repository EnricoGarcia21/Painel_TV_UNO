import { supabase } from './supabaseClient';

export const LOG_VIEWER_EMAIL = 'enricogarcia@unoeste.br';

export function isAuditOwner(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === LOG_VIEWER_EMAIL;
}

export type AuditAction =
  | 'INSERT'
  | 'UPDATE'
  | 'DELETE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'CREATE_ADMIN'
  | 'RESET_DASHBOARD'
  | 'TOGGLE_SIMULATION'
  | string;

export interface AuditLogEntry {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_email: string;
  action: AuditAction;
  entity: string;
  entity_id: string | null;
  entity_label: string | null;
  summary: string;
  changed_fields: string[] | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  source: 'db_trigger' | 'app_event' | string;
}

export interface AuditLogFilters {
  search?: string;
  entity?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  offset?: number;
  limit?: number;
}

export interface LogAppEventParams {
  action: AuditAction;
  entity: 'auth' | 'system' | 'consultants' | 'announcements' | 'course_sales';
  entityId?: string | number | null;
  entityLabel?: string | null;
  summary: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
}

/**
 * Registra um evento de aplicacao na tabela audit_logs atraves da RPC segura.
 * Falhas nao bloqueiam o fluxo principal do painel.
 */
export async function logAppEvent(params: LogAppEventParams): Promise<void> {
  try {
    const { error } = await supabase.rpc('log_app_event', {
      p_action: params.action,
      p_entity: params.entity,
      p_entity_id: params.entityId != null ? String(params.entityId) : null,
      p_entity_label: params.entityLabel ?? null,
      p_summary: params.summary,
      p_old_data: params.oldData ?? null,
      p_new_data: params.newData ?? null,
    });

    if (error) {
      console.warn('Nao foi possivel registrar evento em audit_logs:', error.message);
    }
  } catch (err) {
    console.warn('Erro ao registrar evento em audit_logs:', err);
  }
}

/**
 * Busca logs de auditoria com filtros e paginacao.
 * A politica RLS no Supabase garante que apenas enricogarcia@unoeste.br receba registros.
 */
export async function fetchAuditLogs(filters: AuditLogFilters = {}): Promise<{
  logs: AuditLogEntry[];
  totalCount: number;
  error: string | null;
}> {
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  let query = supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (filters.entity && filters.entity !== 'all') {
    query = query.eq('entity', filters.entity);
  }

  if (filters.action && filters.action !== 'all') {
    query = query.eq('action', filters.action);
  }

  if (filters.dateFrom) {
    query = query.gte('created_at', `${filters.dateFrom}T00:00:00`);
  }

  if (filters.dateTo) {
    query = query.lte('created_at', `${filters.dateTo}T23:59:59.999`);
  }

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[%_,()]/g, '');
    if (escaped) {
      query = query.or(
        `actor_email.ilike.%${escaped}%,summary.ilike.%${escaped}%,entity_label.ilike.%${escaped}%,entity_id.ilike.%${escaped}%`
      );
    }
  }

  const { data, count, error } = await query;

  if (error) {
    return {
      logs: [],
      totalCount: 0,
      error: error.message,
    };
  }

  return {
    logs: (data || []) as AuditLogEntry[],
    totalCount: count ?? 0,
    error: null,
  };
}

function escapeCsvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  const sanitized = text.replace(/"/g, '""');
  return `"${sanitized}"`;
}

/**
 * Exporta os logs carregados/filtrados para um arquivo CSV compativel com Excel.
 */
export function exportAuditLogsCsv(logs: AuditLogEntry[]): void {
  const headers = [
    'ID',
    'Data/Hora',
    'Usuario',
    'Acao',
    'Entidade',
    'ID Registro',
    'Alvo',
    'Resumo',
    'Campos Alterados',
    'Origem',
    'Antes (JSON)',
    'Depois (JSON)',
  ];

  const rows = logs.map((log) => [
    log.id,
    new Date(log.created_at).toLocaleString('pt-BR'),
    log.actor_email,
    log.action,
    log.entity,
    log.entity_id ?? '',
    log.entity_label ?? '',
    log.summary,
    (log.changed_fields || []).join('; '),
    log.source,
    log.old_data ? JSON.stringify(log.old_data) : '',
    log.new_data ? JSON.stringify(log.new_data) : '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  link.href = url;
  link.setAttribute('download', `logs-sistema-unoeste-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key) : null;
export type Kind = 'products' | 'customers' | 'suppliers' | 'expenses' | 'sales' | 'purchases' | 'stock' | 'activity';
export type Item = { id: string; name: string; qty: number; unit: number };
export type Values = {
  name: string; email?: string; phone?: string; address?: string; logo?: string; image?: string;
  sku?: string; category?: string; price?: number; stock?: number; minimum?: number; active?: boolean;
  amount?: number; date?: string; cost?: number; total?: number; subtotal?: number; discount?: number;
  status?: string; reason?: string; party?: string; payment?: string; currency?: string; items?: Item[];
  target?: string; detail?: string; source?: string; delta?: number;
};
export type Entry = { id: string; kind: Kind; data: Values; created_at: string; actor: string | null };
export type Business = { id: string; name: string; currency: string; is_demo: boolean; settings: Partial<Values> };
export type Member = { business_id: string; user_id: string; role: 'admin' | 'employee'; email: string };

export const payments = ['Efectivo', 'Tarjeta', 'Transferencia'];
export const currencies = ['DOP', 'USD', 'EUR'];
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone:'America/Santo_Domingo' });
export const formatMoney = (value: number, currency: string) => new Intl.NumberFormat('es-DO', {
  style: 'currency', currency, minimumFractionDigits: 2
}).format(value);
export const formatDate = (value: string) => new Intl.DateTimeFormat('es-DO', {
  dateStyle: 'medium', timeZone: 'America/Santo_Domingo'
}).format(new Date(value.length===10 ? value+'T12:00:00-04:00' : value));

export async function operation(business: string | null, action: string, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase!.rpc('cf_workspace', { business, action, payload });
  if (error) throw new Error(error.code === '23505' ? 'Ya existe un registro con ese SKU o identificador.' : error.message);
  return data as string | null;
}

export function exportSales(rows: Entry[]) {
  const cell = (value: string | number) => {
    const text = String(value);
    return '"' + (/^[\s]*[=+\-@]/.test(text) ? "'" : '') + text.replaceAll('"','""') + '"';
  };
  const data = [
    ['ID','Fecha','Cliente','Moneda','Total','Estado','Método de pago'],
    ...rows.map(({ id, created_at, data }) => [id, created_at, data.name, data.currency ?? 'DOP', data.total ?? 0, data.status ?? '', data.payment ?? ''])
  ];
  const url = URL.createObjectURL(new Blob(['\uFEFF'+data.map(row => row.map(cell).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'commerceflow-ventas.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

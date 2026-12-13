export const asArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};
export const errMsg = (e, fallback = 'Something went wrong. Please try again.') => {
  const d = e?.response?.data;
  if (typeof d?.detail === 'string') return d.detail;
  if (Array.isArray(d?.detail)) return d.detail.map((x) => x.msg || JSON.stringify(x)).join(', ');
  return d?.message || e?.message || fallback;
};
export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
export const fmtDateTime = (v) => (v ? new Date(v).toLocaleString() : '—');
export const fmtMoney = (v) => `Rs ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
export const fmtNum = (v, suffix = '') => (v === null || v === undefined || v === '' ? '—' : `${Number(v).toLocaleString()}${suffix}`);
export const titleCase = (v) => String(v ?? '—').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const normalizeCounts = (v) => {
  if (Array.isArray(v)) return v.map((x) => ({ name: titleCase(x.name ?? x.category ?? x.status ?? x.label), value: Number(x.value ?? x.total ?? x.count ?? x.amount ?? 0) }));
  if (v && typeof v === 'object') return Object.entries(v).map(([name, value]) => ({ name: titleCase(name), value: Number(value?.total ?? value?.count ?? value ?? 0) }));
  return [];
};
export const cleanPayload = (values, fields = []) => {
  const out = {};
  Object.entries(values).forEach(([k, v]) => {
    if (v === '' || v === null || v === undefined) return;
    const f = fields.find((x) => x.name === k);
    out[k] = f?.type === 'number' || f?.numeric ? Number(v) : v;
  });
  return out;
};
export const CHART_COLORS = ['#16a34a', '#65a30d', '#0891b2', '#d97706', '#7c3aed', '#db2777', '#0d9488', '#ea580c'];

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import api from '../services/api';
import { asArray, cleanPayload, errMsg } from '../utils/helpers';
import DataTable from './DataTable';
import { FormInput, SelectInput, TextAreaInput } from './FormFields';
import { ConfirmationDialog, ErrorState, LoadingSpinner, Modal, Pagination, SearchBar } from './ui';
import { useToast } from './Toast';

const PAGE_SIZE = 10;

/**
 * Reusable CRUD table + modal form.
 * fields: [{name,label,type:'text|number|date|select|textarea',options,step,placeholder,required}]
 */
export default function CrudManager({
  title, singular, endpoint, queryKey, params, columns, fields, schema,
  searchKeys = ['name'], emptyDescription, extraInvalidate = [], headerExtra, hideHeader,
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const list = useQuery({
    queryKey: [queryKey, params || {}],
    queryFn: async () => asArray((await api.get(endpoint, { params })).data),
  });

  const defaults = useMemo(() => Object.fromEntries(fields.map((f) => [f.name, f.default ?? ''])), [fields]);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: defaults });

  useEffect(() => { setPage(1); }, [search, params]);

  const invalidate = () => [queryKey, 'dashboard-summary', ...extraInvalidate].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const save = useMutation({
    mutationFn: (values) => {
      const payload = cleanPayload(values, fields);
      return editing ? api.put(`${endpoint}/${editing.id}`, payload) : api.post(endpoint, payload);
    },
    onSuccess: () => { invalidate(); setModalOpen(false); setEditing(null); toast.success(`${singular} ${editing ? 'updated' : 'added'} successfully.`); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`${endpoint}/${id}`),
    onSuccess: () => { invalidate(); setDeleting(null); toast.success(`${singular} deleted.`); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const openCreate = () => { setEditing(null); reset(defaults); setModalOpen(true); };
  const openEdit = (row) => {
    setEditing(row);
    reset(Object.fromEntries(fields.map((f) => {
      let v = row[f.name] ?? '';
      if (f.type === 'date' && v) v = String(v).slice(0, 10);
      return [f.name, v];
    })));
    setModalOpen(true);
  };

  const filtered = (list.data || []).filter((row) =>
    !search.trim() || searchKeys.some((k) => String(row[k] ?? '').toLowerCase().includes(search.toLowerCase())));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      {!hideHeader && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder={`Search ${title.toLowerCase()}…`} />
          {headerExtra}
          <button className="btn-primary ms-auto" onClick={openCreate}><Plus className="h-4 w-4" />Add {singular}</button>
        </div>
      )}
      {hideHeader && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder={`Search ${title.toLowerCase()}…`} />
          {headerExtra}
          <button className="btn-primary ms-auto" onClick={openCreate}><Plus className="h-4 w-4" />Add {singular}</button>
        </div>
      )}

      {list.isLoading ? <LoadingSpinner label={`Loading ${title.toLowerCase()}…`} />
        : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} />
        : (
          <>
            <DataTable columns={columns} rows={pageRows} onEdit={openEdit} onDelete={setDeleting}
              emptyTitle={search ? 'No matches found' : `No ${title.toLowerCase()} yet`}
              emptyDescription={search ? 'Try a different search term.' : emptyDescription}
              emptyAction={!search && <button className="btn-primary mt-2" onClick={openCreate}><Plus className="h-4 w-4" />Add {singular}</button>} />
            <Pagination page={page} totalPages={totalPages} onPage={setPage} />
          </>
        )}

      <Modal open={modalOpen} title={`${editing ? 'Edit' : 'Add'} ${singular}`} onClose={() => setModalOpen(false)} wide={fields.length > 5}>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4 sm:grid-cols-2" noValidate>
          {fields.map((f) => (
            <div key={f.name} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
              {f.type === 'select' ? (
                <SelectInput label={f.label} options={f.options || []} placeholder={f.placeholder || `Select ${f.label.toLowerCase()}`}
                  error={errors[f.name]} {...register(f.name)} />
              ) : f.type === 'textarea' ? (
                <TextAreaInput label={f.label} placeholder={f.placeholder} error={errors[f.name]} {...register(f.name)} />
              ) : (
                <FormInput label={f.label} type={f.type || 'text'} step={f.step} placeholder={f.placeholder}
                  error={errors[f.name]} {...register(f.name)} />
              )}
            </div>
          ))}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : editing ? 'Save changes' : `Add ${singular}`}</button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog open={!!deleting} title={`Delete ${singular.toLowerCase()}?`}
        message={`This will permanently delete "${deleting?.name || deleting?.crop_name || deleting?.category || 'this record'}". This cannot be undone.`}
        loading={remove.isPending} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id)} />
    </div>
  );
}

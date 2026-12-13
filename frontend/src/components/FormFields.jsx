import { forwardRef } from 'react';

export const FormInput = forwardRef(function FormInput({ label, error, id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <div>
      {label && <label className="label" htmlFor={inputId}>{label}</label>}
      <input id={inputId} ref={ref} className="input" aria-invalid={!!error} {...props} />
      {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{error.message || error}</p>}
    </div>
  );
});

export const SelectInput = forwardRef(function SelectInput({ label, error, options = [], placeholder = 'Select…', id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <div>
      {label && <label className="label" htmlFor={inputId}>{label}</label>}
      <select id={inputId} ref={ref} className="input" aria-invalid={!!error} {...props}>
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{error.message || error}</p>}
    </div>
  );
});

export const TextAreaInput = forwardRef(function TextAreaInput({ label, error, id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <div>
      {label && <label className="label" htmlFor={inputId}>{label}</label>}
      <textarea id={inputId} ref={ref} rows={3} className="input" aria-invalid={!!error} {...props} />
      {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{error.message || error}</p>}
    </div>
  );
});

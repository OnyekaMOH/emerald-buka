import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { inputClass } from './form-styles';
import { addOnFormSchema } from './meal-form-schema';

interface AddOnEditorProps {
  /** Makes the input ids unique when several editors are on the page, for example "new" */
  idPrefix: string;
  initialName?: string;
  initialPrice?: string;
  submitLabel: string;
  saving: boolean;
  onSave: (fields: { name: string; price: number }) => void;
  onCancel?: () => void;
}

/**
 * A tiny two-field form (name and price) used to ADD an extra and to EDIT one.
 * Plain controlled inputs are enough here; the main meal form uses React Hook Form.
 * It still uses the same Zod rules as everything else.
 */
export function AddOnEditor({
  idPrefix,
  initialName = '',
  initialPrice = '',
  submitLabel,
  saving,
  onSave,
  onCancel,
}: AddOnEditorProps) {
  const [name, setName] = useState(initialName);
  const [price, setPrice] = useState(initialPrice);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = addOnFormSchema.safeParse({ name, price });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Check the details and try again.');
      return;
    }
    setError(null);
    onSave({ name: result.data.name, price: Number(result.data.price) });
  };

  const nameId = `${idPrefix}-name`;
  const priceId = `${idPrefix}-price`;
  const errorId = `${idPrefix}-error`;

  return (
    <form noValidate onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 space-y-1.5">
          <label htmlFor={nameId} className="text-sm font-semibold">
            Extra name
          </label>
          <input
            id={nameId}
            type="text"
            value={name}
            maxLength={60}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="w-32 space-y-1.5">
          <label htmlFor={priceId} className="text-sm font-semibold">
            Price (₦)
          </label>
          <input
            id={priceId}
            type="text"
            inputMode="numeric"
            value={price}
            maxLength={6}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setPrice(event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" loading={saving}>
            {submitLabel}
          </Button>
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

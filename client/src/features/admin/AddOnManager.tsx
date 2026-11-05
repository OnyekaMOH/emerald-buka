import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { MAX_ADD_ONS_PER_MEAL } from '../../api/admin-menu-types';
import type { AdminMeal } from '../../api/admin-menu-types';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
import { formatNaira } from '../../lib/format';
import { adminErrorText } from './admin-errors';
import { AddOnEditor } from './AddOnEditor';
import { useAddAddOn, useRemoveAddOn, useUpdateAddOn } from './useAdminMenu';

/** The extras (sides and add-ons) of ONE meal: list, edit, in stock, remove, and add a new one */
export function AddOnManager({ meal }: { meal: AdminMeal }) {
  const add = useAddAddOn();
  const update = useUpdateAddOn();
  const remove = useRemoveAddOn();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  // Changing this number gives the "new extra" form a fresh start (empty fields) after saving
  const [newFormKey, setNewFormKey] = useState(0);

  const busy = add.isPending || update.isPending || remove.isPending;
  const error = add.error ?? update.error ?? remove.error;
  const atLimit = meal.addOns.length >= MAX_ADD_ONS_PER_MEAL;

  return (
    <section aria-labelledby="extras-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="extras-heading" className="text-xl font-extrabold">
          Extras and add-ons
        </h2>
        <p className="text-sm text-muted-foreground">
          Customers can tick these on the meal page. Up to {MAX_ADD_ONS_PER_MEAL} per meal. Removing
          an extra does not change old orders.
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {adminErrorText(error)}
        </p>
      ) : null}

      {meal.addOns.length === 0 ? (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          This meal has no extras yet.
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {meal.addOns.map((addOn) => (
            <li key={addOn.id} className="p-4">
              {editingId === addOn.id ? (
                <AddOnEditor
                  idPrefix={`edit-${addOn.id}`}
                  initialName={addOn.name}
                  initialPrice={String(addOn.price)}
                  submitLabel="Save"
                  saving={update.isPending}
                  onCancel={() => setEditingId(null)}
                  onSave={(fields) =>
                    update.mutate(
                      {
                        mealId: meal.id,
                        addOnId: addOn.id,
                        fields: { ...fields, isAvailable: addOn.isAvailable },
                      },
                      { onSuccess: () => setEditingId(null) },
                    )
                  }
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="font-semibold">{addOn.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {addOn.price === 0 ? 'Free' : formatNaira(addOn.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch
                      label={`In stock: ${addOn.name}`}
                      checked={addOn.isAvailable}
                      disabled={busy}
                      onChange={(next) =>
                        update.mutate({
                          mealId: meal.id,
                          addOnId: addOn.id,
                          fields: { name: addOn.name, price: addOn.price, isAvailable: next },
                        })
                      }
                    />
                    <span aria-hidden="true" className="text-sm">
                      In stock
                    </span>
                  </div>

                  {removingId === addOn.id ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">Remove this extra?</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={remove.isPending}
                        onClick={() =>
                          remove.mutate(
                            { mealId: meal.id, addOnId: addOn.id },
                            { onSettled: () => setRemovingId(null) },
                          )
                        }
                      >
                        Yes, remove
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRemovingId(null)}>
                        Keep it
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        aria-label={`Edit ${addOn.name}`}
                        onClick={() => setEditingId(addOn.id)}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`Remove ${addOn.name}`}
                        onClick={() => setRemovingId(addOn.id)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-3 rounded-2xl border border-dashed p-4">
        <h3 className="text-base font-bold">Add an extra</h3>
        {atLimit ? (
          <p className="text-sm text-muted-foreground">
            This meal already has {MAX_ADD_ONS_PER_MEAL} extras. Remove one to add another.
          </p>
        ) : (
          <AddOnEditor
            key={newFormKey}
            idPrefix="new-extra"
            submitLabel="Add extra"
            saving={add.isPending}
            onSave={(fields) =>
              add.mutate(
                { mealId: meal.id, fields: { ...fields, isAvailable: true } },
                { onSuccess: () => setNewFormKey((key) => key + 1) },
              )
            }
          />
        )}
      </div>
    </section>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { Category } from '@buka/shared';
import { Button } from '../../components/ui/Button';
import { FormField } from './FormField';
import { checkboxClass, describedBy, inputClass, textareaClass } from './form-styles';
import { mealFormSchema } from './meal-form-schema';
import type { MealFormValues } from './meal-form-schema';

interface MealFormProps {
  categories: Category[];
  defaultValues: MealFormValues;
  submitLabel: string;
  saving: boolean;
  onSubmit: (values: MealFormValues) => void;
}

const checkboxRow = 'flex items-center gap-3 rounded-xl border bg-card p-3.5 text-sm font-medium';

/** The add / edit meal form: React Hook Form for the fields, the Zod schema for the rules */
export function MealForm({
  categories,
  defaultValues,
  submitLabel,
  saving,
  onSubmit,
}: MealFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MealFormValues>({ resolver: zodResolver(mealFormSchema), defaultValues });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormField id="meal-name" label="Meal name" error={errors.name?.message}>
        <input
          id="meal-name"
          type="text"
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('meal-name', false, Boolean(errors.name))}
          className={inputClass}
          {...register('name')}
        />
      </FormField>

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField id="meal-category" label="Category" error={errors.categoryId?.message}>
          <select
            id="meal-category"
            aria-invalid={errors.categoryId ? true : undefined}
            aria-describedby={describedBy('meal-category', false, Boolean(errors.categoryId))}
            className={inputClass}
            {...register('categoryId')}
          >
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="meal-price"
          label="Price (₦)"
          hint="In naira, digits only, for example 2500."
          error={errors.price?.message}
        >
          <input
            id="meal-price"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={errors.price ? true : undefined}
            aria-describedby={describedBy('meal-price', true, Boolean(errors.price))}
            className={inputClass}
            {...register('price')}
          />
        </FormField>
      </div>

      <FormField
        id="meal-description"
        label="Description"
        hint="One or two sentences customers will read."
        error={errors.description?.message}
      >
        <textarea
          id="meal-description"
          rows={4}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy('meal-description', true, Boolean(errors.description))}
          className={textareaClass}
          {...register('description')}
        />
      </FormField>

      <FormField
        id="meal-image"
        label="Photo path (optional)"
        hint="Put the photo in client/public/images/meals/ and type its path, for example /images/meals/jollof-rice.jpg. Leave empty to show the placeholder."
        error={errors.imageUrl?.message}
      >
        <input
          id="meal-image"
          type="text"
          autoComplete="off"
          aria-invalid={errors.imageUrl ? true : undefined}
          aria-describedby={describedBy('meal-image', true, Boolean(errors.imageUrl))}
          className={inputClass}
          {...register('imageUrl')}
        />
      </FormField>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Details</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={checkboxRow}>
            <input type="checkbox" className={checkboxClass} {...register('isSpicy')} />
            Spicy
          </label>
          <label className={checkboxRow}>
            <input type="checkbox" className={checkboxClass} {...register('isVegetarian')} />
            Vegetarian
          </label>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Availability</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={checkboxRow}>
            <input type="checkbox" className={checkboxClass} {...register('isAvailable')} />
            In stock (customers can order it)
          </label>
          <label className={checkboxRow}>
            <input type="checkbox" className={checkboxClass} {...register('isVisible')} />
            Show on the customer menu
          </label>
        </div>
      </fieldset>

      <Button type="submit" size="lg" loading={saving}>
        {submitLabel}
      </Button>
    </form>
  );
}

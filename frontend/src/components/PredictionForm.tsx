import type { FieldSpec, FormValues } from "../utils/formSchemas";
import { NumberInputField } from "./Primitives";

interface PredictionFormProps {
  fields: FieldSpec[];
  values: FormValues;
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
  idPrefix: string;
}

export default function PredictionForm({ fields, values, errors, onChange, idPrefix }: PredictionFormProps) {
  const groups = [...new Set(fields.map((field) => field.group))];
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <fieldset key={group} className="rounded-xl border border-line/50 p-4">
          <legend className="px-2 text-xs font-semibold uppercase tracking-wide text-muted">{group}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields
              .filter((field) => field.group === group)
              .map((field) => (
                <NumberInputField
                  key={field.name}
                  id={`${idPrefix}-${field.name}`}
                  label={field.label}
                  unit={field.unit}
                  hint={field.hint}
                  step={field.step}
                  value={values[field.name] ?? ""}
                  error={errors[field.name]}
                  onChange={(value) => onChange(field.name, value)}
                />
              ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

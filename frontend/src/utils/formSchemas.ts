export interface FieldSpec {
  name: string;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
  hint: string;
  group: string;
  integer?: boolean;
}

export const SOH_FIELDS: FieldSpec[] = [
  { name: "cycle_number", label: "Discharge cycle number", unit: "", step: 1, min: 1, max: 5000, hint: "Count of discharge cycles so far", group: "Cycle", integer: true },
  { name: "discharge_duration_s", label: "Discharge duration", unit: "s", step: 1, min: 1, max: 20000, hint: "Time from start to cut-off voltage", group: "Discharge" },
  { name: "mean_voltage", label: "Mean voltage", unit: "V", step: 0.001, min: 2.01, max: 4.49, hint: "Average terminal voltage while discharging", group: "Discharge" },
  { name: "min_voltage", label: "Minimum voltage", unit: "V", step: 0.001, min: 0.51, max: 4.49, hint: "Lowest voltage reached", group: "Discharge" },
  { name: "voltage_std", label: "Voltage variation", unit: "V", step: 0.001, min: 0, max: 2, hint: "Standard deviation of voltage", group: "Discharge" },
  { name: "mean_current", label: "Mean current", unit: "A", step: 0.001, min: -10, max: 10, hint: "Negative while discharging", group: "Discharge" },
  { name: "mean_temperature", label: "Mean temperature", unit: "°C", step: 0.01, min: -20, max: 80, hint: "Average cell temperature while discharging", group: "Temperature" },
  { name: "max_temperature", label: "Maximum temperature", unit: "°C", step: 0.01, min: -20, max: 100, hint: "Peak cell temperature while discharging", group: "Temperature" },
  { name: "temperature_rise", label: "Temperature rise", unit: "°C", step: 0.01, min: -10, max: 60, hint: "Peak minus starting temperature", group: "Temperature" },
  { name: "charge_duration_s", label: "Preceding charge duration", unit: "s", step: 1, min: 1, max: 100000, hint: "Duration of the charge before this discharge", group: "Charging" },
  { name: "charge_mean_temperature", label: "Charge mean temperature", unit: "°C", step: 0.01, min: -20, max: 80, hint: "Average temperature while charging", group: "Charging" },
  { name: "charge_max_temperature", label: "Charge max temperature", unit: "°C", step: 0.01, min: -20, max: 100, hint: "Peak temperature while charging", group: "Charging" },
];

export const RUL_FIELDS: FieldSpec[] = [
  { name: "cycle_number", label: "Discharge cycle number", unit: "", step: 1, min: 6, max: 5000, hint: "At least 6 so a 5-cycle history exists", group: "Cycle", integer: true },
  { name: "current_capacity_ah", label: "Current capacity", unit: "Ah", step: 0.0001, min: 0.01, max: 10, hint: "Measured capacity of the latest discharge", group: "Capacity history" },
  { name: "reference_capacity_ah", label: "Reference (initial) capacity", unit: "Ah", step: 0.0001, min: 0.01, max: 10, hint: "Median capacity of the first 3 discharges", group: "Capacity history" },
  { name: "previous_capacity_ah", label: "Previous-cycle capacity", unit: "Ah", step: 0.0001, min: 0.01, max: 10, hint: "Capacity one discharge earlier", group: "Capacity history" },
  { name: "rolling_mean_capacity_ah", label: "Rolling mean capacity", unit: "Ah", step: 0.0001, min: 0.01, max: 10, hint: "Mean of the last 5 capacities", group: "Capacity history" },
  { name: "capacity_five_cycles_ago_ah", label: "Capacity 5 cycles ago", unit: "Ah", step: 0.0001, min: 0.01, max: 10, hint: "Used to compute the degradation rate", group: "Capacity history" },
  { name: "mean_temperature", label: "Mean temperature", unit: "°C", step: 0.01, min: -20, max: 80, hint: "Average temperature while discharging", group: "Operating conditions" },
  { name: "max_temperature", label: "Maximum temperature", unit: "°C", step: 0.01, min: -20, max: 100, hint: "Peak temperature while discharging", group: "Operating conditions" },
  { name: "discharge_duration_s", label: "Discharge duration", unit: "s", step: 1, min: 1, max: 20000, hint: "Time from start to cut-off voltage", group: "Operating conditions" },
];

export type FormValues = Record<string, string>;

export function valuesFromExample(example: Record<string, number>, fields: FieldSpec[]): FormValues {
  return Object.fromEntries(fields.map((field) => [field.name, example[field.name] !== undefined ? String(example[field.name]) : ""]));
}

export function emptyValues(fields: FieldSpec[]): FormValues {
  return Object.fromEntries(fields.map((field) => [field.name, ""]));
}

export function validateValues(values: FormValues, fields: FieldSpec[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const raw = values[field.name]?.trim() ?? "";
    if (raw === "") {
      errors[field.name] = "Required";
      continue;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) errors[field.name] = "Enter a valid number";
    else if (field.integer && !Number.isInteger(parsed)) errors[field.name] = "Must be a whole number";
    else if (parsed < field.min || parsed > field.max) errors[field.name] = `Must be between ${field.min} and ${field.max}`;
  }
  return errors;
}

export function toPayload(values: FormValues, fields: FieldSpec[]): Record<string, number> {
  return Object.fromEntries(fields.map((field) => [field.name, Number(values[field.name])]));
}

import { QuantityStepper } from "@/components/QuantityStepper";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** How many of each size to take from the godown. */
export function GodownFields({
  max,
  values,
  onChange,
  onTruck,
}: {
  max: Record<string, number>;
  values: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  onTruck?: Record<string, number>;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 font-medium">{t("Take from the godown")}</legend>
      {Object.keys(max).map((type) => (
        <QuantityStepper
          key={type}
          type={type}
          hint={
            onTruck
              ? t("{{ordered}} ordered, {{count}} spare on your truck", { ordered: max[type], count: onTruck[type] ?? 0 })
              : t("{{count}} missing on your truck", { count: max[type] })
          }
          value={values[type] ?? 0}
          max={max[type]}
          onChange={(qty) => onChange({ ...values, [type]: qty })}
        />
      ))}
    </fieldset>
  );
}

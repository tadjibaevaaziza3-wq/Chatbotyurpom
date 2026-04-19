import { db, schema } from "@/db/client";
import { updatePricing } from "./actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [pc] = await db.select().from(schema.pricingConfig).limit(1);

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-xl font-semibold">Settings</h1>
      <form action={updatePricing} className="space-y-4">
        <Field
          label="Anthropic markup multiplier"
          name="anthropicMarkupMultiplier"
          defaultValue={pc?.anthropicMarkupMultiplier ?? "2.0"}
          step="0.1"
        />
        <Field
          label="Replicate markup multiplier"
          name="replicateMarkupMultiplier"
          defaultValue={pc?.replicateMarkupMultiplier ?? "2.0"}
          step="0.1"
        />
        <Field
          label="Default trial credits (USD)"
          name="defaultTrialCreditsUsd"
          defaultValue={pc?.defaultTrialCreditsUsd ?? "1.0"}
          step="0.1"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="autoRunEnabled"
            defaultChecked={pc?.autoRunEnabled ?? true}
          />
          Auto-run scheduler
        </label>
        <button className="rounded bg-black text-white px-3 py-2 text-sm">
          Save
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  defaultValue,
  step,
}: {
  label: string;
  name: string;
  defaultValue: string | number;
  step?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-700">{label}</span>
      <input
        name={name}
        type="number"
        step={step}
        defaultValue={String(defaultValue)}
        className="border rounded px-2 py-1"
        required
      />
    </label>
  );
}

import { EffortMark } from "@/components/Logo";
import { EFFORT_TIERS } from "@/lib/models";

export default function EffortLevels() {
  return (
    <ol className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {EFFORT_TIERS.map((t, i) => (
        <li key={t.id} className="flex gap-4 lg:block">
          <EffortMark rings={i + 1} className="h-14 w-14 shrink-0 text-beam-500 lg:h-20 lg:w-20" />
          <div className="lg:mt-4">
            <h3 className="text-lg font-semibold text-ink">{t.name}</h3>
            <p className="mt-1 text-sm text-ink-soft">{t.blurb}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

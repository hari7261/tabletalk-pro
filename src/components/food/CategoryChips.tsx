import { categories } from "@/lib/menu-data";

export function CategoryChips({
  active,
  onChange,
}: {
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange(c.id)}
          className={`press shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
            active === c.id
              ? "border-primary bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
              : "border-border bg-card text-muted-foreground hover:border-secondary"
          }`}
        >
          <span className="mr-1.5">{c.emoji}</span>
          {c.label}
        </button>
      ))}
    </div>
  );
}
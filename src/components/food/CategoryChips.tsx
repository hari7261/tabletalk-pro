import type { Category } from "@/lib/menu-data";

interface CategoryChipsProps {
  categories: Category[];
  activeCategory: string;
  onSelectCategory: (id: string) => void;
}

export function CategoryChips({ categories, activeCategory, onSelectCategory }: CategoryChipsProps) {
  if (categories.length === 0) return null;

  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2">
      {categories.map((c) => {
        const active = activeCategory === c.id;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelectCategory(c.id)}
            className={`press flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
              active
                ? "gradient-warm text-primary-foreground shadow-warm"
                : "surface-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{c.emoji}</span>
            <span>{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}
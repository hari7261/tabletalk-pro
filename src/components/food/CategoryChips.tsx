import type { Category } from "@/lib/menu-data";

interface CategoryChipsProps {
  categories: Category[];
  activeCategory: string;
  onSelectCategory: (id: string) => void;
}

export function CategoryChips({ categories, activeCategory, onSelectCategory }: CategoryChipsProps) {
  if (categories.length === 0) return null;

  return (
    <div className="relative w-full">
      {/* Scrollable Container with horizontal fades */}
      <div className="no-scrollbar flex w-full gap-2.5 overflow-x-auto py-3 scroll-smooth [mask-image:linear-gradient(to_right,transparent,white_12px,white_calc(100%-12px),transparent)]">
        {categories.map((c) => {
          const active = activeCategory === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(c.id)}
              className={`press group flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold tracking-wide transition-all duration-300 ${
                active
                  ? "gradient-warm text-white shadow-[0_8px_20px_rgba(229,57,53,0.22)] scale-105"
                  : "bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/50 dark:border-slate-800/50 text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:border-slate-300/80"
              }`}
            >
              <span className="text-sm transition-transform duration-300 group-hover:scale-110">{c.emoji}</span>
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
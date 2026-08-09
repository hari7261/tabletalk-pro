import type { Category } from "@/lib/menu-data";

interface CategoryChipsProps {
  categories: Category[];
  activeCategory: string;
  onSelectCategory: (id: string) => void;
}

export function CategoryChips({ categories, activeCategory, onSelectCategory }: CategoryChipsProps) {
  if (categories.length === 0) return null;

  // Prepend the "All" category if it's not present in the list
  const list = categories.some((c) => c.id === "all")
    ? categories
    : [{ id: "all", label: "All", emoji: "🍽️" }, ...categories];

  return (
    <div className="relative w-full">
      {/* Scrollable Container with horizontal fades */}
      <div className="no-scrollbar flex w-full gap-5 overflow-x-auto py-4 px-2 scroll-smooth [mask-image:linear-gradient(to_right,transparent,white_12px,white_calc(100%-12px),transparent)]">
        {list.map((c) => {
          const active = activeCategory === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(c.id)}
              className="press group flex flex-col items-center gap-2.5 shrink-0 transition-all duration-300"
            >
              {/* Circular Icon Container */}
              <div
                className={`relative flex size-14 sm:size-16 items-center justify-center rounded-full transition-all duration-300 shadow-xs ${
                  active
                    ? "bg-orange-50 dark:bg-orange-950/20 border-2 border-orange-500 shadow-[0_4px_12px_rgba(249,115,22,0.15)] scale-105"
                    : "bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300"
                }`}
              >
                <span className="text-2xl sm:text-3xl transition-transform duration-300 group-hover:scale-110">
                  {c.emoji}
                </span>
              </div>

              {/* Label Text */}
              <span
                className={`text-[11px] sm:text-xs font-extrabold transition-colors duration-300 ${
                  active
                    ? "text-orange-600 dark:text-orange-400"
                    : "text-slate-600 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
                }`}
              >
                {c.label}
              </span>

              {/* Bottom active line indicator */}
              {active && (
                <div className="h-0.5 w-8 rounded-full bg-orange-500 -mt-1 animate-in fade-in zoom-in-50 duration-300" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
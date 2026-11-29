import React, { useEffect, useRef } from 'react';
import type { Category } from '../../types';

interface CategoryTabsProps {
  categories: Category[];
  activeCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export const CategoryTabs: React.FC<CategoryTabsProps> = ({
  categories,
  activeCategoryId,
  onSelectCategory,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const activeBtn = buttonRefs.current[activeCategoryId];
    const container = scrollContainerRef.current;
    if (activeBtn && container) {
      const btnLeft = activeBtn.offsetLeft;
      const btnWidth = activeBtn.offsetWidth;
      const containerWidth = container.offsetWidth;
      container.scrollTo({
        left: Math.max(0, btnLeft - containerWidth / 2 + btnWidth / 2),
        behavior: 'smooth',
      });
    }
  }, [activeCategoryId]);

  if (categories.length === 0) return null;

  return (
    <nav
      aria-label="Categorías del menú"
      className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md"
    >
      <div
        ref={scrollContainerRef}
        className="no-scrollbar mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-3 sm:px-6"
      >
        {categories.map((cat) => {
          const isActive = cat.id === activeCategoryId;
          return (
            <button
              key={cat.id}
              ref={(el) => {
                buttonRefs.current[cat.id] = el;
              }}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`relative min-h-[48px] shrink-0 whitespace-nowrap px-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                isActive ? 'text-[var(--brand-primary)]' : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {cat.name}
              {isActive && (
                <span
                  className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-[var(--brand-primary)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

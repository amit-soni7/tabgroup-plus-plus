import { useState } from "react";

interface FilterBarProps {
  count: number;
}

export default function FilterBar({ count }: FilterBarProps) {
  const [sort, setSort] = useState<"all" | "newest">("all");

  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b border-tg-border">
      <button
        onClick={() => setSort("all")}
        className={`text-sm font-medium transition-colors ${
          sort === "all" ? "text-tg-accent" : "text-tg-text-secondary hover:text-tg-text"
        }`}
      >
        All ({count})
      </button>
      <button
        onClick={() => setSort("newest")}
        className={`text-sm font-medium transition-colors ${
          sort === "newest" ? "text-tg-accent" : "text-tg-text-secondary hover:text-tg-text"
        }`}
      >
        Newest
      </button>
    </div>
  );
}

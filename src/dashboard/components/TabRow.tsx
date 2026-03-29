import type { TabInfo } from "../../types/models";
import type { DragEvent } from "react";
import type { ViewMode } from "./ViewToggle";

interface TabRowProps {
  tab: TabInfo;
  index: number;
  onRemove?: (index: number) => void;
  viewMode?: ViewMode;
  draggable?: boolean;
  onDragStart?: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDragOver?: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDrop?: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDragLeave?: () => void;
  onDragEnd?: () => void;
}

function getTabSubtitle(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function TabRow({
  tab,
  index,
  onRemove,
  viewMode = "list",
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragLeave,
  onDragEnd,
}: TabRowProps) {
  const fallbackIcon = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%239aa0a6'><path d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z'/></svg>";
  // Use tab's favicon, or try Google's favicon service, or fall back to gray circle
  let icon = tab.favIconUrl;
  if (!icon) {
    try {
      const hostname = new URL(tab.url).hostname;
      if (hostname) {
        icon = `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`;
      }
    } catch {
      // invalid URL
    }
  }
  if (!icon) icon = fallbackIcon;
  const subtitle = getTabSubtitle(tab.url);

  if (viewMode === "grid") {
    return (
      <div
        draggable={draggable}
        onDragStart={(event) => onDragStart?.(event, index)}
        onDragOver={(event) => onDragOver?.(event, index)}
        onDrop={(event) => onDrop?.(event, index)}
        onDragLeave={onDragLeave}
        onDragEnd={onDragEnd}
        className="group rounded-xl border border-tg-border bg-tg-card p-3 transition-colors hover:bg-tg-hover"
      >
        <div className="flex items-start gap-3">
          <img
            src={icon}
            alt=""
            className="w-5 h-5 shrink-0 rounded-sm"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%239aa0a6'><path d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z'/></svg>";
            }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-tg-text line-clamp-2 break-words">
              {tab.title || tab.url}
            </p>
            <p className="mt-1 text-xs text-tg-text-secondary truncate">{subtitle}</p>
          </div>
          {onRemove && (
            <button
              onClick={() => onRemove(index)}
              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-tg-hover transition-all"
              title="Remove from group"
            >
              <svg className="w-3.5 h-3.5 text-tg-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      draggable={draggable}
      onDragStart={(event) => onDragStart?.(event, index)}
      onDragOver={(event) => onDragOver?.(event, index)}
      onDrop={(event) => onDrop?.(event, index)}
      onDragLeave={onDragLeave}
      onDragEnd={onDragEnd}
      className="group flex items-center gap-3 px-4 py-2.5 hover:bg-tg-hover rounded-lg transition-colors"
    >
      <img
        src={icon}
        alt=""
        className="w-4 h-4 shrink-0 rounded-sm"
        onError={(e) => {
          (e.target as HTMLImageElement).src = fallbackIcon;
        }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-tg-text truncate">{tab.title || tab.url}</p>
        <p className="text-xs text-tg-text-secondary truncate">{subtitle}</p>
      </div>
      {onRemove && (
        <button
          onClick={() => onRemove(index)}
          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-tg-hover transition-all"
          title="Remove from group"
        >
          <svg className="w-3.5 h-3.5 text-tg-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

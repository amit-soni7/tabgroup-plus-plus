import { useTabGroupContext } from "../context/TabGroupContext";
import TabRow from "./TabRow";

export default function CurrentSessionDetail() {
  const { state } = useTabGroupContext();
  const session = state.currentSession;
  const tabs = session?.tabs ?? [];

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-tg-border">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
          <h2 className="text-lg font-semibold text-tg-text">Current Session</h2>
          <span className="text-xs text-tg-text-secondary">
            Ungrouped tabs across all windows
          </span>
        </div>
        <span className="text-xs font-medium text-tg-accent">
          {tabs.length} Tabs
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tabs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-tg-text-secondary text-sm">
            No ungrouped tabs
          </div>
        ) : (
          <div className="px-2 py-2">
            {tabs.map((tab, i) => (
              <TabRow
                key={`${tab.id}-${i}`}
                tab={tab}
                index={i}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { useTabGroupContext, CURRENT_SESSION_ID } from "../context/TabGroupContext";

export default function CurrentSession() {
  const { state, selectCurrentSession } = useTabGroupContext();
  const session = state.currentSession;
  const isSelected = state.selectedGroupId === CURRENT_SESSION_ID;

  return (
    <button
      onClick={selectCurrentSession}
      className={`w-full text-left px-4 py-3 border-b border-tg-border transition-colors hover:bg-tg-hover ${
        isSelected ? "bg-tg-card-selected ring-2 ring-tg-accent ring-inset" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-green-500" />
        <span className="text-sm font-medium text-tg-text">Current Session</span>
      </div>
      <div className="flex items-center gap-3 mt-1 ml-4 text-xs text-tg-text-secondary">
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          {session?.windowCount ?? 0}
        </span>
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          {session?.tabCount ?? 0}
        </span>
      </div>
    </button>
  );
}

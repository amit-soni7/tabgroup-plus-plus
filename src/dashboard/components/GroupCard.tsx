import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { GroupColor, SavedGroup } from "../../types/models";
import { GROUP_COLORS } from "../../shared/constants";
import { sendMessage } from "../../shared/messaging";
import { useTabGroupContext } from "../context/TabGroupContext";
import ColorPicker from "./ColorPicker";

interface GroupCardProps {
  group: SavedGroup;
  isSelected: boolean;
  onClick: () => void;
  isTabDropTarget?: boolean;
}



function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function stopCardAction(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
  event.stopPropagation();
}

export default function GroupCard({
  group,
  isSelected,
  onClick,
  isTabDropTarget = false,
}: GroupCardProps) {
  const { refresh, selectGroup } = useTabGroupContext();
  const [showEditor, setShowEditor] = useState(false);
  const [editorTitle, setEditorTitle] = useState(group.title);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);
  const editorInputRef = useRef<HTMLInputElement | null>(null);
  const editorTitleRef = useRef(group.title);
  const colorHex = GROUP_COLORS[group.color]?.hex ?? "#5F6368";

  useEffect(() => {
    setEditorTitle(group.title);
    editorTitleRef.current = group.title;
  }, [group.title]);

  useEffect(() => {
    editorTitleRef.current = editorTitle;
  }, [editorTitle]);

  useEffect(() => {
    if (!showEditor) {
      return;
    }

    const focusTimer = window.setTimeout(() => {
      editorInputRef.current?.focus();
      editorInputRef.current?.select();
    }, 0);

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (
        editorRef.current?.contains(target) ||
        editButtonRef.current?.contains(target)
      ) {
        return;
      }

      void commitTitle(editorTitleRef.current);
      setShowEditor(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showEditor]);

  const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (showEditor) {
        void commitTitle(editorTitle);
        setShowEditor(false);
      }
      onClick();
    }
  };

  const handleOpen = async (event: MouseEvent<HTMLButtonElement>) => {
    stopCardAction(event);
    if (showEditor) {
      await commitTitle(editorTitle);
      setShowEditor(false);
    }
    selectGroup(group.id);

    try {
      await sendMessage({
        type: group.isLive ? "FOCUS_GROUP" : "OPEN_GROUP",
        payload: { groupId: group.id },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to open group:", e);
    }
  };

  const commitTitle = async (rawTitle: string) => {
    const trimmedTitle = rawTitle.trim();
    if (!trimmedTitle) {
      setEditorTitle(group.title);
      return;
    }

    if (!trimmedTitle || trimmedTitle === group.title) {
      return;
    }

    try {
      await sendMessage({
        type: "RENAME_GROUP",
        payload: { groupId: group.id, title: trimmedTitle },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to rename group:", e);
      setEditorTitle(group.title);
    }
  };

  const handleToggleEditor = async (event: MouseEvent<HTMLButtonElement>) => {
    stopCardAction(event);
    if (showEditor) {
      await commitTitle(editorTitle);
      setShowEditor(false);
      return;
    }

    selectGroup(group.id);
    setEditorTitle(group.title);
    setShowEditor(true);
  };

  const handleRecolor = async (color: GroupColor) => {
    try {
      await sendMessage({
        type: "RECOLOR_GROUP",
        payload: { groupId: group.id, color },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to recolor group:", e);
    }
  };

  const handleDelete = async (event: MouseEvent<HTMLButtonElement>) => {
    stopCardAction(event);
    setShowEditor(false);

    const confirmed = window.confirm(
      group.isLive
        ? `Delete "${group.title || "Untitled Group"}" permanently?\n\nThis will close the live Chrome tab group and remove its saved name, color, and tabs from TabGroup++.`
        : `Delete "${group.title || "Untitled Group"}" permanently?\n\nThis will remove its saved name, color, and tabs from TabGroup++.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      await sendMessage({
        type: "DELETE_SAVED_GROUP",
        payload: { groupId: group.id },
      });
      selectGroup(null);
      await refresh();
    } catch (e) {
      console.error("Failed to delete group:", e);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        if (showEditor) {
          void commitTitle(editorTitle);
          setShowEditor(false);
        }
        onClick();
      }}
      onKeyDown={handleCardKeyDown}
      className={`relative w-full text-left rounded-xl p-3 transition-all ${
        isTabDropTarget
          ? "bg-tg-card-selected ring-2 ring-green-500"
          : isSelected
          ? "bg-tg-card-selected ring-2 ring-tg-accent"
          : "bg-tg-card hover:bg-tg-hover"
      }`}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-1 w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: colorHex }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <p className="text-sm font-medium text-tg-text truncate flex-1">
              {group.title || "Untitled Group"}
            </p>
            <div
              className="flex items-center gap-0.5 shrink-0"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                onClick={handleOpen}
                className="p-1 rounded-md text-tg-text-secondary hover:text-tg-text hover:bg-tg-hover transition-colors"
                title={group.isLive ? "Focus live group" : "Open all tabs"}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6m0 0v6m0-6L10 14M9 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-3" />
                </svg>
              </button>
              <button
                ref={editButtonRef}
                onClick={(event) => {
                  void handleToggleEditor(event);
                }}
                className={`relative p-1 rounded-md transition-colors ${
                  showEditor
                    ? "bg-tg-hover text-tg-text"
                    : "text-tg-text-secondary hover:text-tg-text hover:bg-tg-hover"
                }`}
                title="Edit name and color"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 11l7.768-7.768a2.5 2.5 0 113.536 3.536L12.536 14.536a2 2 0 01-.878.515L8 16l.949-3.658A2 2 0 019 11z" />
                </svg>
              </button>
              <button
                onClick={handleDelete}
                className="p-1 rounded-md text-tg-text-secondary hover:text-red-500 hover:bg-tg-hover transition-colors"
                title="Delete saved group"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-tg-text-secondary">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              {group.windowCount}
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {group.tabs.length}
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {timeAgo(group.savedAt)}
            </span>
            {group.nativeSyncState === "live" && (
              <span
                className="w-2 h-2 rounded-full bg-green-500"
                title="Tabs are open in Chrome"
              />
            )}
          </div>
          {showEditor && (
            <div
              ref={editorRef}
              className="absolute right-3 top-11 z-20 w-64 rounded-2xl border border-tg-border bg-tg-toolbar p-3 shadow-[0_14px_30px_rgba(0,0,0,0.18)]"
              onClick={(event) => event.stopPropagation()}
            >
              <input
                ref={editorInputRef}
                value={editorTitle}
                onChange={(event) => setEditorTitle(event.target.value)}
                onKeyDown={(event) => {
                  event.stopPropagation();

                  if (event.key === "Enter") {
                    event.preventDefault();
                    void commitTitle(editorTitle).then(() => {
                      setShowEditor(false);
                    });
                  }

                  if (event.key === "Escape") {
                    event.preventDefault();
                    setEditorTitle(group.title);
                    setShowEditor(false);
                  }
                }}
                className="w-full rounded-xl border border-tg-border bg-tg-frame px-3 py-2 text-sm text-tg-text outline-none transition-colors focus:border-tg-accent"
                placeholder="Tab group name"
              />
              <div className="mt-3">
                <ColorPicker
                  currentColor={group.color}
                  onChange={handleRecolor}
                  containerClassName="gap-2"
                  buttonClassName="h-4 w-4"
                  ringOffsetClassName="ring-offset-tg-toolbar"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

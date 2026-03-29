import { useEffect, useState, type DragEvent } from "react";
import type { SavedGroup } from "../../types/models";
import { sendMessage } from "../../shared/messaging";
import { useTabGroupContext } from "../context/TabGroupContext";
import { GROUP_COLORS } from "../../shared/constants";
import TabRow from "./TabRow";
import GroupActions from "./GroupActions";
import ViewToggle, { type ViewMode } from "./ViewToggle";
import ColorPicker from "./ColorPicker";

const TAB_DRAG_MIME = "application/x-tabgroup-tab";

interface GroupDetailProps {
  group: SavedGroup;
}

interface DraggedTabPayload {
  groupId: string;
  tabIndex: number;
}

interface DropIndicator {
  index: number;
  position: "before" | "after";
}


function parseDraggedTab(event: DragEvent<HTMLElement>): DraggedTabPayload | null {
  const payload =
    event.dataTransfer.getData(TAB_DRAG_MIME) ||
    event.dataTransfer.getData("text/plain");
  if (!payload) {
    return null;
  }

  try {
    return JSON.parse(payload) as DraggedTabPayload;
  } catch {
    return null;
  }
}

function getDropPosition(
  event: DragEvent<HTMLElement>,
  index: number,
): DropIndicator {
  const rect = event.currentTarget.getBoundingClientRect();
  const midpoint = rect.top + rect.height / 2;
  return {
    index,
    position: event.clientY < midpoint ? "before" : "after",
  };
}

function getReorderTargetIndex(
  draggedIndex: number,
  indicator: DropIndicator,
): number {
  const rawIndex =
    indicator.position === "before" ? indicator.index : indicator.index + 1;
  return rawIndex > draggedIndex ? rawIndex - 1 : rawIndex;
}

export default function GroupDetail({ group }: GroupDetailProps) {
  const { refresh } = useTabGroupContext();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(group.title);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [dropIndicator, setDropIndicator] = useState<DropIndicator | null>(null);
  const [draggedTab, setDraggedTab] = useState<DraggedTabPayload | null>(null);
  const colorHex = GROUP_COLORS[group.color]?.hex ?? "#5F6368";

  useEffect(() => {
    setEditTitle(group.title);
    setDropIndicator(null);
    setDraggedTab(null);
  }, [group.id, group.title]);

  const handleRename = async () => {
    if (editTitle.trim() && editTitle !== group.title) {
      try {
        await sendMessage({
          type: "RENAME_GROUP",
          payload: { groupId: group.id, title: editTitle.trim() },
        });
        await refresh();
      } catch (e) {
        console.error("Failed to rename:", e);
      }
    }
    setIsEditing(false);
  };

  const handleRecolor = async (color: typeof group.color) => {
    try {
      await sendMessage({
        type: "RECOLOR_GROUP",
        payload: { groupId: group.id, color },
      });
      setShowColorPicker(false);
      await refresh();
    } catch (e) {
      console.error("Failed to recolor:", e);
    }
  };

  const handleRemoveTab = async (tabIndex: number) => {
    try {
      await sendMessage({
        type: "REMOVE_TAB_FROM_GROUP",
        payload: { groupId: group.id, tabIndex },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to remove tab:", e);
    }
  };

  const handleTabDragStart = (
    event: DragEvent<HTMLDivElement>,
    tabIndex: number,
  ) => {
    const payload: DraggedTabPayload = {
      groupId: group.id,
      tabIndex,
    };
    const payloadStr = JSON.stringify(payload);

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(TAB_DRAG_MIME, payloadStr);
    event.dataTransfer.setData("text/plain", payloadStr);
    setDraggedTab(payload);
    console.log("[TabGroup++] dragStart tab", tabIndex, "in group", group.id);
  };

  const handleTabDragEnd = () => {
    setDropIndicator(null);
    setDraggedTab(null);
  };

  const handleTabDragOver = (
    event: DragEvent<HTMLDivElement>,
    index: number,
  ) => {
    const activeDraggedTab = draggedTab ?? parseDraggedTab(event);
    if (!activeDraggedTab || activeDraggedTab.groupId !== group.id) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropIndicator(getDropPosition(event, index));
  };

  const handleTabDrop = async (
    event: DragEvent<HTMLDivElement>,
    index: number,
  ) => {
    const activeDraggedTab = draggedTab ?? parseDraggedTab(event);
    console.log("[TabGroup++] drop on index", index, "draggedTab:", activeDraggedTab);
    if (!activeDraggedTab || activeDraggedTab.groupId !== group.id) {
      console.log("[TabGroup++] drop rejected - wrong group or no dragged tab");
      return;
    }

    event.preventDefault();
    const indicator = getDropPosition(event, index);
    setDropIndicator(null);
    setDraggedTab(null);

    const toIndex = getReorderTargetIndex(activeDraggedTab.tabIndex, indicator);
    console.log("[TabGroup++] reorder from", activeDraggedTab.tabIndex, "to", toIndex);
    if (toIndex === activeDraggedTab.tabIndex) {
      console.log("[TabGroup++] same position, skipping");
      return;
    }

    try {
      await sendMessage({
        type: "REORDER_TABS_IN_GROUP",
        payload: {
          groupId: group.id,
          fromIndex: activeDraggedTab.tabIndex,
          toIndex,
        },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to reorder tabs:", e);
    }
  };

  const handleEndDropZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    const activeDraggedTab = draggedTab ?? parseDraggedTab(event);
    if (!activeDraggedTab || activeDraggedTab.groupId !== group.id) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropIndicator({ index: group.tabs.length - 1, position: "after" });
  };

  const handleEndDropZoneDrop = async (event: DragEvent<HTMLDivElement>) => {
    const activeDraggedTab = draggedTab ?? parseDraggedTab(event);
    if (!activeDraggedTab || activeDraggedTab.groupId !== group.id) {
      return;
    }

    event.preventDefault();
    setDropIndicator(null);
    setDraggedTab(null);

    const toIndex = group.tabs.length - 1;
    if (toIndex === activeDraggedTab.tabIndex) {
      return;
    }

    try {
      await sendMessage({
        type: "REORDER_TABS_IN_GROUP",
        payload: {
          groupId: group.id,
          fromIndex: activeDraggedTab.tabIndex,
          toIndex,
        },
      });
      await refresh();
    } catch (e) {
      console.error("Failed to reorder tabs:", e);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-tg-border">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setShowColorPicker(!showColorPicker)}
            className="w-3.5 h-3.5 rounded-full shrink-0 hover:scale-125 transition-transform"
            style={{ backgroundColor: colorHex }}
            title="Change color"
          />
          {isEditing ? (
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRename();
                if (e.key === "Escape") {
                  setEditTitle(group.title);
                  setIsEditing(false);
                }
              }}
              autoFocus
              className="text-lg font-semibold text-tg-text bg-transparent border-b border-tg-accent outline-none"
            />
          ) : (
            <h2
              onClick={() => {
                setEditTitle(group.title);
                setIsEditing(true);
              }}
              className="text-lg font-semibold text-tg-text truncate cursor-pointer hover:text-tg-accent transition-colors"
            >
              {group.title || "Untitled Group"}
            </h2>
          )}
          {group.nativeSyncState === "live" && (
            <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" title="Tabs are open in Chrome" />
          )}
        </div>
        <div className="flex items-center gap-3">
          <GroupActions group={group} />
          <ViewToggle view={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {showColorPicker && (
        <div className="px-6 py-2 border-b border-tg-border">
          <ColorPicker currentColor={group.color} onChange={handleRecolor} />
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-tg-text-secondary">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Window
          </div>
          <span className="text-xs font-medium text-tg-accent">
            {group.tabs.length} Tabs
          </span>
        </div>
        <div className={viewMode === "grid" ? "px-4 pb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" : "px-2"}>
          {group.tabs.map((tab, i) => {
            const showBefore = dropIndicator?.index === i && dropIndicator.position === "before";
            const showAfter = dropIndicator?.index === i && dropIndicator.position === "after";

            return (
              <div
                key={`${tab.url}-${i}`}
                className="relative"
              >
                {showBefore && (
                  <div className="absolute left-0 right-0 top-0 z-10 h-0.5 rounded-full bg-tg-accent" />
                )}
                <TabRow
                  tab={tab}
                  index={i}
                  onRemove={handleRemoveTab}
                  viewMode={viewMode}
                  draggable
                  onDragStart={handleTabDragStart}
                  onDragOver={handleTabDragOver}
                  onDrop={(event, droppedIndex) => {
                    void handleTabDrop(event, droppedIndex);
                  }}
                  onDragLeave={() =>
                    setDropIndicator((current) => (current?.index === i ? null : current))
                  }
                  onDragEnd={handleTabDragEnd}
                />
                {showAfter && (
                  <div className="absolute left-0 right-0 bottom-0 z-10 h-0.5 rounded-full bg-tg-accent" />
                )}
              </div>
            );
          })}
          {group.tabs.length > 0 && (
            <div
              className={viewMode === "grid" ? "h-6" : "h-4"}
              onDragOver={handleEndDropZoneDragOver}
              onDrop={(event) => {
                void handleEndDropZoneDrop(event);
              }}
              onDragLeave={() =>
                setDropIndicator((current) =>
                  current?.index === group.tabs.length - 1 &&
                  current.position === "after"
                    ? null
                    : current,
                )
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}

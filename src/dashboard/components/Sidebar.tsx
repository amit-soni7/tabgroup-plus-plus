import { useCallback, useState, type DragEvent } from "react";
import { useTabGroupContext } from "../context/TabGroupContext";
import { sendMessage } from "../../shared/messaging";
import { useDragAndDrop } from "../hooks/useDragAndDrop";
import SidebarHeader from "./SidebarHeader";
import CurrentSession from "./CurrentSession";
import FilterBar from "./FilterBar";
import GroupCard from "./GroupCard";

const TAB_DRAG_MIME = "application/x-tabgroup-tab";

interface DraggedTabPayload {
  groupId: string;
  tabIndex: number;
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

export default function Sidebar() {
  const { state, selectGroup, refresh } = useTabGroupContext();
  const { groups, selectedGroupId } = state;
  const [tabDropTargetId, setTabDropTargetId] = useState<string | null>(null);

  const handleReorder = useCallback(
    async (orderedIds: string[]) => {
      try {
        await sendMessage({
          type: "REORDER_GROUPS",
          payload: { orderedIds },
        });
        await refresh();
      } catch (e) {
        console.error("Failed to reorder:", e);
      }
    },
    [refresh],
  );

  const {
    draggedId,
    dragOverId,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  } = useDragAndDrop({
    items: groups,
    getId: (g) => g.id,
    onReorder: handleReorder,
  });

  const handleTabDrop = useCallback(
    async (payload: DraggedTabPayload, targetGroupId: string) => {
      if (payload.groupId === targetGroupId) {
        return;
      }

      try {
        await sendMessage({
          type: "MOVE_TAB_TO_GROUP",
          payload: {
            fromGroupId: payload.groupId,
            toGroupId: targetGroupId,
            tabIndex: payload.tabIndex,
          },
        });
        await refresh();
      } catch (e) {
        console.error("Failed to move tab:", e);
      }
    },
    [refresh],
  );

  return (
    <aside className="w-80 border-r border-tg-border bg-tg-frame-secondary flex flex-col overflow-hidden">
      <SidebarHeader />
      <CurrentSession />
      <FilterBar count={groups.length} />
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
        {groups.length === 0 ? (
          <p className="text-sm text-tg-text-secondary px-1 py-4">
            No saved groups yet. Click &quot;Save&quot; to save your current tabs.
          </p>
        ) : (
          groups.map((group) => (
            <div
              key={group.id}
              draggable
              onDragStart={(e) => handleDragStart(e, group.id)}
              onDragOver={(e) => {
                const draggedTab = parseDraggedTab(e);
                if (draggedTab) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setTabDropTargetId(group.id);
                  return;
                }
                handleDragOver(e, group.id);
              }}
              onDragLeave={() => {
                setTabDropTargetId((current) => (current === group.id ? null : current));
                handleDragLeave();
              }}
              onDrop={(e) => {
                const draggedTab = parseDraggedTab(e);
                if (draggedTab) {
                  e.preventDefault();
                  setTabDropTargetId(null);
                  void handleTabDrop(draggedTab, group.id);
                  return;
                }
                handleDrop(e, group.id);
              }}
              onDragEnd={() => {
                setTabDropTargetId(null);
                handleDragEnd();
              }}
              className={`my-2 transition-all ${
                draggedId === group.id ? "opacity-40" : ""
              } ${
                dragOverId === group.id && draggedId !== group.id
                  ? "border-t-2 border-tg-accent"
                  : ""
              }`}
            >
              <GroupCard
                group={group}
                isSelected={group.id === selectedGroupId}
                onClick={() => selectGroup(group.id)}
                isTabDropTarget={tabDropTargetId === group.id}
              />
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

import { useState, useCallback, type DragEvent } from "react";

interface UseDragAndDropOptions<T> {
  items: T[];
  getId: (item: T) => string;
  onReorder: (orderedIds: string[]) => void;
}

export function useDragAndDrop<T>({ items, getId, onReorder }: UseDragAndDropOptions<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDragStart = useCallback(
    (e: DragEvent, id: string) => {
      setDraggedId(id);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: DragEvent, id: string) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDragOverId(id);
    },
    [],
  );

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent, targetId: string) => {
      e.preventDefault();
      setDragOverId(null);
      setDraggedId(null);

      if (!draggedId || draggedId === targetId) return;

      const ids = items.map(getId);
      const fromIndex = ids.indexOf(draggedId);
      const toIndex = ids.indexOf(targetId);

      if (fromIndex === -1 || toIndex === -1) return;

      const newIds = [...ids];
      newIds.splice(fromIndex, 1);
      newIds.splice(toIndex, 0, draggedId);

      onReorder(newIds);
    },
    [draggedId, items, getId, onReorder],
  );

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDragOverId(null);
  }, []);

  return {
    draggedId,
    dragOverId,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  };
}

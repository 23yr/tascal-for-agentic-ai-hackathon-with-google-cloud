/* eslint-disable react-refresh/only-export-components */
import { useState, useCallback, createContext, useContext, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import {
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import type { Task } from '../../types/task.ts';
import { useTaskActions, useTasks } from '../../state/TaskContext.tsx';
import { useUIState } from '../../state/UIContext.tsx';
import TaskRowOverlay from './TaskRowOverlay.tsx';

export interface DragData {
  type: 'task' | 'folder';
  task?: Task;
  folderId?: string;       // フォルダID (内部用)
  folderName?: string;     // フォルダ名 (タスク振り分け用)
  sortableType?: 'task-row' | 'folder-item';
}

const OverFolderContext = createContext<string | null>(null);
export function useOverFolderId() { return useContext(OverFolderContext); }

interface DndProviderWrapperProps {
  children: ReactNode;
}

export default function DndProviderWrapper({ children }: DndProviderWrapperProps) {
  const tasks = useTasks();
  const { reorderTasks, moveTaskToFolder } = useTaskActions();
  const { selectedView } = useUIState();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [overFolderId, setOverFolderId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as DragData | undefined;
    if (data?.type === 'task' && data.task) {
      setActiveTask(data.task);
    }
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const overData = event.over?.data.current as DragData | undefined;
    if (overData?.type === 'folder') {
      setOverFolderId(overData.folderId ?? null);
    } else {
      setOverFolderId(null);
    }
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const wasTask = activeTask !== null;
    setActiveTask(null);
    setOverFolderId(null);

    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as DragData | undefined;
    const overData = over.data.current as DragData | undefined;

    if (!activeData) return;

    // Task dropped on folder
    if (activeData.type === 'task' && overData?.type === 'folder') {
      const targetFolderName = overData.folderName ?? null;
      moveTaskToFolder(active.id as string, targetFolderName);
      return;
    }

    // Task reorder within table
    if (wasTask && activeData.type === 'task' && overData?.type === 'task') {
      if (active.id !== over.id) {
        if (selectedView === 'all') {
          // In the "all" view, reorder across all tasks regardless of folder
          const sorted = [...tasks].sort((a, b) => a.sortOrder - b.sortOrder);
          const ids = sorted.map(t => t.id);
          const from = ids.indexOf(active.id as string);
          const to = ids.indexOf(over.id as string);
          if (from !== -1 && to !== -1) {
            const newOrder = [...ids];
            newOrder.splice(from, 1);
            newOrder.splice(to, 0, active.id as string);
            reorderTasks(newOrder);
          }
        } else {
          const activeDirPath = activeData.task?.dirPath ?? null;
          const overTask = tasks.find(t => t.id === over.id);
          const overDirPath = overTask?.dirPath ?? null;

          // If tasks are in different folders, move active task to the over task's folder
          if (activeDirPath !== overDirPath) {
            moveTaskToFolder(active.id as string, overDirPath);
            return;
          }

          const relevantTasks = tasks
            .filter(t => t.dirPath === activeDirPath)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          const ids = relevantTasks.map(t => t.id);
          const from = ids.indexOf(active.id as string);
          const to = ids.indexOf(over.id as string);
          if (from !== -1 && to !== -1) {
            const newOrder = [...ids];
            newOrder.splice(from, 1);
            newOrder.splice(to, 0, active.id as string);
            reorderTasks(newOrder);
          }
        }
      }
    }
  }, [activeTask, tasks, selectedView, moveTaskToFolder, reorderTasks]);

  return (
    <OverFolderContext.Provider value={overFolderId}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {children}
        <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
          {activeTask ? <TaskRowOverlay task={activeTask} /> : null}
        </DragOverlay>
      </DndContext>
    </OverFolderContext.Provider>
  );
}

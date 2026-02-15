/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useReducer, useCallback, useMemo, useEffect, type ReactNode } from 'react';
import type { Task, TaskStatus } from '../types/task.ts';
import type { TaskFilters, TaskSort } from '../types/filter.ts';
import { useUIState } from './UIContext.tsx';
import * as tasksApi from '../api/tasksApi.ts';
import { getAllChannelIds, getChannelId } from '../api/client.ts';

type TaskAction =
  | { type: 'LOAD_TASKS'; tasks: Task[] }
  | { type: 'ADD_TASK'; task: Task }
  | { type: 'UPDATE_TASK'; id: string; updates: Partial<Task> }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'REORDER_TASKS'; orderedIds: string[] }
  | { type: 'MOVE_TASK_TO_FOLDER'; taskId: string; dirPath: string | null; fromDetected?: boolean }
  | { type: 'MOVE_TASKS_TO_DETECTED'; folderNames: string[] };

function taskReducer(state: Task[], action: TaskAction): Task[] {
  const now = new Date().toISOString();
  switch (action.type) {
    case 'LOAD_TASKS':
      return action.tasks;

    case 'ADD_TASK':
      return [...state, action.task];

    case 'UPDATE_TASK':
      return state.map(t =>
        t.id === action.id ? { ...t, ...action.updates, updatedAt: now } : t,
      );

    case 'DELETE_TASK':
      return state.filter(t => t.id !== action.id);

    case 'REORDER_TASKS':
      return state.map(t => {
        const idx = action.orderedIds.indexOf(t.id);
        if (idx !== -1) {
          return { ...t, sortOrder: idx, updatedAt: now };
        }
        return t;
      });

    case 'MOVE_TASK_TO_FOLDER': {
      return state.map(t => {
        if (t.id !== action.taskId) return t;
        const updates: Partial<Task> = {
          dirPath: action.dirPath,
          updatedAt: now,
        };
        // Moving from detected → folder sets status to 未完了
        if (action.fromDetected && action.dirPath !== null) {
          updates.status = '未完了';
          updates.recommendDirPath = null;
        }
        return { ...t, ...updates };
      });
    }

    case 'MOVE_TASKS_TO_DETECTED':
      return state.map(t => {
        if (t.dirPath && action.folderNames.includes(t.dirPath)) {
          return { ...t, dirPath: null, updatedAt: now };
        }
        return t;
      });
  }
}

const TaskStateContext = createContext<Task[] | null>(null);
const TaskDispatchContext = createContext<React.Dispatch<TaskAction> | null>(null);

export function TaskProvider({ children }: { children: ReactNode }) {
  const [tasks, dispatch] = useReducer(taskReducer, []);

  useEffect(() => {
    const channelIds = getAllChannelIds();

    // Firestoreリアルタイム監視を開始（全チャンネル）
    const unsubscribe = tasksApi.subscribeToAllChannelTasks(
      channelIds,
      (updatedTasks) => {
        dispatch({ type: 'LOAD_TASKS', tasks: updatedTasks });
      },
      (error) => {
        console.error('Firestore subscription failed, falling back to REST API:', error);
        // フォールバック：REST APIで取得
        tasksApi.fetchTasks()
          .then(data => dispatch({ type: 'LOAD_TASKS', tasks: data }))
          .catch(err => console.error('Failed to load tasks:', err));
      }
    );

    // クリーンアップ
    return () => unsubscribe();
  }, []);

  return (
    <TaskStateContext.Provider value={tasks}>
      <TaskDispatchContext.Provider value={dispatch}>
        {children}
      </TaskDispatchContext.Provider>
    </TaskStateContext.Provider>
  );
}

export function useTasks() {
  const ctx = useContext(TaskStateContext);
  if (!ctx) throw new Error('useTasks must be used within TaskProvider');
  return ctx;
}

export function useTaskDispatch() {
  const ctx = useContext(TaskDispatchContext);
  if (!ctx) throw new Error('useTaskDispatch must be used within TaskProvider');
  return ctx;
}

export function useTaskActions() {
  const tasks = useTasks();
  const dispatch = useTaskDispatch();

  const addTask = useCallback(
    (dirPath: string | null) => {
      const now = new Date().toISOString();
      const channelId = getChannelId();
      const siblings = tasks.filter(t => t.dirPath === dirPath);
      const task: Omit<Task, 'id'> = {
        channelId,
        name: '',
        description: '',
        requester: '',
        assignee: '',
        deadline: null,
        status: '未完了',
        dirPath,
        recommendDirPath: null,
        source: null,
        extractionBasis: null,
        sortOrder: siblings.length,
        createdAt: now,
        updatedAt: now,
      };
      const newId = tasksApi.firestoreCreateTask(task, channelId);
      dispatch({ type: 'ADD_TASK', task: { ...task, id: newId } });
      return newId;
    },
    [tasks, dispatch],
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<Task>) => {
      const task = tasks.find(t => t.id === id);
      if (!task) return;
      dispatch({ type: 'UPDATE_TASK', id, updates });
      tasksApi.firestoreUpdateTask(id, updates, task.channelId);
    },
    [tasks, dispatch],
  );

  const deleteTask = useCallback(
    (id: string) => {
      const task = tasks.find(t => t.id === id);
      if (!task) return;
      dispatch({ type: 'DELETE_TASK', id });
      tasksApi.firestoreDeleteTask(id, task.channelId);
    },
    [tasks, dispatch],
  );

  const reorderTasks = useCallback(
    (orderedIds: string[]) => {
      const channelId = getChannelId();
      dispatch({ type: 'REORDER_TASKS', orderedIds });
      tasksApi.firestoreReorderTasks(orderedIds, channelId);
    },
    [dispatch],
  );

  const moveTaskToFolder = useCallback(
    (taskId: string, dirPath: string | null) => {
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      const fromDetected = task.dirPath === null;
      dispatch({ type: 'MOVE_TASK_TO_FOLDER', taskId, dirPath, fromDetected });

      const updates: Partial<Task> = { dirPath };
      if (fromDetected && dirPath !== null) {
        updates.status = '未完了';
        updates.recommendDirPath = null;
      }
      tasksApi.firestoreUpdateTask(taskId, updates, task.channelId);
    },
    [tasks, dispatch],
  );

  const moveTasksToDetected = useCallback(
    (folderName: string) => {
      dispatch({ type: 'MOVE_TASKS_TO_DETECTED', folderNames: [folderName] });
      // 対象タスクを個別にAPI更新
      const affected = tasks.filter(t => t.dirPath === folderName);
      for (const t of affected) {
        tasksApi.firestoreUpdateTask(t.id, { dirPath: null }, t.channelId);
      }
    },
    [tasks, dispatch],
  );

  const approveAiRecommendation = useCallback(
    (taskId: string) => {
      const task = tasks.find(t => t.id === taskId);
      if (task?.recommendDirPath) {
        const dirPath = task.recommendDirPath;
        dispatch({
          type: 'MOVE_TASK_TO_FOLDER',
          taskId,
          dirPath,
          fromDetected: true,
        });
        tasksApi.firestoreUpdateTask(taskId, {
          dirPath,
          status: '未完了',
          recommendDirPath: null,
        }, task.channelId);
      }
    },
    [tasks, dispatch],
  );

  return {
    addTask,
    updateTask,
    deleteTask,
    reorderTasks,
    moveTaskToFolder,
    moveTasksToDetected,
    approveAiRecommendation,
  };
}

function applyFilters(tasks: Task[], filters: TaskFilters): Task[] {
  return tasks.filter(task => {
    // ステータスフィルタ
    if (filters.status !== 'all' && task.status !== filters.status) {
      return false;
    }

    // 依頼者フィルタ（部分一致）
    if (filters.requester && !task.requester.toLowerCase().includes(filters.requester.toLowerCase())) {
      return false;
    }

    // 担当者フィルタ（部分一致）
    if (filters.assignee && !task.assignee.toLowerCase().includes(filters.assignee.toLowerCase())) {
      return false;
    }

    // 期限フィルタ
    if (filters.deadline !== 'all') {
      const today = new Date().toISOString().split('T')[0];
      if (filters.deadline === 'hasDeadline' && !task.deadline) return false;
      if (filters.deadline === 'noDeadline' && task.deadline) return false;
      if (filters.deadline === 'overdue') {
        if (!task.deadline || task.deadline >= today || task.status === '完了') return false;
      }
    }

    return true;
  });
}

function applySorting(tasks: Task[], sort: TaskSort): Task[] {
  const { field, direction } = sort;
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...tasks].sort((a, b) => {
    let comparison = 0;

    switch (field) {
      case 'sortOrder':
        comparison = a.sortOrder - b.sortOrder;
        break;
      case 'status':
        comparison = a.status.localeCompare(b.status, 'ja');
        break;
      case 'requester':
        comparison = a.requester.localeCompare(b.requester, 'ja');
        break;
      case 'assignee':
        comparison = a.assignee.localeCompare(b.assignee, 'ja');
        break;
      case 'deadline': {
        if (!a.deadline && !b.deadline) comparison = 0;
        else if (!a.deadline) comparison = 1;
        else if (!b.deadline) comparison = -1;
        else comparison = a.deadline.localeCompare(b.deadline);
        break;
      }
    }

    return comparison * multiplier;
  });
}

export function useFilteredTasks() {
  const tasks = useTasks();
  const { selectedView, filters, sort } = useUIState();

  return useMemo(() => {
    let filtered: Task[];

    // 1. selectedViewによるフィルタ（既存ロジック維持）
    if (selectedView === 'all') {
      filtered = [...tasks];
    } else if (selectedView === 'detected') {
      filtered = tasks.filter(t => t.dirPath === null);
    } else {
      // selectedView is folder name
      filtered = tasks.filter(t => t.dirPath === selectedView);
    }

    // 2. 追加フィルタ条件を適用
    filtered = applyFilters(filtered, filters);

    // 3. ソートを適用
    filtered = applySorting(filtered, sort);

    return filtered;
  }, [tasks, selectedView, filters, sort]);
}

export function useSelectedTask() {
  const tasks = useTasks();
  const { selectedTaskId } = useUIState();
  return useMemo(
    () => (selectedTaskId ? tasks.find(t => t.id === selectedTaskId) ?? null : null),
    [tasks, selectedTaskId],
  );
}

export function useTaskStatusUpdate() {
  const tasks = useTasks();
  const dispatch = useTaskDispatch();
  return useCallback(
    (id: string, status: TaskStatus) => {
      const task = tasks.find(t => t.id === id);
      if (!task) return;
      dispatch({ type: 'UPDATE_TASK', id, updates: { status } });
      tasksApi.firestoreUpdateTask(id, { status }, task.channelId);
    },
    [tasks, dispatch],
  );
}

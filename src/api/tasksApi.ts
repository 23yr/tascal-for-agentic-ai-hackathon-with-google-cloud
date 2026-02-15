import { collection, query, orderBy, onSnapshot, doc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, type DocumentData } from 'firebase/firestore';
import { db } from '../firebase.ts';
import type { Task, TaskStatus } from '../types/task.ts';
import { apiGet, apiPost, apiPut, apiDelete, getChannelId } from './client.ts';

// Firestore snake_case → フロント camelCase 変換
const STATUS_TO_API: Record<string, TaskStatus> = {
  '未着手': '未完了',
  '保留': '未完了',
  '完了': '完了',
};

function convertToTask(id: string, data: DocumentData, channelId: string): Task {
  return {
    id,
    channelId: data.channel_id ?? channelId,
    name: data.task_name ?? '',
    description: data.detail ?? '',
    requester: data.requester ?? '',
    assignee: data.assignee ?? '',
    deadline: data.deadline ?? null,
    status: STATUS_TO_API[data.status] ?? '未完了',
    dirPath: data.dir_path ?? null,
    recommendDirPath: data.recommend_dir_path ?? null,
    source: data.source ?? null,
    extractionBasis: data.extraction_basis ?? null,
    sortOrder: data.sort_order ?? 0,
    createdAt: data.created_at?.toDate?.()?.toISOString() ?? new Date().toISOString(),
    updatedAt: data.updated_at?.toDate?.()?.toISOString() ?? new Date().toISOString(),
  };
}

// リアルタイム監視（onSnapshot）- 単一チャンネル
export function subscribeToTasks(
  channelId: string,
  onUpdate: (tasks: Task[]) => void,
  onError?: (error: Error) => void
): () => void {
  const tasksRef = collection(db, 'channels', channelId, 'tasks');
  const q = query(tasksRef, orderBy('sort_order'));

  return onSnapshot(
    q,
    (snapshot) => {
      const tasks = snapshot.docs.map((doc) => convertToTask(doc.id, doc.data(), channelId));
      onUpdate(tasks);
    },
    (error) => {
      console.error('Firestore subscription error:', error);
      onError?.(error);
    }
  );
}

// リアルタイム監視（onSnapshot）- 複数チャンネル
export function subscribeToAllChannelTasks(
  channelIds: string[],
  onUpdate: (tasks: Task[]) => void,
  onError?: (error: Error) => void
): () => void {
  const tasksByChannel: Map<string, Task[]> = new Map();
  const unsubscribes: (() => void)[] = [];

  const emitMergedTasks = () => {
    const allTasks: Task[] = [];
    for (const tasks of tasksByChannel.values()) {
      allTasks.push(...tasks);
    }
    allTasks.sort((a, b) => a.sortOrder - b.sortOrder);
    onUpdate(allTasks);
  };

  for (const channelId of channelIds) {
    const tasksRef = collection(db, 'channels', channelId, 'tasks');
    const q = query(tasksRef, orderBy('sort_order'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tasks = snapshot.docs.map((doc) => convertToTask(doc.id, doc.data(), channelId));
        tasksByChannel.set(channelId, tasks);
        emitMergedTasks();
      },
      (error) => {
        console.error(`Firestore subscription error for channel ${channelId}:`, error);
        onError?.(error);
      }
    );
    unsubscribes.push(unsubscribe);
  }

  return () => {
    for (const unsubscribe of unsubscribes) {
      unsubscribe();
    }
  };
}

// 従来のfetch（フォールバック用）
export async function fetchTasks(): Promise<Task[]> {
  const channelId = getChannelId();
  const data = await apiGet<Task[]>('/tasks', { channel_id: channelId });
  return data;
}

export async function createTask(task: Partial<Task> & { dirPath: string | null }): Promise<Task> {
  const channelId = getChannelId();
  return apiPost<Task>('/tasks', {
    channelId,
    name: task.name ?? '',
    description: task.description ?? '',
    requester: task.requester ?? '',
    assignee: task.assignee ?? '',
    deadline: task.deadline ?? null,
    status: task.status ?? '未完了',
    dirPath: task.dirPath,
    recommendDirPath: task.recommendDirPath ?? null,
    source: task.source ?? null,
    extractionBasis: task.extractionBasis ?? null,
    sortOrder: task.sortOrder ?? 0,
  });
}

export async function updateTask(id: string, updates: Partial<Task>, channelId: string): Promise<Task> {
  return apiPut<Task>(`/tasks/${id}`, { channelId, ...updates });
}

export async function deleteTask(id: string, channelId: string): Promise<void> {
  await apiDelete(`/tasks/${id}`, { channel_id: channelId });
}

export async function reorderTasks(orderedIds: string[]): Promise<void> {
  const channelId = getChannelId();
  await apiPut('/tasks/reorder', { channelId, orderedIds });
}

export async function requestFolderRecommendation(taskId: string, channelId: string): Promise<string | null> {
  const result = await apiPost<{ recommendDirPath: string | null }>(
    `/tasks/${taskId}/recommend-folder`,
    { channelId }
  );
  return result.recommendDirPath;
}

// Firestore 直接書き込み（REST API をバイパス）
export function firestoreCreateTask(task: Partial<Task> & { dirPath: string | null }, channelId: string): string {
  const tasksRef = collection(db, 'channels', channelId, 'tasks');
  const newDocRef = doc(tasksRef);
  setDoc(newDocRef, {
    task_name: task.name ?? '',
    detail: task.description ?? '',
    requester: task.requester ?? '',
    assignee: task.assignee ?? '',
    deadline: task.deadline ?? null,
    status: task.status ?? '未完了',
    dir_path: task.dirPath,
    recommend_dir_path: task.recommendDirPath ?? null,
    source: task.source ?? null,
    extraction_basis: task.extractionBasis ?? null,
    sort_order: task.sortOrder ?? 0,
    channel_id: channelId,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  }).catch(err => console.error('Failed to write task to Firestore:', err));
  return newDocRef.id;
}

export function firestoreUpdateTask(id: string, updates: Partial<Task>, channelId: string): void {
  const docRef = doc(db, 'channels', channelId, 'tasks', id);
  const fields: Record<string, unknown> = { updated_at: serverTimestamp() };
  if (updates.name !== undefined) fields.task_name = updates.name;
  if (updates.description !== undefined) fields.detail = updates.description;
  if (updates.requester !== undefined) fields.requester = updates.requester;
  if (updates.assignee !== undefined) fields.assignee = updates.assignee;
  if (updates.deadline !== undefined) fields.deadline = updates.deadline;
  if (updates.status !== undefined) fields.status = updates.status;
  if (updates.dirPath !== undefined) fields.dir_path = updates.dirPath;
  if (updates.recommendDirPath !== undefined) fields.recommend_dir_path = updates.recommendDirPath;
  if (updates.sortOrder !== undefined) fields.sort_order = updates.sortOrder;
  updateDoc(docRef, fields)
    .catch(err => console.error('Failed to update task in Firestore:', err));
}

export function firestoreDeleteTask(id: string, channelId: string): void {
  deleteDoc(doc(db, 'channels', channelId, 'tasks', id))
    .catch(err => console.error('Failed to delete task from Firestore:', err));
}

export function firestoreReorderTasks(orderedIds: string[], channelId: string): void {
  const batch = writeBatch(db);
  for (let i = 0; i < orderedIds.length; i++) {
    const docRef = doc(db, 'channels', channelId, 'tasks', orderedIds[i]);
    batch.update(docRef, { sort_order: i, updated_at: serverTimestamp() });
  }
  batch.commit().catch(err => console.error('Failed to reorder tasks in Firestore:', err));
}

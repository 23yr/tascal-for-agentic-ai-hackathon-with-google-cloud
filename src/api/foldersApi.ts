import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, type DocumentData } from 'firebase/firestore';
import { db } from '../firebase.ts';
import type { Folder } from '../types/folder.ts';
import { apiGet, apiPost, apiPut, apiDelete, getChannelId } from './client.ts';

// Firestore → フロント変換
function convertToFolder(id: string, data: DocumentData, channelId: string): Folder {
  return {
    id,
    channelId,
    name: data.name ?? '',
    sortOrder: data.sort_order ?? 0,
    createdAt: data.created_at?.toDate?.()?.toISOString() ?? new Date().toISOString(),
    updatedAt: data.updated_at?.toDate?.()?.toISOString() ?? new Date().toISOString(),
  };
}

// リアルタイム監視（onSnapshot）- 複数チャンネル
export function subscribeToAllChannelFolders(
  channelIds: string[],
  onUpdate: (folders: Folder[]) => void,
  onError?: (error: Error) => void
): () => void {
  const foldersByChannel: Map<string, Folder[]> = new Map();
  const unsubscribes: (() => void)[] = [];

  const emitMergedFolders = () => {
    const allFolders: Folder[] = [];
    for (const folders of foldersByChannel.values()) {
      allFolders.push(...folders);
    }
    allFolders.sort((a, b) => a.sortOrder - b.sortOrder);
    onUpdate(allFolders);
  };

  for (const channelId of channelIds) {
    const foldersRef = collection(db, 'channels', channelId, 'folders');

    const unsubscribe = onSnapshot(
      foldersRef,
      (snapshot) => {
        const folders = snapshot.docs.map((d) => convertToFolder(d.id, d.data(), channelId));
        foldersByChannel.set(channelId, folders);
        emitMergedFolders();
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
export async function fetchFolders(): Promise<Folder[]> {
  const channelId = getChannelId();
  return apiGet<Folder[]>('/folders', { channel_id: channelId });
}

export async function createFolder(name: string, sortOrder: number, channelId: string): Promise<Folder> {
  return apiPost<Folder>('/folders', { channelId, name, sortOrder });
}

export async function updateFolder(id: string, updates: { name?: string; sortOrder?: number }, channelId: string): Promise<Folder> {
  return apiPut<Folder>(`/folders/${id}`, { channelId, ...updates });
}

export async function deleteFolder(id: string, channelId: string): Promise<void> {
  await apiDelete(`/folders/${id}`, { channel_id: channelId });
}

export async function reorderFolders(orderedIds: string[], channelId: string): Promise<void> {
  await apiPut('/folders/reorder', { channelId, orderedIds });
}

// Firestore 直接書き込み（REST API をバイパス）
export function firestoreCreateFolder(name: string, sortOrder: number, channelId: string): string {
  const foldersRef = collection(db, 'channels', channelId, 'folders');
  const newDocRef = doc(foldersRef);
  setDoc(newDocRef, {
    name,
    sort_order: sortOrder,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  }).catch(err => console.error('Failed to write folder to Firestore:', err));
  return newDocRef.id;
}

export function firestoreUpdateFolder(id: string, updates: { name?: string; sortOrder?: number }, channelId: string): void {
  const docRef = doc(db, 'channels', channelId, 'folders', id);
  const fields: Record<string, unknown> = { updated_at: serverTimestamp() };
  if (updates.name !== undefined) fields.name = updates.name;
  if (updates.sortOrder !== undefined) fields.sort_order = updates.sortOrder;
  updateDoc(docRef, fields)
    .catch(err => console.error('Failed to update folder in Firestore:', err));
}

export function firestoreDeleteFolder(id: string, channelId: string): void {
  deleteDoc(doc(db, 'channels', channelId, 'folders', id))
    .catch(err => console.error('Failed to delete folder from Firestore:', err));
}

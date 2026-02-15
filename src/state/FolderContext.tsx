/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useReducer, useCallback, useEffect, type ReactNode } from 'react';
import type { Folder } from '../types/folder.ts';
import * as foldersApi from '../api/foldersApi.ts';
import { getAllChannelIds, getChannelId } from '../api/client.ts';

type FolderAction =
  | { type: 'LOAD_FOLDERS'; folders: Folder[] }
  | { type: 'ADD_FOLDER'; folder: Folder }
  | { type: 'RENAME_FOLDER'; id: string; name: string }
  | { type: 'DELETE_FOLDER'; id: string }
  | { type: 'REORDER_FOLDERS'; orderedIds: string[] };

function folderReducer(state: Folder[], action: FolderAction): Folder[] {
  const now = new Date().toISOString();
  switch (action.type) {
    case 'LOAD_FOLDERS':
      return action.folders;

    case 'ADD_FOLDER':
      return [...state, action.folder];

    case 'RENAME_FOLDER':
      return state.map(f =>
        f.id === action.id ? { ...f, name: action.name, updatedAt: now } : f,
      );

    case 'DELETE_FOLDER':
      return state.filter(f => f.id !== action.id);

    case 'REORDER_FOLDERS':
      return state.map(f => {
        const idx = action.orderedIds.indexOf(f.id);
        if (idx !== -1) {
          return { ...f, sortOrder: idx, updatedAt: now };
        }
        return f;
      });
  }
}

const FolderStateContext = createContext<Folder[] | null>(null);
const FolderDispatchContext = createContext<React.Dispatch<FolderAction> | null>(null);

export function FolderProvider({ children }: { children: ReactNode }) {
  const [folders, dispatch] = useReducer(folderReducer, []);

  useEffect(() => {
    const channelIds = getAllChannelIds();
    console.log('[FolderContext] Subscribing to channels:', channelIds);

    // Firestoreリアルタイム監視を開始（全チャンネル）
    const unsubscribe = foldersApi.subscribeToAllChannelFolders(
      channelIds,
      (updatedFolders) => {
        console.log('[FolderContext] Received folders from Firestore:', updatedFolders);
        dispatch({ type: 'LOAD_FOLDERS', folders: updatedFolders });
      },
      (error) => {
        console.error('Firestore subscription failed, falling back to REST API:', error);
        // フォールバック：REST APIで取得
        foldersApi.fetchFolders()
          .then(data => dispatch({ type: 'LOAD_FOLDERS', folders: data }))
          .catch(err => console.error('Failed to load folders:', err));
      }
    );

    // クリーンアップ
    return () => unsubscribe();
  }, []);

  return (
    <FolderStateContext.Provider value={folders}>
      <FolderDispatchContext.Provider value={dispatch}>
        {children}
      </FolderDispatchContext.Provider>
    </FolderStateContext.Provider>
  );
}

export function useFolders() {
  const ctx = useContext(FolderStateContext);
  if (!ctx) throw new Error('useFolders must be used within FolderProvider');
  return ctx;
}

export function useFolderDispatch() {
  const ctx = useContext(FolderDispatchContext);
  if (!ctx) throw new Error('useFolderDispatch must be used within FolderProvider');
  return ctx;
}

export function useFolderActions() {
  const folders = useFolders();
  const dispatch = useFolderDispatch();

  const addFolder = useCallback(
    (name: string): string => {
      const channelId = getChannelId();
      const sortOrder = folders.length;
      const newId = foldersApi.firestoreCreateFolder(name, sortOrder, channelId);
      const now = new Date().toISOString();
      dispatch({ type: 'ADD_FOLDER', folder: { id: newId, channelId, name, sortOrder, createdAt: now, updatedAt: now } });
      return newId;
    },
    [folders, dispatch],
  );

  const renameFolder = useCallback(
    (id: string, name: string) => {
      const folder = folders.find(f => f.id === id);
      if (!folder) return;
      dispatch({ type: 'RENAME_FOLDER', id, name });
      foldersApi.firestoreUpdateFolder(id, { name }, folder.channelId);
    },
    [folders, dispatch],
  );

  const deleteFolder = useCallback(
    (id: string) => {
      const folder = folders.find(f => f.id === id);
      if (!folder) return;
      dispatch({ type: 'DELETE_FOLDER', id });
      foldersApi.firestoreDeleteFolder(id, folder.channelId);
    },
    [folders, dispatch],
  );

  return { addFolder, renameFolder, deleteFolder };
}

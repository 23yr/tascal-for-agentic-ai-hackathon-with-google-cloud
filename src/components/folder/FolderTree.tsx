import { useState, useMemo, useCallback, useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useFolders, useFolderActions } from '../../state/FolderContext.tsx';
import { useTaskActions } from '../../state/TaskContext.tsx';
import { useUI } from '../../state/UIContext.tsx';
import { buildFolderList } from '../../utils/folderTree.ts';
import type { Task } from '../../types/task.ts';
import type { FolderListNode } from '../../types/folder.ts';
import type { DragData } from '../dnd/DndProviderWrapper.tsx';
import Badge from '../ui/Badge/Badge.tsx';
import ContextMenu from '../ui/ContextMenu/ContextMenu.tsx';
import type { ContextMenuItem } from '../ui/ContextMenu/ContextMenu.tsx';
import { ConfirmModal } from '../ui/Modal/Modal.tsx';
import styles from './FolderTree.module.css';

interface FolderTreeProps {
  tasks: Task[];
}

interface DroppableFolderItemProps {
  node: FolderListNode;
  isActive: boolean;
  isRenaming: boolean;
  renameValue: string;
  onSelect: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onMoreClick: (e: React.MouseEvent) => void;
  onRenameChange: (value: string) => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
}

function DroppableFolderItem({
  node,
  isActive,
  isRenaming,
  renameValue,
  onSelect,
  onContextMenu,
  onMoreClick,
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
}: DroppableFolderItemProps) {
  const dragData: DragData = { type: 'folder', folderId: node.id, folderName: node.name };
  const { setNodeRef, isOver } = useDroppable({
    id: `folder-drop-${node.id}`,
    data: dragData,
  });

  return (
    <div
      ref={setNodeRef}
      className={`${styles.folderItem} ${isActive ? styles.folderItemActive : ''} ${isOver ? styles.dropHighlight : ''}`}
      onClick={onSelect}
      onContextMenu={onContextMenu}
    >
      <span className={styles.folderIcon}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
        </svg>
      </span>

      {isRenaming ? (
        <input
          className={styles.nameInput}
          value={renameValue}
          onChange={(e) => onRenameChange(e.target.value)}
          onBlur={onRenameCommit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onRenameCommit();
            if (e.key === 'Escape') onRenameCancel();
          }}
          autoFocus
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span className={styles.folderName}>{node.name}</span>
      )}

      <div className={styles.folderBadges}>
        <Badge count={node.incompleteCount} variant="incomplete" />
        <Badge count={node.completeCount} variant="complete" />
      </div>

      <button className={styles.moreBtn} onClick={onMoreClick}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="12" cy="19" r="1.5" />
        </svg>
      </button>
    </div>
  );
}

export default function FolderTree({ tasks }: FolderTreeProps) {
  const folders = useFolders();
  const { addFolder, renameFolder, deleteFolder } = useFolderActions();
  const { moveTasksToDetected } = useTaskActions();
  const { selectedView, setSelectedView } = useUI();

  const folderList = useMemo(() => buildFolderList(folders, tasks), [folders, tasks]);
  const detectedCount = useMemo(() => tasks.filter(t => t.dirPath === null).length, [tasks]);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; folderId: string } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  const renameCancelledRef = useRef(false);

  const handleContextMenu = useCallback((e: React.MouseEvent, folderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, folderId });
  }, []);

  const handleMoreClick = useCallback((e: React.MouseEvent, folderId: string) => {
    e.stopPropagation();
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setContextMenu({ x: rect.right, y: rect.bottom, folderId });
  }, []);

  const startRename = useCallback((folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    if (folder) {
      setRenamingId(folderId);
      setRenameValue(folder.name);
    }
  }, [folders]);

  const commitRename = useCallback(() => {
    if (renameCancelledRef.current) {
      renameCancelledRef.current = false;
      return;
    }
    if (renamingId && renameValue.trim()) {
      renameFolder(renamingId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue('');
  }, [renamingId, renameValue, renameFolder]);

  const cancelRename = useCallback(() => {
    renameCancelledRef.current = true;
    setRenamingId(null);
    setRenameValue('');
  }, []);

  const handleAddFolder = useCallback(() => {
    const name = '新しいフォルダ';
    const id = addFolder(name);
    setRenamingId(id);
    setRenameValue(name);
  }, [addFolder]);

  const contextMenuItems: ContextMenuItem[] = contextMenu
    ? [
        { label: '名前を変更', onClick: () => startRename(contextMenu.folderId) },
        {
          label: '削除',
          danger: true,
          onClick: () => {
            const folder = folders.find(f => f.id === contextMenu.folderId);
            if (folder) setDeleteConfirm({ id: folder.id, name: folder.name });
          },
        },
      ]
    : [];

  // Droppable for "検出されたタスク"
  const detectedDragData: DragData = { type: 'folder', folderId: undefined };
  const { setNodeRef: detectedRef, isOver: isOverDetected } = useDroppable({
    id: 'folder-drop-detected',
    data: detectedDragData,
  });

  return (
    <div>
      {/* 検出されたタスク */}
      <div
        ref={detectedRef}
        className={`${styles.detectedFolder} ${selectedView === 'detected' ? styles.detectedFolderActive : ''} ${isOverDetected ? styles.dropHighlight : ''}`}
        onClick={() => setSelectedView('detected')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter') setSelectedView('detected'); }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
        <span className={styles.detectedLabel}>検出されたタスク</span>
        <span className={styles.detectedCount}>{detectedCount}</span>
      </div>

      {/* 全てのタスク */}
      <button
        className={`${styles.allTasksBtn} ${selectedView === 'all' ? styles.allTasksBtnActive : ''}`}
        onClick={() => setSelectedView('all')}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        全てのタスク
      </button>

      <div className={styles.divider} />

      {/* フォルダ一覧 */}
      {folderList.map(node => (
        <DroppableFolderItem
          key={node.id}
          node={node}
          isActive={selectedView === node.name}
          isRenaming={renamingId === node.id}
          renameValue={renameValue}
          onSelect={() => setSelectedView(node.name)}
          onContextMenu={(e) => handleContextMenu(e, node.id)}
          onMoreClick={(e) => handleMoreClick(e, node.id)}
          onRenameChange={setRenameValue}
          onRenameCommit={commitRename}
          onRenameCancel={cancelRename}
        />
      ))}

      {/* フォルダ追加 */}
      <button className={styles.addFolderBtn} onClick={handleAddFolder}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        フォルダを追加
      </button>

      {/* コンテキストメニュー */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* 削除確認 */}
      {deleteConfirm && (
        <ConfirmModal
          title="フォルダを削除"
          message={`「${deleteConfirm.name}」を削除しますか？フォルダ内のタスクは「検出されたタスク」に戻されます。`}
          onConfirm={() => {
            moveTasksToDetected(deleteConfirm.name);
            deleteFolder(deleteConfirm.id);
            if (selectedView === deleteConfirm.name) setSelectedView('detected');
            setDeleteConfirm(null);
          }}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}
    </div>
  );
}

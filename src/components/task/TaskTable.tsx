import { useCallback, useState } from 'react';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../../types/task.ts';
import type { DragData } from '../dnd/DndProviderWrapper.tsx';
import { statusOptions } from '../../types/filter.ts';
import { useUI } from '../../state/UIContext.tsx';
import { useTasks, useTaskActions, useFilteredTasks } from '../../state/TaskContext.tsx';
import StatusCell from './cells/StatusCell.tsx';
import EditableTextCell from './cells/EditableTextCell.tsx';
import DateCell from './cells/DateCell.tsx';
import SourceCell from './cells/SourceCell.tsx';
import FolderPathCell from './cells/FolderPathCell.tsx';
import HeaderFilterCell from './cells/HeaderFilterCell.tsx';
import HeaderSortCell from './cells/HeaderSortCell.tsx';
import styles from './TaskTable.module.css';

function getViewTitle(view: string): string {
  if (view === 'all') return '全てのタスク';
  if (view === 'detected') return '検出されたタスク';
  return '';
}

interface SortableRowProps {
  task: Task;
  isSelected: boolean;
  showFolderColumn: boolean;
  onDetailClick: (task: Task) => void;
  onUpdate: (id: string, updates: Partial<Task>) => void;
}

function SortableRow({ task, isSelected, showFolderColumn, onDetailClick, onUpdate }: SortableRowProps) {
  const [statusOpen, setStatusOpen] = useState(false);
  const dragData: DragData = { type: 'task', task };
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: dragData,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
    position: statusOpen ? 'relative' : undefined,
    zIndex: statusOpen ? 10 : undefined,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`${styles.row} ${isSelected ? styles.rowSelected : ''}`}
      {...attributes}
    >
      <td className={`${styles.td} ${styles.dragHandle}`} {...listeners}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" opacity="0.3">
          <circle cx="8" cy="4" r="2" /><circle cx="16" cy="4" r="2" />
          <circle cx="8" cy="12" r="2" /><circle cx="16" cy="12" r="2" />
          <circle cx="8" cy="20" r="2" /><circle cx="16" cy="20" r="2" />
        </svg>
      </td>
      <td className={`${styles.td} ${styles.tdStatus}`}>
        <StatusCell
          status={task.status}
          onChange={(status) => onUpdate(task.id, { status })}
          onOpenChange={setStatusOpen}
        />
      </td>
      <td className={styles.td}>
        <EditableTextCell
          value={task.name}
          placeholder="タスク名を入力"
          onChange={(name) => onUpdate(task.id, { name })}
        />
      </td>
      <td className={styles.td}>
        <EditableTextCell
          value={task.description}
          placeholder="説明を入力"
          onChange={(description) => onUpdate(task.id, { description })}
        />
      </td>
      <td className={styles.td}>
        <EditableTextCell
          value={task.requester}
          placeholder="未設定"
          onChange={(requester) => onUpdate(task.id, { requester })}
        />
      </td>
      <td className={styles.td}>
        <EditableTextCell
          value={task.assignee}
          placeholder="未設定"
          onChange={(assignee) => onUpdate(task.id, { assignee })}
        />
      </td>
      <td className={styles.td}>
        <DateCell
          value={task.deadline}
          onChange={(deadline) => onUpdate(task.id, { deadline })}
        />
      </td>
      {showFolderColumn && (
        <td className={styles.td}>
          <FolderPathCell dirPath={task.dirPath} />
        </td>
      )}
      <td className={styles.td}>
        <SourceCell source={task.source} />
      </td>
      <td className={`${styles.td} ${styles.tdDetail}`}>
        <button
          className={styles.detailBtn}
          onClick={(e) => {
            e.stopPropagation();
            onDetailClick(task);
          }}
        >
          詳細
        </button>
      </td>
    </tr>
  );
}

export default function TaskTable() {
  const { selectedView, selectedTaskId, setSelectedTask, filters, setFilter, sort, setSort } = useUI();
  const allTasks = useTasks();
  const { addTask, updateTask } = useTaskActions();
  const filteredTasks = useFilteredTasks();

  // 全タスクから依頼者・担当者のユニーク値を取得してフィルタオプションを生成
  const requesterOptions = [
    { value: '', label: 'すべて' },
    ...Array.from(new Set(allTasks.map(t => t.requester).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'ja'))
      .map(v => ({ value: v, label: v })),
  ];
  const assigneeOptions = [
    { value: '', label: 'すべて' },
    ...Array.from(new Set(allTasks.map(t => t.assignee).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'ja'))
      .map(v => ({ value: v, label: v })),
  ];

  const showFolderColumn = selectedView === 'all';
  const canAddTask = selectedView !== 'all' && selectedView !== 'detected';
  const viewTitle = getViewTitle(selectedView);
  const taskIds = filteredTasks.map(t => t.id);

  const handleAddTask = useCallback(() => {
    if (!canAddTask) return;
    const id = addTask(selectedView);
    setSelectedTask(id);
  }, [canAddTask, selectedView, addTask, setSelectedTask]);

  const handleDetailClick = useCallback((task: Task) => {
    setSelectedTask(task.id === selectedTaskId ? null : task.id);
  }, [selectedTaskId, setSelectedTask]);

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        {viewTitle && <div className={styles.viewTitle}>{viewTitle}</div>}
        {canAddTask && (
          <button className={styles.addBtn} onClick={handleAddTask}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            新規タスク
          </button>
        )}
        <div className={styles.spacer} />
      </div>

      <div className={styles.tableWrapper}>
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={`${styles.th} ${styles.colDrag}`} />
                <th className={`${styles.th} ${styles.colStatus}`}>
                  <HeaderFilterCell
                    label="ステータス"
                    options={statusOptions}
                    value={filters.status}
                    onChange={(v) => setFilter('status', v as typeof filters.status)}
                  />
                </th>
                <th className={`${styles.th} ${styles.colName}`}>タスク名</th>
                <th className={`${styles.th} ${styles.colDesc}`}>説明</th>
                <th className={`${styles.th} ${styles.colRequester}`}>
                  <HeaderFilterCell
                    label="依頼者"
                    options={requesterOptions}
                    value={filters.requester}
                    onChange={(v) => setFilter('requester', v)}
                  />
                </th>
                <th className={`${styles.th} ${styles.colAssignee}`}>
                  <HeaderFilterCell
                    label="担当者"
                    options={assigneeOptions}
                    value={filters.assignee}
                    onChange={(v) => setFilter('assignee', v)}
                  />
                </th>
                <th className={`${styles.th} ${styles.colDeadline}`}>
                  <HeaderSortCell
                    label="期限"
                    isActive={sort.field === 'deadline'}
                    direction={sort.direction}
                    onClick={() => {
                      if (sort.field === 'deadline') {
                        setSort('deadline', sort.direction === 'asc' ? 'desc' : 'asc');
                      } else {
                        setSort('deadline', 'asc');
                      }
                    }}
                  />
                </th>
                {showFolderColumn && <th className={`${styles.th} ${styles.colFolder}`}>フォルダ</th>}
                <th className={`${styles.th} ${styles.colSource}`}>抽出元</th>
                <th className={`${styles.th} ${styles.colDetail}`} />
              </tr>
            </thead>
            <tbody>
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={showFolderColumn ? 10 : 9} className={styles.emptyCell}>
                    条件に一致するタスクがありません
                  </td>
                </tr>
              ) : (
                filteredTasks.map(task => (
                  <SortableRow
                    key={task.id}
                    task={task}
                    isSelected={task.id === selectedTaskId}
                    showFolderColumn={showFolderColumn}
                    onDetailClick={handleDetailClick}
                    onUpdate={updateTask}
                  />
                ))
              )}
            </tbody>
          </table>
        </SortableContext>
      </div>
    </div>
  );
}

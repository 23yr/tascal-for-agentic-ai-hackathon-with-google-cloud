import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { Task } from '../../types/task.ts';
import type { TaskStatus } from '../../types/task.ts';
import { useFolders } from '../../state/FolderContext.tsx';
import { useTaskActions } from '../../state/TaskContext.tsx';
import { useUI } from '../../state/UIContext.tsx';
import { requestFolderRecommendation } from '../../api/tasksApi.ts';
import SourceCell from './cells/SourceCell.tsx';
import styles from './TaskDetailPane.module.css';

interface TaskDetailPaneProps {
  task: Task;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function TaskDetailPane({ task }: TaskDetailPaneProps) {
  const folders = useFolders();
  const { updateTask, deleteTask, moveTaskToFolder, approveAiRecommendation } = useTaskActions();
  const { setSelectedTask } = useUI();
  const paneRef = useRef<HTMLDivElement>(null);
  const [recommending, setRecommending] = useState(false);

  const handleRecommend = useCallback(async () => {
    setRecommending(true);
    try {
      await requestFolderRecommendation(task.id, task.channelId);
    } catch (err) {
      console.error('Failed to get folder recommendation:', err);
    } finally {
      setRecommending(false);
    }
  }, [task.id, task.channelId]);

  const folderOptions = useMemo(() => {
    return [...folders]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(f => ({ id: f.id, name: f.name }));
  }, [folders]);

  const handleClose = useCallback(() => {
    paneRef.current?.classList.remove(styles.paneOpen);
    setTimeout(() => setSelectedTask(null), 200);
  }, [setSelectedTask]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  // Force open animation
  useEffect(() => {
    requestAnimationFrame(() => {
      paneRef.current?.classList.add(styles.paneOpen);
    });
  }, []);

  return (
    <>
      <div className={styles.overlay} onClick={handleClose} />
      <div ref={paneRef} className={styles.pane}>
        <div className={styles.header}>
          <span className={styles.headerTitle}>タスク詳細</span>
          <button className={styles.closeBtn} onClick={handleClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className={styles.body}>
          {/* タスク名 */}
          <div className={styles.field}>
            <input
              className={styles.nameInput}
              value={task.name}
              placeholder="タスク名を入力"
              onChange={(e) => updateTask(task.id, { name: e.target.value })}
            />
          </div>

          {/* 説明 */}
          <div className={styles.field}>
            <div className={styles.label}>説明</div>
            <textarea
              className={styles.descTextarea}
              value={task.description}
              placeholder="説明を入力..."
              onChange={(e) => updateTask(task.id, { description: e.target.value })}
            />
          </div>

          {/* ステータス */}
          <div className={styles.inlineField}>
            <span className={styles.inlineLabel}>ステータス</span>
            <div className={styles.inlineValue}>
              <select
                className={styles.folderSelect}
                value={task.status}
                onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus })}
              >
                <option value="未完了">未完了</option>
                <option value="完了">完了</option>
              </select>
            </div>
          </div>

          {/* 担当者 */}
          <div className={styles.inlineField}>
            <span className={styles.inlineLabel}>担当者</span>
            <div className={styles.inlineValue}>
              <input
                className={styles.textInput}
                value={task.assignee}
                placeholder="未設定"
                onChange={(e) => updateTask(task.id, { assignee: e.target.value })}
              />
            </div>
          </div>

          {/* 期限 */}
          <div className={styles.inlineField}>
            <span className={styles.inlineLabel}>期限</span>
            <div className={styles.inlineValue}>
              <input
                type="date"
                className={styles.dateInput}
                value={task.deadline ?? ''}
                onChange={(e) => updateTask(task.id, { deadline: e.target.value || null })}
              />
            </div>
          </div>

          {/* フォルダ */}
          <div className={styles.inlineField}>
            <span className={styles.inlineLabel}>フォルダ</span>
            <div className={styles.inlineValue}>
              <select
                className={styles.folderSelect}
                value={task.dirPath ?? ''}
                onChange={(e) => {
                  const val = e.target.value || null;
                  moveTaskToFolder(task.id, val);
                }}
              >
                <option value="">検出されたタスク</option>
                {folderOptions.map(f => (
                  <option key={f.id} value={f.name}>{f.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 抽出根拠 */}
          {task.extractionBasis && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>抽出根拠</div>
              <div className={styles.extractionBox}>
                <div className={styles.extractionMeta}>
                  <SourceCell source={task.extractionBasis.chatType} />
                  <span>{task.extractionBasis.sender}</span>
                  <span>{formatDateTime(task.extractionBasis.sentAt)}</span>
                </div>
                <div className={styles.extractionMessage}>
                  {task.extractionBasis.originalMessage}
                </div>
              </div>
            </div>
          )}

          {/* AI推薦フォルダ */}
          <div className={styles.section}>
            <div className={styles.sectionTitle}>AI推薦フォルダ</div>
            <div className={styles.aiBox}>
              {task.recommendDirPath ? (
                <>
                  <div className={styles.aiPath}>{task.recommendDirPath}</div>
                  <div className={styles.aiActions}>
                    {task.dirPath === null && (
                      <button
                        className={styles.approveBtn}
                        onClick={() => approveAiRecommendation(task.id)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        このフォルダに移動
                      </button>
                    )}
                    <button
                      className={styles.recommendBtn}
                      onClick={handleRecommend}
                      disabled={recommending}
                    >
                      {recommending ? '推薦中...' : '再推薦'}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className={styles.recommendBtn}
                  onClick={handleRecommend}
                  disabled={recommending}
                >
                  {recommending ? '推薦中...' : 'AI推薦を取得'}
                </button>
              )}
            </div>
          </div>

          {/* 削除 */}
          <button
            className={styles.deleteBtn}
            onClick={() => {
              deleteTask(task.id);
              setSelectedTask(null);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
            タスクを削除
          </button>
        </div>
      </div>
    </>
  );
}

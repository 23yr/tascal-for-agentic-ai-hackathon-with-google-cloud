import type { Folder, FolderListNode } from '../types/folder.ts';
import type { Task } from '../types/task.ts';

export function buildFolderList(folders: Folder[], tasks: Task[]): FolderListNode[] {
  const tasksByFolderName = new Map<string, Task[]>();
  for (const task of tasks) {
    if (task.dirPath) {
      const existing = tasksByFolderName.get(task.dirPath) ?? [];
      existing.push(task);
      tasksByFolderName.set(task.dirPath, existing);
    }
  }

  return [...folders]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(folder => {
      const folderTasks = tasksByFolderName.get(folder.name) ?? [];
      return {
        ...folder,
        incompleteCount: folderTasks.filter(t => t.status === '未完了').length,
        completeCount: folderTasks.filter(t => t.status === '完了').length,
      };
    });
}

import AppLayout from '../components/layout/AppLayout.tsx';
import Sidebar from '../components/layout/Sidebar.tsx';
import ResizeHandle from '../components/layout/ResizeHandle.tsx';
import MainContent from '../components/layout/MainContent.tsx';
import FolderTree from '../components/folder/FolderTree.tsx';
import TaskTable from '../components/task/TaskTable.tsx';
import TaskDetailPane from '../components/task/TaskDetailPane.tsx';
import DndProviderWrapper from '../components/dnd/DndProviderWrapper.tsx';
import { useUI } from '../state/UIContext.tsx';
import { useTasks, useSelectedTask } from '../state/TaskContext.tsx';
import { useResizablePanel } from '../hooks/useResizablePanel.ts';

export default function TaskManagementPage() {
  const { sidebarWidth, setSidebarWidth } = useUI();
  const tasks = useTasks();
  const selectedTask = useSelectedTask();

  const { startResize } = useResizablePanel({
    minWidth: 200,
    maxWidth: 400,
    onResize: setSidebarWidth,
  });

  return (
    <DndProviderWrapper>
      <AppLayout>
        <Sidebar
          width={sidebarWidth}
          header={<div style={{ fontWeight: 600, fontSize: 'var(--font-size-md)' }}>Taskal</div>}
        >
          <FolderTree tasks={tasks} />
        </Sidebar>
        <ResizeHandle onMouseDown={startResize} />
        <MainContent>
          <TaskTable />
        </MainContent>
        {selectedTask && <TaskDetailPane task={selectedTask} />}
      </AppLayout>
    </DndProviderWrapper>
  );
}

import { RouterProvider } from 'react-router';
import { router } from './router.tsx';
import { UIProvider } from './state/UIContext.tsx';
import { FolderProvider } from './state/FolderContext.tsx';
import { TaskProvider } from './state/TaskContext.tsx';
import { ToastProvider } from './components/ui/Toast/Toast.tsx';

export default function App() {
  return (
    <ToastProvider>
      <UIProvider>
        <FolderProvider>
          <TaskProvider>
            <RouterProvider router={router} />
          </TaskProvider>
        </FolderProvider>
      </UIProvider>
    </ToastProvider>
  );
}

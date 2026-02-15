import { createBrowserRouter } from 'react-router';
import TaskManagementPage from './pages/TaskManagementPage.tsx';
import ApiSettingsPage from './pages/ApiSettingsPage.tsx';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <TaskManagementPage />,
  },
  {
    path: '/settings',
    element: <ApiSettingsPage />,
  },
]);

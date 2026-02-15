/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useReducer, useCallback, type ReactNode } from 'react';
import type { TaskFilters, TaskSort, SortField, SortDirection } from '../types/filter.ts';
import { defaultFilters, defaultSort } from '../types/filter.ts';

export type SelectedView = 'all' | 'detected' | string;

interface UIState {
  selectedView: SelectedView;
  selectedTaskId: string | null;
  sidebarWidth: number;
  filters: TaskFilters;
  sort: TaskSort;
}

type UIAction =
  | { type: 'SET_SELECTED_VIEW'; view: SelectedView }
  | { type: 'SET_SELECTED_TASK'; taskId: string | null }
  | { type: 'SET_SIDEBAR_WIDTH'; width: number }
  | { type: 'SET_FILTER'; key: keyof TaskFilters; value: TaskFilters[keyof TaskFilters] }
  | { type: 'RESET_FILTERS' }
  | { type: 'SET_SORT'; field: SortField; direction: SortDirection }
  | { type: 'RESET_SORT' };

const initialState: UIState = {
  selectedView: 'detected',
  selectedTaskId: null,
  sidebarWidth: 260,
  filters: defaultFilters,
  sort: defaultSort,
};

function uiReducer(state: UIState, action: UIAction): UIState {
  switch (action.type) {
    case 'SET_SELECTED_VIEW':
      return { ...state, selectedView: action.view, selectedTaskId: null };
    case 'SET_SELECTED_TASK':
      return { ...state, selectedTaskId: action.taskId };
    case 'SET_SIDEBAR_WIDTH':
      return { ...state, sidebarWidth: action.width };
    case 'SET_FILTER':
      return { ...state, filters: { ...state.filters, [action.key]: action.value } };
    case 'RESET_FILTERS':
      return { ...state, filters: defaultFilters };
    case 'SET_SORT':
      return { ...state, sort: { field: action.field, direction: action.direction } };
    case 'RESET_SORT':
      return { ...state, sort: defaultSort };
  }
}

const UIStateContext = createContext<UIState | null>(null);
const UIDispatchContext = createContext<React.Dispatch<UIAction> | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(uiReducer, initialState);
  return (
    <UIStateContext.Provider value={state}>
      <UIDispatchContext.Provider value={dispatch}>
        {children}
      </UIDispatchContext.Provider>
    </UIStateContext.Provider>
  );
}

export function useUIState() {
  const ctx = useContext(UIStateContext);
  if (!ctx) throw new Error('useUIState must be used within UIProvider');
  return ctx;
}

export function useUIDispatch() {
  const ctx = useContext(UIDispatchContext);
  if (!ctx) throw new Error('useUIDispatch must be used within UIProvider');
  return ctx;
}

export function useUI() {
  const state = useUIState();
  const dispatch = useUIDispatch();

  const setSelectedView = useCallback(
    (view: SelectedView) => dispatch({ type: 'SET_SELECTED_VIEW', view }),
    [dispatch],
  );
  const setSelectedTask = useCallback(
    (taskId: string | null) => dispatch({ type: 'SET_SELECTED_TASK', taskId }),
    [dispatch],
  );
  const setSidebarWidth = useCallback(
    (width: number) => dispatch({ type: 'SET_SIDEBAR_WIDTH', width }),
    [dispatch],
  );
  const setFilter = useCallback(
    <K extends keyof TaskFilters>(key: K, value: TaskFilters[K]) =>
      dispatch({ type: 'SET_FILTER', key, value }),
    [dispatch],
  );
  const resetFilters = useCallback(
    () => dispatch({ type: 'RESET_FILTERS' }),
    [dispatch],
  );
  const setSort = useCallback(
    (field: SortField, direction: SortDirection) =>
      dispatch({ type: 'SET_SORT', field, direction }),
    [dispatch],
  );
  const resetSort = useCallback(
    () => dispatch({ type: 'RESET_SORT' }),
    [dispatch],
  );
  const resetAll = useCallback(
    () => {
      dispatch({ type: 'RESET_FILTERS' });
      dispatch({ type: 'RESET_SORT' });
    },
    [dispatch],
  );

  return {
    ...state,
    setSelectedView,
    setSelectedTask,
    setSidebarWidth,
    setFilter,
    resetFilters,
    setSort,
    resetSort,
    resetAll,
  };
}

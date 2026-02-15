export type StatusFilter = 'all' | '未完了' | '完了';
export type DeadlineFilter = 'all' | 'hasDeadline' | 'noDeadline' | 'overdue';

export type SortField = 'sortOrder' | 'status' | 'requester' | 'assignee' | 'deadline';
export type SortDirection = 'asc' | 'desc';

export interface TaskSort {
  field: SortField;
  direction: SortDirection;
}

export interface TaskFilters {
  status: StatusFilter;
  requester: string;
  assignee: string;
  deadline: DeadlineFilter;
}

export const defaultFilters: TaskFilters = {
  status: 'all',
  requester: '',
  assignee: '',
  deadline: 'all',
};

export const defaultSort: TaskSort = {
  field: 'sortOrder',
  direction: 'asc',
};

export const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: '未完了', label: '未完了' },
  { value: '完了', label: '完了' },
];

export const deadlineOptions: { value: DeadlineFilter; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: 'hasDeadline', label: '期限あり' },
  { value: 'noDeadline', label: '期限なし' },
  { value: 'overdue', label: '期限超過' },
];

export const sortFieldOptions: { value: SortField; label: string }[] = [
  { value: 'sortOrder', label: '標準' },
  { value: 'status', label: 'ステータス' },
  { value: 'requester', label: '依頼者' },
  { value: 'assignee', label: '担当者' },
  { value: 'deadline', label: '期限' },
];

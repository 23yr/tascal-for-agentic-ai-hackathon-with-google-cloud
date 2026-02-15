export type TaskStatus = '未完了' | '完了';
export type TaskSource = 'slack' | 'line';

export interface ExtractionBasis {
  chatType: TaskSource;
  originalMessage: string;
  sender: string;
  sentAt: string;
}

export interface Task {
  id: string;
  channelId: string;
  name: string;
  description: string;
  requester: string;
  assignee: string;
  deadline: string | null;
  status: TaskStatus;
  dirPath: string | null;           // フォルダ名（null = 検出）
  recommendDirPath: string | null;  // AIが推奨するフォルダ名
  source: TaskSource | null;
  extractionBasis: ExtractionBasis | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  channelId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface FolderListNode extends Folder {
  incompleteCount: number;
  completeCount: number;
}

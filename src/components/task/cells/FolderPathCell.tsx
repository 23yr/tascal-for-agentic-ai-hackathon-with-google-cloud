interface FolderPathCellProps {
  dirPath: string | null;
}

export default function FolderPathCell({ dirPath }: FolderPathCellProps) {
  const displayName = dirPath ?? '検出されたタスク';

  return (
    <span style={{ color: dirPath ? 'inherit' : 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
      {displayName}
    </span>
  );
}

import { useCallback, useRef } from 'react';

interface UseResizablePanelOptions {
  minWidth: number;
  maxWidth: number;
  onResize: (width: number) => void;
}

export function useResizablePanel({ minWidth, maxWidth, onResize }: UseResizablePanelOptions) {
  const isResizing = useRef(false);

  const startResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isResizing.current = true;

      const startX = e.clientX;
      const sidebar = (e.target as HTMLElement).parentElement?.previousElementSibling;
      const startWidth = sidebar ? sidebar.getBoundingClientRect().width : 260;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!isResizing.current) return;
        const newWidth = startWidth + (moveEvent.clientX - startX);
        const clampedWidth = Math.min(maxWidth, Math.max(minWidth, newWidth));
        onResize(clampedWidth);
      };

      const handleMouseUp = () => {
        isResizing.current = false;
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [minWidth, maxWidth, onResize],
  );

  return { startResize };
}

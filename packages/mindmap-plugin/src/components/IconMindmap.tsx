import type { CSSProperties } from 'react';

export interface IconMindmapProps {
  size?: number | string;
  stroke?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Crisp hierarchical tree-diagram icon matching Docmost's Tabler icon style.
 */
export function IconMindmap({
  size = 18,
  stroke = 1.75,
  className,
  style,
}: IconMindmapProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <rect x="8.5" y="3" width="7" height="4.5" rx="1.2" />
      <rect x="2.5" y="16" width="5" height="4.5" rx="1.2" />
      <rect x="9.5" y="16" width="5" height="4.5" rx="1.2" />
      <rect x="16.5" y="16" width="5" height="4.5" rx="1.2" />
      <path d="M12 7.5v8.5" />
      <path d="M5 16v-2.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5V16" />
    </svg>
  );
}

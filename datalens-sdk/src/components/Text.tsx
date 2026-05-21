import type { TextVisual } from '../types';
import './Text.css';

export interface TextProps {
  visual: TextVisual;
}

/**
 * Text component for inline rendering within chat messages
 * Displays title and content with appropriate typography
 * Requirements: 9.4
 */
export function Text({ visual }: TextProps) {
  const { title, content } = visual;

  return (
    <div className="datalens-text">
      {title && <div className="datalens-text-title">{title}</div>}
      <div className="datalens-text-content">{content}</div>
    </div>
  );
}

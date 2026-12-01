import { useMemo } from 'react';
import { buildLineRuns } from '../artworks/canvasBuilder';

export default function AsciiCanvasView({
  frame,
  variant = 'stage',
  is3D = false,
  mono = false,
  ariaLabel = 'ASCII Art Animation',
}) {
  const renderedLines = useMemo(() => {
    if (!frame?.lines) return [];
    return frame.lines.map((line, lineIdx) => {
      const colorLine = frame.colors?.[lineIdx];
      return buildLineRuns(line, colorLine);
    });
  }, [frame]);

  const sizeClass = is3D
    ? `ascii-pre--${variant} ascii-pre--${variant}-3d`
    : `ascii-pre--${variant}`;

  return (
    <pre
      className={`ascii-pre ${sizeClass}${mono ? ' ascii-pre--mono' : ''}`}
      role="img"
      aria-label={ariaLabel}
    >
      {renderedLines.map((runs, lineIdx) => (
        <div key={lineIdx}>
          {runs.map((run, runIdx) => (
            <span key={runIdx} className={`tok-${run.token}`}>
              {run.text}
            </span>
          ))}
        </div>
      ))}
    </pre>
  );
}

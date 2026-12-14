import { useState, type ReactNode } from 'react';
import { part1Diagrams } from './diagrams/part1';
import { part2Diagrams } from './diagrams/part2';
import { part3Diagrams } from './diagrams/part3';
import { part4Diagrams } from './diagrams/part4';

type DiagramEntry = { title: string; caption: string; art: ReactNode };

const allEpisodeDiagrams: Record<string, DiagramEntry[]> = {
  ...part1Diagrams,
  ...part2Diagrams,
  ...part3Diagrams,
  ...part4Diagrams,
};

export function EpisodeDiagram({ id, slot }: { id: string; slot: 0 | 1 }) {
  const [zoomed, setZoomed] = useState(false);
  const entry = allEpisodeDiagrams[id]?.[slot];
  if (!entry) return null;
  return (
    <figure className={'diagram-wrap' + (zoomed ? ' zoomed' : ' fit')}>
      <div className="diagram-label-row">
        <span className="diagram-title">{entry.title}</span>
        <button
          type="button"
          className="map-zoom-btn"
          onClick={() => setZoomed((z) => !z)}
          aria-pressed={zoomed}
        >
          {zoomed ? 'Fit view' : 'Zoom 1:1'}
        </button>
      </div>
      <div className="foundation-map">
        <div className="map-scroll" tabIndex={0} role="region" aria-label={entry.title}>
          {entry.art}
        </div>
      </div>
      <figcaption className="diagram-caption">{entry.caption}</figcaption>
    </figure>
  );
}

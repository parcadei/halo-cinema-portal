import type { ReactNode } from 'react';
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
  const entry = allEpisodeDiagrams[id]?.[slot];
  if (!entry) return null;
  return (
    <figure className="foundation-map episode-map">
      <div className="map-head">
        <span>{entry.title}</span>
        <span className="swipe-hint" aria-hidden="true">
          Swipe to explore →
        </span>
      </div>
      <div className="map-scroll" tabIndex={0} role="region" aria-label={entry.title}>
        {entry.art}
      </div>
      <figcaption>{entry.caption}</figcaption>
    </figure>
  );
}

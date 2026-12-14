import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import { createRoot } from 'react-dom/client';
import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  Layers,
  BookOpen,
  Play,
  Clock3,
  Cpu,
} from 'lucide-react';
import { episodes, foundations, type Episode } from './data/episodes';
import { Player } from './components/Player';
import { FoundationDiagram } from './components/FoundationDiagram';
import { EpisodeDiagram } from './components/EpisodeDiagram';
import { foundationGuides, type FoundationId } from './data/foundationGuides';
import './style.css';

const allShows = [...foundations, ...episodes];
type Show = (typeof allShows)[number];

function Badge({ episode }: { episode: Show }) {
  return (
    <strong className={!episode.primer ? 'badge' : 'badge primer'}>
      {!episode.primer ? <BadgeCheck size={16} /> : <BookOpen size={16} />}
      {episode.badge}
    </strong>
  );
}

function Poster({ episode: e }: { episode: Show }) {
  return (
    <div className="poster">
      <img src={e.thumbnail} alt="" />
      <b>{e.ep}</b>
      <time>{e.durationLabel}</time>
      <i>
        <Play fill="currentColor" />
      </i>
    </div>
  );
}

function Shelf({ shows }: { shows: Show[] }) {
  return (
    <div className="grid">
      {shows.map((e) => (
        <a key={e.id} className="card" href={'#' + e.id}>
          <Poster episode={e} />
          <div className="info">
            <div className="row">
              <h3>{e.title}</h3>
              {!e.primer && <Badge episode={e} />}
            </div>
            {!e.primer && (
              <div className="hardware">
                <Cpu />
                {e.hardware}
              </div>
            )}
            <p>{e.hook}</p>
          </div>
        </a>
      ))}
    </div>
  );
}

function summary(e: Episode) {
  return e.id === 'opt-gemma'
    ? 'Phase-Split overlapped compute with transfers while a cached sliding window and TapeSAC made room for three books.'
    : e.hook;
}

const questions = [
  'How does text turn into numbers?',
  'How does a model know which words matter?',
  'How does a token pick up context without losing its meaning?',
  'How does a model measure a wrong guess?',
  'How does a mistake change what a model learns?',
  'Why can training run out of memory when the model fits?',
  'Why can the same math run faster on a GPU?',
  'Which parts of a model learn, and which do the work?',
  'Why can moving data take longer than doing the math?',
  'Why can rounding change a model’s answer?',
  'How can we check a GPU shortcut before running it?',
];

function Carousel({
  shows,
  delay,
  featured = false,
}: {
  shows: Show[];
  delay: number;
  featured?: boolean;
}) {
  const [index, select] = useState(0);
  const [hovered, hover] = useState(false);
  const [focused, focus] = useState(false);
  const e = shows[index];
  const kind = e.primer ? 'primer' : 'episode';
  const watch = 'Watch ' + kind;

  useEffect(() => {
    if (hovered || focused) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number;
    function schedule() {
      clearTimeout(timer);
      if (!motion.matches)
        timer = window.setTimeout(() => select((index + 1) % shows.length), delay);
    }
    schedule();
    motion.addEventListener('change', schedule);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener('change', schedule);
    };
  }, [hovered, focused, index, shows.length, delay]);

  return (
    <section
      className={featured ? 'hero' : 'preview'}
      aria-label={
        featured ? 'Featured episodes' : e.primer ? 'Foundations' : 'Competition episodes'
      }
      aria-roledescription="carousel"
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
      onFocus={() => focus(true)}
      onBlur={(event) => focus(event.currentTarget.contains(event.relatedTarget))}
    >
      {shows.map((show, i) => (
        <img
          key={show.id}
          alt=""
          className={index === i ? 'active' : ''}
          src={
            featured
              ? show.id === 'opt-mistral'
                ? '/mistral.webp'
                : `/hero/${show.id}.webp`
              : show.thumbnail
          }
        />
      ))}
      <div className="slides">
        {shows.map((e, i) =>
          featured && !e.primer ? (
            <div key={e.id} className="feature-copy" aria-hidden={index !== i}>
              <div className="eyebrow">Featured · {e.ep}</div>
              <h1>
                {e.title}
                <span>{e.subtitle}</span>
              </h1>
              <div className="details">
                <Badge episode={e} />
                <span>{e.checks}</span>
                <time>
                  <Clock3 />
                  {e.durationLabel}
                </time>
              </div>
              <p>{summary(e)}</p>
            </div>
          ) : (
            <div key={e.id} className="slide-copy" aria-hidden={index !== i}>
              <div className="row">
                <b>{e.ep}</b>
                <time>
                  <Clock3 />
                  {e.durationLabel}
                </time>
              </div>
              {!e.primer && (
                <div className="hardware">
                  <Cpu />
                  {e.hardware}
                </div>
              )}
              <h3>
                {e.title} {!e.primer && <Badge episode={e} />}
              </h3>
              <p>{e.primer ? questions[i] : summary(e)}</p>
            </div>
          ),
        )}
      </div>
      <div className="actions">
        <a className="cta" aria-label={watch + ': ' + e.title} href={'#' + e.id}>
          <Play fill="currentColor" />
          {watch}
        </a>
        {!e.primer && (
          <a
            className="cta secondary"
            aria-label={'View stats: ' + e.title}
            href={'#scoreboard/' + e.id}
          >
            <ChartNoAxesColumn /> View stats
          </a>
        )}
      </div>
      <div className="controls">
        <button
          aria-label={'Previous ' + kind}
          onClick={() => select((index + shows.length - 1) % shows.length)}
        >
          <ChevronLeft size={18} />
        </button>
        {shows.map((show, i) => (
          <button
            key={show.id}
            className="dot"
            aria-label={'Show ' + show.title}
            aria-current={index === i}
            onClick={() => select(i)}
          />
        ))}
        <button aria-label={'Next ' + kind} onClick={() => select((index + 1) % shows.length)}>
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}

function Track({
  id,
  title,
  shows,
  expanded,
  toggle,
}: {
  id: string;
  title: string;
  shows: Show[];
  expanded: boolean;
  toggle: () => void;
}) {
  const primers = id === 'foundations';
  return (
    <>
      <section className="track" id={id}>
        <h2>
          {title}{' '}
          <small>
            {shows.length} {primers ? 'primers' : 'episodes'}
          </small>
        </h2>
        <Carousel shows={shows} delay={primers ? 5500 : 6200} />
        <button className="browse" aria-expanded={expanded} onClick={toggle}>
          {expanded ? 'Hide' : 'Browse all'} {shows.length} {primers ? 'primers' : 'episodes'}{' '}
          {expanded ? '↑' : '↓'}
        </button>
      </section>
      {expanded && (
        <section className="shelf">
          <h2>{primers ? 'Foundations' : 'Competition Episodes'}</h2>
          <Shelf shows={shows} />
        </section>
      )}
    </>
  );
}

function Home({ hash }: { hash: string }) {
  const [primers, showPrimers] = useState(hash === '#foundations');
  const [tracks, showTracks] = useState(hash === '#episodes');
  useEffect(() => {
    if (hash === '#foundations') showPrimers(true);
    if (hash === '#episodes') showTracks(true);
  }, [hash]);
  return (
    <main className="home">
      <header>
        <b className="brand">
          <i />
          HALO
        </b>
        <nav>
          <a href="#foundations" onClick={() => showPrimers(true)}>
            <BookOpen />
            Foundations
          </a>
          <a href="#episodes" onClick={() => showTracks(true)}>
            <Layers />
            Episodes
          </a>
          <a href="#scoreboard">
            <ChartNoAxesColumn />
            Scoreboard
          </a>
        </nav>
      </header>
      <Carousel shows={episodes} delay={7000} featured />
      <div className="showcase">
        <Track
          id="foundations"
          title="Foundations"
          shows={foundations}
          expanded={primers}
          toggle={() => showPrimers(!primers)}
        />
        <Track
          id="episodes"
          title="Competition episodes"
          shows={episodes}
          expanded={tracks}
          toggle={() => showTracks(!tracks)}
        />
      </div>
      <footer>
        Verified on Modal (49 live H200 runs · 65.59 GPU-hrs) · Hosted on Lovable · Apache-2.0
        halo-ptx-verifier
      </footer>
    </main>
  );
}

function Overview() {
  return (
    <>
      <div className="table overview" tabIndex={0} role="region" aria-label="Competition results">
        <table>
          <thead>
            <tr>
              <th>Episode</th>
              <th className="numeric">Verified result</th>
              <th className="numeric">Peak memory</th>
              <th>Workloads recovered</th>
              <th>Hardware</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {episodes.map((e) => (
              <tr key={e.id}>
                <th scope="row">{e.title}</th>
                <td className="numeric">
                  <Badge episode={e} />
                </td>
                <td className="numeric">{e.peak ?? 'Not reported'}</td>
                <td>{e.rescue ? <span className="rescue">{e.rescue}</span> : 'Not reported'}</td>
                <td className="hardware-cell">{e.hardware}</td>
                <td>
                  <a href={'#scoreboard/' + e.id} aria-label={'View stats: ' + e.title}>
                    View stats
                  </a>
                  <a href={'#' + e.id} aria-label={'Watch episode: ' + e.title}>
                    Watch episode
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="platform">
        <h2>
          <BadgeCheck />
          Verification platform
        </h2>
        <p>
          <b>Modal</b> · 49 isolated H200/CPU runs via <code>scripts/modal_halo_runner.py</code> ·
          41.34 wall-hrs · 65.59 GPU-hrs
        </p>
        <p>
          Hosted on <b>Lovable</b> · Apache-2.0 <b>halo-ptx-verifier</b> · 463 Lean 4.34
          declarations
        </p>
      </section>
    </>
  );
}

function Scoreboard({ episode: e }: { episode?: Episode }) {
  useEffect(() => {
    document
      .querySelector('.tabs [aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [e]);
  return (
    <main className="scoreboard">
      <header>
        <a href="#">
          <ArrowLeft />
          Back to home
        </a>
        <h1>HALO · Scoreboard</h1>
        <a href={'#' + episodes[0].id}>
          Watch episode 1 <ArrowRight />
        </a>
      </header>
      <nav className="tabs" aria-label="Scoreboard">
        <a href="#scoreboard" aria-current={!e ? 'page' : undefined}>
          Overview
        </a>
        {episodes.map((show) => (
          <a
            key={show.id}
            href={'#scoreboard/' + show.id}
            aria-current={e === show ? 'page' : undefined}
          >
            {show.title.replace(/^HALO /, '')}
          </a>
        ))}
      </nav>
      {e ? (
        <>
          <section className="model">
            <div>
              <div className="details">
                <span className="eyebrow">{e.ep}</span>
                <span className="hardware">
                  <Cpu />
                  {e.hardware}
                </span>
              </div>
              <h2>{e.title}</h2>
              <p>{summary(e)}</p>
            </div>
            <a className="cta" aria-label={'Watch episode: ' + e.title} href={'#' + e.id}>
              <Play fill="currentColor" />
              Watch episode
            </a>
          </section>
          <Receipts episode={e} />
          <WriteUp
            sections={e.sections
              .filter((section) => section.table)
              .map(({ heading, table }) => ({
                heading: heading.replace(/^\d+\. /, ''),
                table,
                paragraphs: [],
              }))}
          />
        </>
      ) : (
        <Overview />
      )}
    </main>
  );
}

function inline(text: string): React.ReactNode {
  return text.split(/(`[^`]+`|\*\*.+?\*\*|\*[^*]+\*)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('**')) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    return <em key={i}>{part.slice(1, -1)}</em>;
  });
}

type Section = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { headers: string[]; rows: string[][] };
};

function numericColumn(header: string) {
  return /^(Baseline|Optimized|Speedup|Peak VRAM|Launch-to-Exit)\b/.test(header);
}

function benchmarkTone(cell: string, header: string, cells: string[]) {
  const value = cell.replace(/[`*]/g, '').trim();
  if (/^(OOM|Crash)\b/i.test(value)) return value.includes('→') ? 'success' : 'failure';
  if (/\bGREEN\b/i.test(value)) return 'verified';
  if (/\b(Rescued|Optimized|PASS|Bit-identical|0(?:\.0+)? ULP)\b/i.test(value)) return 'success';
  if (/^Optimized/i.test(header) && cells.some((c) => /^[`*]*(OOM|Crash)\b/i.test(c)))
    return 'success';
}

function WriteUp({ sections, episodeId }: { sections: Section[]; episodeId?: string }) {
  return sections.map(({ heading, paragraphs, bullets, table }, index) => (
    <section key={heading} className="essay">
      <h3 id={'section-' + index}>{inline(heading)}</h3>
      {paragraphs.map((text) =>
        /^`[^`]+`$/.test(text) ? (
          <pre key={text}>{inline(text)}</pre>
        ) : (
          <p key={text}>{inline(text)}</p>
        ),
      )}
      {table && (
        <div className="table" tabIndex={0} role="region" aria-labelledby={'section-' + index}>
          <table aria-labelledby={'section-' + index}>
            <thead>
              <tr>
                {table.headers.map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className={numericColumn(label) ? 'numeric' : undefined}
                  >
                    {inline(label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([label, ...cells], row) => (
                <tr key={row}>
                  <th scope="row">{inline(label)}</th>
                  {cells.map((cell, col) => (
                    <td
                      key={col}
                      className={[
                        numericColumn(table.headers[col + 1]) && 'numeric',
                        benchmarkTone(cell, table.headers[col + 1], cells),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {inline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {bullets && (
        <ul>
          {bullets.map((item) => (
            <li key={item}>{inline(item)}</li>
          ))}
        </ul>
      )}
      {episodeId && index === 1 && <EpisodeDiagram id={episodeId} slot={0} />}
      {episodeId && index === 3 && <EpisodeDiagram id={episodeId} slot={1} />}
    </section>
  ));
}

function Receipts({ episode: e }: { episode: Show }) {
  return (
    <dl>
      {e.receipts.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd className={/^[≥\d]/.test(r.value) ? 'number' : undefined}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Watch({ episode: e, next }: { episode: Show; next: Show }) {
  return (
    <main className="watch">
      <header>
        <a href="#">
          <ArrowLeft />
          Back to home
        </a>
        <div className="details">
          {e.ep} · {e.title}
          <Badge episode={e} />
        </div>
        <a href={'#' + next.id}>
          {!next.primer ? 'Next episode' : 'Next primer'}
          <ArrowRight />
        </a>
      </header>
      <Player key={e.id} tour={e.tour} />
      <article>
        <div className="details">
          <span className="eyebrow">{e.ep}</span>
          {!e.primer && (
            <span className="hardware">
              <Cpu />
              {e.hardware}
            </span>
          )}
        </div>
        <h1>
          {e.title}
          {!e.primer && ': ' + e.subtitle}
        </h1>
        {!e.primer && (
          <div className="metrics">
            <span>
              {e.id === 'halo-ptx-verifier' ? 'Lean 4.34' : 'Speedup'} <Badge episode={e} />
            </span>
            {e.peak && (
              <span>
                Peak memory <b>{e.peak}</b>
              </span>
            )}
            <span>
              Checks <b>{e.checks}</b>
            </span>
          </div>
        )}
        {!e.primer && <h2>Write-up</h2>}
        <p>{e.hook}</p>
        {e.primer ? (
          <>
            <h2>How it fits together</h2>
            <FoundationDiagram id={e.id as FoundationId} />
            <h2>Key concepts</h2>
            <dl className="concepts">
              {foundationGuides[e.id as FoundationId].map(([term, tag, explanation]) => (
                <div key={term}>
                  <dt>
                    {term}
                    <span>{tag}</span>
                  </dt>
                  <dd>{explanation}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <>
            <WriteUp sections={e.sections} episodeId={e.id} />
            <h2>Verified results</h2>
            <Receipts episode={e} />
          </>
        )}
        <h2>Up next</h2>
        <a className="next" href={'#' + next.id}>
          <Poster episode={next} />
          <div>
            <h3>
              {next.ep} · {next.title}
            </h3>
            <p>{next.hook}</p>
          </div>
          <ArrowRight />
        </a>
      </article>
    </main>
  );
}

function App() {
  const [hash, setHash] = useState(location.hash);
  const stats = hash === '#scoreboard' || hash.startsWith('#scoreboard/');
  const model = episodes.find((e) => hash === '#scoreboard/' + e.id);
  const index = allShows.findIndex((e) => '#' + e.id === hash);
  const episode = allShows[index];
  useEffect(() => {
    const navigate = () => setHash(location.hash);
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useEffect(() => {
    document.title = stats
      ? (model ? model.title + ' · ' : '') + 'HALO · Scoreboard'
      : episode
        ? episode.title + ' · HALO'
        : 'HALO · Interactive 3D Films & Write-Ups';
    const target = document.getElementById(hash.slice(1));
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (target) target.scrollIntoView({ behavior });
    else window.scrollTo({ top: 0, behavior });
  }, [episode, hash, stats, model]);
  if (stats) return <Scoreboard episode={model} />;
  return episode ? (
    <Watch episode={episode} next={allShows[index + 1] ?? episodes[0]} />
  ) : (
    <Home hash={hash} />
  );
}

async function start() {
  await Promise.race([
    Promise.allSettled([
      document.fonts?.load('600 72px "Space Grotesk Variable"'),
      document.fonts?.load('500 72px "JetBrains Mono Variable"'),
    ]),
    new Promise((resolve) => setTimeout(resolve, 250)),
  ]);
  createRoot(document.getElementById('root')!).render(<App />);
}

void start();

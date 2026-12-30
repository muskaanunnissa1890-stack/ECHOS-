import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play } from 'lucide-react';

interface ReelChapter {
  id: number;
  index: string;
  label: string;
  title: string;
  caption: string;
  startSec: number;
  durationSec: number;
}

const REEL_CHAPTERS: ReelChapter[] = [
  {
    id: 0,
    index: '01',
    label: 'Field intake',
    title: 'Capture infrastructure issues on the ground',
    caption:
      'Commuters photograph potholes, water leaks, sanitation overflow, or dark corridors with pinned coordinates.',
    startSec: 0,
    durationSec: 4,
  },
  {
    id: 1,
    index: '02',
    label: 'Spatial analysis',
    title: 'Analyze and cluster across city corridors',
    caption:
      'AI triage standardizes categories, flags nearby duplicates, and surfaces priority hotspots on the live map.',
    startSec: 4,
    durationSec: 4,
  },
  {
    id: 2,
    index: '03',
    label: 'Crew dispatch',
    title: 'Coordinate targeted repairs at dawn',
    caption:
      'Civic engineers inspect verified records, schedule resurfacing or utility fixes, and log status updates openly.',
    startSec: 8,
    durationSec: 4,
  },
  {
    id: 3,
    index: '04',
    label: 'Resilient corridor',
    title: 'Close the loop for safer urban mobility',
    caption:
      'Completed interventions keep flyovers, streetlights, and neighborhood lanes clear across Hyderabad.',
    startSec: 12,
    durationSec: 4,
  },
];

const VIDEO_SRC = '/assets/echos-workflow-loop.mp4';
const POSTER_SRC = '/assets/echos-workflow-poster.jpg';

export function WorkflowVideoShowcase() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [hasError, setHasError] = useState(false);

  const activeIndex = Math.min(
    REEL_CHAPTERS.length - 1,
    Math.floor(currentTime / 4),
  );
  const activeChapter = REEL_CHAPTERS[activeIndex];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      video.pause();
      setIsPlaying(false);
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setIsPlaying(false);
      });
    }
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleChapterSelect = (chapter: ReelChapter) => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = chapter.startSec;
    setCurrentTime(chapter.startSec);

    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const getChapterProgress = (chapter: ReelChapter) => {
    if (currentTime <= chapter.startSec) return 0;
    if (currentTime >= chapter.startSec + chapter.durationSec) return 100;
    return ((currentTime - chapter.startSec) / chapter.durationSec) * 100;
  };

  return (
    <section
      aria-labelledby="echos-in-action-heading"
      className="border-b border-slate-400/14 bg-[#080D18]"
    >
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">
              Operations reel
            </p>
            <h2
              id="echos-in-action-heading"
              className="mt-2.5 text-2xl font-semibold tracking-tight text-[#F4F7FC] sm:text-3xl"
            >
              From street-level report to resolved urban corridor.
            </h2>
          </div>
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#91A0B8] transition-colors hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
          >
            Submit a field report
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 overflow-hidden rounded-xl border border-slate-400/18 bg-[#0D1525]">
          <div className="relative aspect-video w-full overflow-hidden bg-[#060A13]">
            {!hasError ? (
              <video
                ref={videoRef}
                src={VIDEO_SRC}
                poster={POSTER_SRC}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Looping reel showing ECHOS civic infrastructure monitoring workflow from field reporting and spatial analysis to dawn road repairs and illuminated corridors"
                className="h-full w-full object-cover"
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setHasError(true)}
              />
            ) : (
              <img
                src={POSTER_SRC}
                alt="Commuter documenting a road surface issue along an urban corridor at dusk"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080D18]/90 via-[#080D18]/22 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#CBD5E1]">
                  <span className="font-[var(--font-mono)] tabular-nums text-[#39D5F2]">
                    {activeChapter.index}
                  </span>
                  <span className="mx-2 text-slate-400/60" aria-hidden="true">
                    ·
                  </span>
                  <span>{activeChapter.label}</span>
                  <span className="mx-2 text-slate-400/60" aria-hidden="true">
                    ·
                  </span>
                  <span>16s seamless loop</span>
                </p>
                <h3 className="mt-1.5 text-lg font-semibold text-[#F4F7FC] sm:text-xl">
                  {activeChapter.title}
                </h3>
                <p className="mt-1 hidden text-sm leading-relaxed text-[#CBD5E1] sm:block">
                  {activeChapter.caption}
                </p>
              </div>

              {!hasError && (
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={isPlaying ? 'Pause workflow video' : 'Play workflow video'}
                  className="inline-flex h-11 min-w-[112px] items-center justify-center gap-2 rounded-lg border border-slate-300/25 bg-[#080D18]/80 px-4 text-xs font-semibold text-[#F4F7FC] backdrop-blur-sm transition-colors duration-150 hover:border-[#39D5F2] hover:bg-[#0D1525] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#39D5F2] whitespace-nowrap shrink-0 self-start sm:self-end"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 text-[#39D5F2]" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 text-[#39D5F2]" />
                      Play
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Workflow video chapters"
            className="grid grid-cols-2 divide-y divide-slate-400/14 border-t border-slate-400/14 sm:grid-cols-4 sm:divide-x sm:divide-y-0"
          >
            {REEL_CHAPTERS.map((chapter) => {
              const isActive = chapter.id === activeIndex;
              const progress = getChapterProgress(chapter);

              return (
                <button
                  key={chapter.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleChapterSelect(chapter)}
                  className={`relative min-h-[60px] px-4 py-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#39D5F2] sm:px-5 ${
                    isActive
                      ? 'bg-[#111C2E] text-[#F4F7FC]'
                      : 'bg-[#0D1525] text-[#91A0B8] hover:bg-[#10192B] hover:text-[#F4F7FC]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-slate-400/15"
                  >
                    <span
                      className="block h-full origin-left bg-[#39D5F2] transition-transform duration-150 ease-linear"
                      style={{ transform: `scaleX(${progress / 100})` }}
                    />
                  </span>
                  <span className="block font-[var(--font-mono)] text-[11px] tabular-nums text-[#39D5F2]">
                    {chapter.index}
                  </span>
                  <span className="mt-1 block truncate text-xs font-medium sm:text-[13px]">
                    {chapter.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

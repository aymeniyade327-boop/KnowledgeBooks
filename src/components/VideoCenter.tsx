import React, { useMemo, useState } from 'react';
import { Play, X, ArrowUpRight, AlertCircle, RefreshCw } from 'lucide-react';
import type { Language, VideoItem } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { formatRelativeTime } from '../utils/formatters.ts';
import { SmartImage } from './SmartImage.tsx';

interface VideoCenterProps {
  videos: VideoItem[];
  loading: boolean;
  error: string | null;
  lang: Language;
  t: TranslationDictionary;
  searchQuery: string;
  onRetry: () => void;
  activeVideo: VideoItem | null;
  onSelectVideo: (video: VideoItem | null) => void;
}

export const VideoCenter: React.FC<VideoCenterProps> = ({
  videos,
  loading,
  error,
  lang,
  t,
  searchQuery,
  onRetry,
  activeVideo,
  onSelectVideo,
}) => {
  const [videoCat, setVideoCat] = useState<string>('all');

  const getVideoCategoryLabel = (cat: string): string => {
    if (cat === 'education') return t.videos.education;
    if (cat === 'documentary') return t.videos.documentary;
    if (cat === 'science') return t.videos.science;
    if (cat === 'world') return t.videos.world;
    return cat;
  };

  const categoryTabs = [
    { id: 'all', label: t.videos.allVideos },
    { id: 'education', label: t.videos.education },
    { id: 'documentary', label: t.videos.documentary },
    { id: 'science', label: t.videos.science },
    { id: 'world', label: t.videos.world },
  ];

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      const catMatch = videoCat === 'all' || v.category === videoCat;
      const q = searchQuery.trim().toLowerCase();
      const qMatch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [videos, videoCat, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#0A1628] headline-balance">
            {t.videos.centerTitle}
          </h1>
          <p className="text-slate-600 text-sm md:text-base">{t.videos.centerSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setVideoCat(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                videoCat === tab.id
                  ? 'bg-[#0A1628] text-white'
                  : 'text-slate-600 hover:text-[#0A1628]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Theater Player */}
      {activeVideo && (
        <section className="bg-[#0A1628] text-white rounded-2xl overflow-hidden border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-blue-300 font-semibold">{t.videos.nowPlaying}</p>
              <h2 className="font-editorial text-lg md:text-xl font-semibold truncate">
                {activeVideo.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectVideo(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{t.videos.closePlayer}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-8 aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeVideo.youtubeId)}?autoplay=1&rel=0`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
            <div className="lg:col-span-4 p-6 flex flex-col justify-between gap-4 bg-[#0F1E36]">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-blue-300">
                  <span className="font-semibold">{activeVideo.channelName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase">{getVideoCategoryLabel(activeVideo.category)}</span>
                </div>
                <h3 className="font-editorial text-xl font-bold text-white leading-snug">
                  {activeVideo.title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{activeVideo.description}</p>
              </div>
              <a
                href={activeVideo.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
              >
                <span>{t.videos.watchOnYoutube}</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Loading / Error / Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="aspect-video bg-slate-100 animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/3 bg-slate-100 rounded" />
                <div className="h-5 w-4/5 bg-slate-100 rounded" />
                <div className="h-3 w-full bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : error && filteredVideos.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-amber-700 mx-auto" aria-hidden="true" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-editorial text-xl font-bold text-[#0A1628]">
              {t.states.feedUnavailableTitle}
            </h3>
            <p className="text-sm text-slate-600">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.states.retry}</span>
          </button>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-600">
          {t.states.noVideosCategory}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => (
            <article
              key={video.id}
              className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-blue-300 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectVideo(video)}
                className="relative block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                aria-label={video.title}
              >
                <SmartImage
                  src={video.thumbnailUrl}
                  alt={video.title}
                  category={video.category}
                  sourceName={video.channelName}
                  aspectClass="aspect-video"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end justify-between p-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0A1628]/90 text-white text-xs font-semibold">
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>{video.channelName}</span>
                  </span>
                </span>
              </button>

              <div className="flex-1 flex flex-col justify-between p-5 gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#1D4ED8]">{getVideoCategoryLabel(video.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {formatRelativeTime(video.publishedAt, lang)}
                    </span>
                  </div>
                  <h3 className="font-editorial text-lg font-semibold text-[#0A1628] leading-snug headline-balance">
                    <button
                      type="button"
                      onClick={() => onSelectVideo(video)}
                      className="text-start hover:text-[#1D4ED8] transition-colors"
                    >
                      {video.title}
                    </button>
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {video.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate min-w-0">{video.channelName}</span>
                  <a
                    href={video.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline shrink-0"
                  >
                    <span>{t.videos.youtubeShort}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

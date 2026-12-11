import React, { useState } from 'react';
import { BookOpen, Globe2, Microscope, Film, Briefcase, Trophy, HeartPulse, Clapperboard, Cpu } from 'lucide-react';

interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  category?: string;
  sourceName?: string;
  className?: string;
  aspectClass?: string;
}

function getCategoryIcon(category?: string) {
  switch (category) {
    case 'science':
      return Microscope;
    case 'technology':
      return Cpu;
    case 'documentary':
      return Film;
    case 'business':
      return Briefcase;
    case 'sports':
      return Trophy;
    case 'health':
      return HeartPulse;
    case 'entertainment':
      return Clapperboard;
    case 'education':
      return BookOpen;
    default:
      return Globe2;
  }
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  category,
  sourceName,
  className = '',
  aspectClass = 'aspect-[16/10]',
}) => {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-[#0A1628] via-[#13223B] to-[#1E3A8A] flex flex-col justify-between p-5 text-white overflow-hidden select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex items-center justify-between text-blue-200/80 text-xs font-medium tracking-wide">
          <span className="truncate">{sourceName || 'KnowledgeBooks'}</span>
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </div>
        <div className="pt-4">
          <div className="w-8 h-[1px] bg-blue-400/60 mb-2" />
          <p className="font-editorial text-sm md:text-base text-white/90 line-clamp-2 leading-snug">
            {alt}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-slate-100 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
};

import React from 'react';

interface LogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

export const KnowledgeBooksLogo: React.FC<LogoProps> = ({ variant = 'dark', size = 'md' }) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0A1628]';
  const accentStroke = variant === 'light' ? '#60A5FA' : '#1D4ED8';
  const navyFill = variant === 'light' ? '#FFFFFF' : '#0A1628';
  const dim = size === 'sm' ? 28 : 34;

  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap min-w-0 max-w-full">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 ${size === 'sm' ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-6 h-6 sm:w-[34px] sm:h-[34px]'}`}
      >
        {/* Outer globe meridian ring */}
        <circle cx="18" cy="18" r="15.5" stroke={navyFill} strokeWidth="1.5" strokeOpacity="0.22" />
        {/* Sapphire meridian arc */}
        <path
          d="M18 2.5C22.4 6.4 25 11.9 25 18C25 24.1 22.4 29.6 18 33.5"
          stroke={accentStroke}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M18 2.5C13.6 6.4 11 11.9 11 18C11 24.1 13.6 29.6 18 33.5"
          stroke={accentStroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        {/* Open Knowledge Book pages */}
        <path
          d="M6.5 11.5C10.2 10.2 14.3 10.8 18 13.2C21.7 10.8 25.8 10.2 29.5 11.5V25.2C25.8 23.9 21.7 24.5 18 26.8C14.3 24.5 10.2 23.9 6.5 25.2V11.5Z"
          fill={variant === 'light' ? '#0F172A' : '#FFFFFF'}
          stroke={navyFill}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Spine center */}
        <path d="M18 13.2V26.8" stroke={accentStroke} strokeWidth="1.8" strokeLinecap="round" />
        {/* Subtle horizontal lines representing editorial typography */}
        <path d="M9.8 15.6H14.5" stroke={navyFill} strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.6" />
        <path d="M9.8 18.8H14.5" stroke={navyFill} strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.45" />
        <path d="M21.5 15.6H26.2" stroke={accentStroke} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M21.5 18.8H26.2" stroke={accentStroke} strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.7" />
      </svg>
      <span className={`font-editorial text-sm sm:text-xl font-bold tracking-tight truncate ${textColor}`}>
        Knowledge<span className={variant === 'light' ? 'text-blue-400' : 'text-[#1D4ED8]'}>Books</span>
      </span>
    </span>
  );
};

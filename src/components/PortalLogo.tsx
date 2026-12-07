import React from 'react';
import { BookOpen } from 'lucide-react';

interface PortalLogoProps {
  logoDataUrl?: string;
  size?: 'sm' | 'lg';
}

export const PortalLogo: React.FC<PortalLogoProps> = ({ logoDataUrl, size = 'sm' }) => {
  const isLg = size === 'lg';

  if (logoDataUrl) {
    return (
      <div
        className={
          isLg
            ? 'h-16 sm:h-20 w-auto max-w-[220px] flex items-center justify-center'
            : 'h-9 sm:h-11 w-auto max-w-[160px] shrink-0 flex items-center justify-center'
        }
      >
        <img
          src={logoDataUrl}
          alt="SPM NIWAS Portal Logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={
        isLg
          ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-teal-400 via-cyan-500 to-amber-400 p-[2px] shadow-md'
          : 'w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-teal-400 via-cyan-500 to-amber-400 p-[2px] shadow-md shrink-0'
      }
    >
      <div
        className={
          isLg
            ? 'w-full h-full rounded-[14px] bg-[#0B2545] flex items-center justify-center'
            : 'w-full h-full rounded-[10px] bg-[#0B2545] flex items-center justify-center'
        }
      >
        <BookOpen className={isLg ? 'w-7 h-7 sm:w-8 sm:h-8 text-teal-300' : 'w-5 h-5 sm:w-6 sm:h-6 text-teal-300'} />
      </div>
    </div>
  );
};

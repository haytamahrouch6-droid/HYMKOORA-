import { useState } from 'react';

interface HymkooraRobotAvatarProps {
  className?: string;
}

const ROBOT_LOGO_SRC = '/assets/aistudio/26852710-2895-4f15-8dde-172715510f3c_6362595e.png';

export function HymkooraRobotAvatar({ className = 'w-9 h-9' }: HymkooraRobotAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${className} rounded-xl`}
        aria-hidden="true"
      >
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="16"
          fill="#05080f"
          stroke="#00a3ff"
          strokeWidth="2.5"
        />
        <rect x="14" y="17" width="36" height="27" rx="10" fill="#0d1b35" stroke="#ffffff" strokeWidth="1.8" />
        <rect x="18" y="22" width="28" height="13" rx="6" fill="#0066ff" />
        <rect x="23" y="26" width="5.5" height="5.5" rx="2.5" fill="#ffffff" />
        <rect x="35.5" y="26" width="5.5" height="5.5" rx="2.5" fill="#ffffff" />
        <circle cx="32" cy="50" r="5.2" fill="#ffffff" stroke="#0066ff" strokeWidth="1.3" />
      </svg>
    );
  }

  return (
    <div
      className={`${className} rounded-xl overflow-hidden bg-[#05080f] border border-[#00a3ff]/70 shadow-[0_0_12px_rgba(0,163,255,0.28)] shrink-0`}
    >
      <img
        src={ROBOT_LOGO_SRC}
        alt="HYMKOORA ROBOT — Tu asistente del fútbol mundial"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover object-center select-none"
      />
    </div>
  );
}

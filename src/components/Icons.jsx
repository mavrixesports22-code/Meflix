import React from 'react';

export const MEFLIX_LOGO_SRC = 'data:image/png;base64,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';

export const MeflixRibbonLogo = ({ size = 28, className }) => (
  <img
    src={MEFLIX_LOGO_SRC}
    alt="Meflix"
    className={className}
    style={className ? undefined : { height: size, width: 'auto', display: 'block', objectFit: 'contain' }}
  />
);

export const HomeIcon = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

export const MoonIcon = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

export const ChevronDownIcon = ({ size = 12, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const PlayIcon = ({ size = 14, color = '#E50914' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M8 5v14l11-7z" />
  </svg>
);

export const CheckIcon = ({ size = 13, color = '#FFFFFF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

export const ClockIcon = ({ size = 13, color = '#CCCCCC' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </svg>
);

export const TrashIcon = ({ size = 14, color = '#888888' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" />
  </svg>
);

export const SearchIcon = ({ size = 14, color = '#777777' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
  </svg>
);

export const CloseIcon = ({ size = 14, color = '#888888' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
  </svg>
);

export const RefreshIcon = ({ size = 15, color = '#FFFFFF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.67-.8" />
  </svg>
);

export const LockIcon = ({ size = 15, color = '#FFFFFF' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    <circle cx="12" cy="16" r="1.2" fill={color} />
  </svg>
);

export const ShieldIcon = ({ size = 16, color = '#E50914' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

export const DeviceIcon = ({ size = 16, color = '#CCCCCC' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="2" width="14" height="20" rx="3" />
    <path d="M11 18h2" strokeWidth="2" />
  </svg>
);

export const TvIcon = ({ size = 16, color = '#CCCCCC' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <path d="M12 19v3M8 22h8" />
  </svg>
);

export const MobileIcon = ({ size = 16, color = '#CCCCCC' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M12 18h.01" strokeWidth="2" />
  </svg>
);

export const AndroidIcon = ({ size = 16, color = '#10B981' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-4.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48C13.72 2.24 12.88 2 12 2c-.88 0-1.72.24-2.64.63L7.88.15c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.3 1.3C6.67 3.33 5.34 5.25 5.06 7.5h13.88c-.28-2.25-1.61-4.17-3.41-5.34zM9 5.5c-.41 0-.75-.34-.75-.75s.34-.75.75-.75.75.34.75.75-.34.75-.75.75zm6 0c-.41 0-.75-.34-.75-.75s.34-.75.75-.75.75.34.75.75-.34.75-.75.75z" />
  </svg>
);

export const AppleIcon = ({ size = 16, color = '#E0E0E6' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.58-.7.97-1.68.86-2.66-.84.03-1.85.56-2.44 1.25-.52.59-.97 1.55-.85 2.48.93.07 1.86-.49 2.43-1.07z" />
  </svg>
);

export const ExportIcon = ({ size = 14, color = '#CCCCCC' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
  </svg>
);

export const GridIcon = ({ size = 15, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const ActivityIcon = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12h4l3 8 4-16 3 8h4" />
  </svg>
);

export const SettingsIcon = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const LayersIcon = ({ size = 15, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </svg>
);

export const RocketIcon = ({ size = 16, color = '#E50914' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
    <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
    <path d="M9 12H4s.55-3.03 2-4.5c1.62-1.63 5-2 5-2" />
    <path d="M12 15v5s3.03-.55 4.5-2c1.63-1.62 2-5 2-5" />
  </svg>
);

export const UserIcon = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

export const PauseIcon = ({ size = 15, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </svg>
);

export const AlertCircleIcon = ({ size = 16, color = '#FFA726' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export const WalletIcon = ({ size = 17, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
    <circle cx="17" cy="14" r="1" fill={color} />
  </svg>
);

export const ReviewStarIcon = ({ size = 17, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

export const MessageSquareIcon = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

export const UsersIcon = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

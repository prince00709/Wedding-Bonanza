import type { ReactNode } from 'react'

const PATHS = {
  home: <path d="M3 8.5 10 3l7 5.5V17h-4.5v-4.5h-5V17H3z" />,
  invite: (
    <>
      <rect x="3" y="5" width="14" height="11" rx="1.5" />
      <path d="m3.5 6 6.5 5 6.5-5" />
    </>
  ),
  themes: (
    <>
      <rect x="3" y="3" width="14" height="14" rx="2" />
      <circle cx="10" cy="10" r="3.2" />
    </>
  ),
  media: (
    <>
      <rect x="3" y="4" width="14" height="12" rx="1.5" />
      <circle cx="7.5" cy="8.5" r="1.4" />
      <path d="m3.5 14.5 4-4 3 3 2.5-2.5 3.5 3.5" />
    </>
  ),
  site: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10h14M10 3c2 2.2 3 4.5 3 7s-1 4.8-3 7c-2-2.2-3-4.5-3-7s1-4.8 3-7z" />
    </>
  ),
  login: (
    <>
      <rect x="4" y="9" width="12" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </>
  ),
  settings: (
    <>
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6" />
    </>
  ),
  cart: (
    <>
      <path d="M2.5 3.5h2l1.8 9h9l1.7-6.5H5.4" />
      <circle cx="7.5" cy="16" r="1.1" />
      <circle cx="14.5" cy="16" r="1.1" />
    </>
  ),
  users: (
    <>
      <circle cx="7.5" cy="7" r="2.7" />
      <path d="M2.5 16.5c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3M13 4.6a2.6 2.6 0 0 1 0 4.9M14.5 12.4c1.6.5 2.7 1.9 3 4.1" />
    </>
  ),
  user: (
    <>
      <circle cx="10" cy="7" r="3" />
      <path d="M4 17c.7-3.2 3-5 6-5s5.3 1.8 6 5" />
    </>
  ),
  tag: (
    <>
      <path d="M3 3h6.5l7.5 7.5-6.5 6.5L3 9.5z" />
      <circle cx="6.8" cy="6.8" r="1.2" />
    </>
  ),
  chat: <path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z" />,
  price: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M12.3 7.4c-.4-.8-1.3-1.3-2.3-1.3-1.4 0-2.4.8-2.4 1.9 0 2.6 4.9 1.4 4.9 4 0 1.1-1.1 1.9-2.5 1.9-1.1 0-2-.5-2.4-1.3M10 4.8v1.3M10 13.9v1.3" />
    </>
  ),
  external: <path d="M8 4H4v12h12v-4M11 3h6v6M17 3l-8 8" />,
  logout: <path d="M8 4H4v12h4M12 6l4 4-4 4M16 10H8" />,
  search: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="m13 13 4 4" />
    </>
  ),
  bell: <path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5h-13zM8.3 17a1.8 1.8 0 0 0 3.4 0" />,
  chevronLeft: <path d="m12 4-6 6 6 6" />,
  chevronRight: <path d="m8 4 6 6-6 6" />,
  chevronDown: <path d="m4.5 7.5 5.5 5.5 5.5-5.5" />,
  chevronUp: <path d="m4.5 12.5 5.5-5.5 5.5 5.5" />,
  sort: <path d="m6.5 8 3.5-3.5L13.5 8M6.5 12l3.5 3.5 3.5-3.5" />,
  plus: <path d="M10 4v12M4 10h12" />,
  more: (
    <>
      <circle cx="4.5" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="10" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  filter: <path d="M3 4.5h14l-5.5 6.5v5l-3 1.5V11z" />,
  download: <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M3.5 16.5h13" />,
  upload: <path d="M10 13V3M5.5 7.5 10 3l4.5 4.5M3.5 16.5h13" />,
  trash: <path d="M4 5.5h12M8 5.5V3.5h4v2M5.5 5.5l.8 11h7.4l.8-11M8.5 8.5v5M11.5 8.5v5" />,
  copy: (
    <>
      <rect x="6.5" y="6.5" width="10" height="10" rx="1.5" />
      <path d="M13.5 6.5v-2a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2" />
    </>
  ),
  edit: <path d="M12.5 4.5 15.5 7.5 7 16H4v-3zM11 6l3 3" />,
  eye: (
    <>
      <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" />
      <circle cx="10" cy="10" r="2.3" />
    </>
  ),
  check: <path d="m4 10.5 4 4 8-9" />,
  x: <path d="m5 5 10 10M15 5 5 15" />,
  grid: (
    <>
      <rect x="3" y="3" width="5.5" height="5.5" rx="1" />
      <rect x="11.5" y="3" width="5.5" height="5.5" rx="1" />
      <rect x="3" y="11.5" width="5.5" height="5.5" rx="1" />
      <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1" />
    </>
  ),
  list: <path d="M7 5h10M7 10h10M7 15h10M3 5h.5M3 10h.5M3 15h.5" />,
  refresh: <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3h-3" />,
  link: <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.9.9M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l.9-.9" />,
  star: <path d="m10 3 2.1 4.4 4.9.6-3.6 3.4.9 4.8L10 13.9l-4.3 2.3.9-4.8L3 8l4.9-.6z" />,
  calendar: (
    <>
      <rect x="3" y="4.5" width="14" height="12" rx="1.5" />
      <path d="M3 8.5h14M7 3v3M13 3v3" />
    </>
  ),
  file: <path d="M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15" />,
  music: (
    <>
      <path d="M8 14.5V4.5l8-1.5v10" />
      <circle cx="6" cy="14.5" r="2" />
      <circle cx="14" cy="13" r="2" />
    </>
  ),
  video: (
    <>
      <rect x="2.5" y="5" width="11" height="10" rx="1.5" />
      <path d="m13.5 9 4-2.5v7l-4-2.5" />
    </>
  ),
  alert: <path d="M10 3 18 16.5H2zM10 8v4M10 14.2v.3" />,
  info: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 9v5M10 6.3v.3" />
    </>
  ),
  sidebar: (
    <>
      <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
      <path d="M7.5 3.5v13" />
    </>
  ),
  mail: (
    <>
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
      <path d="m3 5.5 7 5.5 7-5.5" />
    </>
  ),
  phone: <path d="M5 3h3l1.5 4-2 1.3a9 9 0 0 0 4.2 4.2l1.3-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 3.5 4.6 1.5 1.5 0 0 1 5 3z" />,
  lock: (
    <>
      <rect x="4" y="9" width="12" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </>
  ),
  note: <path d="M4 3.5h12v9l-4 4H4zM12 16.5v-4h4M7 7.5h6M7 10.5h4" />,
  clock: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l2.5 2" />
    </>
  ),
  arrowUp: <path d="M10 16V4M5 9l5-5 5 5" />,
  arrowDown: <path d="M10 4v12M5 11l5 5 5-5" />,
  receipt: <path d="M5 2.5h10v15l-2-1.3-1.5 1.3-1.5-1.3-1.5 1.3L7 16.2l-2 1.3zM7.5 6.5h5M7.5 9.5h5M7.5 12.5h3" />,
  paperclip: <path d="m15.5 9.5-5.7 5.7a3.5 3.5 0 0 1-5-5l6.4-6.4a2.3 2.3 0 0 1 3.3 3.3l-6.4 6.3a1.2 1.2 0 0 1-1.6-1.6l5.7-5.7" />,
  send: <path d="M3 10 17 3l-4 14-3-6zM10 11l7-8" />,
  layers: <path d="m10 3 7.5 4L10 11 2.5 7zM2.5 10.5 10 14.5l7.5-4M2.5 14 10 18l7.5-4" />,
  sparkle: <path d="M10 3c.6 3.4 2.6 5.4 6 6-3.4.6-5.4 2.6-6 6-.6-3.4-2.6-5.4-6-6 3.4-.6 5.4-2.6 6-6z" />,
  drag: (
    <>
      <circle cx="7.5" cy="5" r=".9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="5" r=".9" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="10" r=".9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="10" r=".9" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="15" r=".9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="15" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  desktop: (
    <>
      <rect x="2.5" y="3.5" width="15" height="10" rx="1.5" />
      <path d="M7 17h6M10 13.5V17" />
    </>
  ),
  mobile: (
    <>
      <rect x="6" y="2.5" width="8" height="15" rx="1.5" />
      <path d="M9.3 15h1.4" />
    </>
  ),
  tablet: (
    <>
      <rect x="4" y="2.5" width="12" height="15" rx="1.5" />
      <path d="M9.3 15h1.4" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export function Icon({ name, size, className, label }: { name: IconName; size?: number; className?: string; label?: string }) {
  return (
    <svg
      className={`a-icon${className ? ` ${className}` : ''}`}
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[name]}
    </svg>
  )
}

/** Inline stroke icons (24×24 grid, currentColor). Server-safe. */

const PATHS = {
  plane: ['M10.2 21.5 12 15l5.2 4.6V21l1.3-.3.3-1.3L16.5 13l4.2-4.2c1-1 1.3-2.7.5-3.5s-2.5-.5-3.5.5L13.5 10 6.9 7.7l-1.4.3-.3 1.3L9.8 13 3.4 15.1l-.7 1.6 6.2.8.8 6.2z'],
  arrival: ['M2 20h20', 'M4.5 10.5 3 7l2-.6 2.5 2.7 4.3-1-3-6.1 2.4-.6 6 5.6 3.8-.9c1.1-.3 2.2.3 2.5 1.3.3 1-.4 2-1.4 2.3L6 14.2z'],
  departure: ['M2 20h20', 'M4.4 15.4 2 11.6l1.8-.9 3 1.5 3.3-1.7-4.3-5 2.2-1.1 7.2 3.9 3.7-1.9c1-.5 2.2-.2 2.7.8.5 1-.2 2.1-1.2 2.6L7.4 16.4z'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'm20 20-4-4'],
  box: ['M21 8 12 3 3 8v8l9 5 9-5z', 'M3 8l9 5 9-5', 'M12 13v8'],
  layers: ['M12 3 2 8l10 5 10-5z', 'm2 13 10 5 10-5', 'm2 17.5 10 5 10-5'],
  truck: ['M2 6h12v10H2z', 'M14 10h4l3 3v3h-7', 'M6.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
  shield: ['M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z', 'm8.5 12 2.5 2.5 4.5-5'],
  warehouse: ['M3 21V9l9-5 9 5v12', 'M7 21v-8h10v8', 'M7 17h10'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3 12h18', 'M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'],
  pickup: ['M4 20V10l8-6 8 6v10', 'M9 20v-6h6v6'],
  phone: ['M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z'],
  mail: ['M3 5h18v14H3z', 'm3 6 9 7 9-7'],
  pin: ['M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z', 'M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  calendar: ['M4 5h16v16H4z', 'M4 10h16', 'M9 3v4M15 3v4'],
  building: ['M5 21V4h10v17', 'M15 9h4v12', 'M9 8h2M9 12h2M9 16h2', 'M3 21h18'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  check: ['m5 12 5 5L20 7'],
  alert: ['M12 3 2 20h20z', 'M12 10v4', 'M12 17.5v.5'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v6', 'M12 7.5v.5'],
  arrowRight: ['M5 12h14', 'm13 6 6 6-6 6'],
  arrowLeft: ['M19 12H5', 'm11 6-6 6 6 6'],
  chevronRight: ['m9 6 6 6-6 6'],
  chevronLeft: ['m15 6-6 6 6 6'],
  chevronDown: ['m6 9 6 6 6-6'],
  menu: ['M4 7h16M4 12h16M4 17h16'],
  close: ['M6 6l12 12M18 6 6 18'],
  external: ['M14 4h6v6', 'M20 4 11 13', 'M18 14v6H4V6h6'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className = '', strokeWidth = 1.8, label }: { name: IconName; size?: number; className?: string; strokeWidth?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {PATHS[name].map(d => <path key={d} d={d} />)}
    </svg>
  );
}

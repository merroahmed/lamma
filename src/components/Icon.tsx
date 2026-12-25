const P: Record<string, string> = {
  heart: 'M12 20.5S3.5 15.6 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.3-8.5 11.2-8.5 11.2Z',
  home: 'M4 11.2 12 4.5l8 6.7V20h-5.5v-5.5h-5V20H4z',
  fridge: 'M6 3.5h12v17H6zM6 10h12M9 6v1.6M9 12.6v2.8',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4 6.5l1 1 1.6-2M4 12l1 1 1.6-2M4 17.5l1 1 1.6-2',
  search: 'M10.8 17a6.2 6.2 0 1 0 0-12.4 6.2 6.2 0 0 0 0 12.4ZM15.4 15.4 20 20',
  close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.6 4.5L19 7.5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', down: 'M6 9.5l6 6 6-6',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12l3 2', pot: 'M5 10.5h14V17a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17zM3 12h2M19 12h2M8.5 7.5h7',
  star: 'M12 4l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z', sound: 'M5 9.5v5h3.5L13 18.5v-13L8.5 9.5zM16 9a4 4 0 0 1 0 6M18.3 6.8a7.4 7.4 0 0 1 0 10.4', mute: 'M5 9.5v5h3.5L13 18.5v-13L8.5 9.5zM16.5 9.8l4.4 4.4M20.9 9.8l-4.4 4.4',
}
export type IconName = keyof typeof P
export const Icon = ({ name, size = 22, fill = false, className = '' }: { name: string; size?: number; fill?: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`shrink-0 ${className}`} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={P[name]} /></svg>
)

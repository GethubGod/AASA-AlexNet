// Small stroke icon set (24px grid).
const svg = (body, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  coin: svg('<circle cx="12" cy="12" r="9"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.6"/>'),
  charm: svg('<path d="M6.5 3h11L22 9 12 21 2 9z"/><path d="M2 9h20"/><path d="M12 21 8.5 9 12 3l3.5 6z"/>'),
  pause: svg('<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>'),
  play: svg('<path d="M7 4.5v15L19.5 12z"/>'),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  bag: svg('<path d="M5 8h14l-1.2 13H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  volume: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
  mute: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>'),
  restart: svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>'),
  scooter: svg('<circle cx="6" cy="17.5" r="2.5"/><circle cx="18" cy="17.5" r="2.5"/><path d="M8.5 17.5h7"/><path d="M15.5 17.5 18 5h3"/>'),
  magnet: svg('<path d="M5 4v7a7 7 0 0 0 14 0V4h-4.5v7a2.5 2.5 0 0 1-5 0V4z"/><path d="M5 8h4.5M14.5 8H19"/>'),
  lantern: svg('<path d="M10 3h4M12 3v2"/><rect x="6" y="5" width="12" height="13" rx="6"/><path d="M12 18v3"/><path d="M8 11.5h8"/>'),
  jump: svg('<path d="M12 18V5"/><path d="m6 11 6-6 6 6"/><path d="M5 21h14"/>'),
  doubler: svg('<path d="m6.5 12 5.5-5.5 5.5 5.5"/><path d="m6.5 18.5 5.5-5.5 5.5 5.5"/>'),
  box: svg('<path d="M21 7.5 12 3 3 7.5v9L12 21l9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5"/><path d="M12 12v9"/>'),
  trophy: svg('<path d="M8 21h8M12 16.5V21"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4.5M17 6h3a3 3 0 0 1-3 4.5"/>'),
  runner: svg('<circle cx="14" cy="4.5" r="2"/><path d="m6 21 3.5-5 3 2.5V13l-3-2.5L7 13"/><path d="M12.5 10.5 16 9l2 3h3"/><path d="m12.5 18.5 2 2.5"/>'),
  upgrade: svg('<path d="M12 19V7"/><path d="m7 11 5-5 5 5"/>'),
  letter: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 16 12 8l3 8M10 13.5h4"/>'),
};

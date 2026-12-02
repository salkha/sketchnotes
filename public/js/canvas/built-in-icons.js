// Icons that come with the app.
//
// To add one, add an entry below. Draw it on a 48 x 48 grid. Shapes get the
// colour's outline and light fill automatically. Use fill="none" for detail
// lines and fill="%INK%" for solid details.
// Never change an existing id, because saved boards refer to it.

import { colorOf } from './colors.js';

export const BUILT_IN_ICONS = [
  // People and devices
  {
    id: 'user', name: 'User', color: 'orange',
    art: '<circle cx="24" cy="14" r="9"/><path d="M7 43c0-9 7.6-15 17-15s17 6 17 15z"/>',
  },
  {
    id: 'browser', name: 'Web browser', color: 'orange',
    art: '<rect x="4" y="8" width="40" height="32" rx="3"/><path fill="none" d="M4 17h40M11 25h15M11 32h22"/><g fill="%INK%" stroke="none"><circle cx="9.5" cy="12.5" r="1.4"/><circle cx="14.5" cy="12.5" r="1.4"/><circle cx="19.5" cy="12.5" r="1.4"/></g>',
  },
  {
    id: 'laptop', name: 'Laptop / PC', color: 'orange',
    art: '<rect x="9" y="8" width="30" height="25" rx="2.5"/><path d="M3 33h42v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path fill="none" d="M20 36.5h8"/>',
  },
  {
    id: 'mobile', name: 'Mobile app', color: 'orange',
    art: '<rect x="13" y="4" width="22" height="40" rx="4"/><path fill="none" d="M13 11h22M13 34h22M22 39h4"/>',
  },

  // Services
  {
    id: 'server', name: 'Server', color: 'indigo',
    art: '<rect x="7" y="5" width="34" height="11" rx="2.5"/><rect x="7" y="18.5" width="34" height="11" rx="2.5"/><rect x="7" y="32" width="34" height="11" rx="2.5"/><path fill="none" d="M25 10.5h10M25 24h10M25 37.5h10"/><g fill="%INK%" stroke="none"><circle cx="13.5" cy="10.5" r="1.8"/><circle cx="13.5" cy="24" r="1.8"/><circle cx="13.5" cy="37.5" r="1.8"/></g>',
  },
  {
    id: 'service', name: 'Application', color: 'indigo',
    art: '<path d="M24 4l17 9.5v21L24 44 7 34.5v-21z"/><path fill="none" d="M7 13.5L24 23l17-9.5M24 23v21"/>',
  },
  {
    id: 'api', name: 'API', color: 'indigo',
    art: '<rect x="4" y="9" width="40" height="30" rx="6"/><path fill="none" d="M18 16c-3 0-3.5 1.4-3.5 3.2v1.6c0 1.8-.8 3.2-2.7 3.2 1.9 0 2.7 1.4 2.7 3.2v1.6c0 1.8.5 3.2 3.5 3.2M30 16c3 0 3.5 1.4 3.5 3.2v1.6c0 1.8.8 3.2 2.7 3.2-1.9 0-2.7 1.4-2.7 3.2v1.6c0 1.8-.5 3.2-3.5 3.2"/><g fill="%INK%" stroke="none"><circle cx="20" cy="24" r="1.5"/><circle cx="24" cy="24" r="1.5"/><circle cx="28" cy="24" r="1.5"/></g>',
  },
  {
    id: 'cloud', name: 'Cloud', color: 'indigo',
    art: '<path d="M14 38h21a9 9 0 0 0 1.6-17.9A13 13 0 0 0 11.6 18.6 10 10 0 0 0 14 38z"/>',
  },

  // Data
  {
    id: 'database', name: 'Database', color: 'green',
    art: '<path d="M8 12v24c0 3.9 7.2 7 16 7s16-3.1 16-7V12"/><ellipse cx="24" cy="12" rx="16" ry="7"/><path fill="none" d="M8 20c0 3.9 7.2 7 16 7s16-3.1 16-7M8 28c0 3.9 7.2 7 16 7s16-3.1 16-7"/>',
  },
  {
    id: 'cache', name: 'Cache', color: 'green',
    art: '<path fill="none" d="M17 11V5M24 11V5M31 11V5M17 43v-6M24 43v-6M31 43v-6M11 17H5M11 24H5M11 31H5M43 17h-6M43 24h-6M43 31h-6"/><rect x="11" y="11" width="26" height="26" rx="3"/><path fill="%INK%" stroke="none" d="M26.5 14.5L17.5 26H23l-1.5 7.5L30.5 22H25z"/>',
  },
  {
    id: 'storage', name: 'File storage', color: 'green',
    art: '<path d="M4 12a3 3 0 0 1 3-3h10l5 6h19a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path fill="none" d="M4 22h40"/>',
  },
  {
    id: 'document', name: 'Document', color: 'green',
    art: '<path d="M12 4h17l9 9v28a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path fill="none" d="M29 4v9h9M16 22h15M16 29h15M16 36h9"/>',
  },

  // Messaging, security and other systems
  {
    id: 'queue', name: 'Message queue', color: 'teal',
    art: '<rect x="3" y="13" width="42" height="22" rx="4"/><g fill="%INK%" stroke="none"><rect x="9" y="19" width="8" height="10" rx="1.5"/><rect x="20" y="19" width="8" height="10" rx="1.5"/><rect x="31" y="19" width="8" height="10" rx="1.5"/></g>',
  },
  {
    id: 'email', name: 'Email', color: 'teal',
    art: '<rect x="4" y="10" width="40" height="28" rx="3"/><path fill="none" d="M5 13l19 14 19-14"/>',
  },
  {
    id: 'firewall', name: 'Firewall', color: 'red',
    art: '<rect x="5" y="8" width="38" height="32" rx="2.5"/><path fill="none" d="M5 18.7h38M5 29.3h38M18 8v10.7M31 8v10.7M11.5 18.7v10.6M24.5 18.7v10.6M37 18.7v10.6M18 29.3V40M31 29.3V40"/>',
  },
  {
    id: 'external', name: 'External system', color: 'slate',
    art: '<path d="M26 9H10a3 3 0 0 0-3 3v26a3 3 0 0 0 3 3h26a3 3 0 0 0 3-3V22"/><path fill="none" d="M31 5h12v12M43 5L23 25"/>',
  },
];

/** SVG markup for a built-in icon, drawn on a 48 x 48 grid. */
export function paintIcon(icon, colorId) {
  const color = colorOf(colorId ?? icon.color);
  return `<g fill="${color.tint}" stroke="${color.ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon.art.replaceAll('%INK%', color.ink)}</g>`;
}

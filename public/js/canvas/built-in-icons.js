// Icons that come with the app.
//
// To add one, add an entry below. Draw it on a 48 x 48 grid. Icons with a
// `group` are listed under that heading in the left panel, after the others.
// Shapes get the colour's outline and light fill automatically. Use fill="none"
// for detail lines and fill="%INK%" for solid details.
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

  // Shops
  {
    id: 'shop-green-naturals', name: 'Green Naturals', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shop-glycowohl', name: 'Glycowohl', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shop-gelencium', name: 'GELENCIUM', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shop-doederlein', name: 'Döderlein', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shop-omniflora', name: 'Omniflora', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shop-vsl3', name: 'VSL#3', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },
  {
    id: 'shopify-store', name: 'Shopify Store', color: 'leaf', group: 'Shops',
    art: '<path d="M9 17h30l-2.4 24.2a3 3 0 0 1-3 2.8H14.4a3 3 0 0 1-3-2.8z"/><path fill="none" d="M17.5 21v-7a6.5 6.5 0 0 1 13 0v7"/>',
  },

  // Shopify platform
  {
    id: 'shopify-theme', name: 'Theme', color: 'leaf', group: 'Shopify platform',
    art: '<rect x="5" y="7" width="38" height="34" rx="3"/><path fill="none" d="M5 15h38M17 15v26M23 22h14M23 28h14M23 34h8"/>',
  },
  {
    id: 'shopify-checkout', name: 'Checkout', color: 'leaf', group: 'Shopify platform',
    art: '<rect x="3" y="9" width="33" height="23" rx="3"/><path fill="none" d="M3 16h33M8 26h9"/><rect x="27" y="29" width="17" height="14" rx="2.5"/><path fill="none" d="M30.5 29v-3.5a5 5 0 0 1 10 0V29"/><circle fill="%INK%" stroke="none" cx="35.5" cy="36" r="1.7"/>',
  },
  {
    id: 'shopify-apps', name: 'Apps', color: 'orange', group: 'Shopify platform',
    art: '<path d="M8 14h9a5 5 0 1 1 10 0h9v9a5 5 0 1 1 0 10v9h-9a5 5 0 1 0-10 0H8v-9a5 5 0 1 0 0-10z"/>',
  },
  {
    id: 'shopify-flow', name: 'Shopify Flow', color: 'leaf', group: 'Shopify platform',
    art: '<rect x="5" y="5" width="38" height="38" rx="9"/><path fill="%INK%" stroke="none" d="M27.5 10L15 27h8.5L21 38l12.5-17H25z"/>',
  },
  {
    id: 'webhooks', name: 'Webhooks', color: 'purple', group: 'Shopify platform',
    art: '<circle cx="28" cy="8" r="3.5"/><path fill="none" d="M28 11.5V30a10 10 0 0 1-20 0v-6m0 0l-4.5 5M8 24l4.5 5"/>',
  },
  {
    id: 'web-pixels', name: 'Web Pixels / Customer Events', color: 'blue', group: 'Shopify platform',
    art: '<circle cx="24" cy="24" r="18"/><circle fill="none" cx="24" cy="24" r="11"/><rect fill="%INK%" stroke="none" x="20.5" y="20.5" width="7" height="7" rx="1"/>',
  },
  {
    id: 'customer-privacy-api', name: 'Customer Privacy API', color: 'blue', group: 'Shopify platform',
    art: '<path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z"/><path fill="none" d="M17 24l5 5 9-10"/>',
  },
  {
    id: 'github-shopify-cli', name: 'GitHub + Shopify CLI', color: 'charcoal', group: 'Shopify platform',
    art: '<path fill="none" d="M14 13v22M34 17c0 9-20 6-20 14"/><circle cx="14" cy="9" r="4"/><circle cx="14" cy="39" r="4"/><circle cx="34" cy="13" r="4"/>',
  },

  // Tracking & Marketing
  {
    id: 'ga4', name: 'GA4', color: 'yellow', group: 'Tracking & Marketing',
    art: '<rect x="7" y="27" width="8" height="15" rx="2"/><rect x="20" y="17" width="8" height="25" rx="2"/><rect x="33" y="6" width="8" height="36" rx="2"/>',
  },
  {
    id: 'gtm', name: 'GTM', color: 'blue', group: 'Tracking & Marketing',
    art: '<path d="M6 8v14l20 20 16-16L22 6H8a2 2 0 0 0-2 2z"/><circle fill="%INK%" stroke="none" cx="14" cy="14" r="2.8"/>',
  },
  {
    id: 'sgtm', name: 'sGTM', color: 'blue', group: 'Tracking & Marketing',
    art: '<rect x="4" y="5" width="28" height="10" rx="2.5"/><rect x="4" y="18" width="28" height="10" rx="2.5"/><path fill="none" d="M19 10h8M19 23h8"/><g fill="%INK%" stroke="none"><circle cx="9.5" cy="10" r="1.6"/><circle cx="9.5" cy="23" r="1.6"/></g><path d="M24 26h9l10 10-9 9-10-10z"/><circle fill="%INK%" stroke="none" cx="28.5" cy="30.5" r="1.7"/>',
  },
  {
    id: 'iubenda-cmp', name: 'Iubenda CMP', color: 'green', group: 'Tracking & Marketing',
    art: '<circle cx="20" cy="21" r="16"/><g fill="%INK%" stroke="none"><circle cx="13" cy="15" r="2.2"/><circle cx="22" cy="12" r="1.7"/><circle cx="13" cy="26" r="1.7"/><circle cx="22" cy="21" r="2.2"/></g><path d="M35 24l9 3.5V34c0 5.5-4 9-9 11-5-2-9-5.5-9-11v-6.5z"/><path fill="none" d="M31 34.5l3 3 5-6"/>',
  },
  {
    id: 'consent-mode-v2', name: 'Consent Mode v2', color: 'blue', group: 'Tracking & Marketing',
    art: '<rect x="4" y="14" width="40" height="20" rx="10"/><circle fill="%INK%" stroke="none" cx="34" cy="24" r="6.5"/>',
  },
  {
    id: 'matomo', name: 'Matomo', color: 'navy', group: 'Tracking & Marketing',
    art: '<rect x="4" y="6" width="40" height="36" rx="3"/><path fill="none" d="M10 33l9-10 7 6 12-14"/><g fill="%INK%" stroke="none"><circle cx="19" cy="23" r="2"/><circle cx="26" cy="29" r="2"/><circle cx="38" cy="15" r="2"/></g>',
  },
  {
    id: 'google-ads', name: 'Google Ads', color: 'blue', group: 'Tracking & Marketing',
    art: '<path d="M4 19v9a2 2 0 0 0 2 2h5l15 9V8L11 17H6a2 2 0 0 0-2 2z"/><path fill="none" d="M11 30l2.5 9h5L16 31"/><text x="37.5" y="29" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">G</text>',
  },
  {
    id: 'microsoft-ads', name: 'Microsoft Ads', color: 'teal', group: 'Tracking & Marketing',
    art: '<path d="M4 19v9a2 2 0 0 0 2 2h5l15 9V8L11 17H6a2 2 0 0 0-2 2z"/><path fill="none" d="M11 30l2.5 9h5L16 31"/><text x="37.5" y="29" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">M</text>',
  },
  {
    id: 'microsoft-clarity', name: 'Microsoft Clarity', color: 'blue', group: 'Tracking & Marketing',
    art: '<path d="M3 24C8 14 15 9 24 9s16 5 21 15c-5 10-12 15-21 15S8 34 3 24z"/><circle fill="none" cx="24" cy="24" r="7.5"/><circle fill="%INK%" stroke="none" cx="24" cy="24" r="3.2"/>',
  },

  // Apps
  {
    id: 'klaviyo', name: 'Klaviyo', color: 'charcoal', group: 'Apps',
    art: '<rect x="4" y="10" width="40" height="28" rx="3"/><path fill="none" d="M5 13l19 14 19-14"/>',
  },
  {
    id: 'judge-me', name: 'Judge.me', color: 'blue', group: 'Apps',
    art: '<path d="M24 5l5.9 12 13.1 1.9-9.5 9.3 2.2 13.1-11.7-6.2-11.7 6.2 2.2-13.1L5 18.9l13.1-1.9z"/>',
  },
  {
    id: 'bazaarvoice', name: 'Bazaarvoice', color: 'purple', group: 'Apps',
    art: '<path d="M7 7h34a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H21l-9 8v-8H7a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z"/><path fill="%INK%" stroke="none" d="M24 12l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2-4.5-4.4 6.2-.9z"/>',
  },
  {
    id: 'trusted-shops', name: 'Trusted Shops', color: 'yellow', group: 'Apps',
    art: '<path d="M17 29l-5 15 6-2.5 4 4.5 3-12z"/><path d="M31 29l5 15-6-2.5-4 4.5-3-12z"/><circle cx="24" cy="18" r="14"/><path fill="none" d="M18 18l4 4 8-8"/>',
  },
  {
    id: 'upcart', name: 'UpCart', color: 'green', group: 'Apps',
    art: '<path d="M11 13h33l-4.5 17H14.5z"/><path fill="none" d="M3 7h5l3 6M14.5 30l-1.5 5h27"/><circle cx="17" cy="40" r="2.8"/><circle cx="36" cy="40" r="2.8"/><path fill="none" d="M27 16.5v10M22 21.5h10"/>',
  },
  {
    id: 'aftersell', name: 'Aftersell', color: 'orange', group: 'Apps',
    art: '<path d="M11 13h33l-4.5 17H14.5z"/><path fill="none" d="M3 7h5l3 6M14.5 30l-1.5 5h27"/><circle cx="17" cy="40" r="2.8"/><circle cx="36" cy="40" r="2.8"/><path fill="none" d="M21 21.5h12m-4-4 4 4-4 4"/>',
  },
  {
    id: 'zoorix', name: 'Zoorix', color: 'teal', group: 'Apps',
    art: '<rect x="5" y="25" width="18" height="17" rx="2"/><rect x="25" y="25" width="18" height="17" rx="2"/><rect x="15" y="7" width="18" height="17" rx="2"/><path fill="none" d="M14 25v6M34 25v6M24 7v6"/>',
  },
  {
    id: 'xboost', name: 'Xboost', color: 'red', group: 'Apps',
    art: '<path d="M15 21l-6 8v8l7-5z"/><path d="M33 21l6 8v8l-7-5z"/><path d="M24 4c7 5 10 13 9 25H15C14 17 17 9 24 4z"/><circle fill="none" cx="24" cy="16" r="3.5"/><path fill="none" d="M20 33v5M24 33v9M28 33v5"/>',
  },

  // Backend & Data
  {
    id: 'navision-erp', name: 'Navision ERP', color: 'navy', group: 'Backend & Data',
    art: '<rect x="5" y="4" width="38" height="23" rx="3"/><rect x="5" y="30" width="38" height="6" rx="2"/><rect x="5" y="39" width="38" height="6" rx="2"/><text x="24" y="20" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">NAV</text>',
  },
  {
    id: 'business-central', name: 'Business Central', color: 'navy', group: 'Backend & Data',
    art: '<rect x="5" y="4" width="38" height="23" rx="3"/><rect x="5" y="30" width="38" height="6" rx="2"/><rect x="5" y="39" width="38" height="6" rx="2"/><text x="24" y="20" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">BC</text>',
  },
  {
    id: 'csv-export', name: 'CSV Export', color: 'slate', group: 'Backend & Data',
    art: '<path d="M12 4h17l9 9v28a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path fill="none" d="M29 4v9h9"/><text x="23.5" y="33" font-family="Inter, system-ui, sans-serif" font-size="10" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">CSV</text>',
  },
  {
    id: 'sftp-server', name: 'SFTP Server', color: 'slate', group: 'Backend & Data',
    art: '<path d="M4 11a3 3 0 0 1 3-3h10l5 6h19a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><rect x="17" y="24" width="14" height="11" rx="2"/><path fill="none" d="M20 24v-3a4 4 0 0 1 8 0v3"/>',
  },
  {
    id: 'logistics-dhl', name: 'Logistics / DHL', color: 'yellow', group: 'Backend & Data',
    art: '<rect x="3" y="11" width="26" height="23" rx="2"/><path d="M29 18h8l7 8v8H29z"/><path fill="none" d="M33 18v8h11"/><circle cx="12" cy="36" r="4.5"/><circle cx="36" cy="36" r="4.5"/>',
  },
  {
    id: 'data-lake-google-cloud', name: 'Data Lake – Google Cloud', color: 'blue', group: 'Backend & Data',
    art: '<g transform="translate(0 -8)"><path d="M14 38h21a9 9 0 0 0 1.6-17.9A13 13 0 0 0 11.6 18.6 10 10 0 0 0 14 38z"/></g><path fill="none" d="M5 38c3.2 0 3.2 2.5 6.4 2.5s3.2-2.5 6.4-2.5 3.2 2.5 6.4 2.5 3.2-2.5 6.4-2.5 3.2 2.5 6.4 2.5 3.2-2.5 6.4-2.5"/>',
  },
  {
    id: 'middleware', name: 'Middleware', color: 'purple', group: 'Backend & Data',
    art: '<rect x="4" y="4" width="40" height="40" rx="6"/><path fill="none" stroke-width="4" d="M24 10v4M24 34v4M10 24h4M34 24h4M14.1 14.1l2.8 2.8M31.1 31.1l2.8 2.8M14.1 33.9l2.8-2.8M31.1 16.9l2.8-2.8"/><circle cx="24" cy="24" r="8.5"/><circle fill="none" cx="24" cy="24" r="3.5"/>',
  },
  {
    id: 'n8n', name: 'n8n', color: 'pink', group: 'Backend & Data',
    art: '<path fill="none" d="M12 24h8M28 24c5 0 4-10 8-10M28 24c5 0 4 10 8 10"/><circle cx="8" cy="24" r="4"/><circle cx="24" cy="24" r="4"/><circle cx="40" cy="14" r="4"/><circle cx="40" cy="34" r="4"/>',
  },

  // Team & Workflow
  {
    id: 'microsoft-teams', name: 'Microsoft Teams', color: 'purple', group: 'Team & Workflow',
    art: '<path d="M7 7h34a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H21l-9 8v-8H7a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z"/><text x="24" y="27" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="700" text-anchor="middle" fill="%INK%" stroke="none">T</text>',
  },
  {
    id: 'kanban', name: 'Kanban', color: 'slate', group: 'Team & Workflow',
    art: '<rect x="4" y="6" width="40" height="36" rx="3"/><path fill="none" d="M17.3 6v36M30.7 6v36"/><g fill="%INK%" stroke="none"><rect x="7.5" y="10" width="6.5" height="5" rx="1"/><rect x="7.5" y="18" width="6.5" height="5" rx="1"/><rect x="7.5" y="26" width="6.5" height="5" rx="1"/><rect x="20.8" y="10" width="6.5" height="5" rx="1"/><rect x="20.8" y="18" width="6.5" height="5" rx="1"/><rect x="34.1" y="10" width="6.5" height="5" rx="1"/></g>',
  },
  {
    id: 'ai-coding-tools', name: 'AI Coding Tools', color: 'purple', group: 'Team & Workflow',
    art: '<path d="M22 6c1.5 8 4 10.5 12 12-8 1.5-10.5 4-12 12-1.5-8-4-10.5-12-12 8-1.5 10.5-4 12-12z"/><path d="M37 28c.8 4 2 5.2 6 6-4 .8-5.2 2-6 6-.8-4-2-5.2-6-6 4-.8 5.2-2 6-6z"/>',
  },
  {
    id: 'developer', name: 'Developer', color: 'indigo', group: 'Team & Workflow',
    art: '<circle cx="16" cy="14" r="7"/><path d="M3 42c0-8 5.8-13 13-13s13 5 13 13z"/><rect x="27" y="15" width="18" height="15" rx="3"/><path fill="none" d="M33 19.5l-3 3 3 3M39 19.5l3 3-3 3"/>',
  },
  {
    id: 'product-manager', name: 'Product Manager', color: 'teal', group: 'Team & Workflow',
    art: '<circle cx="16" cy="14" r="7"/><path d="M3 42c0-8 5.8-13 13-13s13 5 13 13z"/><rect x="29" y="14" width="16" height="21" rx="2"/><path fill="none" d="M33 14v-2.5h8V14M33 21h8M33 26h8M33 31h5"/>',
  },
  {
    id: 'marketing', name: 'Marketing', color: 'orange', group: 'Team & Workflow',
    art: '<circle cx="16" cy="14" r="7"/><path d="M3 42c0-8 5.8-13 13-13s13 5 13 13z"/><path d="M31 19h4l9-5v19l-9-5h-4z"/>',
  },
  {
    id: 'agency-external', name: 'Agency / External', color: 'slate', group: 'Team & Workflow',
    art: '<path d="M6 42V10a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v32z"/><g fill="%INK%" stroke="none"><rect x="11" y="13" width="4" height="4" rx=".8"/><rect x="19" y="13" width="4" height="4" rx=".8"/><rect x="11" y="21" width="4" height="4" rx=".8"/><rect x="19" y="21" width="4" height="4" rx=".8"/><rect x="11" y="29" width="4" height="4" rx=".8"/><rect x="19" y="29" width="4" height="4" rx=".8"/></g><path fill="none" d="M3 42h25M32 25h12M39 20l5 5-5 5"/>',
  },
  {
    id: 'customer', name: 'Customer', color: 'slate', group: 'Team & Workflow',
    art: '<circle cx="24" cy="14" r="9"/><path d="M7 43c0-9 7.6-15 17-15s17 6 17 15z"/>',
  },
];

/** SVG markup for a built-in icon, drawn on a 48 x 48 grid. */
export function paintIcon(icon, colorId) {
  const color = colorOf(colorId ?? icon.color);
  return `<g fill="${color.tint}" stroke="${color.ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon.art.replaceAll('%INK%', color.ink)}</g>`;
}

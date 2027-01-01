// Central configuration for all tiles. Order of categories and tools = display order.
// size.w: columns (1-4), size.h: rows (1-3). Tool logic lives in tools/<name>/tool.js.
// offline: true only when the tool's functionality works without a network connection.
// Optional page/css paths point to files relative to the site root.
export const categories = [
  { id: 'calculators', title: 'Calculators' },
  { id: 'phonetic-alphabets', title: 'Phonetic Alphabets' },
  { id: 'network', title: 'Network' },
  { id: 'security', title: 'Security' },
  { id: 'encoders-decoders', title: 'Encoders / Decoders' },
  { id: 'generators', title: 'Generators' },
  { id: 'cheatsheets', title: 'Cheatsheets' },
];

export const tools = [
  {
    name: 'work-time-calculator',
    category: 'calculators',
    offline: true,
    size: { w: 2, h: 1 },
    css: 'tools/work-time-calculator/tool.css',
  },
  {
    name: 'number-base-converter',
    category: 'calculators',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/number-base-converter/tool.css',
  },
  {
    name: 'chmod-simulator',
    category: 'calculators',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/chmod-simulator/tool.css',
  },
  {
    name: 'unix-epoch-converter',
    category: 'calculators',
    offline: true,
    size: { w: 2, h: 1 },
    css: 'tools/unix-epoch-converter/tool.css',
  },
  {
    name: 'iso-calendar-week',
    category: 'calculators',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/iso-calendar-week/tool.css',
  },
  {
    name: 'nato-phonetic-alphabet',
    category: 'phonetic-alphabets',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/nato-phonetic-alphabet/tool.css',
  },
  {
    name: 'swiss-telephone-alphabet',
    category: 'phonetic-alphabets',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/swiss-telephone-alphabet/tool.css',
  },
  {
    name: 'mac-vendor-lookup',
    category: 'network',
    offline: false,
    size: { w: 1, h: 1 },
    css: 'tools/mac-vendor-lookup/tool.css',
  },
  {
    name: 'port-lookup',
    category: 'network',
    offline: false,
    size: { w: 1, h: 1 },
    css: 'tools/port-lookup/tool.css',
  },
  {
    name: 'subnet-calculator',
    category: 'network',
    offline: true,
    size: { w: 2, h: 1 },
    css: 'tools/subnet-calculator/tool.css',
  },
  {
    name: 'cve-lookup',
    category: 'security',
    offline: false,
    size: { w: 1, h: 1 },
    css: 'tools/cve-lookup/tool.css',
  },
  {
    name: 'file-hash-calculator',
    category: 'security',
    offline: true,
    size: { w: 1, h: 1 },
    css: 'tools/file-hash-calculator/tool.css',
  },
  {
    name: 'base64',
    category: 'encoders-decoders',
    offline: true,
    size: { w: 1, h: 1 },
  },
  {
    name: 'find-command-generator',
    category: 'generators',
    size: { w: 2, h: 1 },
    css: 'tools/find-command-generator/tool.css',
  },
  {
    name: 'docker-cheatsheet',
    category: 'cheatsheets',
    offline: true,
    size: { w: 2, h: 1 },
    css: 'tools/docker-cheatsheet/tool.css',
  },
  {
    name: 'git-cheatsheet',
    category: 'cheatsheets',
    offline: true,
    size: { w: 2, h: 1 },
    css: 'tools/git-cheatsheet/tool.css',
  },
];

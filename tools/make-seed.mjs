// Builds seed/templates.json from readable definitions.
// Run: node tools/make-seed.mjs   (after editing sizes or layers)
import fs from 'node:fs';
import { buildCampusTemplates } from './campus-templates.mjs';

const U = (mm) => Math.round((mm * 96) / 25.4);
const now = '2026-01-01T00:00:00.000Z';

// Small helpers to keep layer lists short and consistent.
const rect = (id, label, x, y, w, h, fill, extra = {}) => ({ id, label, type: 'rect', x, y, w, h, fill, deco: true, ...extra });
const dot = (id, label, x, y, w, h, fill, extra = {}) => ({ id, label, type: 'ellipse', x, y, w, h, fill, deco: true, ...extra });
const img = (id, label, x, y, w, h, extra = {}) => ({ id, label, type: 'image', x, y, w, h, src: '', fit: 'cover', radius: 0, placeholder: 'photo', ...extra });
const text = (id, label, x, y, w, value, extra = {}) => ({
  id, label, type: 'text', x, y, w, text: value, font: 'bengali', size: 40, weight: 400, color: '@text',
  align: 'left', lineHeight: 1.25, letterSpacing: 0, box: null, ...extra,
});

const templates = [];

// ---------------------------------------------------------------------------
// 1. A4 university assignment cover page (210 x 297 mm, portrait)
// ---------------------------------------------------------------------------
{
  const W = U(210), H = U(297);
  templates.push({
    id: 'a4-assignment-cover',
    name: 'Clean A4 Assignment Cover',
    category: 'cover',
    description: 'A neat university cover page with logo space, title, student and teacher details.',
    widthMm: 210, heightMm: 297, width: W, height: H,
    background: { type: 'solid', color: '@bg', from: '#ffffff', to: '#ffffff', angle: 135, src: '' },
    palette: { bg: '#fbf7ef', primary: '#16324f', accent: '#c28b2c', text: '#1f2937', muted: '#6b7280', soft: '#ffffff' },
    paletteLabels: { bg: 'Page background', primary: 'Main colour', accent: 'Accent', text: 'Text', muted: 'Soft text', soft: 'Card' },
    layers: [
      dot('deco-1', 'Top corner circle', 540, -140, 420, 420, '@accent', { opacity: 0.16 }),
      dot('deco-2', 'Bottom corner circle', -150, 850, 380, 380, '@primary', { opacity: 0.08 }),
      rect('deco-frame', 'Page border', 36, 36, 722, 1051, 'none', { stroke: '@primary', strokeWidth: 3, radius: 8, opacity: 0.9 }),
      rect('deco-band', 'Top band', 36, 36, 722, 14, '@primary'),
      img('logo', 'University logo', 357, 88, 80, 80, { fit: 'contain', placeholder: 'logo', radius: 16 }),
      text('uni-name', 'University name', 97, 184, 600, 'University Name', { font: 'poppins', size: 34, weight: 600, color: '@primary', align: 'center', lineHeight: 1.2, letterSpacing: 0.4 }),
      text('department', 'Department', 117, 234, 560, 'Department of Computer Science & Engineering', { size: 19, color: '@muted', align: 'center', lineHeight: 1.35 }),
      rect('deco-divider', 'Small divider', 337, 286, 120, 4, '@accent', { radius: 2 }),
      text('doc-type', 'Document type', 257, 318, 280, 'ASSIGNMENT', { font: 'poppins', size: 19, weight: 700, color: '@soft', align: 'center', letterSpacing: 4, box: { fill: '@primary', padY: 12, padX: 0, radius: 12 } }),
      text('title', 'Assignment title', 87, 396, 620, 'Introduction to\nComputer Networks', { font: 'serif', size: 54, weight: 700, color: '@primary', align: 'center', lineHeight: 1.18 }),
      text('subtitle', 'Course line', 127, 556, 540, 'Submitted as a partial requirement for the course CSE-2101', { size: 17, color: '@muted', align: 'center', lineHeight: 1.55 }),
      rect('deco-card', 'Details card', 117, 686, 560, 260, '@soft', { radius: 20, stroke: '#e7dcc8', strokeWidth: 2 }),
      rect('deco-card-line', 'Card divider', 397, 750, 2, 156, '#e7dcc8'),
      text('by-label', 'Student label', 147, 748, 230, 'SUBMITTED BY', { font: 'poppins', size: 13, weight: 700, color: '@accent', letterSpacing: 2 }),
      text('by-value', 'Student details', 147, 784, 232, 'Your Name\nID: 0000000000\nSection: A', { size: 19, weight: 600, color: '@text', lineHeight: 1.5 }),
      text('to-label', 'Teacher label', 420, 748, 240, 'SUBMITTED TO', { font: 'poppins', size: 13, weight: 700, color: '@accent', letterSpacing: 2 }),
      text('to-value', 'Teacher details', 420, 784, 236, 'Dr. Teacher Name\nAssistant Professor\nDepartment of CSE', { size: 19, weight: 600, color: '@text', lineHeight: 1.5 }),
      text('date', 'Submission date', 117, 984, 560, 'Date of Submission: 29 December 2026', { size: 17, weight: 600, color: '@text', align: 'center' }),
    ],
  });
}

// ---------------------------------------------------------------------------
// 2. Generic horizontal banner (1200 x 600 mm)
// ---------------------------------------------------------------------------
{
  const W = U(1200), H = U(600);
  templates.push({
    id: 'tech-fest-banner',
    name: 'Big Event Banner',
    category: 'banner',
    description: 'Bold horizontal banner with a big headline, call to action and logo space.',
    widthMm: 1200, heightMm: 600, width: W, height: H,
    background: { type: 'gradient', color: '#312e81', from: '@bgFrom', to: '@bgTo', angle: 115, src: '' },
    palette: { bgFrom: '#1e1b4b', bgTo: '#4f46e5', accent: '#fbbf24', text: '#ffffff', soft: '#ffffff', deep: '#1e1b4b' },
    paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Accent', text: 'Headline', soft: 'Soft text', deep: 'Dark text' },
    layers: [
      dot('deco-1', 'Gold circle', 3000, -560, 1560, 1560, '@accent', { opacity: 0.16 }),
      dot('deco-2', 'Soft circle', 3520, 1020, 1000, 1000, '@soft', { opacity: 0.08 }),
      dot('deco-3', 'Ring', 2830, 1650, 450, 450, 'none', { stroke: '@accent', strokeWidth: 24, opacity: 0.6 }),
      rect('deco-streak', 'Light streak', 2260, 230, 2500, 90, '@soft', { opacity: 0.08, rotate: -20 }),
      rect('deco-tile-1', 'Soft tile', 3430, 430, 620, 620, '@soft', { opacity: 0.1, radius: 90 }),
      rect('deco-tile-2', 'Gold tile', 3640, 780, 420, 420, '@accent', { opacity: 0.95, radius: 64 }),
      dot('deco-tile-dot', 'Dark dot', 3740, 880, 220, 220, '@deep', { opacity: 0.85 }),
      img('logo', 'Logo', 300, 220, 300, 300, { fit: 'contain', placeholder: 'logo', radius: 44 }),
      text('org', 'Organization name', 650, 270, 1700, 'Your University / Organization', { font: 'poppins', size: 62, weight: 600, color: '@soft' }),
      text('kicker', 'Small top line', 300, 690, 1500, 'YOU ARE INVITED', { font: 'poppins', size: 58, weight: 700, color: '@accent', letterSpacing: 6 }),
      text('headline', 'Main headline', 300, 800, 2800, 'Annual Tech\nFest 2026', { font: 'poppins', size: 330, weight: 700, color: '@text', lineHeight: 1.06 }),
      text('subtitle', 'Subtitle', 300, 1590, 2500, 'Ideas, robots, coding and music. One big day on campus.', { font: 'poppins', size: 82, color: '@soft', opacity: 0.92, lineHeight: 1.35 }),
      text('cta', 'Button text', 300, 1860, 620, 'Register free', { font: 'poppins', size: 76, weight: 700, color: '@deep', align: 'center', box: { fill: '@accent', padY: 34, padX: 0, radius: 999 } }),
      text('when', 'Date and place', 1000, 1898, 1800, '12 March 2026 · Main Auditorium', { font: 'poppins', size: 68, weight: 600, color: '@soft' }),
    ],
  });
}

// ---------------------------------------------------------------------------
// 3. Portrait photo card (100 x 150 mm)
// ---------------------------------------------------------------------------
{
  const W = U(100), H = U(150);
  templates.push({
    id: 'classic-photo-card',
    name: 'Classic Photo Card',
    category: 'photo-card',
    description: 'Portrait photo card with a soft frame, your name and a short line.',
    widthMm: 100, heightMm: 150, width: W, height: H,
    background: { type: 'solid', color: '@bg', from: '#ffffff', to: '#ffffff', angle: 135, src: '' },
    palette: { bg: '#f6efe6', primary: '#0f3d3e', accent: '#dd7a5f', text: '#142c2d', muted: '#6a7a77', soft: '#ffffff' },
    paletteLabels: { bg: 'Card background', primary: 'Main colour', accent: 'Accent', text: 'Text', muted: 'Soft text', soft: 'Photo frame' },
    layers: [
      dot('deco-1', 'Accent circle', -70, 290, 230, 230, '@accent', { opacity: 0.25 }),
      dot('deco-2', 'Top circle', 250, -60, 180, 180, '@primary', { opacity: 0.1 }),
      img('photo', 'Your photo', 28, 28, 322, 372, { fit: 'cover', radius: 22, placeholder: 'photo' }),
      rect('deco-frame', 'Photo frame', 18, 18, 342, 392, 'none', { stroke: '@soft', strokeWidth: 7, radius: 30 }),
      dot('deco-dot', 'Badge dot', 302, 356, 58, 58, '@accent', { stroke: '@soft', strokeWidth: 6 }),
      text('name', 'Name', 28, 436, 322, 'Your Name', { font: 'serif', size: 36, weight: 700, color: '@primary', align: 'center', lineHeight: 1.25 }),
      text('tagline', 'Short line', 28, 488, 322, 'Class of 2026 · CSE', { font: 'poppins', size: 15, weight: 600, color: '@accent', align: 'center', letterSpacing: 1.2 }),
      rect('deco-bar', 'Small line', 139, 522, 100, 3, '@primary', { opacity: 0.25, radius: 2 }),
      text('handle', 'Footer text', 28, 532, 322, '@yourname', { font: 'poppins', size: 12.5, color: '@muted', align: 'center' }),
    ],
  });
}

// ---------------------------------------------------------------------------
// 4. X banner / standing roll-up (800 x 2000 mm)
// ---------------------------------------------------------------------------
{
  const W = U(800), H = U(2000);
  templates.push({
    id: 'science-fest-x-banner',
    name: 'Tall Roll-up X Banner',
    category: 'x-banner',
    description: 'Tall roll-up banner for a club, fest or opening. Big type you can read from far away.',
    widthMm: 800, heightMm: 2000, width: W, height: H,
    background: { type: 'gradient', color: '#0e4d64', from: '@bgFrom', to: '@bgTo', angle: 160, src: '' },
    palette: { bgFrom: '#0b1f3a', bgTo: '#0e4d64', accent: '#ffb703', text: '#ffffff', soft: '#e6f2f7', deep: '#0b1f3a' },
    paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Accent', text: 'Headline', soft: 'Soft text', deep: 'Dark text' },
    layers: [
      dot('deco-1', 'Gold glow', 1420, 180, 1750, 1750, '@accent', { opacity: 0.15 }),
      dot('deco-2', 'Soft ring', 1670, -520, 1700, 1700, 'none', { stroke: '@soft', strokeWidth: 44, opacity: 0.1 }),
      dot('deco-3', 'Bottom glow', -520, 5480, 1500, 1500, '@accent', { opacity: 0.13 }),
      dot('deco-4', 'Bottom circle', 2150, 4700, 760, 760, '@soft', { opacity: 0.06 }),
      img('logo', 'Logo', 212, 280, 340, 340, { fit: 'contain', placeholder: 'logo', radius: 60 }),
      text('org', 'Organization name', 620, 372, 2000, 'Your Organization', { font: 'poppins', size: 108, weight: 600, color: '@soft' }),
      rect('deco-divider', 'Divider', 212, 790, 2600, 8, '@soft', { opacity: 0.25, radius: 4 }),
      text('kicker', 'Small top line', 212, 1020, 2600, 'GRAND OPENING', { font: 'poppins', size: 116, weight: 700, color: '@accent', letterSpacing: 14 }),
      text('headline', 'Main headline', 212, 1300, 2680, 'Science\nFest\n2026', { font: 'poppins', size: 520, weight: 700, color: '@text', lineHeight: 1.02 }),
      rect('deco-bar', 'Accent bar', 212, 3010, 880, 56, '@accent', { radius: 28 }),
      text('subtitle', 'Subtitle', 212, 3180, 2580, 'Projects, quizzes, robotics and fun for everyone.', { font: 'poppins', size: 128, color: '@soft', lineHeight: 1.35 }),
      rect('deco-info', 'Info card', 212, 3900, 2600, 680, '@accent', { radius: 64 }),
      text('info-label', 'Info label', 300, 3960, 2200, 'MARK THE DATE', { font: 'poppins', size: 64, weight: 700, color: '@deep', letterSpacing: 8, opacity: 0.8 }),
      text('info-date', 'Date', 300, 4060, 2400, '12 March 2026', { font: 'poppins', size: 170, weight: 700, color: '@deep' }),
      text('info-venue', 'Venue', 300, 4320, 2360, 'Main Auditorium, Your University', { size: 112, weight: 600, color: '@deep', lineHeight: 1.3 }),
      text('expect-title', 'List title', 212, 4840, 2600, 'What to expect', { font: 'poppins', size: 132, weight: 700, color: '@text' }),
      text('expect-list', 'List items', 212, 5080, 2600, '• Project showcase and live demos\n• Coding and robotics contests\n• Music, food and prizes', { size: 102, color: '@soft', lineHeight: 1.85 }),
      rect('deco-band', 'Diagonal band', -520, 6130, 4300, 230, '@accent', { rotate: -8 }),
      text('website', 'Website', 212, 6800, 2600, 'www.yoursite.com', { font: 'poppins', size: 132, weight: 700, color: '@text' }),
      text('organizer', 'Organizer line', 212, 6990, 2600, 'Organized by Your Club', { size: 90, color: '@soft', opacity: 0.85 }),
    ],
  });
}

// ---------------------------------------------------------------------------
// 5. Reception stage backdrop (2440 x 1220 mm, wide)
// ---------------------------------------------------------------------------
{
  const W = U(2440), H = U(1220);
  templates.push({
    id: 'emerald-reception-backdrop',
    name: 'Emerald Reception Backdrop',
    category: 'reception-banner',
    description: 'Wide stage backdrop in emerald and gold, with names, date, venue and a Bangla welcome line.',
    widthMm: 2440, heightMm: 1220, width: W, height: H,
    background: { type: 'gradient', color: '#0c3b34', from: '@bgFrom', to: '@bgTo', angle: 135, src: '' },
    palette: { bgFrom: '#0c3b34', bgTo: '#17685a', accent: '#e9c46a', soft: '#f8f1e3', dark: '#0c3b34' },
    paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Gold accent', soft: 'Soft text', dark: 'Dark text' },
    layers: [
      dot('deco-ring-1', 'Big gold ring', 3111, 420, 3000, 3000, 'none', { stroke: '@accent', strokeWidth: 10, opacity: 0.5 }),
      dot('deco-ring-2', 'Inner soft ring', 3511, 820, 2200, 2200, 'none', { stroke: '@soft', strokeWidth: 6, opacity: 0.22 }),
      dot('deco-1', 'Top left glow', -380, -380, 1600, 1600, '@accent', { opacity: 0.13 }),
      dot('deco-2', 'Top left soft dot', 120, 620, 560, 560, '@soft', { opacity: 0.05 }),
      dot('deco-3', 'Top left gold dot', 640, 140, 130, 130, '@accent', { opacity: 0.75 }),
      dot('deco-4', 'Bottom right glow', 8060, 3600, 1600, 1600, '@accent', { opacity: 0.13 }),
      dot('deco-5', 'Bottom right soft dot', 8810, 3300, 330, 330, '@soft', { opacity: 0.08 }),
      dot('deco-6', 'Bottom right gold dot', 8460, 4340, 140, 140, '@accent', { opacity: 0.75 }),
      rect('deco-frame', 'Gold frame', 210, 210, 8802, 4191, 'none', { stroke: '@accent', strokeWidth: 6, radius: 44, opacity: 0.8 }),
      text('top-label', 'Top line', 2311, 700, 4600, 'TOGETHER WITH OUR FAMILIES', { font: 'poppins', size: 92, weight: 600, color: '@soft', align: 'center', letterSpacing: 18, opacity: 0.85 }),
      text('names', 'Names', 1611, 940, 6000, 'Ayesha & Rafi', { font: 'serif', size: 580, weight: 700, color: '@soft', align: 'center', lineHeight: 1.12 }),
      rect('deco-orn-left', 'Ornament line left', 3811, 1700, 720, 6, '@accent', { radius: 3 }),
      rect('deco-orn-right', 'Ornament line right', 4671, 1700, 720, 6, '@accent', { radius: 3 }),
      dot('deco-orn-dot', 'Ornament dot', 4586, 1678, 50, 50, '@accent'),
      text('bangla-line', 'Welcome line (Bangla)', 1611, 1850, 6000, 'আমাদের বিবাহের প্রীতিভোজে স্বাগতম', { font: 'serif', size: 170, weight: 600, color: '@accent', align: 'center', lineHeight: 1.45 }),
      text('date-line', 'Date and time', 1111, 2300, 7000, 'Saturday, 14 February 2026 · 7:00 PM', { font: 'poppins', size: 150, weight: 600, color: '@soft', align: 'center' }),
      text('venue', 'Venue', 1111, 2556, 7000, 'Grand Ballroom, Hotel Lake View, Dhaka', { font: 'poppins', size: 118, color: '@soft', align: 'center', opacity: 0.85 }),
      text('chip', 'Button text', 3111, 3480, 3000, 'Dinner & Celebration', { font: 'poppins', size: 110, weight: 700, color: '@dark', align: 'center', letterSpacing: 2, box: { fill: '@accent', padY: 46, padX: 0, radius: 999 } }),
      text('bottom-line', 'Bottom line', 2611, 3800, 4000, 'With love, the families', { font: 'poppins', size: 96, color: '@soft', align: 'center', opacity: 0.85 }),
    ],
  });
}

// ---------------------------------------------------------------------------
// 6. Event poster (A3, 297 x 420 mm)
// ---------------------------------------------------------------------------
{
  const W = U(297), H = U(420);
  templates.push({
    id: 'cultural-night-poster',
    name: 'Bright Event Poster',
    category: 'event-poster',
    description: 'Friendly event poster with a Bangla kicker, big title, date, venue and entry details.',
    widthMm: 297, heightMm: 420, width: W, height: H,
    background: { type: 'solid', color: '@bg', from: '#ffffff', to: '#ffffff', angle: 135, src: '' },
    palette: { bg: '#fff3e2', primary: '#1d3557', accent: '#e85d2a', text: '#3f4a5c', soft: '#ffffff' },
    paletteLabels: { bg: 'Poster background', primary: 'Main colour', accent: 'Accent', text: 'Text', soft: 'White text' },
    layers: [
      dot('deco-1', 'Orange circle', 820, -260, 600, 600, '@accent'),
      dot('deco-2', 'White ring', 930, -150, 380, 380, 'none', { stroke: '@soft', strokeWidth: 10, opacity: 0.55 }),
      dot('deco-3', 'Bottom navy circle', -160, 1260, 440, 440, '@primary', { opacity: 0.1 }),
      text('invite-chip', 'Top chip', 90, 108, 360, 'YOU ARE INVITED', { font: 'poppins', size: 26, weight: 700, color: '@soft', align: 'center', letterSpacing: 3, box: { fill: '@primary', padY: 16, padX: 0, radius: 999 } }),
      text('bangla-kicker', 'Bangla kicker', 90, 215, 760, 'বার্ষিক সাংস্কৃতিক সন্ধ্যা', { font: 'serif', size: 46, weight: 600, color: '@primary', lineHeight: 1.5 }),
      text('title', 'Event title', 90, 322, 900, 'Cultural\nNight 2026', { font: 'poppins', size: 138, weight: 700, color: '@primary', lineHeight: 1.02 }),
      text('subtitle', 'Highlights line', 90, 664, 900, 'Music · Dance · Drama · Food', { font: 'poppins', size: 38, weight: 600, color: '@accent', letterSpacing: 1 }),
      rect('deco-panel', 'Info panel', 90, 800, 943, 390, '@primary', { radius: 36 }),
      rect('deco-panel-line', 'Panel divider', 596, 852, 3, 286, '@soft', { opacity: 0.2 }),
      text('date-label', 'Date label', 140, 846, 400, 'DATE', { font: 'poppins', size: 25, weight: 700, color: '@soft', letterSpacing: 4, opacity: 0.65 }),
      text('date-value', 'Date', 140, 892, 440, '20 Feb 2026', { font: 'poppins', size: 54, weight: 700, color: '@soft' }),
      text('time-label', 'Time label', 140, 1026, 400, 'TIME', { font: 'poppins', size: 25, weight: 700, color: '@soft', letterSpacing: 4, opacity: 0.65 }),
      text('time-value', 'Time', 140, 1066, 440, '5:00 PM onwards', { font: 'poppins', size: 42, weight: 600, color: '@soft' }),
      text('venue-label', 'Venue label', 640, 846, 340, 'VENUE', { font: 'poppins', size: 25, weight: 700, color: '@soft', letterSpacing: 4, opacity: 0.65 }),
      text('venue-value', 'Venue', 640, 892, 380, 'Main Auditorium\nYour University', { font: 'poppins', size: 42, weight: 600, color: '@soft', lineHeight: 1.3 }),
      text('entry-label', 'Entry label', 640, 1026, 340, 'ENTRY', { font: 'poppins', size: 25, weight: 700, color: '@soft', letterSpacing: 4, opacity: 0.65 }),
      text('entry-value', 'Entry', 640, 1066, 380, 'Free entry', { font: 'poppins', size: 42, weight: 600, color: '@soft' }),
      text('footer-club', 'Organizer', 90, 1270, 900, 'Organized by Your Cultural Club', { font: 'poppins', size: 34, weight: 600, color: '@primary' }),
      text('footer-info', 'Contact line', 90, 1328, 900, 'culturalclub.yoursite.com · 01XXX-XXXXXX', { font: 'poppins', size: 28, color: '@text', opacity: 0.85 }),
      rect('deco-footer-bar', 'Footer bar', 90, 1410, 943, 6, '@primary', { opacity: 0.18, radius: 3 }),
    ],
  });
}

// ---------------------------------------------------------------------------
// Green campus-event templates (freshness, farewell, circuit poster, shield cover).
// ---------------------------------------------------------------------------
templates.push(...buildCampusTemplates());

// ---------------------------------------------------------------------------
// Sanity checks, then write.
// ---------------------------------------------------------------------------
let problems = 0;
for (const t of templates) {
  const ids = new Set();
  for (const l of t.layers) {
    if (ids.has(l.id)) { console.error(`Duplicate layer id ${l.id} in ${t.id}`); problems++; }
    ids.add(l.id);
    if (l.deco) continue;
    if (l.x < -2 || l.x + l.w > t.width + 2) {
      console.error(`Out of bounds (x): ${t.id}/${l.id} -> x=${l.x} w=${l.w} W=${t.width}`);
      problems++;
    }
    if (l.type !== 'text' && l.y + (l.h || 0) > t.height + 2) {
      console.error(`Out of bounds (y): ${t.id}/${l.id} -> y=${l.y} h=${l.h} H=${t.height}`);
      problems++;
    }
    if (l.type === 'text') {
      for (const tok of [l.color, ...(l.box ? [l.box.fill] : [])]) {
        if (tok && tok.startsWith('@') && !(tok.slice(1) in t.palette)) { console.error(`Unknown token ${tok} in ${t.id}/${l.id}`); problems++; }
      }
    }
  }
  // Check every colour token used anywhere (shapes, images, background, text).
  const usedTokens = new Set();
  for (const l of t.layers) {
    for (const v of [l.fill, l.stroke, l.color, l.box && l.box.fill]) {
      if (typeof v === 'string' && v.startsWith('@')) usedTokens.add(v.slice(1));
    }
  }
  for (const v of [t.background.color, t.background.from, t.background.to]) {
    if (typeof v === 'string' && v.startsWith('@')) usedTokens.add(v.slice(1));
  }
  for (const tok of usedTokens) {
    if (!(tok in t.palette)) { console.error(`Unknown colour token @${tok} in ${t.id}`); problems++; }
  }
  for (const tok of Object.keys(t.palette)) {
    if (!t.paletteLabels[tok]) { console.error(`Missing palette label for ${t.id}/${tok}`); problems++; }
  }
}
if (problems) { console.error(`${problems} problem(s) found.`); process.exit(1); }

const nowIso = new Date().toISOString();
const out = templates.map((t) => ({ ...t, createdAt: nowIso, updatedAt: nowIso }));
const seedPath = new URL('../seed/templates.json', import.meta.url);
fs.writeFileSync(seedPath, JSON.stringify(out, null, 2));
console.log(`Wrote seed/templates.json (${out.length} templates).`);
for (const t of out) console.log(` - ${t.id}: ${t.name} [${t.category}] ${t.widthMm}x${t.heightMm}mm -> ${t.width}x${t.height} units, ${t.layers.length} layers`);

// Green campus-event templates in the style of Bangladeshi university
// freshers' reception, farewell and tech-club posters.
// Imported by tools/make-seed.mjs, which checks and writes seed/templates.json.

const U = (mm) => Math.round((mm * 96) / 25.4);

const rect = (id, label, x, y, w, h, fill, extra = {}) => ({ id, label, type: 'rect', x, y, w, h, fill, deco: true, ...extra });
const dot = (id, label, x, y, w, h, fill, extra = {}) => ({ id, label, type: 'ellipse', x, y, w, h, fill, deco: true, ...extra });
const img = (id, label, x, y, w, h, extra = {}) => ({ id, label, type: 'image', x, y, w, h, src: '', fit: 'cover', radius: 0, placeholder: 'photo', ...extra });
const text = (id, label, x, y, w, value, extra = {}) => ({
  id, label, type: 'text', x, y, w, text: value, font: 'bengali', size: 40, weight: 400, color: '@text',
  align: 'left', lineHeight: 1.25, letterSpacing: 0, box: null, ...extra,
});

export function buildCampusTemplates() {
  const templates = [];

  // -------------------------------------------------------------------------
  // 1. Green freshers' reception & farewell banner (2:1, 1200 x 600 mm)
  // -------------------------------------------------------------------------
  {
    const W = U(1200), H = U(600);
    templates.push({
      id: 'campus-freshers-farewell-banner',
      name: 'Green Freshers & Farewell Banner',
      category: 'banner',
      description: "Green 2:1 freshers' reception and farewell banner with a big yellow title, date, time, venue and two club logo spots.",
      widthMm: 1200, heightMm: 600, width: W, height: H,
      background: { type: 'gradient', color: '#0b4a33', from: '@bgFrom', to: '@bgTo', angle: 125, src: '' },
      palette: { bgFrom: '#052f20', bgTo: '#0f6b3d', accent: '#ffc83d', soft: '#f6f0da', text: '#ffffff' },
      paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Yellow accent', soft: 'Cream text', text: 'White text' },
      layers: [
        dot('deco-glow', 'Centre glow', 900, 100, 2700, 2000, '@accent', { opacity: 0.07 }),
        dot('deco-glow-2', 'Lower glow', -500, 1250, 1800, 1800, '@soft', { opacity: 0.05 }),
        dot('deco-ring', 'Soft ring', 1780, -820, 2500, 1500, 'none', { stroke: '@soft', strokeWidth: 10, opacity: 0.14 }),
        dot('deco-dot-1', 'Top dot', 330, 320, 90, 90, '@accent', { opacity: 0.45 }),
        dot('deco-dot-2', 'Top dot small', 460, 250, 40, 40, '@soft', { opacity: 0.35 }),
        dot('deco-dot-3', 'Bottom dot', 4040, 1750, 120, 120, '@accent', { opacity: 0.35 }),
        dot('deco-dot-4', 'Bottom dot small', 3930, 1650, 46, 46, '@soft', { opacity: 0.3 }),

        img('logo', 'College logo', 2185, 64, 150, 150, { fit: 'contain', placeholder: 'logo', radius: 18 }),
        text('college-name', 'College name', 267, 232, 4000, 'Your College Name', { font: 'poppins', size: 66, weight: 700, color: '@text', align: 'center' }),
        text('affiliation', 'Affiliated line', 267, 318, 4000, 'Affiliated University', { font: 'poppins', size: 42, color: '@soft', align: 'center', opacity: 0.92 }),
        rect('deco-top-line', 'Divider under header', 2217, 396, 100, 4, '@accent', { radius: 2 }),
        text('presents', 'Presents line', 1267, 425, 2000, 'YOUR CLUB PRESENTS', { font: 'poppins', size: 36, weight: 600, color: '@accent', align: 'center', letterSpacing: 9 }),
        text('title-1', 'Title line 1', 167, 500, 4200, "FRESHERS' RECEPTION", { font: 'anton', size: 250, weight: 700, color: '@soft', align: 'center', lineHeight: 1.04, letterSpacing: 2 }),
        text('title-2', 'Title line 2', 167, 790, 4200, '& FAREWELL 2026', { font: 'anton', size: 220, weight: 700, color: '@accent', align: 'center', lineHeight: 1.04, letterSpacing: 2 }),
        text('tagline', 'Tagline', 167, 1105, 4200, 'WELCOMING NEW BEGINNINGS & CELEBRATING DEPARTURES', { font: 'poppins', size: 56, weight: 700, color: '@text', align: 'center', letterSpacing: 2.2 }),

        text('date-label', 'Date label', 170, 1210, 1300, 'DATE', { font: 'poppins', size: 26, weight: 700, color: '@accent', align: 'center', letterSpacing: 6 }),
        text('date-value', 'Date', 170, 1252, 1300, '19 November 2026', { font: 'poppins', size: 56, weight: 600, color: '@text', align: 'center' }),
        text('time-label', 'Time label', 1617, 1210, 1300, 'TIME', { font: 'poppins', size: 26, weight: 700, color: '@accent', align: 'center', letterSpacing: 6 }),
        text('time-value', 'Time', 1617, 1252, 1300, '3:00 PM', { font: 'poppins', size: 56, weight: 600, color: '@text', align: 'center' }),
        text('venue-label', 'Venue label', 3065, 1210, 1300, 'VENUE', { font: 'poppins', size: 26, weight: 700, color: '@accent', align: 'center', letterSpacing: 6 }),
        text('venue-value', 'Venue', 3065, 1252, 1300, 'Your Auditorium', { font: 'poppins', size: 52, weight: 600, color: '@text', align: 'center' }),
        rect('deco-info-line', 'Divider under details', 1567, 1390, 1400, 3, '@soft', { opacity: 0.25, radius: 2 }),

        img('logo-left', 'Club logo 1', 1880, 1490, 150, 150, { fit: 'contain', placeholder: 'logo', radius: 16 }),
        rect('deco-logo-line', 'Divider between logos', 2265, 1488, 3, 154, '@soft', { opacity: 0.35 }),
        img('logo-right', 'Club logo 2', 2505, 1490, 150, 150, { fit: 'contain', placeholder: 'logo', radius: 16 }),
        text('organizer', 'Organizer line', 267, 1730, 4000, 'Organized by Your Club & Student Council', { font: 'poppins', size: 46, weight: 600, color: '@text', align: 'center' }),
        text('website', 'Website or contact', 267, 1835, 4000, 'www.yoursite.com', { font: 'poppins', size: 36, color: '@soft', align: 'center', opacity: 0.85 }),
      ],
    });
  }

  // -------------------------------------------------------------------------
  // 2. Green freshers' story (9:16, 270 x 480 mm -> 1020 x 1814 units)
  // -------------------------------------------------------------------------
  {
    const W = U(270), H = U(480);
    templates.push({
      id: 'campus-freshers-farewell-story',
      name: 'Green Freshers Story',
      category: 'story',
      description: "Vertical 9:16 freshers' reception story for Facebook or WhatsApp status. Green and yellow theme with date, time, venue and club logo spots.",
      widthMm: 270, heightMm: 480, width: W, height: H,
      background: { type: 'gradient', color: '#0b4a33', from: '@bgFrom', to: '@bgTo', angle: 155, src: '' },
      palette: { bgFrom: '#052f20', bgTo: '#0f6b3d', accent: '#ffc83d', soft: '#f6f0da', text: '#ffffff' },
      paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Yellow accent', soft: 'Cream text', text: 'White text' },
      layers: [
        dot('deco-glow', 'Centre glow', 60, 350, 900, 1100, '@accent', { opacity: 0.08 }),
        dot('deco-ring', 'Top ring', 620, -380, 700, 560, 'none', { stroke: '@soft', strokeWidth: 6, opacity: 0.16 }),
        dot('deco-glow-2', 'Bottom glow', -260, 1380, 700, 700, '@soft', { opacity: 0.05 }),
        dot('deco-dot-1', 'Top dot', 80, 232, 46, 46, '@accent', { opacity: 0.5 }),
        dot('deco-dot-2', 'Top dot small', 143, 212, 20, 20, '@soft', { opacity: 0.35 }),
        dot('deco-dot-3', 'Side dot', 892, 955, 64, 64, '@accent', { opacity: 0.3 }),
        dot('deco-dot-4', 'Side dot small', 936, 930, 22, 22, '@soft', { opacity: 0.3 }),

        img('logo', 'College logo', 74, 62, 100, 100, { fit: 'contain', placeholder: 'logo', radius: 14 }),
        text('college-name', 'College name', 190, 64, 780, 'Your College Name', { font: 'poppins', size: 34, weight: 700, color: '@text' }),
        text('affiliation', 'Affiliated line', 190, 110, 780, 'Affiliated University', { font: 'poppins', size: 24, color: '@soft', opacity: 0.9 }),
        rect('deco-top-line', 'Divider under header', 76, 180, 868, 2, '@soft', { opacity: 0.25 }),

        text('presents', 'Presents line', 80, 255, 860, 'YOUR CLUB PRESENTS', { font: 'poppins', size: 28, weight: 600, color: '@accent', align: 'center', letterSpacing: 6 }),
        text('title-1', 'Title line 1', 60, 330, 900, "FRESHERS'", { font: 'anton', size: 150, weight: 700, color: '@soft', align: 'center', lineHeight: 1.04, letterSpacing: 2 }),
        text('title-2', 'Title line 2', 60, 480, 900, 'RECEPTION', { font: 'anton', size: 150, weight: 700, color: '@soft', align: 'center', lineHeight: 1.04, letterSpacing: 2 }),
        text('title-3', 'Title line 3', 60, 635, 900, '& FAREWELL', { font: 'anton', size: 136, weight: 700, color: '@accent', align: 'center', lineHeight: 1.04, letterSpacing: 2 }),
        text('year', 'Year', 310, 800, 400, '2026', { font: 'anton', size: 94, weight: 700, color: '@accent', align: 'center', lineHeight: 1.04, letterSpacing: 3 }),
        text('tagline', 'Tagline', 90, 980, 840, 'WELCOMING NEW BEGINNINGS\n& CELEBRATING DEPARTURES', { font: 'anton', size: 42, weight: 700, color: '@soft', align: 'center', lineHeight: 1.3, letterSpacing: 1.5 }),

        text('date', 'Date', 90, 1130, 840, '19 November 2026', { font: 'poppins', size: 50, weight: 700, color: '@accent', align: 'center' }),
        text('time', 'Time', 90, 1205, 840, '3:00 PM', { font: 'poppins', size: 42, weight: 600, color: '@accent', align: 'center' }),
        text('venue', 'Venue', 90, 1278, 840, 'Your Auditorium (10th Floor)', { font: 'poppins', size: 38, weight: 600, color: '@accent', align: 'center' }),
        rect('deco-info-line', 'Divider under details', 360, 1385, 300, 3, '@accent', { opacity: 0.8, radius: 2 }),

        img('logo-left', 'Club logo 1', 308, 1430, 150, 150, { fit: 'contain', placeholder: 'logo', radius: 16 }),
        rect('deco-logo-line', 'Divider between logos', 508, 1430, 3, 150, '@soft', { opacity: 0.35 }),
        img('logo-right', 'Club logo 2', 558, 1430, 150, 150, { fit: 'contain', placeholder: 'logo', radius: 16 }),
        text('organizer', 'Organizer line', 60, 1640, 900, 'Organized by Your Club & Student Council', { font: 'poppins', size: 32, weight: 600, color: '@text', align: 'center' }),
        text('website', 'Website or contact', 60, 1698, 900, 'www.yoursite.com', { font: 'poppins', size: 26, color: '@soft', align: 'center', opacity: 0.85 }),
      ],
    });
  }

  // -------------------------------------------------------------------------
  // 3. Circuit-board freshers' poster (A3, 297 x 420 mm)
  // -------------------------------------------------------------------------
  {
    const W = U(297), H = U(420);
    templates.push({
      id: 'campus-circuit-freshers-poster',
      name: 'Circuit Freshers Poster',
      category: 'event-poster',
      description: "Green circuit-board freshers' reception poster with a large photo or notice frame, bold title, year badge and CSE batch line.",
      widthMm: 297, heightMm: 420, width: W, height: H,
      background: { type: 'gradient', color: '#f1f8ee', from: '@bgFrom', to: '@bgTo', angle: 160, src: '' },
      palette: { bgFrom: '#ffffff', bgTo: '#f1f8ee', primary: '#0d5a2a', dark: '#063c1c', accent: '#5e9b14', soft: '#ffffff', muted: '#5e7365', mint: '#e2f3dc' },
      paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', primary: 'Main green', dark: 'Dark green', accent: 'Lime accent', soft: 'White', muted: 'Soft text', mint: 'Pale green' },
      layers: [
        // Corner stripes, top left
        rect('deco-tl-1', 'Top-left green stripe', -245, 0, 560, 70, '@primary', { rotate: -45 }),
        rect('deco-tl-2', 'Top-left lime stripe', -185, 62, 520, 26, '@accent', { rotate: -45 }),
        rect('deco-tl-3', 'Top-left thin stripe', -105, 99, 420, 12, '@primary', { rotate: -45, opacity: 0.65 }),
        // Corner stripes, top right
        rect('deco-tr-1', 'Top-right green stripe', 790, 55, 500, 70, '@primary', { rotate: 45 }),
        rect('deco-tr-2', 'Top-right lime stripe', 845, 68, 440, 24, '@accent', { rotate: 45 }),
        rect('deco-tr-3', 'Top-right thin stripe', 800, 84, 420, 12, '@primary', { rotate: 45, opacity: 0.6 }),
        // Corner stripes, bottom right
        rect('deco-br-1', 'Bottom-right green stripe', 1015, 1285, 620, 80, '@primary', { rotate: -45 }),
        rect('deco-br-2', 'Bottom-right lime stripe', 1020, 1267, 520, 26, '@accent', { rotate: -45 }),
        rect('deco-br-3', 'Bottom-right thin stripe', 1020, 1243, 460, 14, '@primary', { rotate: -45, opacity: 0.6 }),
        // Corner stripes, bottom left
        rect('deco-bl-1', 'Bottom-left green stripe', -200, 1525, 500, 70, '@primary', { rotate: 45 }),
        rect('deco-bl-2', 'Bottom-left lime stripe', -155, 1514, 460, 22, '@accent', { rotate: 45 }),
        rect('deco-bl-3', 'Bottom-left thin stripe', -100, 1489, 400, 12, '@primary', { rotate: 45, opacity: 0.6 }),

        // Circuit traces along the left edge
        rect('deco-trace-left', 'Left circuit line', 38, 300, 4, 540, '@primary', { opacity: 0.55 }),
        rect('deco-trace-l1', 'Left circuit stub 1', 38, 300, 44, 4, '@primary', { opacity: 0.55 }),
        dot('deco-node-l1', 'Left circuit node 1', 78, 296, 12, 12, '@primary', { opacity: 0.75 }),
        rect('deco-trace-l2', 'Left circuit stub 2', 38, 590, 36, 4, '@primary', { opacity: 0.55 }),
        dot('deco-node-l2', 'Left circuit node 2', 70, 586, 12, 12, '@primary', { opacity: 0.75 }),
        rect('deco-trace-l3', 'Left circuit stub 3', 38, 816, 48, 4, '@accent', { opacity: 0.9 }),
        dot('deco-node-l3', 'Left circuit node 3', 82, 812, 12, 12, '@accent'),
        rect('deco-trace-l4', 'Inner left circuit line', 64, 640, 3, 300, '@accent', { opacity: 0.75 }),
        rect('deco-trace-l5', 'Inner left circuit stub', 64, 920, 24, 3, '@accent', { opacity: 0.75 }),
        dot('deco-node-l4', 'Inner left circuit node', 84, 915.5, 12, 12, '@accent', { opacity: 0.9 }),
        // Circuit traces along the right edge
        rect('deco-trace-right', 'Right circuit line', 1082, 360, 4, 450, '@primary', { opacity: 0.5 }),
        rect('deco-trace-r1', 'Right circuit stub 1', 1036, 360, 46, 4, '@primary', { opacity: 0.5 }),
        dot('deco-node-r1', 'Right circuit node 1', 1020, 356, 12, 12, '@primary', { opacity: 0.7 }),
        rect('deco-trace-r2', 'Right circuit stub 2', 1046, 618, 36, 4, '@primary', { opacity: 0.5 }),
        dot('deco-node-r2', 'Right circuit node 2', 1032, 614, 12, 12, '@primary', { opacity: 0.7 }),
        rect('deco-trace-r3', 'Right circuit stub 3', 1032, 786, 50, 4, '@accent', { opacity: 0.9 }),
        dot('deco-node-r3', 'Right circuit node 3', 1016, 782, 12, 12, '@accent'),
        rect('deco-trace-r4', 'Inner right circuit line', 1056, 700, 3, 250, '@accent', { opacity: 0.75 }),
        rect('deco-trace-r5', 'Inner right circuit stub', 1034, 950, 22, 3, '@accent', { opacity: 0.75 }),
        dot('deco-node-r4', 'Inner right circuit node', 1030, 945.5, 12, 12, '@accent', { opacity: 0.9 }),

        // Header
        img('logo', 'College logo', 150, 66, 90, 90, { fit: 'contain', placeholder: 'logo', radius: 12 }),
        text('college-name', 'College name', 256, 70, 720, 'Your College Name', { font: 'poppins', size: 38, weight: 700, color: '@primary' }),
        text('affiliation', 'Affiliated line', 256, 117, 720, 'Affiliated University', { font: 'poppins', size: 20, weight: 600, color: '@muted' }),

        // Large frame for a photo, notice or poster note
        rect('deco-frame', 'Photo frame', 110, 210, 903, 650, '@soft', { radius: 28, stroke: '@primary', strokeWidth: 3 }),
        img('photo', 'Photo or notice (optional)', 128, 228, 867, 614, { fit: 'cover', radius: 20, placeholder: 'none' }),

        // Title block
        rect('deco-title-line-l', 'Title line left', 40, 950, 150, 4, '@primary', { opacity: 0.5, radius: 2 }),
        dot('deco-title-dot-l', 'Title dot left', 190, 946, 12, 12, '@accent'),
        rect('deco-title-line-r', 'Title line right', 933, 950, 150, 4, '@primary', { opacity: 0.5, radius: 2 }),
        dot('deco-title-dot-r', 'Title dot right', 921, 946, 12, 12, '@accent'),
        rect('deco-title-line-l2', 'Second title line left', 40, 1090, 150, 4, '@primary', { opacity: 0.5, radius: 2 }),
        dot('deco-title-dot-l2', 'Second title dot left', 190, 1086, 12, 12, '@accent'),
        rect('deco-title-line-r2', 'Second title line right', 933, 1090, 150, 4, '@primary', { opacity: 0.5, radius: 2 }),
        dot('deco-title-dot-r2', 'Second title dot right', 921, 1086, 12, 12, '@accent'),
        text('title-1', 'Title line 1', 60, 895, 1003, "FRESHERS'", { font: 'anton', size: 140, weight: 700, color: '@primary', align: 'center', lineHeight: 1.03, letterSpacing: 2 }),
        text('title-2', 'Title line 2', 60, 1035, 1003, 'RECEPTION', { font: 'anton', size: 140, weight: 700, color: '@accent', align: 'center', lineHeight: 1.03, letterSpacing: 2 }),
        text('year', 'Year badge', 411, 1205, 300, '2026', { font: 'poppins', size: 52, weight: 700, color: '@soft', align: 'center', letterSpacing: 4, box: { fill: '@primary', padY: 12, padX: 0, radius: 999 } }),
        text('tagline', 'Tagline', 120, 1315, 883, 'CODE. CONNECT. CREATE.', { font: 'poppins', size: 34, weight: 700, color: '@dark', align: 'center', letterSpacing: 4 }),
        text('organized', 'Organized line', 120, 1380, 883, 'Organized by CSE Batch - 08', { font: 'poppins', size: 30, weight: 700, color: '@dark', align: 'center', box: { fill: '@mint', padY: 12, padX: 0, radius: 16 } }),
        text('footer', 'Department line', 220, 1470, 683, 'Department of Computer Science & Engineering', { font: 'poppins', size: 22, weight: 600, color: '@muted', align: 'center' }),
      ],
    });
  }

  // -------------------------------------------------------------------------
  // 4. Green shield assignment cover (A4, 210 x 297 mm)
  // -------------------------------------------------------------------------
  {
    const W = U(210), H = U(297);
    templates.push({
      id: 'campus-shield-assignment-cover',
      name: 'Green Shield Assignment Cover',
      category: 'cover',
      description: 'White A4 assignment cover with a green shield logo, diagonal green ribbons, course details and student-teacher columns.',
      widthMm: 210, heightMm: 297, width: W, height: H,
      background: { type: 'solid', color: '@bg', from: '#ffffff', to: '#ffffff', angle: 135, src: '' },
      palette: { bg: '#ffffff', primary: '#0f7a22', deep: '#0a4d18', accent: '#84c21f', navy: '#263f99', text: '#111111', muted: '#3e4c42' },
      paletteLabels: { bg: 'Page background', primary: 'Main green', deep: 'Dark green', accent: 'Lime accent', navy: 'Navy accent', text: 'Text', muted: 'Soft text' },
      layers: [
        // Soft shapes
        dot('deco-circle', 'Top-right soft circle', 668, -95, 300, 300, '@primary', { opacity: 0.1 }),
        dot('deco-bl-circle', 'Bottom-left soft circle', -120, 880, 360, 360, '@primary', { opacity: 0.08 }),
        dot('deco-br-circle', 'Bottom-right soft circle', 640, 980, 240, 240, '@primary', { opacity: 0.07 }),
        // Top-left dots
        dot('deco-dot-1', 'Top-left dot', 50, 40, 46, 46, '@primary'),
        dot('deco-dot-2', 'Top-left dot small', 106, 38, 26, 26, '@primary', { opacity: 0.75 }),
        dot('deco-dot-3', 'Top-left dot tiny', 72, 94, 20, 20, '@deep', { opacity: 0.75 }),
        // Top-right ribbons
        rect('deco-tr-1', 'Top-right green ribbon', 420, -8, 480, 56, '@primary', { rotate: 45 }),
        rect('deco-tr-2', 'Top-right lime ribbon', 415, 30, 420, 20, '@accent', { rotate: 45 }),
        rect('deco-tr-3', 'Top-right navy line', 430, 57, 380, 6, '@navy', { rotate: 45 }),
        rect('deco-tr-4', 'Top-right thin green line', 480, 18, 420, 14, '@deep', { rotate: 45, opacity: 0.9 }),
        // Bottom-left ribbons
        rect('deco-bl-1', 'Bottom-left green ribbon', -175, 1031, 430, 58, '@primary', { rotate: 45 }),
        rect('deco-bl-2', 'Bottom-left lime ribbon', -130, 1010, 380, 20, '@accent', { rotate: 45 }),
        rect('deco-bl-3', 'Bottom-left navy line', -100, 1007, 360, 6, '@navy', { rotate: 45 }),
        rect('deco-bl-4', 'Bottom-left thin green line', -150, 1088, 360, 14, '@deep', { rotate: 45, opacity: 0.9 }),
        // Bottom-right dots
        dot('deco-br-1', 'Bottom-right dot', 746, 1046, 38, 38, '@primary'),
        dot('deco-br-2', 'Bottom-right dot small', 702, 1068, 22, 22, '@accent'),
        dot('deco-br-3', 'Bottom-right dot tiny', 754, 1080, 20, 20, '@deep', { opacity: 0.75 }),

        img('logo', 'College logo', 337, 66, 120, 130, { fit: 'contain', placeholder: 'logo', radius: 12 }),
        text('college-name', 'College name', 70, 224, 654, 'Your College Name\n(Affiliated University)', { font: 'serif', size: 36, weight: 700, color: '@text', align: 'center', lineHeight: 1.28 }),
        text('doc-type', 'Document type', 90, 350, 614, 'Assignment', { font: 'serif', size: 36, weight: 600, color: '@text', align: 'center' }),
        text('course', 'Course details', 64, 445, 666, 'Course Title : Course Name\nCourse Code : CSE0000\nTopic : Your Topic', { font: 'serif', size: 20, weight: 600, color: '@text', lineHeight: 1.6 }),
        text('by-label', 'Student label', 64, 585, 286, 'Submitted by :', { font: 'poppins', size: 18, weight: 700, color: '@text', align: 'center' }),
        text('to-label', 'Teacher label', 444, 585, 286, 'Submitted to :', { font: 'poppins', size: 18, weight: 700, color: '@text', align: 'center' }),
        rect('deco-divider', 'Column divider', 396, 625, 2, 215, '@text'),
        text('student', 'Student details', 64, 635, 300, 'Name : Your Name\nRoll : 0000000000\nSession : 2024-25\nYear : 2nd Year, 1st Semester\nDepartment : CSE', { font: 'serif', size: 18, weight: 600, color: '@text', lineHeight: 1.68 }),
        text('teacher', 'Teacher details', 444, 635, 310, 'Name : Teacher Name\nDesignation : Lecturer\nDepartment : CSE\nYour College Name\nAffiliated University', { font: 'serif', size: 17.5, weight: 600, color: '@text', lineHeight: 1.72 }),
        text('date', 'Date', 390, 955, 345, 'Date : 29 December 2026', { font: 'poppins', size: 18, weight: 600, color: '@text', align: 'right' }),
      ],
    });
  }

  // -------------------------------------------------------------------------
  // 5. Green wave farewell banner (12:7, 1200 x 700 mm)
  // -------------------------------------------------------------------------
  {
    const W = U(1200), H = U(700);
    templates.push({
      id: 'campus-green-wave-farewell-banner',
      name: 'Green Wave Farewell Banner',
      category: 'banner',
      description: 'Dark green farewell banner with gold accents, a big Senior Batch Farewell title, batch line and three boxes for date, time and venue.',
      widthMm: 1200, heightMm: 700, width: W, height: H,
      background: { type: 'gradient', color: '#0a5a2d', from: '@bgFrom', to: '@bgTo', angle: 120, src: '' },
      palette: { bgFrom: '#04391f', bgTo: '#0f7a3e', accent: '#f4c430', soft: '#e8ffe9', text: '#ffffff', lime: '#8fd14f', deep: '#022a16' },
      paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', accent: 'Gold accent', soft: 'Soft text', text: 'White text', lime: 'Lime accent', deep: 'Dark text' },
      layers: [
        dot('deco-glow', 'Centre glow', 200, -200, 4100, 2700, '@lime', { opacity: 0.09 }),
        dot('deco-ring', 'Gold ring', 3050, -720, 2200, 1900, 'none', { stroke: '@accent', strokeWidth: 14, opacity: 0.22 }),
        dot('deco-glow-bl', 'Bottom-left glow', -700, 1600, 2200, 2200, '@accent', { opacity: 0.08 }),
        // Corner ribbons, top left
        rect('deco-tl-1', 'Top-left lime band', -150, 19, 360, 22, '@lime', { rotate: -45 }),
        rect('deco-tl-2', 'Top-left gold line', -140, 65, 420, 10, '@accent', { rotate: -45 }),
        rect('deco-tl-3', 'Top-left thin lime line', -90, 87.5, 360, 5, '@lime', { rotate: -45, opacity: 0.8 }),
        // Corner ribbons, top right
        rect('deco-tr-1', 'Top-right lime band', 4230, 38, 420, 26, '@lime', { rotate: 45 }),
        rect('deco-tr-2', 'Top-right gold line', 4175, 53, 480, 14, '@accent', { rotate: 45, opacity: 0.9 }),
        rect('deco-tr-3', 'Top-right thin lime line', 4280, 27, 380, 6, '@lime', { rotate: 45, opacity: 0.75 }),
        // Corner ribbons, bottom left
        rect('deco-bl-1', 'Bottom-left lime band', -210, 2520, 520, 20, '@lime', { rotate: 45 }),
        rect('deco-bl-2', 'Bottom-left gold line', -180, 2556, 440, 8, '@accent', { rotate: 45, opacity: 0.9 }),
        rect('deco-bl-3', 'Bottom-left thin lime line', -150, 2504, 460, 12, '@lime', { rotate: 45, opacity: 0.75 }),
        // Corner ribbons, bottom right
        rect('deco-br-1', 'Bottom-right lime band', 4050, 2820, 500, 20, '@lime', { rotate: -45 }),
        rect('deco-br-2', 'Bottom-right gold line', 4060, 2807, 420, 6, '@accent', { rotate: -45, opacity: 0.9 }),
        rect('deco-br-3', 'Bottom-right thin lime line', 3990, 2773, 480, 12, '@lime', { rotate: -45, opacity: 0.75 }),

        img('logo', 'College logo', 2187, 115, 160, 160, { fit: 'contain', placeholder: 'logo', radius: 20 }),
        text('college-name', 'College name', 267, 295, 4000, 'Your College Name', { font: 'poppins', size: 76, weight: 700, color: '@text', align: 'center' }),
        text('affiliation', 'Affiliated line', 267, 385, 4000, 'Affiliated University', { font: 'poppins', size: 42, color: '@soft', align: 'center', opacity: 0.9 }),
        text('department', 'Department line', 267, 525, 4000, 'Department of Computer Science & Engineering', { font: 'poppins', size: 64, weight: 700, color: '@text', align: 'center' }),
        text('presents', 'Presents line', 1267, 620, 2000, 'Presents', { font: 'serif', size: 52, weight: 600, color: '@soft', align: 'center' }),
        text('senior', 'Senior batch line', 267, 720, 4000, 'Senior Batch', { font: 'serif', size: 96, weight: 600, color: '@accent', align: 'center', rotate: -3 }),
        text('title', 'Main title', 267, 860, 4000, 'Farewell', { font: 'poppins', size: 400, weight: 700, color: '@text', align: 'center', lineHeight: 1 }),
        text('batch', 'Batch line', 267, 1315, 4000, 'CSE - 04', { font: 'poppins', size: 235, weight: 700, color: '@text', align: 'center' }),
        text('tagline', 'Tagline', 267, 1655, 4000, 'Celebrating Memories, Creating Futures', { font: 'poppins', size: 62, weight: 600, color: '@soft', align: 'center' }),

        rect('deco-box-date', 'Date box', 408, 1865, 1180, 200, 'rgba(2, 42, 22, 0.38)', { radius: 28, stroke: '@lime', strokeWidth: 4 }),
        rect('deco-box-time', 'Time box', 1668, 1865, 1180, 200, 'rgba(2, 42, 22, 0.38)', { radius: 28, stroke: '@lime', strokeWidth: 4 }),
        rect('deco-box-venue', 'Venue box', 2928, 1865, 1180, 200, 'rgba(2, 42, 22, 0.38)', { radius: 28, stroke: '@lime', strokeWidth: 4 }),
        text('date-label', 'Date label', 438, 1892, 1120, 'DATE', { font: 'poppins', size: 34, weight: 700, color: '@lime', align: 'center', letterSpacing: 5 }),
        text('date-value', 'Date', 438, 1950, 1120, '25 November 2026', { font: 'poppins', size: 60, weight: 700, color: '@text', align: 'center' }),
        text('time-label', 'Time label', 1698, 1892, 1120, 'TIME', { font: 'poppins', size: 34, weight: 700, color: '@lime', align: 'center', letterSpacing: 5 }),
        text('time-value', 'Time', 1698, 1950, 1120, '10:00 AM', { font: 'poppins', size: 60, weight: 700, color: '@text', align: 'center' }),
        text('venue-label', 'Venue label', 2958, 1892, 1120, 'VENUE', { font: 'poppins', size: 34, weight: 700, color: '@lime', align: 'center', letterSpacing: 5 }),
        text('venue-value', 'Venue', 2958, 1950, 1120, 'Central Library', { font: 'poppins', size: 60, weight: 700, color: '@text', align: 'center' }),

        text('organizer', 'Organizer line', 267, 2185, 4000, 'Organized by Department of CSE', { font: 'poppins', size: 50, weight: 600, color: '@soft', align: 'center' }),
        text('website', 'Website or contact', 267, 2270, 4000, 'www.yoursite.com', { font: 'poppins', size: 38, color: '@soft', align: 'center', opacity: 0.82 }),
      ],
    });
  }

  return templates;
}

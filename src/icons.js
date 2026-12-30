"use strict";
/* Line icons for menus, buttons and cards. One family: a 16×16 grid, 1.25 px
 * strokes, round ends, no fill, drawn in `currentColor` so the place decides
 * the colour (soft ink, accent on hover, red for deletes). Emoji would come
 * out coloured and in another style on Windows. In HTML, put data-ico="name"
 * on an element and the icon goes in at its start (`fill`). */
(function (g) {
  const P = {
    // editing a picture
    collage: '<rect x="2" y="2.5" width="6" height="11" rx="1.3"/><rect x="10" y="2.5" width="4" height="4.5" rx="1.1"/><rect x="10" y="9" width="4" height="4.5" rx="1.1"/>',
    annotate: '<path d="M9.2 3.6 12.4 6.8 7 12.2 3.2 12.8 3.8 9Z"/><path d="M10.6 2.2a1.1 1.1 0 0 1 1.6 0l1.6 1.6a1.1 1.1 0 0 1 0 1.6"/><path d="M9.5 14h4.5"/>',
    ocr: '<path d="M2 5V3.2A1.2 1.2 0 0 1 3.2 2H5M11 2h1.8A1.2 1.2 0 0 1 14 3.2V5M14 11v1.8a1.2 1.2 0 0 1-1.2 1.2H11M5 14H3.2A1.2 1.2 0 0 1 2 12.8V11"/><path d="M5.2 5.4h5.6M8 5.4v5.4"/>',
    qr: '<rect x="2" y="2" width="4.6" height="4.6" rx="1"/><rect x="9.4" y="2" width="4.6" height="4.6" rx="1"/><rect x="2" y="9.4" width="4.6" height="4.6" rx="1"/><path d="M9.6 9.6h1.6v1.6M14 9.6v1.2M9.6 13.8v.2M12.4 14H14v-1"/>',
    // take the content somewhere
    copy: '<rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.5"/><path d="M10.5 5.5v-2A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"/>',
    copyRich: '<rect x="5.5" y="5.5" width="8.5" height="8.5" rx="1.5"/><path d="M10.5 5.5v-2A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"/><path d="M7.8 12l1.95-4.4L11.7 12M8.5 10.6h2.5"/>',
    joinLines: '<path d="M2.2 3.4h11.6M2.2 12.6h7.2"/><path d="M13.8 6v1.1a1.4 1.4 0 0 1-1.4 1.4H4.2M6.2 6.5l-2 2 2 2"/>',
    linkClean: '<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2A2.6 2.6 0 0 0 9 3.3l-.6.6"/><path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 2.6 4.3M8.8 13.4h4.9"/>',
    paste: '<path d="M5.5 3.2H4a1.3 1.3 0 0 0-1.3 1.3v8.2A1.3 1.3 0 0 0 4 14h8a1.3 1.3 0 0 0 1.3-1.3V4.5A1.3 1.3 0 0 0 12 3.2h-1.5"/><rect x="5.5" y="2" width="5" height="2.6" rx="0.9"/><path d="M8 7v4.4M6.2 9.7 8 11.5l1.8-1.8"/>',
    open: '<path d="M7 3H4a1.5 1.5 0 0 0-1.5 1.5V12A1.5 1.5 0 0 0 4 13.5h7.5A1.5 1.5 0 0 0 13 12V9"/><path d="M9.5 2.5h4v4M13.3 2.7 7.5 8.5"/>',
    folder: '<path d="M2 12V4.2A1.2 1.2 0 0 1 3.2 3h2.9l1.6 1.8h5.1A1.2 1.2 0 0 1 14 6v6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12Z"/><path d="M2 7.4h12"/>',
    path: '<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2A2.6 2.6 0 0 0 9 3.3L8.1 4.2"/><path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9A2.6 2.6 0 0 0 7 12.7l.9-.9"/>',
    globe: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c2.2 1.8 2.6 4 2.6 6S10.2 12.2 8 14C5.8 12.2 5.4 10 5.4 8S5.8 3.8 8 2Z"/>',
    saveAs: '<path d="M2.5 12.3V3.7A1.2 1.2 0 0 1 3.7 2.5h6.9l2.9 2.9v6.9a1.2 1.2 0 0 1-1.2 1.2H3.7a1.2 1.2 0 0 1-1.2-1.2Z"/><path d="M5.2 2.7v2.9h4.6V2.7M4.8 13.3V9.2h6.4v4.1"/>',
    desktop: '<path d="M10.8 2.8h1.9A1.3 1.3 0 0 1 14 4.1v5.6a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 9.7V4.1a1.3 1.3 0 0 1 1.3-1.3h1.9"/><path d="M8 1.8v5.4M6 5.4l2 2 2-2M8 11v2.8M5.3 13.9h5.4"/>',
    // turn it into something
    edit: '<path d="M10.6 2.8a1.5 1.5 0 0 1 2.2 0l.4.4a1.5 1.5 0 0 1 0 2.2L5.7 12.9 2.5 13.5l.6-3.2Z"/><path d="M9.3 4.1l2.6 2.6"/>',
    remark: '<path d="M3.5 2.8h9A1.3 1.3 0 0 1 13.8 4.1v5.8a1.3 1.3 0 0 1-1.3 1.3H7.3L4.5 13.7v-2.5h-1a1.3 1.3 0 0 1-1.3-1.3V4.1a1.3 1.3 0 0 1 1.3-1.3Z"/><path d="M5 5.7h6M5 8.2h3.8"/>',
    note: '<path d="M3.7 2.5h8.6a1.2 1.2 0 0 1 1.2 1.2v5.6L9.3 13.5H3.7a1.2 1.2 0 0 1-1.2-1.2V3.7a1.2 1.2 0 0 1 1.2-1.2Z"/><path d="M13.4 9.3h-2.9a1.2 1.2 0 0 0-1.2 1.2v2.9M5.2 5.5h5.6M5.2 8h2.8"/>',
    todo: '<path d="M2.3 4.2 3.5 5.4 5.7 3M2.3 10.7l1.2 1.2 2.2-2.4M8.2 4.4h5.6M8.2 11h5.6"/>',
    // keep it
    star: '<path d="M8 2.2l1.75 3.65 4 .52-2.93 2.78.74 3.97L8 11.17l-3.56 1.95.74-3.97L2.25 6.37l4-.52Z"/>',
    starOff: '<path fill="currentColor" d="M8 2.2l1.75 3.65 4 .52-2.93 2.78.74 3.97L8 11.17l-3.56 1.95.74-3.97L2.25 6.37l4-.52Z"/>', // solid = it is one now
    pin: '<path d="M6 2.3h4M6.6 2.3v4L4.5 8.9v.9h7v-.9L9.4 6.3v-4M8 9.8v4"/>',
    // take it down
    take: '<path d="M2 3.2h12M8 5.8v7.2M5.3 10.4 8 13.1l2.7-2.7"/>',
    bag: '<path d="M3.3 5.5h9.4l.7 7a1.2 1.2 0 0 1-1.2 1.3H3.8a1.2 1.2 0 0 1-1.2-1.3Z"/><path d="M5.6 7V4.5a2.4 2.4 0 0 1 4.8 0V7M6.2 10.1l1.3 1.3 2.4-2.5"/>',
    trash: '<path d="M2.7 4.2h10.6M6 4V2.9a.9.9 0 0 1 .9-.9h2.2a.9.9 0 0 1 .9.9V4M4 4.4l.6 8.4A1.3 1.3 0 0 0 5.9 14h4.2a1.3 1.3 0 0 0 1.3-1.2L12 4.4M6.7 7v4M9.3 7v4"/>',
    // stacks, categories
    layers: '<path d="M8 2.2 14 5.3 8 8.4 2 5.3Z"/><path d="M2.3 8.2 8 11.1l5.7-2.9M2.3 11 8 13.9 13.7 11"/>',
    // tray menu (also rendered to bitmaps by tools/make_menu_icons.py)
    clipboard: '<rect x="3" y="3.2" width="10" height="10.8" rx="1.4"/><rect x="5.5" y="1.8" width="5" height="2.6" rx="0.9"/><path d="M5.6 8h4.8M5.6 10.6h3.2"/>',
    shot: '<path d="M2 5V3.2A1.2 1.2 0 0 1 3.2 2H5M11 2h1.8A1.2 1.2 0 0 1 14 3.2V5M14 11v1.8a1.2 1.2 0 0 1-1.2 1.2H11M5 14H3.2A1.2 1.2 0 0 1 2 12.8V11"/><path d="M8 5.4v5.2M5.4 8h5.2"/>',
    monitor: '<rect x="2" y="2.6" width="12" height="8.6" rx="1.3"/><path d="M8 11.2v2.6M5.3 13.9h5.4"/>',
    notePlus: '<path d="M13.5 8.2V3.7a1.2 1.2 0 0 0-1.2-1.2H3.7a1.2 1.2 0 0 0-1.2 1.2v8.6a1.2 1.2 0 0 0 1.2 1.2h4.6"/><path d="M5.2 5.5h5.6M5.2 8h2.8M12 10v4.2M9.9 12.1h4.2"/>',
    pause: '<circle cx="8" cy="8" r="6"/><path d="M6.6 5.8v4.4M9.4 5.8v4.4"/>',
    play: '<circle cx="8" cy="8" r="6"/><path d="M6.8 5.6v4.8L10.6 8Z"/>',
    edge: '<path d="M2 2.6h12M8 5.2v7.6M5.3 10.1 8 12.8l2.7-2.7"/>',
    edgeOff: '<path d="M2 2.6h12M8 5.2v2.3M8 10.5v2.3M5.3 10.1 8 12.8l2.7-2.7M3.5 13.5l9-9"/>',
    gear: '<path d="M6.33 3.55L6.63 1.85L9.37 1.85L9.67 3.55A4.75 4.75 0 0 1 11.01 4.33L12.64 3.74L14.01 6.12L12.69 7.23A4.75 4.75 0 0 1 12.69 8.77L14.01 9.88L12.64 12.26L11.01 11.67A4.75 4.75 0 0 1 9.67 12.45L9.37 14.15L6.63 14.15L6.33 12.45A4.75 4.75 0 0 1 4.99 11.67L3.36 12.26L1.99 9.88L3.31 8.77A4.75 4.75 0 0 1 3.31 7.23L1.99 6.12L3.36 3.74L4.99 4.33A4.75 4.75 0 0 1 6.33 3.55Z"/><circle cx="8" cy="8" r="1.9"/>',
    download: '<path d="M8 2v7.6M5 6.8 8 9.8l3-3"/><path d="M2.5 10.6v1.7a1.4 1.4 0 0 0 1.4 1.4h8.2a1.4 1.4 0 0 0 1.4-1.4v-1.7"/>',
    restart: '<path d="M13.2 8A5.2 5.2 0 1 1 11.4 4.1"/><path d="M12.1 1.7v2.9H9.2"/>',
    power: '<path d="M8 2v5.4"/><path d="M4.6 4.3a5.2 5.2 0 1 0 6.8 0"/>',
    takeRest: '<path d="M2 3.2h12M5 5.8v7M3 10.8l2 2 2-2M11 5.8v7M9 10.8l2 2 2-2"/>',
    // up onto the rope (the counterpart of `edge`)
    hang: '<path d="M2 2.6h12M8 13.4V5.6M5.3 8.3 8 5.6l2.7 2.7"/>',
    // cards, buttons, windows (v1.25.0)
    x: '<path d="M4 4l8 8M12 4l-8 8"/>',
    check: '<path d="M3 8.6 6.4 12 13 4.6"/>',
    zoom: '<circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4 14 14"/>',
    bell: '<path d="M8 2a4 4 0 0 0-4 4c0 3.4-1.5 4.9-1.5 4.9h11S12 9.4 12 6a4 4 0 0 0-4-4Z"/><path d="M6.7 13.2a1.5 1.5 0 0 0 2.6 0"/>',
    eye: '<path d="M1.6 8S3.9 3.7 8 3.7 14.4 8 14.4 8 12.1 12.3 8 12.3 1.6 8 1.6 8Z"/><circle cx="8" cy="8" r="1.9"/>',
    picture: '<rect x="2" y="2.8" width="12" height="10.4" rx="1.4"/><circle cx="5.4" cy="6" r="1.1"/><path d="M2.3 11.6 6 8.4l2.4 2 2.3-2.2 3 2.8"/>',
    palette: '<path d="M8 2a6 6 0 0 0 0 12c1 0 1.5-.7 1.3-1.5-.3-1 .2-1.8 1.3-1.8h1.2A2.2 2.2 0 0 0 14 8.4 6.1 6.1 0 0 0 8 2Z"/><path d="M5 7.6v.01M7 5v.01M10.2 5.3v.01" stroke-width="1.7"/>',
    info: '<circle cx="8" cy="8" r="6"/><path d="M8 7.4v3.5M8 5.1v.01"/>',
    cup: '<path d="M3 6h8v4.2a2.8 2.8 0 0 1-2.8 2.8H5.8A2.8 2.8 0 0 1 3 10.2Z"/><path d="M11 7h.9a1.7 1.7 0 0 1 0 3.4H11M5.6 1.9v1.7M8.4 1.9v1.7"/>',
    calendar: '<rect x="2.2" y="3.2" width="11.6" height="10.6" rx="1.4"/><path d="M2.4 6.6h11.2M5.3 1.8v2.6M10.7 1.8v2.6"/>',
    upgrade: '<circle cx="8" cy="8" r="6"/><path d="M8 11V5.2M5.6 7.5 8 5.1l2.4 2.4"/>',
    sparkle: '<path d="M7 2.4l1.3 3.5 3.5 1.3-3.5 1.3L7 12 5.7 8.5 2.2 7.2l3.5-1.3Z"/><path d="M12.4 10.4v3.2M10.8 12h3.2"/>',
    quote: '<path d="M6.6 4.2C4.4 4.8 3 6.3 3 8.7v2.7h3.6V8H4.8M13 4.2c-2.2.6-3.6 2.1-3.6 4.5v2.7H13V8h-1.8"/>',
    text: '<path d="M3.2 4.6V3.2h9.6v1.4M8 3.2v9.6M6.2 12.8h3.6"/>',
    arrow: '<path d="M3 13 12.6 3.4M6.4 3.2h6.4v6.4"/>',
    rect: '<rect x="2.2" y="3.4" width="11.6" height="9.2" rx="1"/>',
    ellipse: '<ellipse cx="8" cy="8" rx="6" ry="4.8"/>',
    mosaic: '<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.2"/><path fill="currentColor" stroke="none" d="M2.6 2.6h3.6v3.6H2.6ZM9.8 2.6h3.6v3.6H9.8ZM6.2 6.2h3.6v3.6H6.2ZM2.6 9.8h3.6v3.6H2.6ZM9.8 9.8h3.6v3.6H9.8Z"/>',
    num: '<circle cx="8" cy="8" r="6"/><path d="M6.9 6.1 8.3 5v6"/>',
    select: '<path d="M3.4 2.6 12.8 7.2 8.7 8.7 7.2 12.8Z"/><path d="M9.2 9.2l3.6 3.6"/>',
    marker: '<path d="M9.4 2.6 13.4 6.6 8.6 10.6 5.4 7.4Z"/><path d="M5.4 7.4 4.2 10l1.8 1.8 2.6-1.2M2.4 13.8h6.4"/>',
    line: '<path d="M3 13 13 3"/>',
    spot: '<path d="M2 5V3.2A1.2 1.2 0 0 1 3.2 2H5M11 2h1.8A1.2 1.2 0 0 1 14 3.2V5M14 11v1.8a1.2 1.2 0 0 1-1.2 1.2H11M5 14H3.2A1.2 1.2 0 0 1 2 12.8V11"/><circle cx="8" cy="8" r="2.7"/>',
    undo: '<path d="M5.6 3 2.6 6l3 3"/><path d="M2.8 6h6.6a3.6 3.6 0 0 1 0 7.2H6"/>',
    redo: '<path d="M10.4 3l3 3-3 3"/><path d="M13.2 6H6.6a3.6 3.6 0 0 0 0 7.2H10"/>',
    database: '<ellipse cx="8" cy="3.8" rx="5.3" ry="1.9"/><path d="M2.7 3.8v8.4c0 1 2.4 1.9 5.3 1.9s5.3-.9 5.3-1.9V3.8M2.7 8c0 1 2.4 1.9 5.3 1.9s5.3-.9 5.3-1.9"/>',
  };
  const icon = (n, size) => `<svg class="mi-ico" viewBox="0 0 16 16" width="${size || 16}" height="${size || 16}" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  const fill = (root) => (root || document).querySelectorAll("[data-ico]").forEach((el) => {
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.ico, el.dataset.icoSize)); el.removeAttribute("data-ico");
  });
  g.ICONS = { icon, fill, names: Object.keys(P) };
  if (g.document) fill();
})(window);

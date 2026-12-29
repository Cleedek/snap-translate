// Snap Translate: what the screenshot tells us. The colours, size and weight of a piece of
// text, whether the space next to it is empty, and the picture with its text wiped away.
// Boxes are [ymin, xmin, ymax, xmax] from 0 to 1000, as everywhere else.
(function (root) {
  'use strict';
  if (root.SnapPixels) return; // the page script can be added to a tab more than once

  const median = (list) => [0, 1, 2].map((k) => list.map((c) => c[k]).sort((a, b) => a - b)[list.length >> 1]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
  const rgb = (c) => `rgb(${c.map(Math.round).join(',')})`;

  // img: { mime, data } as the screenshot comes, or a picture already unpacked.
  async function open(img) {
    const bmp = img.data ? await createImageBitmap(new Blob([Uint8Array.from(atob(img.data), (ch) => ch.charCodeAt(0))], { type: img.mime })) : img;
    const W = bmp.width, H = bmp.height;
    const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    const at = (x, y) => {
      const i = (Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))) * 4;
      return [px[i], px[i + 1], px[i + 2]];
    };
    const place = (box) => ({ y1: (box[0] / 1000) * H, x1: (box[1] / 1000) * W, y2: (box[2] / 1000) * H, x2: (box[3] / 1000) * W });

    // The background just around a box, each side apart so gradients can be followed, and
    // how busy it is: 0 on a flat colour, high on a photo. Letters of other lines may touch the
    // ring, so the typical difference counts, not the average.
    const ring = (box, m = 3, ends = true) => {
      const { x1, y1, x2, y2 } = place(box);
      const left = [], right = [], top = [], bottom = [];
      for (let i = 0; i <= 24; i++) {
        const x = x1 + ((x2 - x1) * i) / 24, y = y1 + ((y2 - y1) * i) / 24;
        top.push(at(x, y1 - m));
        bottom.push(at(x, y2 + m));
        left.push(at(x1 - m, y));
        right.push(at(x2 + m, y));
      }
      // Without its ends: a picture beside the text (a flower before a shop's name) says nothing of what is behind it.
      if (!ends) { left.splice(0, 25, ...top); right.splice(0, 25, ...bottom); }
      const all = [...left, ...right, ...top, ...bottom], bg = median(all);
      const s = { bg, l: median(left), r: median(right), t: median(top), b: median(bottom), all };
      // Busy means differing from a smooth surface: a gradient isn't busy, however much it changes.
      const ground = groundOf(s, { x1, y1, x2, y2 }), off = [];
      for (let i = 0; i <= 24; i++) {
        const x = x1 + ((x2 - x1) * i) / 24, y = y1 + ((y2 - y1) * i) / 24;
        off.push(dist(top[i], ground(x, y1)), dist(bottom[i], ground(x, y2)));
        if (ends) off.push(dist(left[i], ground(x1, y)), dist(right[i], ground(x2, y)));
      }
      s.busy = off.sort((a, b) => a - b)[off.length >> 1] * 1.48;
      return s;
    };

    // The background a point of the box should have, from the four sides of the ring.
    const groundOf = (s, { x1, y1, x2, y2 }) => (x, y) => {
      const u = Math.min(1, Math.max(0, (x - x1) / Math.max(1, x2 - x1))), v = Math.min(1, Math.max(0, (y - y1) / Math.max(1, y2 - y1)));
      return [0, 1, 2].map((k) => s.l[k] + (s.r[k] - s.l[k]) * u + s.t[k] + (s.b[k] - s.t[k]) * v - s.bg[k]);
    };

    // The letters of a line on a photo: the colour there is much more of in the line than around it. A dark
    // hill under half of the line can be further from the usual background than white letters are, but
    // the hill goes on around the line. Empty when no colour stands out so.
    const standsOut = (seen, around) => {
      const near = (some, c) => some.filter((o) => dist(o, c) < 45);
      let best = [], most = 0.05;
      for (let i = 0; i < seen.length; i += 4) {
        const same = near(seen, seen[i]), more = same.length / seen.length - near(around, seen[i]).length / around.length;
        if (more > most) { most = more; best = same; }
      }
      return best;
    };

    // The background around a piece of text and the colour of its letters (the pixels inside
    // that differ most from it).
    const colours = (box) => {
      const { x1, y1, x2, y2 } = place(box);
      const s = ring(box), bg = s.bg;
      const seen = [];
      for (let i = 1; i < 40; i++) for (let j = 1; j < 16; j++) seen.push(at(x1 + ((x2 - x1) * i) / 40, y1 + ((y2 - y1) * j) / 16));
      const inked = seen.filter((c) => dist(c, bg) > 60).length / seen.length; // how much of the box differs from its background
      // Only the pixels furthest from the background: thin letters are mostly blurred edge.
      const furthest = (some, share) => {
        const ink = some.sort((a, b) => dist(b, bg) - dist(a, bg));
        return ink.length ? median(ink.slice(0, Math.max(1, Math.round(ink.length * share)))) : null;
      };
      let text = s.busy > 10 ? furthest(standsOut(seen, s.all), 0.3) : null;
      text ||= furthest(seen.filter((c) => dist(c, bg) > 60), 0.08);
      // Nothing stands out at all: plain black or white, whichever suits the background.
      // White on orange is low contrast but is what the picture says, so it stays.
      if (!text || contrast(text, bg) < 1.3) text = lum(bg) > 0.4 ? [17, 17, 17] : [250, 250, 250];
      return { bg: rgb(bg), text: rgb(text), raw: bg, ink: text, busy: s.busy, sides: { l: s.l, r: s.r, u: s.t, d: s.b }, inked, height: y2 - y1 };
    };

    // A box cut down to the rows that hold letters: a reader's box can reach past the edge of a
    // button, and everything measured from it would then take the wrong background. Rows
    // of letters change colour many times along their width; a plain row or a straight edge doesn't.
    const tighten = (box) => {
      const { x1, y1, x2, y2 } = place(box);
      const rows = [], steps = Math.max(16, Math.min(300, Math.round(x2 - x1)));
      for (let y = Math.floor(y1); y <= Math.ceil(y2); y++) {
        let changes = 0, was = at(x1, y);
        for (let i = 1; i <= steps; i++) {
          const now = at(x1 + ((x2 - x1) * i) / steps, y);
          changes += dist(now, was);
          was = now;
        }
        rows.push(changes);
      }
      const peak = Math.max(...rows), on = rows.map((v) => v > 0.12 * peak);
      const first = on.indexOf(true), last = on.lastIndexOf(true);
      if (first < 0 || last - first < 3) return box;
      const top = Math.floor(y1) + first, bottom = Math.floor(y1) + last + 1;
      return [Math.max(box[0], (top / H) * 1000), box[1], Math.min(box[2], (bottom / H) * 1000), box[3]];
    };

    // The band of a line where most of its strokes are: the height of an "x", or of the capitals
    // in a line of capitals, with its foot on the line the letters stand on. Marks, tails and a
    // neighbour line's marks that the reader put in this line's box hold few strokes, so they don't count.
    // { top, bottom } in pixels of the screenshot; null when the box is too small to say.
    const body = (box) => {
      const { x1, y1, x2, y2 } = place(box);
      if (y2 - y1 < 8) return null;
      const rows = [], steps = Math.max(16, Math.min(400, Math.round(x2 - x1)));
      for (let y = Math.floor(y1); y <= Math.ceil(y2); y++) {
        let changes = 0, was = at(x1, y);
        for (let i = 1; i <= steps; i++) {
          const now = at(x1 + ((x2 - x1) * i) / steps, y);
          changes += dist(now, was);
          was = now;
        }
        rows.push(changes);
      }
      const peak = Math.max(...rows);
      if (!peak) return null;
      let best = null, start = -1, gap = 0;
      rows.forEach((v, i) => {
        if (v >= 0.5 * peak) {
          if (start < 0) start = i;
          gap = 0;
          const run = [start, i];
          if (!best || run[1] - run[0] > best[1] - best[0]) best = run;
        } else if (start >= 0 && ++gap > 1) start = -1;
      });
      return { top: Math.floor(y1) + best[0], bottom: Math.floor(y1) + best[1] + 1 };
    };

    // How tall the letters in a box really are, in pixels of the screenshot. A reader's or a
    // model's box is often looser than its letters. Short gaps are bridged: Vietnamese marks
    // float above and below their letters.
    const inkHeight = (box) => {
      const { x1, y1, x2, y2 } = place(box), h = y2 - y1;
      const s = ring(box), ground = groundOf(s, { x1, y1, x2, y2 }), limit = Math.max(40, 3 * s.busy);
      const from = Math.floor(y1 - h * 0.2), to = Math.ceil(y2 + h * 0.2), steps = Math.max(8, Math.min(120, Math.round(x2 - x1)));
      const hasInk = (y) => {
        for (let i = 0; i <= steps; i++) {
          const x = x1 + ((x2 - x1) * i) / steps;
          if (dist(at(x, y), ground(x, Math.min(y2, Math.max(y1, y)))) > limit) return true;
        }
        return false;
      };
      const rows = [];
      for (let y = from; y <= to; y++) if (hasInk(y)) rows.push(y);
      if (!rows.length) return h;
      const mid = (y1 + y2) / 2, bridge = Math.max(1, h * 0.14);
      const nearest = rows.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
      let top = nearest, bottom = nearest;
      for (const y of rows) if (y > bottom && y - bottom <= bridge) bottom = y;
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i] < top && top - rows[i] <= bridge) top = rows[i];
      return Math.max(1, bottom - top); // the outermost rows are blurred edge
    };

    // The thickness of the strokes, as a share of the font size: the typical width of a run of
    // letter pixels across a row. Pixels are ink when closer to the letters' colour than the background's.
    const strokeShare = (box, emPx) => {
      const { x1, y1, x2, y2 } = place(box), c = colours(box);
      const runs = [];
      for (let j = 3; j <= 13; j++) { // the middle of the letters
        const y = y1 + ((y2 - y1) * j) / 16;
        let run = 0;
        for (let x = Math.floor(x1); x <= x2 + 1; x++) {
          const p = at(x, y);
          if (x <= x2 && dist(p, c.ink) < dist(p, c.raw)) run++;
          else { if (run) runs.push(run); run = 0; }
        }
      }
      if (!runs.length) return 0.1;
      runs.sort((a, b) => a - b);
      return Math.max(0, runs[runs.length >> 1] - 0.5) / Math.max(1, emPx); // half a pixel of blur
    };

    // A line of text measured to the pixel, on a plain background: where its letters really begin and
    // end, how thick its strokes are and what colour. Every pixel counts by how far it lies from the
    // background's colour towards the letters'. Null on a photo, or when nothing can be told.
    // "text" says whether the line may end in a dash or a bar: a rule, a pointer line or the edge
    // of a frame next to the letters isn't one of them.
    const measure = (box, text) => {
      const { x1, y1, x2, y2 } = place(box), h = y2 - y1;
      let s = ring(box);
      if (s.busy > 10) s = ring(box, 3, false);
      if (h < 5 || s.busy > 10) return null;
      const { ink } = colours(box), ground = groundOf(s, { x1, y1, x2, y2 });
      const apart = dist(ink, s.bg);
      if (apart < 40) return null;
      // Tails and accents can stick out of the box, and its end can cut the last letter or "。" in half.
      const more = Math.round(h * 0.45), most = Math.max(2, Math.round(h * 0.35));
      const X = Math.max(0, Math.floor(x1) - more), Y = Math.max(0, Math.floor(y1) - most);
      const w = Math.min(W, Math.ceil(x2) + more) - X, rows = Math.min(H, Math.ceil(y2) + most) - Y;
      const cover = new Float32Array(w * rows);
      for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
        const i = ((Y + y) * W + X + x) * 4, g = ground(X + x, Y + y);
        const d = [ink[0] - g[0], ink[1] - g[1], ink[2] - g[2]], len = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const v = ((px[i] - g[0]) * d[0] + (px[i + 1] - g[1]) * d[1] + (px[i + 2] - g[2]) * d[2]) / Math.max(1, len);
        cover[y * w + x] = Math.min(1, Math.max(0, v));
      }
      // Marks that hang together. One that reaches the edge of this area isn't a letter: a frame, a
      // pointer line, the line of text above. Neither is a thin dash or bar at an end the text doesn't have.
      const seen = new Uint8Array(w * rows), marks = [], touching = [], todo = [];
      for (let start = 0; start < w * rows; start++) {
        if (seen[start] || cover[start] <= 0.4) continue;
        const m = { x0: w, x1: 0, y0: rows, y1: 0, spots: [] };
        seen[start] = 1;
        todo.push(start);
        while (todo.length) {
          const i = todo.pop(), x = i % w, y = (i - x) / w;
          m.spots.push(i);
          m.x0 = Math.min(m.x0, x); m.x1 = Math.max(m.x1, x); m.y0 = Math.min(m.y0, y); m.y1 = Math.max(m.y1, y);
          for (let b = Math.max(0, y - 1); b <= Math.min(rows - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) {
            const j = b * w + a;
            if (!seen[j] && cover[j] > 0.4) { seen[j] = 1; todo.push(j); }
          }
        }
        (m.x0 > 0 && m.y0 > 0 && m.x1 < w - 1 && m.y1 < rows - 1 ? marks : touching).push(m);
      }
      // Big enough to be letters, in the box: around them the dots and accents belong too.
      // Where a neighbouring line begins (box.top, box.foot), its marks aren't this line's.
      const own = (m) => { const at = ((Y + (m.y0 + m.y1) / 2) / H) * 1000; return !(at < box.top) && !(at > box.foot); };
      const inBox = marks.filter((m) => own(m)).filter((m) => Y + m.y1 >= y1 && Y + m.y0 <= y2 && X + m.x1 >= x1 && X + m.x0 <= x2);
      inBox.sort((a, b) => a.x0 - b.x0);
      const typical = (m) => { const v = m.spots.map((i) => cover[i]).sort((a, b) => b - a); return v[v.length >> 1]; };
      const strong = median1(inBox.map(typical));
      const stray = (m, sign) => {
        const wide = m.x1 - m.x0 + 1, tall = m.y1 - m.y0 + 1;
        // Drawn in another colour than the letters: paler than they are, and no mere dot.
        if (wide > h * 0.3 && !/\p{P}/u.test(sign) && typical(m) < 0.72 * strong) return true;
        if (tall > h * 1.1 && wide < h * 0.15) return !/[|Il1!/\\()[\]{}]/.test(sign);
        return tall < h * 0.3 && wide > tall * 1.5 && /[\p{Script=Latin}\d]/u.test(sign) && Math.abs(Y + (m.y0 + m.y1) / 2 - (y1 + y2) / 2) < h * 0.25;
      };
      const signs = [...text.trim()];
      while (inBox.length > 1 && stray(inBox[0], signs[0])) inBox.shift();
      while (inBox.length > 1 && stray(inBox.at(-1), signs.at(-1))) inBox.pop();
      // Something apart from the text (the leaf of a flower beside a shop's name): further off than
      // any two letters are, at an end where the text has no space.
      const gaps = inBox.slice(1).map((m, i) => m.x0 - Math.max(...inBox.slice(0, i + 1).map((o) => o.x1)));
      const widest = Math.max(...gaps), next = Math.max(0, ...gaps.filter((v) => v !== widest)), cut = gaps.indexOf(widest) + 1;
      const specks = (some) => some.every((m) => m.y1 - m.y0 < 0.35 * h && typical(m) < 0.9 * strong); // in another colour, and never whole letters: a word or a "。" may stand apart
      if (inBox.length > 3 && widest > 0.8 * h && widest > 1.15 * next) {
        if (cut < inBox.length / 2 && !/^(\p{P}|.{1,3}\s)/u.test(text) && specks(inBox.slice(0, cut))) inBox.splice(0, cut);
        else if (cut > inBox.length / 2 && !/(\p{P}|\s.{1,3})$/u.test(text) && specks(inBox.slice(cut))) inBox.splice(cut);
      }
      if (!inBox.length) return null;
      // A letter that runs into something else (a tail into the next line) counted for nothing above. At an
      // end it would be left standing in the picture: there the reader's box holds.
      const first = X + inBox[0].x0, final = X + Math.max(...inBox.map((m) => m.x1));
      const letter = (m) => m.y1 - m.y0 > 0.4 * h && typical(m) > 0.9 * strong;
      const lostLeft = touching.some((m) => letter(m) && X + m.x0 >= x1 - 2 && X + m.x1 < first), lostRight = touching.some((m) => letter(m) && X + m.x1 <= x2 + 2 && X + m.x0 > final);
      const from = Math.min(...inBox.map((m) => m.x0)), to = Math.max(...inBox.map((m) => m.x1));
      // A dot under a letter that the reader missed ("QUÂN" for "QUẬN") would make the line seem taller than its text.
      const foot = median1(inBox.filter((m) => m.y1 - m.y0 > h * 0.4).map((m) => m.y1));
      const low = /[\u0323-\u0331,;_„‚\p{Script=Arabic}\p{Script=Thai}\p{Script=Devanagari}]/u.test(text.normalize('NFD'));
      const kept = marks.filter((m) => own(m) && m.x0 >= from - 2 && m.x1 <= to + 2 && (low || !(m.y0 > foot)));
      const only = new Float32Array(w * rows); // the letters and their blurred edges, nothing else
      for (const m of kept) for (const i of m.spots) {
        const x = i % w, y = (i - x) / w;
        for (let b = Math.max(0, y - 2); b <= Math.min(rows - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(w - 1, x + 2); a++) only[b * w + a] = cover[b * w + a];
      }
      const top = Math.min(...kept.map((m) => m.y0)), bottom = Math.max(...kept.map((m) => m.y1));
      const t = strokes(only, w, Math.max(0, from - 2), Math.max(0, top - 2), Math.min(w - 1, to + 2), Math.min(rows - 1, bottom + 2));
      if (!t) return null;
      // The edges to a part of a pixel: a row or column at the edge counts by how much of it is covered.
      const inRow = (y) => { let v = 0; if (y >= 0 && y < rows) for (let x = from; x <= to; x++) v = Math.max(v, only[y * w + x]); return Math.min(1, v / t.peak); };
      const inColumn = (x) => { let v = 0; if (x >= 0 && x < w) for (let y = top; y <= bottom; y++) v = Math.max(v, only[y * w + x]); return Math.min(1, v / t.peak); };
      return {
        x1: lostLeft ? x1 : X + from + 1 - inColumn(from) - inColumn(from - 1), x2: lostRight ? x2 : X + to + inColumn(to) + inColumn(to + 1),
        y1: Y + top + 1 - inRow(top) - inRow(top - 1), y2: Y + bottom + inRow(bottom) + inRow(bottom + 1),
        ...t, stem: h >= 30 ? stems(only, w, from, top, to, bottom) : 0, light: lum(ink) > lum(s.bg), ink, bg: s.bg,
      };
    };

    // The colour of an area if it is plain background that carries on from the colour next to
    // it, so text can go there; null if not. Compared with its neighbour rather than one fixed
    // colour, so text may follow a gradient but stops at the edge of a card, however faint.
    const flat = (box, colour, near = 7) => {
      const { x1, y1, x2, y2 } = place(box);
      const cols = Math.max(2, Math.min(60, Math.ceil(x2 - x1))), rows = Math.max(2, Math.min(30, Math.ceil(y2 - y1)));
      const seen = [];
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) seen.push(at(x1 + ((x2 - x1) * i) / cols, y1 + ((y2 - y1) * j) / rows));
      const mid = median(seen);
      if (dist(mid, colour) > near) return null;
      return seen.filter((c) => dist(c, mid) > 14).length <= 0.015 * seen.length ? mid : null;
    };

    // The picture with the text in these boxes wiped away: a canvas, see-through everywhere else.
    const erase = (boxes, keep = []) => {
      const mask = new Uint8Array(W * H); // 1: a pixel to replace
      const owner = new Int32Array(W * H).fill(-1); // which piece of text a pixel was replaced for
      const spots = boxes.map((box, n) => markText(box, mask, owner, n));
      // Text that stays as it was (a price right under a wiped line) stays whole.
      for (const box of keep) {
        const { x1, y1, x2, y2 } = place(box);
        for (let y = Math.max(0, Math.floor(y1)); y <= Math.min(H - 1, Math.ceil(y2)); y++) mask.fill(0, y * W + Math.max(0, Math.floor(x1)), y * W + Math.min(W, Math.ceil(x2) + 1));
      }
      const fill = new Float32Array(W * H * 3);
      spots.forEach((spot, n) => fillSpot(spot, n, mask, owner, fill));
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const c = canvas.getContext('2d');
      const out = c.createImageData(W, H);
      for (let i = 0; i < W * H; i++) {
        if (!mask[i]) continue;
        // A soft outer edge, so the patch melts into the picture.
        const a = mask[i] === 1 ? 255 : 170;
        const grain = busyAround[i] ? (Math.random() - 0.5) * busyAround[i] : 0;
        out.data[i * 4] = fill[i * 3] + grain;
        out.data[i * 4 + 1] = fill[i * 3 + 1] + grain;
        out.data[i * 4 + 2] = fill[i * 3 + 2] + grain;
        out.data[i * 4 + 3] = a;
      }
      c.putImageData(out, 0, 0);
      return canvas;
    };

    // Fills one piece of text from the surface it sits on, and only that: otherwise the white
    // card around a button or the red price under a line bleeds into the patch. The surface is
    // what can be reached from the edge of the hole without crossing a sharp step in colour.
    let wholeFill = null;
    const fillSpot = ({ r, surface }, n, mask, owner, fill) => {
      const m = Math.max(12, r.y2 - r.y1 + 1);
      const x0 = Math.max(0, r.x1 - m), y0 = Math.max(0, r.y1 - m), cw = Math.min(W - 1, r.x2 + m) - x0 + 1, ch = Math.min(H - 1, r.y2 + m) - y0 + 1;
      const crop = new Uint8ClampedArray(cw * ch * 4), blocked = new Uint8Array(cw * ch);
      const hole = [], edge = [];
      for (let y = 0; y < ch; y++) {
        const from = ((y0 + y) * W + x0) * 4;
        crop.set(px.subarray(from, from + cw * 4), y * cw * 4);
        for (let x = 0; x < cw; x++) {
          const i = (y0 + y) * W + x0 + x;
          if (mask[i]) blocked[y * cw + x] = 1;
          if (mask[i] && owner[i] === n) hole.push(y * cw + x);
        }
      }
      if (!hole.length) return;
      const free = (o) => !blocked[o];
      for (const o of hole) {
        const x = o % cw;
        if (x > 0 && free(o - 1)) edge.push(o - 1);
        if (x < cw - 1 && free(o + 1)) edge.push(o + 1);
        if (o >= cw && free(o - cw)) edge.push(o - cw);
        if (o + cw < cw * ch && free(o + cw)) edge.push(o + cw);
      }
      let open = 0; // how many pixels the fill may take colour from
      if (surface && edge.length) {
        const colourAt = (o) => [crop[o * 4], crop[o * 4 + 1], crop[o * 4 + 2]];
        const typical = median(edge.map(colourAt));
        const seen = new Uint8Array(cw * ch), todo = [];
        for (const o of edge) if (!seen[o] && dist(colourAt(o), typical) <= 30) { seen[o] = 1; todo.push(o); }
        while (todo.length) {
          const o = todo.pop(), here = colourAt(o), x = o % cw;
          const go = (t) => { if (!seen[t] && free(t) && dist(colourAt(t), here) <= 12) { seen[t] = 1; todo.push(t); } };
          if (x > 0) go(o - 1);
          if (x < cw - 1) go(o + 1);
          if (o >= cw) go(o - cw);
          if (o + cw < cw * ch) go(o + cw);
        }
        for (let o = 0; o < cw * ch; o++) if (seen[o]) open++;
        if (open >= 8) for (let o = 0; o < cw * ch; o++) if (!seen[o]) blocked[o] = 1;
      }
      if (open < 8) { open = 0; for (let o = 0; o < cw * ch; o++) if (!blocked[o]) open++; }
      if (!open) { // nothing left nearby: the rest of the picture has to do
        wholeFill = wholeFill || pullPush(px, mask, W, H);
        for (const o of hole) {
          const i = (y0 + Math.floor(o / cw)) * W + x0 + o % cw;
          for (let k = 0; k < 3; k++) fill[i * 3 + k] = wholeFill[i * 3 + k];
        }
        return;
      }
      const near = pullPush(crop, blocked, cw, ch);
      for (const o of hole) {
        const i = (y0 + Math.floor(o / cw)) * W + x0 + o % cw;
        for (let k = 0; k < 3; k++) fill[i * 3 + k] = near[o * 3 + k];
      }
    };

    // Which pixels of a box belong to the text, with a little around them (blurred letter edges
    // and JPEG ripples would otherwise stay behind as a ghost). On a photo a pixel counts when it
    // is closer to the letters' colour than to the photo, so the photo between the letters
    // stays and the patch keeps its structure; only when the letters don't stand out does the whole box go.
    let busyAround = new Uint8Array(W * H);
    const markText = (box, mask, owner, n) => {
      const p = place(box), h = p.y2 - p.y1;
      const pad = Math.max(2, h * 0.14), reach = Math.max(2, h * 0.34); // up and down further: tails and marks stick out of a tightened box
      const r = { x1: Math.max(0, Math.floor(p.x1 - pad)), y1: Math.max(0, Math.floor(p.y1 - reach)), x2: Math.min(W - 1, Math.ceil(p.x2 + pad)), y2: Math.min(H - 1, Math.ceil(p.y2 + reach)) };
      // As the reader saw the line, before tightening (lib/typeset.js): the bar along the top of Hindi is no edge.
      const whole = place(box.whole || box), top = Math.min(p.y1, whole.y1), foot = Math.max(p.y2, whole.y2);
      r.x1 = Math.max(0, Math.min(r.x1, Math.floor(whole.x1)));
      r.y1 = Math.max(0, Math.min(r.y1, Math.floor(top)));
      r.x2 = Math.min(W - 1, Math.max(r.x2, Math.ceil(whole.x2)));
      r.y2 = Math.min(H - 1, Math.max(r.y2, Math.ceil(foot)));
      const s = ring(box, Math.ceil(pad) + 2), ground = groundOf(s, r);
      const inkColour = colours(box).ink;
      const busy = s.busy > 16, all = busy && dist(inkColour, s.bg) < 2 * s.busy + 40;
      const limit = Math.max(9, 2.2 * s.busy);
      const rw = r.x2 - r.x1 + 1, rh = r.y2 - r.y1 + 1;
      const hit = new Uint8Array(rw * rh);
      // Of a tilted line's box only the slanting strip with the letters counts; its corners show what's around.
      const t = box.tilt, sin = t ? Math.sin(t.angle) : 0, cos = t ? Math.cos(t.angle) : 1, half = t ? (t.high * H) / 2 + 1 : 0;
      const off = (X, Y) => t && Math.abs((Y - (p.y1 + p.y2) / 2) * cos - (X - (p.x1 + p.x2) / 2) * sin) > half;
      for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        const X = r.x1 + x, Y = r.y1 + y, i = (Y * W + X) * 4, p = [px[i], px[i + 1], px[i + 2]];
        if (off(X, Y)) continue;
        if (all || (busy ? dist(p, inkColour) < 0.65 * dist(inkColour, ground(X, Y)) : dist(p, ground(X, Y)) > limit)) hit[y * rw + x] = 1;
      }
      // Above and below the box, a row that differs nearly all along isn't letters but the edge of what
      // comes next (a photo under the text): it stays.
      if (!all) for (let y = 0; y < rh; y++) {
        if (r.y1 + y >= top && r.y1 + y <= foot) continue;
        let n = 0;
        for (let x = 0; x < rw; x++) n += hit[y * rw + x];
        if (n > 0.85 * rw) for (let d = y; r.y1 + d < top ? d >= 0 : d < rh; d += r.y1 + y < top ? -1 : 1) hit.fill(0, d * rw, d * rw + rw);
      }
      // Grow by a few pixels: first across, then up and down.
      const grow = Math.max(2, Math.round(h * 0.1)), soft = grow + Math.max(2, Math.round(h * 0.08));
      const across = new Uint8Array(rw * rh);
      for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        if (!hit[y * rw + x]) continue;
        for (let d = Math.max(0, x - grow); d <= Math.min(rw - 1, x + grow); d++) across[y * rw + d] = 1;
      }
      const grain = Math.min(14, Math.round(s.busy * 0.7)); // a smooth patch on a grainy picture would stand out
      for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
        if (!across[y * rw + x]) continue;
        for (let d = Math.max(0, y - soft); d <= Math.min(rh - 1, y + soft); d++) {
          const i = (r.y1 + d) * W + r.x1 + x;
          if (Math.abs(d - y) <= grow) mask[i] = 1;
          else if (!mask[i]) mask[i] = 2; // the soft edge
          owner[i] = n;
          if (s.busy >= 10) busyAround[i] = grain;
        }
      }
      return { r, surface: s.busy < 10 }; // on a photo there is no one surface to keep to
    };

    // Is there a line drawn between two rows of text (ruled paper, a table)? Looked for across what they share.
    const ruled = (up, low) => {
      const a = place(up), b = place(low), x1 = Math.max(a.x1, b.x1), x2 = Math.min(a.x2, b.x2);
      if (x2 - x1 < 10) return false;
      const from = Math.round((a.y1 + a.y2) / 2), to = Math.round((b.y1 + b.y2) / 2), n = 40;
      for (let y = from; y <= to; y++) {
        let on = 0;
        for (let i = 0; i <= n; i++) {
          const x = x1 + ((x2 - x1) * i) / n, c = at(x, y), d = Math.max(4, Math.round((b.y2 - b.y1) * 0.12));
          if (dist(c, at(x, y - d)) > 18 && dist(c, at(x, y + d)) > 18) on++;
        }
        if (on >= 0.95 * n) return true;
      }
      return false;
    };

    return { W, H, colours, ruled, tighten, measure, inkHeight, body, strokeShare, flat, erase };
  }

  const median1 = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

  // The typical thickness of strokes, in pixels: twice their area by the length of their outline.
  // The outline comes from how much the picture changes from pixel to pixel, which blur doesn't alter,
  // so small print can be measured too. "cover" says for each pixel how much of it is letter (0 to 1).
  function strokes(cover, w, x0, y0, x1, y1) {
    const all = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (cover[y * w + x] > 0.25) all.push(cover[y * w + x]);
    if (all.length < 6) return null;
    all.sort((a, b) => b - a);
    const peak = all[Math.floor(all.length * 0.1)]; // thin letters are nowhere quite their own colour
    const at = (x, y) => (x < x0 || y < y0 || x > x1 || y > y1 ? 0 : Math.min(1, cover[y * w + x] / peak));
    let area = 0, edge = 0, soft = 0;
    for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) {
      const v = at(x, y);
      area += v;
      soft += v * (1 - v);
      edge += Math.hypot(at(x + 1, y) - v, at(x, y + 1) - v);
    }
    return edge ? { thick: (2 * area) / edge, peak, soft: soft / edge } : null; // soft: how blurred the edges are
  }

  // Letters of thick uprights and hairline crossbars (Chinese and Japanese book type) weigh on the eye
  // by the uprights. How thick those are, or 0 where all strokes are alike.
  function stems(cover, w, x0, y0, x1, y1) {
    const runs = (along, across, at) => {
      const out = [];
      for (let n = 0; n <= across; n++) for (let i = 0, len = 0; i <= along + 1; i++) {
        if (i <= along && at(i, n) > 0.5) len++;
        else if (len) { out.push(len); len = 0; }
      }
      return out.length ? out.sort((a, b) => a - b)[Math.floor(out.length * 0.4)] : 0;
    };
    const upright = runs(x1 - x0, y1 - y0, (i, n) => cover[(y0 + n) * w + x0 + i]), level = runs(y1 - y0, x1 - x0, (i, n) => cover[(y0 + i) * w + x0 + n]);
    return upright > 1.5 * level ? upright : 0;
  }

  // A soft (Gaussian) blur, across and then down.
  function blurred(src, w, h, radius) {
    const reach = Math.ceil(radius * 2.5), share = [];
    for (let i = -reach; i <= reach; i++) share.push(Math.exp(-(i * i) / (2 * radius * radius)));
    const all = share.reduce((a, b) => a + b);
    const pass = (from, step, along, across, stride) => {
      const to = new Float32Array(w * h);
      for (let n = 0; n < across; n++) for (let p = 0; p < along; p++) {
        let sum = 0;
        for (let i = -reach; i <= reach; i++) if (p + i >= 0 && p + i < along) sum += from[n * stride + (p + i) * step] * share[i + reach];
        to[n * stride + p * step] = sum / all;
      }
      return to;
    };
    return pass(pass(src, 1, w, h, w), w, h, w, 1);
  }

  // The same measures of a text set in a font we know, with letters "tall" pixels high as in the picture:
  // what the line in the picture is compared with. All but "thick" and "peak" as shares of the font size.
  const known = new Map();
  // It is drawn light on dark or dark on light, and as blurred, as the picture: both change how thick strokes look.
  function sample(text, weight, family, tall, light = false, blur = 0) {
    const key = [weight, family, Math.round(tall * 2), light, blur, text].join('|');
    if (known.has(key)) return known.get(key);
    const g = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    const font = (size) => `${weight} ${size}px ${family}`;
    g.font = font(200);
    const m = g.measureText(text);
    const up = m.actualBoundingBoxAscent / 200, down = m.actualBoundingBoxDescent / 200, left = m.actualBoundingBoxLeft / 200, right = m.actualBoundingBoxRight / 200;
    let out = null;
    if (up + down > 0.05 && left + right > 0.05) {
      out = { up, down, left, right, wide: m.width / 200 };
      const size = tall / (up + down), most = Math.max(500, 7 * tall), few = Math.min(text.length, Math.ceil((most * text.length) / Math.max(1, (left + right) * size)));
      const some = few < text.length ? text.slice(0, few) : text; // a long line: its first part will do
      const w = Math.ceil(Math.min(right * size, most) + left * size) + 8, h = Math.ceil(tall) + 8;
      g.canvas.width = w; g.canvas.height = h;
      g.font = font(size);
      const [ground, letters] = light ? [34, 238] : [238, 34];
      g.fillStyle = `rgb(${ground},${ground},${ground})`;
      g.fillRect(0, 0, w, h);
      g.fillStyle = `rgb(${letters},${letters},${letters})`;
      g.fillText(some, left * size + 4, up * size + 4);
      const d = g.getImageData(0, 0, w, h).data, cover = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) cover[i] = (d[i * 4] - ground) / (letters - ground);
      const t = strokes(blur ? blurred(cover, w, h, blur) : cover, w, 0, 0, w - 1, h - 1);
      if (t) Object.assign(out, t); else out = null;
    }
    if (known.size > 2000) known.clear();
    known.set(key, out);
    return out;
  }

  // Fills the holes in a picture from what surrounds them: every step halves the picture,
  // keeping only known pixels, until no hole is left; then, on the way back up, each hole takes
  // the smoothly enlarged colour of the step below. Flat colours and gradients come out exact,
  // and it stays fast on a whole screenshot.
  function pullPush(px, mask, W, H) {
    const level0 = { w: W, h: H, rgb: new Float32Array(W * H * 3), a: new Float32Array(W * H) };
    for (let i = 0; i < W * H; i++) {
      if (mask[i]) continue; // the soft edge too: it may still hold a trace of the letters
      level0.a[i] = 1;
      level0.rgb[i * 3] = px[i * 4];
      level0.rgb[i * 3 + 1] = px[i * 4 + 1];
      level0.rgb[i * 3 + 2] = px[i * 4 + 2];
    }
    const levels = [level0];
    while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
      const f = levels.at(-1), w = Math.ceil(f.w / 2), h = Math.ceil(f.h / 2);
      const c = { w, h, rgb: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const i = y * f.w + x, a = f.a[i];
        if (!a) continue;
        const o = (y >> 1) * w + (x >> 1);
        c.a[o] += a;
        for (let k = 0; k < 3; k++) c.rgb[o * 3 + k] += f.rgb[i * 3 + k] * a;
      }
      for (let i = 0; i < w * h; i++) {
        if (!c.a[i]) continue;
        for (let k = 0; k < 3; k++) c.rgb[i * 3 + k] /= c.a[i];
        c.a[i] = Math.min(1, c.a[i]);
      }
      levels.push(c);
    }
    for (let n = levels.length - 2; n >= 0; n--) {
      const f = levels[n], c = levels[n + 1];
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const i = y * f.w + x, a = f.a[i];
        if (a >= 1) continue;
        // Bilinear, so the steps of the small picture don't show.
        const fx = Math.max(0, Math.min(c.w - 1, (x + 0.5) / 2 - 0.5)), fy = Math.max(0, Math.min(c.h - 1, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(c.w - 1, x0 + 1), y1 = Math.min(c.h - 1, y0 + 1), u = fx - x0, v = fy - y0;
        for (let k = 0; k < 3; k++) {
          const up = (c.rgb[(y0 * c.w + x0) * 3 + k] * (1 - u) + c.rgb[(y0 * c.w + x1) * 3 + k] * u) * (1 - v)
            + (c.rgb[(y1 * c.w + x0) * 3 + k] * (1 - u) + c.rgb[(y1 * c.w + x1) * 3 + k] * u) * v;
          f.rgb[i * 3 + k] = f.rgb[i * 3 + k] * a + up * (1 - a);
        }
        f.a[i] = 1;
      }
    }
    return level0.rgb;
  }

  root.SnapPixels = { open, sample };
})(globalThis);

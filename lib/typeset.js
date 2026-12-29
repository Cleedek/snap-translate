// Snap Translate: sets a translation where the original text was, so the picture reads as if
// it had been made in the other language. Same colour, size, weight and alignment; a longer
// text first takes the empty space around it and only then gets a little smaller.
(function (root) {
  'use strict';
  if (root.SnapTypeset) return; // the page script can be added to a tab more than once

  const RTL = /^(ar|he|iw|fa|ur)(\b|-)/;
  const isRtl = (code) => RTL.test(String(code || ''));
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // Marks stacked above and below letters need more room between the lines.
  const leadingFloor = (code) => (/^(th|hi|mr|bn|gu|ta|te|kn|ml|am|ar|vi)/.test(code) ? 1.32 : /^(zh|ja|ko)/.test(code) ? 1.28 : 1.08);

  // The font size that gives letters this tall. "ox" stands about half a font size tall,
  // "Hd" about three quarters, and tails or marks add to that, so the text itself says which.
  function emOf(text, inkHeight) {
    const s = text.normalize('NFD');
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(s)) return inkHeight / 0.92;
    if (!/\p{Script=Latin}/u.test(s)) return inkHeight / 0.82;
    const tall = /[A-Zbdfhklt0-9]/.test(s) || /[ij]/.test(s);
    const capMark = /[A-Z][̀-̢̀-ͯ]/.test(s);
    const low = /[gjpqy]/.test(s) || /̣/.test(s);
    return inkHeight / ((capMark ? 0.94 : tall || /[̀-̢]/.test(s) ? 0.76 : 0.52) + (low ? 0.22 : 0));
  }
  // Two marks stacked on one letter (Vietnamese "ỗ", "ầ", "ắ") stand far above the rest, but only
  // in big text are they told apart from the letter: a line with them says little of the size.
  const stacked = (text) => /\p{L}[\u0300-\u0314]{2}/u.test(text.normalize('NFD').replace(/[\u031b\u0323]/g, ''));
  const latin = (text) => /\p{Script=Latin}/u.test(text) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
  // How far below the line tails reach, as a share of the font size.
  const tailOf = (text) => (/[gjpqy\u0323]/.test(text.normalize('NFD')) ? 0.22 : 0);

  // Stroke thickness, as a share of the font size, to a font weight.
  const weightOf = (share) => (share < 0.128 ? 400 : share < 0.136 ? 500 : share < 0.175 ? 700 : 800);

  const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'; // as .ui in overlay.js

  // What our own font needs to look like a line of the picture. The original words are set in our font
  // and measured the way the picture was, so the letters themselves (a wide "m", a tall "Ổ") cancel
  // out: what is left is size, weight and letter spacing. "k" turns pixels of the picture into CSS pixels.
  function match(text, m, k) {
    const tall = m.y2 - m.y1, plain = SnapPixels.sample(text, 600, FONT, tall, m.light);
    if (!plain) return null;
    // A small picture shown large is blurred. Our sample gets the blur that makes its edges as soft.
    let blur = 0;
    if (m.thick < 8 && m.soft > plain.soft + 0.03) { // on thick strokes a soft edge makes no difference
      let lo = 0, hi = 12; // quarters of a pixel
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1, s = SnapPixels.sample(text, 600, FONT, tall, m.light, mid / 4);
        if (s && s.soft <= m.soft) lo = mid; else hi = mid;
      }
      blur = lo / 4;
    }
    const at = (w) => SnapPixels.sample(text, w, FONT, tall, m.light, blur);
    const steps = [400, 600, 800].map((w) => ({ w, s: at(w) }));
    if (steps.some((x) => !x.s)) return null;
    const [a, b, c] = steps, [ta, tb, tc] = steps.map((x) => x.s.thick);
    const thick = !latin(text) && m.stem > m.thick ? (m.thick + m.stem) / 2 : m.thick;
    let weight = thick <= tb ? a.w + (200 * (thick - ta)) / Math.max(0.01, tb - ta)
      // Some fonts (Japanese on a Mac) stop at 600: thicker than that, by how much thicker.
      : tc < tb * 1.04 ? 600 + 600 * (thick / tb - 1) : b.w + (200 * (thick - tb)) / (tc - tb);
    // Blurred by more than half a stroke, thin and bold look the same. Small print is never set thin.
    if (blur > 0.5 * ta) weight = 500;
    weight = clamp(Math.round(weight / 100) * 100, tall * k < 24 ? 400 : 300, 900);
    const s = at(weight) || b.s, em = tall / (s.up + s.down), n = [...text].length;
    return {
      weight, em: em * k, base: (m.y2 - s.down * em) * k,
      // Where the text was set from: letters stand a little inside their place ("H" more than "T").
      from: (m.x1 + s.left * em) * k, to: (m.x2 + (/[。、，．]$/.test(text) ? 0 : s.wide - s.right) * em) * k, // the empty half of a "。" isn't text
      gap: n > 3 ? (m.x2 - m.x1 - (s.left + s.right) * em) / em / (n - 1) : 0,
      // Small thin letters are nowhere quite their own colour. Ours at this size say how far off they are.
      ink: m.ink.map((v, i) => clamp(m.bg[i] + (v - m.bg[i]) / Math.max(0.8, Math.min(1, s.peak)), 0, 255)),
    };
  }

  // A font a little wider or narrower than ours isn't letter spacing: only what was clearly meant counts.
  const spaced = (gap, caps, big) => (gap > (caps ? 0.04 : 0.2) ? Math.min(gap, 0.3) : gap < -0.012 && big ? Math.max(gap, -0.025) : 0);

  function set({ blocks, px, frame, size, target, source, fontAt, makeLabel }) {
    const k = size.h / px.H; // CSS pixels per screenshot pixel
    const toBox = (r) => [(r.y / size.h) * 1000, (r.x / size.w) * 1000, ((r.y + r.h) / size.h) * 1000, ((r.x + r.w) / size.w) * 1000];
    const rectOf = ([y1, x1, y2, x2]) => ({ x: (x1 / 1000) * size.w, y: (y1 / 1000) * size.h, w: ((x2 - x1) / 1000) * size.w, h: ((y2 - y1) / 1000) * size.h });
    // Measurements below rest on these boxes, so first cut them down to the letters.
    for (const b of blocks) {
      if (!b.box) continue;
      if (b.lines) {
        // Tightly set lines ("Sushi tươi" over "mỗi ngày"): their boxes overlap. Each gets its half.
        b.lines.forEach((l, i) => {
          const up = b.lines[i - 1];
          if (!up || l.set !== undefined || l.tilt || up.tilt || l.box[0] >= up.box[2] || l.box[0] <= up.box[0]) return;
          const cut = (l.box[0] + up.box[2]) / 2;
          up.box[2] = cut; up.box.foot = cut;
          l.box[0] = cut; l.box.top = cut;
        });
        for (const l of b.lines) {
          if (l.tilt) { l.box.tilt = l.tilt; continue; } // for px.erase
          if (l.set !== undefined) continue; // measured already (List and back)
          const { top, foot } = l.box;
          // In these a single sign above or below ("है") stands out of the line and is wiped too: the reader's
          // box says how far, less its margin, which can reach over the edge of a button.
          const margin = 0.08 * (l.box[2] - l.box[0]);
          const whole = /[\p{Script=Thai}\p{Script=Devanagari}\p{Script=Tamil}\p{Script=Telugu}]/u.test(l.text) && [l.box[0] + margin, l.box[1], l.box[2] - margin, l.box[3]];
          l.box = Object.assign(px.tighten(l.box), { top, foot });
          let m = px.measure(l.box, l.text);
          l.set = m && match(l.text, m, k);
          // Half over a hill, half over the sky, only a part of the letters may have been measured: then not at all.
          if (l.set && px.colours(l.box).busy > 10 && l.set.em < 0.6 * emOf(l.text, ((l.box[2] - l.box[0]) / 1000) * px.H * k)) m = l.set = null;
          if (m) l.box = [l.box[0], (m.x1 / px.W) * 1000, l.box[2], (m.x2 / px.W) * 1000];
          if (whole) l.box.whole = whole;
        }
        b.box = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...b.lines.map((l) => l.box[i])));
      } else b.box = px.tighten(b.box);
    }
    const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const parts = (b) => (b.lines ? b.lines.map((l) => l.box) : [b.box]);
    const mirror = isRtl(target) !== isRtl(source);

    // Everything that holds text, moved aside for nobody: also what the translation leaves as it was.
    const obstacles = blocks.filter((b) => b.box).flatMap((b) => parts(b).map((box) => ({ owner: b, ...rectOf(box) })));

    // How far plain background reaches beside a box. Only the middle of the line counts, and it
    // starts a little away from the box: letters often stick out of it by a pixel or two.
    const scanFree = (r, c, dir, owner, em) => {
      let far = 0, colour = dir < 0 ? c.sides.l : c.sides.r;
      const off = em * 0.2, band = { y: r.y + r.h / 4, h: r.h / 2, w: 4 };
      for (let step = 4; step <= size.w; step += 4) {
        const s = { ...band, x: dir < 0 ? r.x - off - step : r.x + r.w + off + step - 4 };
        if (s.x < 0 || s.x + s.w > size.w || obstacles.some((o) => o.owner !== owner && shared(o, s))) break;
        colour = px.flat(toBox(s), colour, far ? 7 : 20); // the first step starts from the ring's rougher colour
        if (!colour) break;
        far = step;
      }
      return far;
    };
    // Lines say which way they are aligned by their edges. A single line lines up with its
    // neighbours, or, with free space reaching equally far on both sides, sits in the middle
    // of something (a button, a card, the picture).
    const sideOf = (b, r, c, em) => {
      const rows = b.lines ? b.lines.map((l) => rectOf(l.box)) : null;
      if (rows && rows.length > 1) {
        const spread = (f) => Math.max(...rows.map(f)) - Math.min(...rows.map(f));
        const l = spread((o) => o.x), rt = spread((o) => o.x + o.w), mid = spread((o) => o.x + o.w / 2);
        const exact = em * 0.12; // measured edges: a column's are this close
        if (l <= exact || (l <= rt && l <= mid)) return 'left';
        if (rt <= exact) return 'right';
        return mid <= rt ? 'center' : 'right';
      }
      const others = obstacles.filter((o) => o.owner !== b), near = Math.max(1.5, em * 0.12);
      const like = (o) => Math.abs(o.h - r.h) < 0.35 * r.h;
      const atLeft = others.filter((o) => Math.abs(o.x - r.x) < near).length;
      // Right edges line up by chance easily: only text of the same height counts.
      const atRight = others.filter((o) => Math.abs(o.x + o.w - r.x - r.w) < near && like(o)).length;
      const atMiddle = others.filter((o) => Math.abs(o.x + o.w / 2 - r.x - r.w / 2) < near && Math.abs(o.w - r.w) > em * 0.5).length;
      // Same width as its neighbours, like a column of prices: the nearer edge of the picture says.
      // One neighbour may line up by chance; a column is at least two.
      if (atRight >= 2 && atRight >= atMiddle && (atRight > atLeft || (atRight === atLeft && r.x + r.w / 2 > size.w * 0.6))) return 'right';
      if (atLeft && atLeft >= atMiddle) return 'left';
      const before = scanFree(r, c, -1, b, em), after = scanFree(r, c, 1, b, em);
      const even = Math.abs(before - after) <= Math.max(8, 0.22 * Math.max(before, after));
      if (atMiddle && (even || atMiddle >= 2)) return 'center';
      if (Math.min(before, after) >= em * 0.15 && even) return 'center';
      // Hardly any room on either side: a speech bubble or a button filled to its edges.
      if (c.busy <= 10 && Math.max(before, after) < em * 0.9 && !atRight) return 'center';
      if (atRight === 1 && before > 2 * after) return 'right';
      return isRtl(source) ? 'right' : 'left';
    };

    const unitOf = (b) => {
      const r = rectOf(b.box), sets = (b.lines || []).map((l) => l.set).filter(Boolean), exact = b.lines && sets.length === b.lines.length;
      const tilt = b.lines && b.lines.every((l) => l.tilt) ? b.lines[0].tilt : null;
      // A tilted line: its box is taller than its letters, which stand around the box's middle.
      if (tilt && b.lines.length === 1) { const h = tilt.high * size.h; r.y += (r.h - h) / 2; r.h = h; }
      const first = parts(b)[0], c = px.colours(first);
      const count = b.lines ? b.lines.length : Math.max(1, b.text.split('\n').length);
      const rows = b.lines || (count === 1 ? [{ text: b.text, box: b.box }] : null);
      // Measured on the lines without stacked marks, if there are any: "mỗi ngày" made a headline a fifth too big.
      const plain = rows && rows.filter((l) => !stacked(l.text));
      let em = rows
        // On a photo the letters can't be told from what is behind them, so the box has to do.
        // The ink is measured around the box and can take in a frame or a pill's edge ("S-Student" set
        // twice too big in its pill), so it may reach a little past the box, no more.
        ? middle((plain.length ? plain : rows).map((l) => { if (l.tilt) return emOf(l.text, l.tilt.high * 0.8 * size.h); const boxH = ((l.box[2] - l.box[0]) / 1000) * px.H; return emOf(l.text, (c.busy > 10 ? boxH : Math.min(px.inkHeight(l.box), boxH * 1.1)) * k); }))
        : (r.h / count) * 0.78;
      // Lines stacked closely: the reader can give one line's box the marks of the next ("mỗi" under
      // "Sushi tươi"), and the box then says a fifth too big, too low. The band where most strokes
      // are (the height of an "x", or of capitals) says better, where it is tall enough to measure
      // (small, it runs into the tall letters).
      const bands = b.lines && !exact && !tilt && c.busy <= 10 ? b.lines.map((l) => {
        const band = px.body(l.box);
        if (!band || (band.bottom - band.top) * k < 12 || !latin(l.text)) return null;
        // "65.000đ" is figures, as tall as capitals, for all its one small letter.
        const many = (re) => (l.text.match(re) || []).length, lower = many(/\p{Ll}/gu) > many(/[\p{Lu}\d]/gu);
        return { em: ((band.bottom - band.top) * k) / (lower ? 0.55 : 0.72), base: band.bottom * k };
      }) : [];
      const banded = bands.filter(Boolean);
      if (exact) {
        const use = b.lines.filter((l) => !stacked(l.text));
        em = middle((use.length ? use : b.lines).map((l) => l.set.em));
        const from = Math.min(...sets.map((x) => x.from)), to = Math.max(...sets.map((x) => x.to));
        r.x = from; r.w = to - from;
      }
      if (banded.length && em > 1.2 * middle(banded.map((x) => x.em))) em = middle(banded.map((x) => x.em));
      // Where each line stands: the foot of its band, or the bottom of its letters less any tails.
      // Measured from the tops, a line with marks above ("mỗi") seemed closer to the one before than it was.
      const bases = b.lines ? b.lines.map((l, i) => { const o = rectOf(l.box); return exact && !bands[i] ? l.set.base : bands[i] ? bands[i].base : o.y + o.h - tailOf(l.text) * em; }) : [];
      const pitch = bases.length > 1 ? middle(bases.slice(1).map((t, i) => t - bases[i])) : count > 1 ? r.h / count : em * 1.2;
      // Letters are never bigger than the distance between their lines: a neighbour's marks or a
      // photo's edge in the box can make them seem so.
      if (bases.length > 1 && pitch > 0) em = Math.min(em, pitch / 1.08);
      let side = sideOf(b, r, c, em);
      // Only what spans the picture flips (Arabic from the right): a narrow piece flipped would run into its neighbour in the next column.
      const turned = mirror && side !== 'center' && r.w > size.w * 0.55;
      if (turned) side = side === 'left' ? 'right' : 'left';
      const letters = b.text.replace(/[^\p{L}]/gu, '');
      const caps = letters.length > 1 && letters === letters.toLocaleUpperCase() && letters !== letters.toLocaleLowerCase();
      // Models put line breaks wherever: kept only when they make a list of short lines.
      const rowsOut = b.translation.split('\n').map((s) => s.trim()).filter(Boolean);
      const list = rowsOut.length >= 3 && rowsOut.every((s) => s.length < 25);
      const text = list ? rowsOut.join('\n') : rowsOut.join(' ');
      const font = fontAt ? fontAt(first) : null;
      if (exact) { c.ink = [0, 1, 2].map((i) => middle(sets.map((x) => x.ink[i]))); c.text = `rgb(${c.ink.map(Math.round).join(',')})`; }
      return {
        b, r, em, side, turned, count, angle: tilt ? tilt.angle : 0, colour: c, pitch, base: bases[0],
        weight: Number((font && font.weight) || (exact ? middle(sets.map((x) => x.weight)) : weightOf(px.strokeShare(first, (em / k))))),
        // Letters set apart on purpose stay apart, but only in writing whose letters stand on their own.
        gap: exact && !font && latin(b.text) && /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\P{L}]+$/u.test(b.translation) ? spaced(middle(sets.map((x) => x.gap)), caps, em >= 26) : 0,
        signs: !latin(b.text),
        family: font && font.family,
        text: caps ? text.toLocaleUpperCase(target) : text,
        spots: parts(b),
      };
    };

    // How far a text may spread beyond its own box: up to whatever is not plain background,
    // other text, or the edge of the picture.
    const spread = (u, a, dir, limit, placed) => {
      const step = Math.max(2, u.em / 4);
      // Keeps the distance from the picture's edge the original had, up to a line's height.
      const edge = (gap) => Math.min(gap, u.em);
      const gaps = { left: edge(u.r.x), right: edge(size.w - u.r.x - u.r.w), up: edge(u.r.y), down: edge(size.h - u.r.y - u.r.h) };
      // Starts a little away from the box: letters often stick out of it by a pixel or two.
      const off = u.em * 0.2;
      let grown = 0, colour = u.colour.sides[dir[0]];
      while (grown + step <= limit) {
        const s = dir === 'right' ? { x: a.x + a.w + off + grown, y: a.y, w: step, h: a.h }
          : dir === 'left' ? { x: a.x - off - grown - step, y: a.y, w: step, h: a.h }
            : dir === 'down' ? { x: a.x, y: a.y + a.h + off + grown, w: a.w, h: step }
              : { x: a.x, y: a.y - off - grown - step, w: a.w, h: step };
        // Sideways only the middle of the line counts: lines above and below often reach a little into it.
        const band = dir === 'left' || dir === 'right' ? { ...s, y: s.y + s.h / 4, h: s.h / 2 } : s;
        if (s.x < gaps.left || s.y < gaps.up || s.x + s.w > size.w - gaps.right || s.y + s.h > size.h - gaps.down) break;
        if (obstacles.some((o) => o.owner !== u.b && shared(o, band)) || placed.some((p) => shared(p, band))) break;
        // On a photo there is no plain background to look for: text may lie on any of it.
        if (u.colour.busy <= 10) {
          colour = px.flat(toBox(band), colour, grown ? 7 : 20);
          if (!colour) break;
        }
        grown += step;
      }
      return grown;
    };
    const wider = (u, a, placed) => {
      // A paragraph keeps its column: widened a lot, it would run into the margin.
      const limit = u.count > 2 ? a.w * 0.08 : size.w;
      if (u.side === 'left') return { ...a, w: a.w + spread(u, a, 'right', limit, placed) };
      if (u.side === 'right') { const g = spread(u, a, 'left', limit, placed); return { ...a, x: a.x - g, w: a.w + g }; }
      const g = Math.min(spread(u, a, 'left', limit / 2, placed), spread(u, a, 'right', limit / 2, placed));
      return { ...a, x: a.x - g, w: a.w + 2 * g };
    };
    // On a photo nothing says where plain background ends: a text let loose down it wrapped into a
    // tall narrow column over the picture. There it takes at most about a line more each way.
    const reach = (u) => (u.colour.busy > 10 ? u.em * 1.4 : size.h);
    const lower = (u, a, placed) => ({ ...a, h: a.h + spread(u, a, 'down', reach(u), placed) });
    const higher = (u, a, placed) => { const g = spread(u, a, 'up', reach(u), placed); return { ...a, y: a.y - g, h: a.h + g }; };

    // Does the text fit this area at this size? Measured, so the browser's own line breaking
    // (Thai, Chinese, Arabic) decides, not a guess.
    const fits = (n, a, size2, u) => {
      n.style.width = a.w + 'px';
      n.style.fontSize = size2 + 'px';
      return n.scrollWidth <= a.w + 1 && n.offsetHeight <= a.h + size2 * 0.5;
    };

    // Lines of about one height in one colour are the same kind of text. Measured one by one
    // they come out a little different (marks and tails stretch some), so they share one size.
    const units = blocks.filter((b) => !b.skip && b.box).map(unitOf);
    const inkApart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const kinds = [];
    for (const u of units) {
      const kind = kinds.find((m) => Math.abs(m[0].em - u.em) <= 0.16 * Math.max(m[0].em, u.em) && Math.abs(m[0].weight - u.weight) <= 100 && inkApart(m[0].colour.ink, u.colour.ink) < 40);
      if (kind) kind.push(u);
      else kinds.push([u]);
    }
    for (const kind of kinds) {
      const em = middle(kind.map((u) => u.em)), weight = middle(kind.map((u) => Number(u.weight)));
      for (const u of kind) {
        u.kind = kind;
        u.em = em;
        u.weight = weight;
        u.colour.text = kind[0].colour.text;
        u.lead = clamp(u.pitch / em, leadingFloor(target), 1.7);
      }
    }

    const placed = [], tooLong = [], done = [];
    for (const u of units) {
      const b = u.b;
      // Weaker models give two texts one place: the second can't go there too.
      if (done.some((d) => shared(d.r, u.r) > 0.5 * Math.min(d.r.w * d.r.h, u.r.w * u.r.h))) {
        tooLong.push({ text: b.text, translation: b.translation, box: b.lines ? b.lines[0].box : b.box, spots: u.spots });
        continue;
      }
      const n = makeLabel(u);
      n.dir = isRtl(target) ? 'rtl' : 'ltr';
      n.lang = target;
      Object.assign(n.style, {
        color: u.colour.text, fontWeight: u.weight, letterSpacing: u.gap ? u.gap.toFixed(3) + 'em' : '', lineHeight: u.lead, textAlign: u.side,
        textWrap: u.side === 'center' ? 'balance' : 'pretty', visibility: 'hidden',
      });
      // A price stays in one piece, whatever its currency is called, and so does a lone Japanese loanword.
      if (/^\d\S*( \p{L}{1,3}|\s?\p{Sc})?$/u.test(b.text) || /^[\p{Script=Katakana}ー]{1,14}$/u.test(u.text)) n.style.whiteSpace = 'nowrap';
      if (/^ja/.test(target)) n.style.wordBreak = 'auto-phrase'; // Japanese breaks between phrases, not inside a word
      if (u.family) n.style.fontFamily = u.family;
      // On a photo the letters get a soft edge of the colour behind them, so they stay readable.
      if (u.colour.busy > 10) n.style.textShadow = `0 0 ${Math.max(2, u.em * 0.12).toFixed(1)}px ${u.colour.bg}, 0 0 ${Math.max(1, u.em * 0.05).toFixed(1)}px ${u.colour.bg}`;
      frame.append(n);

      // Own box at the original size, then with the space around it, and only then smaller.
      // Text flipped to the other side of its box (Arabic) may be up against the edge: it may then spread the other way too.
      const flipped = !u.turned ? null : u.side === 'left' ? { ...u, side: 'right' } : { ...u, side: 'left' };
      const own = u.r, wide = flipped ? wider(flipped, wider(u, own, placed), placed) : wider(u, own, placed);
      const deep = lower(u, wide, placed), tall = higher(u, deep, placed);
      // Smaller in place reads better than the original kept with a bubble beside it, so any text
      // may go down to half its size, as long as it can still be read. Only then a bubble.
      const floor = Math.min(u.em, Math.max(9, u.em * 0.5));
      let area = null, final = u.em, lead = u.lead;
      for (const a of [own, wide, deep, tall]) if (fits(n, a, u.em, u)) { area = a; break; }
      // Letters closer first, then lines, smaller letters last.
      if (!area && u.gap > 0) {
        for (const a of [wide, tall]) for (const g of [u.gap / 2, 0]) {
          if (area) break;
          n.style.letterSpacing = g + 'em';
          if (fits(n, a, u.em, u)) area = a;
        }
      }
      if (!area && u.lead > 1.2) {
        lead = Math.max(leadingFloor(target), 1.2);
        n.style.lineHeight = lead;
        if (fits(n, tall, u.em, u)) area = tall;
      }
      for (let s = u.em * 0.96; !area && s >= floor; s -= u.em * 0.04) {
        if (fits(n, tall, s, u)) { area = tall; final = s; }
      }
      if (!area) {
        n.remove();
        tooLong.push({ text: b.text, translation: b.translation, box: b.lines ? b.lines[0].box : b.box, spots: u.spots });
        continue;
      }
      const unit = { ...u, n, area, final, lead };
      position(unit);
      done.push(unit);
      // What the text really covers, which can be much less than the space it was allowed.
      const range = document.createRange();
      range.selectNodeContents(n);
      const ink = range.getBoundingClientRect(), box = frame.getBoundingClientRect();
      placed.push({ x: ink.left - box.left, y: ink.top - box.top, w: ink.width, h: ink.height });
    }

    // Text of one kind keeps one size: three cards in a row must not end up with three title sizes.
    for (const u of done) {
      const kin = done.filter((o) => o.kind === u.kind);
      const least = Math.min(...kin.map((o) => o.final / o.em));
      // One long outlier doesn't shrink the others past a slight step: legible first.
      const even = u.em * Math.max(least, 0.88);
      if (even < u.final) { u.final = even; position(u); }
    }
    for (const u of done) {
      // Set much smaller than the original, strokes get thinner too: a step bolder makes up for it.
      if (u.final < 0.88 * u.em && u.weight < 700) {
        const high = u.n.offsetHeight;
        u.n.style.fontWeight = u.weight + 100;
        if (u.n.offsetHeight !== high || u.n.scrollWidth > u.area.w + 1) u.n.style.fontWeight = u.weight; // no longer fits its lines
      }
      if (u.angle) u.n.style.transform = `rotate(${u.angle}rad)`; // as askew as the original
      u.n.style.visibility = '';
    }
    // Everything shown as it was, or left in place with a bubble, stays in the picture.
    const stays = blocks.filter((b) => b.box && !done.some((u) => u.b === b)).flatMap(parts);
    return { erase: done.flatMap((u) => u.spots), keep: stays, tooLong };
  }

  // Short text stays centred on the line it replaces; longer text starts where the original did,
  // its first line standing where the original's first line stood.
  function position(u) {
    const { n, area, r, final, lead } = u;
    n.style.width = area.w + 'px';
    n.style.left = area.x + 'px';
    n.style.fontSize = final + 'px';
    const h = n.offsetHeight;
    // The line the first row stands on, seen from the label's top.
    const foot = () => {
      const mark = document.createElement('span'); // an empty inline box sits on that line
      mark.style.cssText = 'display:inline-block;width:0;height:0';
      n.prepend(mark);
      const y = mark.offsetTop;
      mark.remove();
      return y;
    };
    // The middle of the capitals stays where it was, whatever the size. Signs (Chinese, Japanese) fill their height.
    const middleOf = u.signs ? r.y + r.h / 2 / u.count : u.base - 0.36 * u.em;
    const centred = u.count === 1 || (u.side === 'center' && h < r.h);
    let top = r.y - ((lead - 1) * final) / 2;
    if (u.count === 1 && !u.angle && u.base != null && h < final * lead * 1.5) top = middleOf + 0.36 * final - foot();
    else if (centred) top = r.y + r.h / 2 - h / 2;
    else if (u.base != null) top = (u.signs ? middleOf + 0.36 * final : u.base) - foot();
    const lowest = area.y + area.h - h + final * 0.5;
    n.style.top = Math.min(top, Math.max(lowest, area.y)) + 'px';
  }

  root.SnapTypeset = { set, isRtl };
})(globalThis);

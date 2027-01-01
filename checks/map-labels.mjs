// Check of MAP LABELS in index.html: where the names on the app's maps go.
//
// WHY it exists (independent design audit, cgramlich/milspo-living-audit#165, 2027-01-01): on the Map screen a place's
// name covered the base's name, and names at the edge were cut. The rule: a name on the map never covers another name,
// a map control or another place's dot, and the map's edge never cuts it; the base's name is always there while its dot
// is. This check runs placeMapLabels (plain arithmetic, no browser) on made-up maps from a 280px phone map to 500px:
// fixed cases first, then 3,000 made-up maps from a fixed seed, so a failure repeats.
//
// Run from the repository folder:  node checks/map-labels.mjs
// Exit code 0 = every case passed. It reads index.html and changes nothing. No network. ASCII output.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const from = html.indexOf('    const MAP_LABEL_SIDES');
const to = html.indexOf('    // entries: {marker, radius, always, hasLabel}', from);
if (from === -1 || to === -1) throw new Error('index.html: cannot find MAP LABELS');
const { placeMapLabels, mapLabelBox, boxesTouch } = new Function(
  `${html.slice(from, to)}\nreturn { placeMapLabels, mapLabelBox, boxesTouch };`)();

const failures = [];
let cases = 0;
function expect(name, ok) { cases += 1; if (!ok) failures.push(name); }

// Leaflet's zoom buttons (top left) and the map credit (bottom right), as measured on the app's map.
const controls = (w, h) => [{ left: 8, top: 8, right: 60, bottom: 104 }, { left: w - 186, top: h - 18, right: w, bottom: h }];
const base = (x, y, width = 146) => ({ x, y, radius: 9, width, height: 20, always: true, hasLabel: true });
const place = (x, y, width = 100) => ({ x, y, radius: 5, width, height: 18, always: false, hasLabel: true });
function faults(items, frame, blocked, spots) {
  const boxes = items.map((item, i) => spots[i] && mapLabelBox(item, spots[i].side, spots[i].shift));
  const found = [];
  boxes.forEach((box, i) => {
    if (!box) return;
    if (box.left < 0 || box.top < 0 || box.right > frame.width || box.bottom > frame.height) found.push(`name ${i} is cut`);
    if (blocked.some((b) => boxesTouch(box, b))) found.push(`name ${i} is on a control`);
    boxes.forEach((other, k) => { if (k > i && other && boxesTouch(box, other)) found.push(`names ${i} and ${k} overlap`); });
    if (!items[i].always && items.some((d, k) => k !== i && boxesTouch(box, { left: d.x - d.radius, right: d.x + d.radius, top: d.y - d.radius, bottom: d.y + d.radius }))) found.push(`name ${i} covers a dot`);
  });
  return found;
}

const phone = { width: 280, height: 490 };
const wide = { width: 500, height: 540 };
let spots = placeMapLabels([base(250, 270)], wide, controls(500, 540));
expect('a base alone keeps its name on top, as before', spots[0].side === 'top' && spots[0].shift === 0);
spots = placeMapLabels([base(250, 270), place(480, 300)], wide, controls(500, 540));
expect('a place at the right edge gets its name on the left', spots[1].side === 'left');
spots = placeMapLabels([base(30, 120)], phone, controls(280, 490));
expect('a base under the zoom buttons still shows its name', spots[0] && faults([base(30, 120)], phone, controls(280, 490), spots).length === 0);
spots = placeMapLabels([base(250, 270), place(600, 20)], wide, controls(500, 540));
expect('a place off the map shows no name', spots[1] === null);
spots = placeMapLabels([base(-20, 270)], wide, controls(500, 540));
expect('a base dragged off the map shows no name', spots[0] === null);
const crowd = [base(140, 245), ...Array.from({ length: 8 }, (_, i) => place(132 + i * 3, 240 + i * 2))];
spots = placeMapLabels(crowd, phone, controls(280, 490));
expect('in a crowd the base keeps its name and nothing overlaps', spots[0] && faults(crowd, phone, controls(280, 490), spots).length === 0);

let seed = 165;
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
for (let run = 0; run < 3000; run += 1) {
  const frame = { width: 280 + Math.floor(random() * 221), height: 400 + Math.floor(random() * 150) };
  const items = [base(frame.width * (0.3 + random() * 0.4), frame.height * (0.3 + random() * 0.4), 60 + random() * 140),
    ...Array.from({ length: Math.floor(random() * 20) }, (_, i) => ({ ...place(random() * frame.width * 1.2, random() * frame.height * 1.2, 30 + random() * 120), hasLabel: i < 8 }))];
  const blocked = controls(frame.width, frame.height);
  const placed = placeMapLabels(items, frame, blocked);
  const found = faults(items, frame, blocked, placed);
  if (!placed[0]) found.push('the base lost its name');
  expect(`made-up map ${run}: ${found.join(', ')}`, found.length === 0);
}

failures.slice(0, 10).forEach((f) => console.error(`[MAP-LABELS] FAILED ${f}`));
console.log(`[MAP-LABELS] ${cases - failures.length} passed, ${failures.length} failed.${failures.length ? '' : ' all passed'}`);
process.exit(failures.length ? 1 : 0);

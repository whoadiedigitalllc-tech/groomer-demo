// Demo data shared by the website and the admin pages. Everything here is made up.
// shortcut: saved in this browser only, replace with a server and database for a real client
const SIZES = [["Small", "under 25 lb"], ["Medium", "25 to 60 lb"], ["Large", "over 60 lb"]];
const GROOMERS = ["Tasha", "Marcus"];
const KEY = "groomer-demo";

const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const shift = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const fmtTime = h => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;
const fmtDay = (s, o = { weekday: "short", month: "short", day: "numeric" }) => toDate(s).toLocaleDateString("en-US", o);
const digits = p => String(p).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
const phoneOk = p => digits(p).length === 10;
const fmtPhone = p => { const d = digits(p); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p; };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Start times. Closed Sunday and Monday, lunch at noon, short day Saturday.
function hoursFor(date) {
  const day = toDate(date).getDay();
  return day < 2 ? [] : day === 6 ? [8, 9, 10, 11] : [8, 9, 10, 11, 13, 14, 15, 16];
}
const isBlocked = (db, date, h) => db.blocks.some(b => b.date === date && (b.h === null || b.h === h));
const live = b => b.status !== "cancelled" && b.status !== "noshow";
function freeGroomer(db, date, h) {
  if (!hoursFor(date).includes(h) || isBlocked(db, date, h)) return null;
  return GROOMERS.find(g => !db.bookings.some(b => b.date === date && b.h === h && b.groomer === g && live(b))) || null;
}
function nextOpenDays(db, today, count) {
  const out = [];
  for (let i = 1; out.length < count && i < 90; i++) {
    const d = shift(today, i);
    if (hoursFor(d).some(h => freeGroomer(db, d, h))) out.push(d);
  }
  return out;
}
const nextId = list => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;
// Returns the new booking, or null if that time was just taken.
function addBooking(db, { name, phone, pet, size, serviceId, date, h, source }) {
  const groomer = freeGroomer(db, date, h);
  if (!groomer) return null;
  let client = db.clients.find(c => digits(c.phone) === digits(phone));
  if (!client) db.clients.push(client = { id: nextId(db.clients), name, phone: fmtPhone(phone), pets: [], notes: "" });
  if (!client.pets.some(p => p.name.toLowerCase() === pet.toLowerCase())) client.pets.push({ name: pet, breed: "", size });
  const b = { id: nextId(db.bookings), date, h, clientId: client.id, pet, size, serviceId, groomer, status: "booked", price: db.services.find(s => s.id === serviceId).prices[size], tip: 0, source };
  db.bookings.push(b);
  return b;
}
function totals(bookings) {
  const kept = bookings.filter(live);
  return { appts: kept.length, revenue: kept.reduce((t, b) => t + b.price, 0), tips: kept.reduce((t, b) => t + b.tip, 0), noshows: bookings.filter(b => b.status === "noshow").length };
}

function seed(today) {
  let r = 7; const rnd = n => (r = (r * 16807) % 2147483647) % n;
  const people = [["Carol Hebert", "Biscuit", "Golden Retriever", 2], ["James Whitfield", "Duke", "Labrador", 2], ["Renee Fontenot", "Roux", "Mini Poodle", 0], ["Angela Brooks", "Daisy", "Shih Tzu", 0], ["Kevin Tran", "Mochi", "Corgi", 1], ["Pat Guidry", "Gumbo", "Goldendoodle", 2], ["Lisa Monroe", "Pepper", "Schnauzer", 0], ["Derek Sims", "Tank", "Bulldog", 1], ["Marie Landry", "Coco", "Bichon Frise", 0], ["Sam Ellison", "Scout", "Border Collie", 1], ["Tonya Price", "Bella", "Yorkie", 0], ["Greg Naquin", "Boudreaux", "Bernedoodle", 2], ["Holly Carter", "Winnie", "Cocker Spaniel", 1], ["Luis Ortega", "Chula", "Chihuahua", 0], ["Dawn Mercer", "Ziggy", "Labradoodle", 2], ["Ruth Abrams", "Teddy", "Pomeranian", 0]];
  const notes = { 2: "Nervous around the dryer. Use the quiet one.", 5: "Mats behind the ears. Owner likes a teddy bear cut.", 7: "Clean the face folds.", 13: "Nips when nails are trimmed." };
  const db = {
    seeded: today, blocks: [], bookings: [],
    services: [
      { id: 1, name: "Bath and brush", desc: "Wash, blow-dry, ears and nails", prices: [35, 45, 60], online: true },
      { id: 2, name: "Full groom", desc: "Bath plus a haircut", prices: [55, 70, 95], online: true },
      { id: 3, name: "Nail trim", desc: "No bath needed", prices: [15, 15, 20], online: true },
    ],
    clients: people.map(([name, pet, breed, size], i) => ({ id: i + 1, name, phone: `(318) 555-01${pad(i + 10)}`, pets: [{ name: pet, breed, size }], notes: notes[i] || "" })),
  };
  for (let i = -100; i <= 24; i++) {
    const date = shift(today, i);
    for (const h of hoursFor(date)) for (const groomer of GROOMERS) {
      if (rnd(100) >= (i <= 0 ? 62 : Math.max(12, 58 - i * 2))) continue;
      const c = db.clients[rnd(db.clients.length)], pet = c.pets[0], s = db.services[[0, 0, 1, 1, 1, 2][rnd(6)]];
      if (db.bookings.some(b => b.date === date && b.clientId === c.id)) continue;
      const roll = rnd(100), status = i >= 0 ? "booked" : roll < 4 ? "noshow" : roll < 9 ? "cancelled" : "done";
      db.bookings.push({ id: db.bookings.length + 1, date, h, clientId: c.id, pet: pet.name, size: pet.size, serviceId: s.id, groomer, status, price: s.prices[pet.size], tip: status === "done" ? [0, 5, 10, 10, 15][rnd(5)] : 0, source: rnd(3) ? "Online" : "Phone" });
    }
  }
  const off = [3, 4, 5, 6, 7, 8, 9].map(n => shift(today, n)).find(d => toDate(d).getDay() === 5);
  db.blocks.push({ date: off, h: 16 });
  db.bookings = db.bookings.filter(b => !(b.date === off && b.h === 16));
  return db;
}

// Fresh sample data each day keeps the calendar full whenever the demo is shown.
function load() {
  const today = iso(new Date());
  try { const db = JSON.parse(localStorage.getItem(KEY)); if (db && db.seeded === today) return db; } catch {}
  const db = seed(today); save(db); return db;
}
function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }

if (typeof module !== "undefined") module.exports = { seed, shift, toDate, hoursFor, freeGroomer, nextOpenDays, addBooking, totals, phoneOk, digits, fmtTime, esc, GROOMERS, live };

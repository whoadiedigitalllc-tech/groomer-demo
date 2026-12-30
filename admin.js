const $ = s => document.querySelector(s), view = $("#view");
let db = load(), today = db.seeded, sel = today, month = today.slice(0, 7), week = today, period = "month", checking = 0, adding = false, toastTimer;
const svc = id => db.services.find(s => s.id === id), client = id => db.clients.find(c => c.id === id);
const money = n => "$" + n.toLocaleString("en-US");
const bySlot = (a, b) => a.date.localeCompare(b.date) || a.h - b.h || a.groomer.localeCompare(b.groomer);
const toast = m => { $("#toast").textContent = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("#toast").textContent = "", 3500); };
const opt = (v, t, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(t)}</option>`;
const weekStart = d => shift(d, -toDate(d).getDay());

const views = {
  calendar() {
    const first = month + "-01", lead = toDate(first).getDay(), count = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
    let cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<b>${d}</b>`).join("") + "<i></i>".repeat(lead);
    for (let i = 0; i < count; i++) {
      const d = shift(first, i), n = db.bookings.filter(b => b.date === d && live(b)).length, shut = !hoursFor(d).length, off = isBlocked(db, d, null);
      cells += `<button data-day="${d}" aria-pressed="${d === sel}" class="${shut || off ? "closed" : ""} ${d === today ? "today" : ""}" aria-label="${fmtDay(d, { weekday: "long", month: "long", day: "numeric" })}, ${shut ? "closed" : off ? "blocked" : n + " appointments"}">${i + 1}<small>${shut ? "" : off ? "Off" : n ? `${n}<span class="w"> dogs</span>` : ""}</small></button>`;
    }
    return `<div class="calday"><section class="panel"><div class="head"><h1>${fmtDay(first, { month: "long", year: "numeric" })}</h1><button class="sbtn" data-month="-1">Previous</button><button class="sbtn" data-month="1">Next</button><button class="sbtn" data-day="${today}">Today</button></div><br><div class="month">${cells}</div></section><section class="panel">${dayPanel()}</section></div>`;
  },
  week() {
    const days = [2, 3, 4, 5, 6].map(i => shift(weekStart(week), i)), hours = [8, 9, 10, 11, 13, 14, 15, 16];
    const cell = (d, h) => !hoursFor(d).includes(h) || isBlocked(db, d, h) ? `<td class="closed">${hoursFor(d).includes(h) ? "Blocked" : ""}</td>` :
      `<td>${db.bookings.filter(b => b.date === d && b.h === h && live(b)).sort(bySlot).map(b => `<div class="g${GROOMERS.indexOf(b.groomer)}"><b>${esc(b.pet)}</b><br>${esc(svc(b.serviceId).name)}</div>`).join("")}</td>`;
    return `<div class="head"><h1>${fmtDay(days[0], { month: "long", day: "numeric" })} to ${fmtDay(days[4], { month: "long", day: "numeric" })}</h1><button class="sbtn" data-week="-7">Previous</button><button class="sbtn" data-week="7">Next</button></div>
      <section class="panel scroll"><table class="week"><thead><tr><th>Time</th>${days.map(d => `<th scope="col">${fmtDay(d)}${d === today ? " (today)" : ""}</th>`).join("")}</tr></thead><tbody>${hours.map(h => `<tr><th scope="row">${fmtTime(h)}</th>${days.map(d => cell(d, h)).join("")}</tr>`).join("")}</tbody></table></section>
      <p class="key panel">${GROOMERS.map((g, i) => `<span class="g${i}">${g}</span>`).join("")}</p>`;
  },
  dashboard() {
    const from = { week: weekStart(today), month: today.slice(0, 8) + "01", all: "0" }[period], past = db.bookings.filter(b => b.date <= today), list = past.filter(b => b.date >= from), t = totals(list);
    const months = [...new Set(past.map(b => b.date.slice(0, 7)))].sort().map(m => [m, totals(past.filter(b => b.date.startsWith(m)))]), top = Math.max(...months.map(m => m[1].revenue));
    const kept = list.filter(live), web = kept.length ? Math.round(100 * kept.filter(b => b.source === "Online").length / kept.length) : 0;
    return `<div class="head"><h1>Dashboard</h1>${[["week", "This week"], ["month", "This month"], ["all", "All"]].map(([p, n]) => `<button class="sbtn" data-period="${p}" aria-pressed="${p === period}">${n}</button>`).join("")}</div>
      <div class="sums"><div>Revenue<b>${money(t.revenue)}</b></div><div>Tips<b>${money(t.tips)}</b></div><div>Appointments<b>${t.appts}</b></div><div>Booked online<b>${web}%</b></div><div>No-shows<b>${t.noshows}</b></div></div>
      <section class="panel scroll"><h2>By groomer</h2><table><thead><tr><th>Groomer</th><th class="num">Appointments</th><th class="num">Revenue</th><th class="num">Tips</th></tr></thead><tbody>${GROOMERS.map(g => { const x = totals(list.filter(b => b.groomer === g)); return `<tr><td>${g}</td><td class="num">${x.appts}</td><td class="num">${money(x.revenue)}</td><td class="num">${money(x.tips)}</td></tr>`; }).join("")}</tbody></table></section>
      <section class="panel scroll"><h2>Revenue by month</h2><table><tbody>${months.map(([m, x]) => `<tr><th scope="row">${fmtDay(m + "-01", { month: "long" })}</th><td style="width:65%"><div class="bar" style="width:${100 * x.revenue / top}%"></div></td><td class="num">${money(x.revenue)}</td></tr>`).join("")}</tbody></table><p class="muted">Through today. The first month shown is a partial month.</p></section>`;
  },
  clients(id) {
    const c = id && client(+id);
    if (c) {
      const visits = db.bookings.filter(b => b.clientId === c.id).sort(bySlot).reverse(), t = totals(visits.filter(b => b.date <= today));
      return `<p><a href="#clients">All clients</a></p><h1>${esc(c.name)}</h1><p>${esc(c.phone)}</p><p>${c.pets.map(p => `${esc(p.name)} (${esc([p.breed, SIZES[p.size][0].toLowerCase()].filter(Boolean).join(", "))})`).join("; ")}</p><p class="muted">${t.appts} visits, ${money(t.revenue)} spent</p>
        <section class="panel"><form data-notes="${c.id}"><label>Notes for the groomer<textarea name="notes" rows="3" maxlength="500">${esc(c.notes)}</textarea></label><br><button class="sbtn main">Save notes</button></form></section>
        <section class="panel scroll"><h2>Visits</h2><table><thead><tr><th>Date</th><th>Pet</th><th>Service</th><th>Groomer</th><th>Status</th><th class="num">Price</th></tr></thead><tbody>${visits.map(b => `<tr><td>${fmtDay(b.date, { month: "short", day: "numeric", year: "numeric" })}</td><td>${esc(b.pet)}</td><td>${esc(svc(b.serviceId).name)}</td><td>${b.groomer}</td><td>${STATUS[b.status]}</td><td class="num">${live(b) ? money(b.price) : ""}</td></tr>`).join("")}</tbody></table></section>`;
    }
    return `<h1>Clients</h1><section class="panel"><label>Search by name, pet, breed or phone<input id="q" type="search" autocomplete="off"></label><br><div class="scroll"><table><thead><tr><th>Name</th><th>Pets</th><th>Phone</th><th>Last visit</th></tr></thead><tbody id="found">${clientRows("")}</tbody></table></div></section>`;
  },
  prices() {
    return `<h1>Price book</h1><p>Changes show on the website as soon as you save. Bookings already made keep their price.</p>
      <form class="panel prices-ed" id="prices-form"><div class="scroll"><table><thead><tr><th>Service</th>${SIZES.map(s => `<th>${s[0]} ($)</th>`).join("")}<th>Book online</th></tr></thead><tbody>${db.services.map(s => `<tr><td><input class="nm" name="n${s.id}" value="${esc(s.name)}" required maxlength="40" aria-label="Service name"></td>${s.prices.map((p, i) => `<td><input type="number" name="p${s.id}-${i}" value="${p}" min="0" max="999" required aria-label="${esc(s.name)}, ${SIZES[i][0]} price"></td>`).join("")}<td><input type="checkbox" name="o${s.id}" ${s.online ? "checked" : ""} aria-label="Book ${esc(s.name)} online"></td></tr>`).join("")}</tbody></table></div><br><button class="btn">Save prices</button></form>`;
  },
};
const STATUS = { booked: "Booked", done: "Paid", cancelled: "Cancelled", noshow: "No-show" };
function clientRows(q) {
  q = q.trim().toLowerCase();
  const hit = db.clients.filter(c => [c.name, c.phone, ...c.pets.flatMap(p => [p.name, p.breed])].join(" ").toLowerCase().includes(q) || (/^[\d\s().-]{3,}$/.test(q) && digits(c.phone).includes(digits(q)))).sort((a, b) => a.name.localeCompare(b.name));
  return hit.map(c => {
    const last = db.bookings.filter(b => b.clientId === c.id && b.status === "done").map(b => b.date).sort().pop();
    return `<tr><td><a href="#clients/${c.id}">${esc(c.name)}</a></td><td>${c.pets.map(p => esc(p.name + (p.breed ? ` (${p.breed})` : ""))).join(", ")}</td><td>${esc(c.phone)}</td><td>${last ? fmtDay(last, { month: "short", day: "numeric" }) : "New"}</td></tr>`;
  }).join("") || `<tr><td colspan="4">No clients match. Try a shorter search.</td></tr>`;
}
function dayPanel() {
  const list = db.bookings.filter(b => b.date === sel).sort(bySlot), hours = hoursFor(sel), off = isBlocked(db, sel, null);
  const title = `<h1>${fmtDay(sel, { weekday: "long", month: "long", day: "numeric" })}</h1>`;
  if (!hours.length) return title + "<p>Closed.</p>";
  const free = hours.filter(h => freeGroomer(db, sel, h)), future = sel >= today;
  const buttons = future ? `<div class="head" style="margin-top:.8rem">${free.length ? `<button class="sbtn main" data-add>Add appointment</button>` : ""}<button class="sbtn" data-block>${off ? "Unblock this day" : "Block this day"}</button></div>` : "";
  const form = adding && free.length ? `<form id="add" class="panel"><div class="fields"><label>Owner<input name="name" required maxlength="60"></label><label>Phone<input name="phone" type="tel" required maxlength="20"></label><label>Dog<input name="pet" required maxlength="30"></label><label>Size<select name="size">${SIZES.map((s, i) => opt(i, s[0], i === 1)).join("")}</select></label><label>Service<select name="serviceId">${db.services.map(s => opt(s.id, s.name)).join("")}</select></label><label>Time<select name="h">${free.map(h => opt(h, fmtTime(h))).join("")}</select></label></div><br><button class="sbtn main">Save appointment</button> <button class="sbtn" type="button" data-add>Close</button></form>` : "";
  const rows = list.map(b => {
    const c = client(b.clientId);
    const acts = checking === b.id ? `<form class="row" data-pay="${b.id}"><label>Charged ($)<input name="price" type="number" min="0" max="999" value="${b.price}" required></label><label>Tip ($)<input name="tip" type="number" min="0" max="999" value="0" required></label><button class="sbtn main">Mark paid</button><button class="sbtn" type="button" data-check="0">Back</button></form>`
      : b.status === "booked" ? `<div class="row">${sel <= today ? `<button class="sbtn main" data-check="${b.id}">Check out</button><button class="sbtn" data-set="noshow" data-id="${b.id}">No-show</button>` : ""}<button class="sbtn" data-set="cancelled" data-id="${b.id}">Cancel</button></div>`
      : `<div class="row"><span class="muted">${STATUS[b.status]}${b.tip ? `, ${money(b.tip)} tip` : ""}</span> <button class="link" data-set="booked" data-id="${b.id}">Undo</button></div>`;
    return `<div class="appt ${live(b) ? "" : "off"}"><b>${fmtTime(b.h)}</b><div><p class="what"><b>${esc(b.pet)}</b>, ${esc(svc(b.serviceId).name.toLowerCase())}, ${money(b.price)}</p><p><a href="#clients/${c.id}">${esc(c.name)}</a>, ${esc(c.phone)}, with ${b.groomer} ${b.isNew ? '<span class="new">New online booking</span>' : ""}</p>${c.notes ? `<p class="note">${esc(c.notes)}</p>` : ""}${acts}</div></div>`;
  }).join("");
  return `${title}<p>${off ? "Blocked. Customers can't book this day online." : `${list.filter(live).length} appointments, ${free.length} open time${free.length === 1 ? "" : "s"}`}</p>${buttons}${form}<br>${rows || "<p>Nothing booked.</p>"}`;
}

function render(focus) {
  const [name, arg] = location.hash.slice(1).split("/"), tab = views[name] ? name : "calendar";
  view.innerHTML = views[tab](arg);
  document.querySelectorAll("#tabs a").forEach(a => a.hash === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (focus) view.focus({ preventScroll: true });
}
function route() {
  const [name, arg] = location.hash.slice(1).split("/");
  if (name === "calendar" && /^\d{4}-\d\d-\d\d$/.test(arg || "")) { sel = arg; month = arg.slice(0, 7); }
  checking = 0; adding = false; render(true); scrollTo(0, 0);
}
const commit = m => { save(db); render(); toast(m); };

document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset;
  if (t.id === "reset") { db = seed(today); sel = today; month = today.slice(0, 7); return commit("Demo reset"); }
  if (d.day) { sel = d.day; month = sel.slice(0, 7); checking = 0; adding = false; render(); view.querySelector(`.month [data-day="${sel}"]`).focus(); }
  else if (d.month) { const x = toDate(month + "-01"); x.setMonth(x.getMonth() + +d.month); month = iso(x).slice(0, 7); render(); }
  else if (d.week) { week = shift(week, +d.week); render(); }
  else if (d.period) { period = d.period; render(); }
  else if ("add" in d) { adding = !adding; render(); if (adding) $("#add").elements.name.focus(); }
  else if (d.check) { checking = +d.check; render(); }
  else if ("block" in d) {
    const off = isBlocked(db, sel, null);
    db.blocks = off ? db.blocks.filter(b => b.date !== sel) : [...db.blocks, { date: sel, h: null }];
    commit(off ? "Day opened for booking" : "Day blocked. Existing appointments stay.");
  } else if (d.set) {
    const b = db.bookings.find(x => x.id === +d.id);
    if (d.set === "booked" && !live(b) && db.bookings.some(x => x !== b && x.date === b.date && x.h === b.h && x.groomer === b.groomer && live(x))) return toast("That time has been booked by someone else.");
    b.status = d.set; if (d.set === "booked") b.tip = 0;
    commit(d.set === "booked" ? "Appointment restored" : `Marked as ${STATUS[d.set].toLowerCase()}`);
  }
});
document.addEventListener("input", e => { if (e.target.id === "q") $("#found").innerHTML = clientRows(e.target.value); });
document.addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f));
  if (f.id === "add") {
    if (!phoneOk(v.phone)) { f.elements.phone.focus(); return toast("Enter a 10-digit phone number."); }
    if (!v.name.trim() || !v.pet.trim()) return toast("Enter the owner and the dog.");
    if (!addBooking(db, { name: v.name.trim(), phone: v.phone, pet: v.pet.trim(), size: +v.size, serviceId: +v.serviceId, date: sel, h: +v.h, source: "Phone" })) return toast("That time was just taken.");
    adding = false; commit("Appointment added");
  } else if (f.dataset.pay) {
    Object.assign(db.bookings.find(b => b.id === +f.dataset.pay), { status: "done", price: +v.price, tip: +v.tip });
    checking = 0; commit("Paid");
  } else if (f.dataset.notes) { client(+f.dataset.notes).notes = v.notes.trim(); commit("Notes saved"); }
  else if (f.id === "prices-form") {
    for (const s of db.services) { s.name = v["n" + s.id].trim() || s.name; s.prices = s.prices.map((_, i) => +v[`p${s.id}-${i}`]); s.online = !!v["o" + s.id]; }
    commit("Prices saved. The website is updated.");
  }
});
addEventListener("hashchange", route);
addEventListener("storage", e => { if (e.key === KEY && !adding && !checking) { db = load(); render(); } }); // a booking made in another tab shows up here
route();

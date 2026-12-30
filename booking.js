const $ = id => document.getElementById(id), form = $("form");
let db = load(), days = nextOpenDays(db, db.seeded, 6);
const radio = (name, value, html, checked, disabled) =>
  `<label class="opt"><input type="radio" name="${name}" value="${value}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}><span>${html}</span></label>`;
const picked = name => Number(form.elements[name].value);
const online = () => db.services.filter(s => s.online);
const service = () => db.services.find(s => s.id === picked("svc"));

function drawServices(keep) {
  const list = online(), on = list.some(s => s.id === keep) ? keep : list[0].id;
  $("svcs").innerHTML = list.map(s => radio("svc", s.id, `${esc(s.name)}<b>$${s.prices[picked("size")]}</b>`, s.id === on)).join("");
}
function drawDays(keep = 0) {
  $("days").innerHTML = days.map((d, i) => radio("day", i, `${fmtDay(d, { weekday: "short" })}<small>${fmtDay(d, { month: "short", day: "numeric" })}</small>`, i === keep)).join("");
}
function drawTimes() {
  const d = days[picked("day")], hours = hoursFor(d), first = hours.find(h => freeGroomer(db, d, h));
  $("times").innerHTML = hours.map(h => radio("time", h, fmtTime(h), h === first, !freeGroomer(db, d, h))).join("");
}
const summarize = () => $("summary").textContent = `${service().name}, ${fmtDay(days[picked("day")])} at ${fmtTime(picked("time"))}, $${service().prices[picked("size")]}`;
function draw() {
  $("price-rows").innerHTML = db.services.map(s => `<tr><th scope="row">${esc(s.name)}<span>${esc(s.desc)}</span></th>${s.prices.map(p => `<td>$${p}</td>`).join("")}</tr>`).join("");
  if (!online().length) { form.innerHTML = "<p>Online booking is off right now. Please call (318) 555-0142.</p>"; return; }
  $("sizes").innerHTML = SIZES.map(([n, w], i) => radio("size", i, `${n}<small>${w.replace(" to ", "–").replace(" lb", "&nbsp;lb")}</small>`, i === 1)).join("");
  drawServices(2); drawDays(); drawTimes(); summarize();
}
draw();

form.addEventListener("change", e => {
  if (e.target.type !== "radio") return;
  if (e.target.name === "size") drawServices(picked("svc"));
  if (e.target.name === "day") drawTimes();
  summarize();
});

form.addEventListener("submit", e => {
  e.preventDefault();
  const v = n => form.elements[n].value.trim();
  const errors = { owner: v("owner") ? "" : "Enter your name", phone: phoneOk(v("phone")) ? "" : "Enter a 10-digit number, like 318 555 0123", dog: v("dog") ? "" : "Enter your dog's name" };
  for (const [n, m] of Object.entries(errors)) {
    $("e-" + n).textContent = m;
    form.elements[n].setAttribute("aria-invalid", !!m);
    form.elements[n].setAttribute("aria-describedby", "e-" + n);
  }
  const bad = Object.keys(errors).find(n => errors[n]);
  if (bad) return form.elements[bad].focus();

  db = load(); // the admin page may have changed since this page opened
  const date = days[picked("day")], h = picked("time"), svc = service().name.toLowerCase();
  const b = addBooking(db, { name: v("owner"), phone: v("phone"), pet: v("dog"), size: picked("size"), serviceId: picked("svc"), date, h, source: "Online" });
  if (!b) { drawTimes(); $("summary").textContent = "That time was just taken. Please pick another."; return; }
  b.isNew = true; save(db);
  const when = `${fmtDay(date)} at ${fmtTime(h)}`;
  $("result-title").textContent = `${b.pet} is booked for ${when}`;
  $("with").textContent = `${service().name} with ${b.groomer}, $${b.price}.`;
  $("msg1").textContent = `Hi ${v("owner")}, ${b.pet}'s ${svc} at Cypress & Suds is set for ${when}. Reply C to cancel.`;
  $("msg2").textContent = `Reminder: ${b.pet} is due at Cypress & Suds tomorrow at ${fmtTime(h)}. See you then.`;
  $("see-admin").href = `admin.html#calendar/${date}`;
  form.hidden = true; $("result").hidden = false; $("result-title").focus();
});
$("again").addEventListener("click", () => {
  $("result").hidden = true; form.hidden = false;
  days = nextOpenDays(db, db.seeded, 6); drawDays(); drawTimes(); summarize(); form.elements.owner.focus();
});

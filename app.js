const CONFIG=window.APP_CONFIG||{};
const SUPABASE_URL=(CONFIG.supabaseUrl||"").replace(/\/$/,"");
const SUPABASE_KEY=CONFIG.supabaseAnonKey||"";
const TABLE="shared_trip";
const TRIP_ID="switzerland-2026";
const EDIT_PIN="4285";
const LOCAL_KEY="switzerland-shared-trip-cache-v2";

const dayDefs=[
["2026-08-08","Saturday","Arrival Day",["Flight Information","Transportation","Hotel","Notes"]],
["2026-08-09","Sunday","Zürich",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-10","Monday","Therwil / Basel",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-11","Tuesday","Therwil / Basel",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-12","Wednesday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-13","Thursday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-14","Friday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-15","Saturday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-16","Sunday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-17","Monday","Switzerland",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-18","Tuesday","Zürich",["Hotel","Activities","Restaurants","Transportation"]],
["2026-08-19","Wednesday","Departure Day",["Flight Information","Transportation","Hotel / Checkout","Notes"]]
];

const uid=()=>crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
function initialData(){return dayDefs.map(([date,weekday,city,sections])=>({date,weekday,city,sections:sections.map(title=>({id:uid(),title,content:""}))}))}
let data=loadLocal();
let selectedDate=data[0].date;
let currentMode="itinerary";
let editing=sessionStorage.getItem("trip-editing")==="yes";
let saveTimer=null;
let draggedId=null;

function loadLocal(){try{const d=JSON.parse(localStorage.getItem(LOCAL_KEY));return Array.isArray(d)&&d.length===12?d:initialData()}catch{return initialData()}}
function cache(){localStorage.setItem(LOCAL_KEY,JSON.stringify(data))}
function headers(){return{"apikey":SUPABASE_KEY,"Authorization":`Bearer ${SUPABASE_KEY}`,"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=minimal"}}
function setSync(text,state=""){const el=document.getElementById("syncStatus");el.textContent=text;el.className=`sync-status ${state}`}

async function loadRemote(){
 if(!SUPABASE_URL||!SUPABASE_KEY){setSync("Configuration missing","error");render();return}
 try{
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${encodeURIComponent(TRIP_ID)}&select=data`,{headers:headers()});
  if(!r.ok)throw new Error(await r.text());
  const rows=await r.json();
  if(rows[0]?.data&&Array.isArray(rows[0].data)){data=rows[0].data;cache();setSync("Shared itinerary loaded","ok")}
  else{await saveRemote(true);setSync("Shared itinerary created","ok")}
 }catch(e){console.error(e);setSync("Using local copy — sync unavailable","error")}
 render();
}

function queueSave(){
 cache();setSync("Saving…");
 clearTimeout(saveTimer);
 saveTimer=setTimeout(()=>saveRemote(false),650);
 updateSummary();renderPrint();
}
async function saveRemote(silent=false){
 if(!SUPABASE_URL||!SUPABASE_KEY)return;
 try{
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?on_conflict=id`,{method:"POST",headers:headers(),body:JSON.stringify({id:TRIP_ID,data,updated_at:new Date().toISOString()})});
  if(!r.ok)throw new Error(await r.text());
  setSync("Saved to shared itinerary","ok");
  const s=document.getElementById("saveStatus");if(s){s.textContent="Saved";setTimeout(()=>s.textContent="Shared online",900)}
 }catch(e){console.error(e);setSync("Saved locally — sync failed","error")}
}

function fmtDate(s){return new Intl.DateTimeFormat("en-US",{month:"long",day:"numeric"}).format(new Date(s+"T12:00:00"))}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const attr=esc;
const getDay=()=>data.find(d=>d.date===selectedDate);
const filled=d=>d.sections.filter(s=>s.content.trim());
const complete=d=>filled(d).length>0;

function sectionType(section){
 const t=section.title.toLowerCase();
 if(t.includes("flight"))return"flight";if(t.includes("hotel")||t.includes("lodg"))return"hotel";
 if(t.includes("restaurant")||t.includes("dinner")||t.includes("lunch")||t.includes("breakfast"))return"restaurant";
 if(t.includes("transport")||t.includes("train")||t.includes("car")||t.includes("transfer"))return"transportation";
 if(t.includes("activ")||t.includes("tour")||t.includes("ticket"))return"activity";return"general"
}
function icon(type){return{flight:"✈️",hotel:"🏨",restaurant:"🍽️",transportation:"🚆",activity:"🎟️",general:"📌"}[type]}
function typeLabel(type){return{flight:"Flight",hotel:"Hotel",restaurant:"Restaurant",transportation:"Transportation",activity:"Activity",general:"Plan"}[type]}
function parseSaved(content){
 const out={};let extra=[];
 content.split("\n").forEach(line=>{const m=line.match(/^([^:]{2,30}):\s*(.+)$/);if(m)out[m[1].trim()]=m[2].trim();else if(line.trim())extra.push(line.trim())});
 if(extra.length)out["Notes"]=extra.join("\n");return out
}
function enc(v){return encodeURIComponent(v||"")}
function actions(type,section,details){
 const a=[],name=section.title,address=details.Address||"",phone=details.Phone||"",map=[name,address].filter(Boolean).join(", ");
 if(["restaurant","hotel","activity","transportation"].includes(type)&&map){
  a.push(["📍","Open in Maps",`https://www.google.com/maps/search/?api=1&query=${enc(map)}`]);
  a.push(["🧭","Directions",`https://www.google.com/maps/dir/?api=1&destination=${enc(map)}`])
 }
 if(type==="restaurant")a.push(["🌐","Website & menu",`https://www.google.com/search?q=${enc(name+" official menu")}`]);
 if(type==="hotel")a.push(["🌐","Hotel website",`https://www.google.com/search?q=${enc(name+" official hotel website")}`]);
 if(type==="flight"){const f=details["Flight number"]||name.replace(/^Flight\s*/i,"");if(f)a.push(["🛰️","Flight status",`https://www.google.com/search?q=${enc(f+" flight status")}`])}
 if(phone)a.push(["☎️","Call",`tel:${phone.replace(/[^\d+]/g,"")}`]);return a
}
function travelCard(section){
 const type=sectionType(section),details=parseSaved(section.content),entries=Object.entries(details),acts=actions(type,section,details);
 return `<section class="travel-card"><div class="travel-card-head"><div class="travel-icon">${icon(type)}</div><div><h3>${esc(section.title)}</h3><div class="travel-type">${typeLabel(type)}</div></div></div>
 <div class="travel-details">${entries.length?entries.map(([k,v])=>`<div class="travel-detail ${["Address","Notes","Route"].includes(k)?"full":""}"><div class="travel-detail-label">${esc(k)}</div><div class="travel-detail-value">${esc(v)}</div></div>`).join(""):`<div class="travel-detail full"><div class="travel-detail-value">${esc(section.content)}</div></div>`}</div>
 ${acts.length?`<div class="travel-actions">${acts.map(([i,l,h])=>`<a class="travel-action" href="${h}" target="_blank" rel="noopener"><span>${i}</span>${l}</a>`).join("")}</div>`:""}</section>`
}

function renderItinerary(){
 const wrap=document.getElementById("itineraryWorkspace"),planned=data.filter(d=>filled(d).length);
 if(!planned.length){wrap.innerHTML=`<div class="itinerary-empty"><h2>Your itinerary is empty</h2><p>Unlock editing to add confirmations and plans.</p></div>`;return}
 wrap.innerHTML=planned.map(day=>`<article class="itinerary-day"><div class="itinerary-date"><div class="big-day">${new Date(day.date+"T12:00:00").getDate()}</div><div class="month">August</div><div class="weekday">${day.weekday}</div></div><div><div class="itinerary-day-heading"><div><h2>${esc(day.city)}</h2><div class="itinerary-count">${filled(day).length} saved item${filled(day).length===1?"":"s"}</div></div>${editing?`<button class="btn ghost edit-day" data-date="${day.date}">Edit day</button>`:""}</div>${filled(day).map(travelCard).join("")}</div></article>`).join("");
 wrap.querySelectorAll(".edit-day").forEach(b=>b.onclick=()=>{selectedDate=b.dataset.date;setMode("edit")})
}
function renderDates(){
 const w=document.getElementById("dateList");w.innerHTML=data.map(day=>`<button class="date-button ${day.date===selectedDate?"active":""}" data-date="${day.date}"><span class="date-num">${new Date(day.date+"T12:00:00").getDate()}</span><span><strong>${day.weekday}</strong><br><small>${esc(day.city||"Add city")}</small></span><span class="status-dot ${complete(day)?"complete":""}"></span></button>`).join("");
 w.querySelectorAll("button").forEach(b=>b.onclick=()=>{selectedDate=b.dataset.date;renderEditor();renderDates()})
}
function sectionTemplate(s){return `<article class="trip-section" draggable="true" data-id="${s.id}"><div class="section-toolbar"><span class="drag-handle">⋮⋮</span><input class="section-title" data-id="${s.id}" value="${attr(s.title)}"><button class="btn ghost up" data-id="${s.id}">↑</button><button class="btn ghost down" data-id="${s.id}">↓</button><button class="btn ghost danger remove" data-id="${s.id}">Remove</button></div><div class="section-body"><textarea data-id="${s.id}" placeholder="Add details, confirmation numbers, addresses, times, or ideas…">${esc(s.content)}</textarea></div></article>`}

function renderEditor(){
 if(!editing)return;const day=getDay(),w=document.getElementById("dayEditor");
 w.innerHTML=`<div class="day-header"><div><div class="eyebrow">${day.weekday} · ${fmtDate(day.date)}</div><h2>Day ${data.indexOf(day)+1}</h2><input id="cityInput" value="${attr(day.city)}" placeholder="City or day title"></div><button id="clearDay" class="btn ghost">Clear day</button></div>
 <div class="import-panel no-print"><h3>Paste a confirmation</h3><p>Choose the reservation type, paste the full email or message, then review the fields before saving.</p><div class="import-row"><select id="importType"><option value="flight">Flight</option><option value="hotel">Hotel</option><option value="restaurant">Restaurant</option><option value="transportation">Transportation</option></select><textarea id="importText" placeholder="Paste confirmation text here…"></textarea></div><div class="import-actions"><button id="parseBtn" class="btn primary">Organize confirmation</button><button id="clearImport" class="btn secondary">Clear</button></div><div id="parsedPreview"></div></div>
 <div class="section-list">${day.sections.length?day.sections.map(sectionTemplate).join(""):`<div>No sections yet.</div>`}</div><button id="addSection" class="add-section">＋ Add a section</button>`;
 document.getElementById("cityInput").oninput=e=>{day.city=e.target.value;queueSave();renderDates()};
 document.getElementById("clearDay").onclick=()=>{if(confirm("Clear all entries for this day?")){day.sections.forEach(s=>s.content="");queueSave();renderEditor()}};
 document.getElementById("addSection").onclick=()=>{day.sections.push({id:uid(),title:"New Section",content:""});queueSave();renderEditor()};
 document.getElementById("parseBtn").onclick=()=>{const text=document.getElementById("importText").value.trim(),type=document.getElementById("importType").value;if(!text)return message("Paste confirmation text first.");renderPreview(type,parseConfirmation(type,text),day)};
 document.getElementById("clearImport").onclick=()=>{document.getElementById("importText").value="";document.getElementById("parsedPreview").innerHTML=""};
 w.querySelectorAll(".section-title").forEach(i=>i.oninput=e=>{day.sections.find(s=>s.id===e.target.dataset.id).title=e.target.value;queueSave()});
 w.querySelectorAll(".section-body textarea").forEach(i=>i.oninput=e=>{day.sections.find(s=>s.id===e.target.dataset.id).content=e.target.value;queueSave();renderDates()});
 w.querySelectorAll(".remove").forEach(b=>b.onclick=()=>{day.sections=day.sections.filter(s=>s.id!==b.dataset.id);queueSave();renderEditor()});
 w.querySelectorAll(".up").forEach(b=>b.onclick=()=>move(b.dataset.id,-1));w.querySelectorAll(".down").forEach(b=>b.onclick=()=>move(b.dataset.id,1));
 w.querySelectorAll(".trip-section").forEach(card=>{card.ondragstart=()=>draggedId=card.dataset.id;card.ondragover=e=>e.preventDefault();card.ondrop=e=>{e.preventDefault();const a=day.sections.findIndex(s=>s.id===draggedId),b=day.sections.findIndex(s=>s.id===card.dataset.id);if(a<0||b<0||a===b)return;const [m]=day.sections.splice(a,1);day.sections.splice(b,0,m);queueSave();renderEditor()}})
}
function move(id,dir){const d=getDay(),i=d.sections.findIndex(s=>s.id===id),n=i+dir;if(n<0||n>=d.sections.length)return;[d.sections[i],d.sections[n]]=[d.sections[n],d.sections[i]];queueSave();renderEditor()}
function message(t){document.getElementById("parsedPreview").innerHTML=`<div class="import-message">${esc(t)}</div>`}

function cleanText(raw){return raw.replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim()}
function first(text,patterns){for(const p of patterns){const m=text.match(p);if(m?.[1])return m[1].trim()}return""}
function dateMatches(text){return[...text.matchAll(/\b(?:Mon|Tue|Tues|Wed|Thu|Thur|Fri|Sat|Sun)?(?:day)?[,]?\s*(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,\s*20\d{2})?/gi)].map(m=>m[0].trim())}
function timeMatches(text){return[...text.matchAll(/\b(?:[01]?\d|2[0-3]):[0-5]\d(?:\s?[AP]M)?\b|\b(?:1[0-2]|0?[1-9]):[0-5]\d\s?[AP]M\b/gi)].map(m=>m[0].toUpperCase())}
function confirmation(text){return first(text,[
 /(?:confirmation|booking|reservation|record locator|reference|booking reference|confirmation code)\s*(?:number|#|no\.?|code)?\s*[:\-]?\s*([A-Z0-9-]{5,20})/i,
 /\b(?:PNR|CONF)\s*[:#-]?\s*([A-Z0-9-]{5,12})/i
])}
function phone(text){return first(text,[/(\+?\d[\d\s().-]{7,}\d)/])}
function email(text){return first(text,[/([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/])}
function address(text){return first(text,[
 /(?:address|location)\s*[:\-]\s*([^\n]{8,120})/i,
 /(\d{1,5}\s+[A-Za-zÀ-ÿ0-9.' -]+(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Platz|Strasse|Straße|Gasse|Quai|Rue|Bahnhofstrasse)[^\n]*)/i
])}
function parseConfirmation(type,raw){
 const text=cleanText(raw),dates=dateMatches(text),times=timeMatches(text),base={confirmation:confirmation(text),phone:phone(text),email:email(text),address:address(text)};
 if(type==="flight"){
  const nums=[...text.matchAll(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{2,4})\b/g)].map(m=>(m[1]+m[2]).toUpperCase());
  const airports=[...text.matchAll(/\b([A-Z]{3})\b/g)].map(m=>m[1]).filter(x=>!["AM","PM","USD","CHF","EUR"].includes(x));
  return{title:nums.length?`Flight ${nums.join(" / ")}`:"Flight",fields:{
   "Airline":first(text,[/(?:airline|operated by)\s*[:\-]?\s*([^\n]+)/i,/^(Icelandair|Swiss|United|Delta|American Airlines|Lufthansa)\b/im]),
   "Flight number":nums.join(" / "),"Date":dates[0]||"","Departure":airports[0]||first(text,[(?:/(?:depart(?:ure|ing)?|from)\s*[:\-]?\s*([^\n]+)/i)]),
   "Departure time":times[0]||"","Arrival":airports[1]||first(text,[/(?:arriv(?:al|ing)?|to)\s*[:\-]?\s*([^\n]+)/i]),"Arrival time":times[1]||"",
   "Confirmation":base.confirmation,"Passenger":first(text,[/(?:passenger|traveler|traveller)\s*[:\-]?\s*([^\n]+)/i]),"Notes":first(text,[/(?:seat|cabin|class)\s*[:\-]?\s*([^\n]+)/i])
  }}
 }
 if(type==="hotel"){
  const name=first(text,[/(?:hotel|property|accommodation)\s*[:\-]\s*([^\n]+)/i,/^(?!booking|reservation|confirmation)([A-Z][^\n]{4,60}(?:Hotel|Inn|Lodge|Hostel|Apartments?)[^\n]*)/im]);
  return{title:name||"Hotel",fields:{"Hotel":name,"Address":base.address,"Check-in":dates[0]||"","Check-in time":times[0]||"","Check-out":dates[1]||"","Check-out time":times[1]||"","Confirmation":base.confirmation,"Guest":first(text,[/(?:guest|booked for)\s*[:\-]?\s*([^\n]+)/i]),"Room":first(text,[/(?:room type|room)\s*[:\-]\s*([^\n]+)/i]),"Phone":base.phone,"Email":base.email}}
 }
 if(type==="restaurant"){
  const name=first(text,[/(?:restaurant|venue)\s*[:\-]\s*([^\n]+)/i,/^(?!reservation|booking|confirmation|thank)([A-Z][A-Za-zÀ-ÿ0-9 &'’.-]{3,55})$/m]);
  return{title:name||"Restaurant",fields:{"Restaurant":name,"Date":dates[0]||"","Time":times[0]||"","Party size":first(text,[/(?:party of|guests?|people|covers)\s*[:\-]?\s*(\d{1,2})/i]),"Address":base.address,"Confirmation":base.confirmation,"Phone":base.phone,"Notes":first(text,[/(?:special requests?|notes?)\s*[:\-]\s*([^\n]+)/i])}}
 }
 const route=first(text,[/(?:route|journey|from)\s*[:\-]?\s*([^\n]+(?:\n[^\n]+)?)/i]);
 return{title:first(text,[/(?:operator|provider|company)\s*[:\-]\s*([^\n]+)/i])||"Transportation",fields:{"Provider":first(text,[/(?:operator|provider|company)\s*[:\-]\s*([^\n]+)/i]),"Date":dates[0]||"","Departure time":times[0]||"","Arrival time":times[1]||"","Route":route,"Booking reference":base.confirmation,"Seat / class":first(text,[/(?:seat|coach|class)\s*[:\-]\s*([^\n]+)/i]),"Notes":first(text,[/(?:notes?|instructions?)\s*[:\-]\s*([^\n]+)/i])}}
}
function renderPreview(type,parsed,day){
 const fields=Object.entries(parsed.fields);const w=document.getElementById("parsedPreview");
 w.innerHTML=`<div class="parsed-preview"><h3>Review organized details</h3><div class="parsed-grid"><div class="parsed-field full"><label>Card title</label><input id="parsedTitle" value="${attr(parsed.title)}"></div>${fields.map(([k,v],i)=>`<div class="parsed-field ${["Address","Route","Notes"].includes(k)?"full":""}"><label>${esc(k)}</label><input data-key="${attr(k)}" value="${attr(v)}"></div>`).join("")}</div><div class="import-actions" style="margin-top:12px"><button id="saveParsed" class="btn primary">Add to this day</button><button id="cancelParsed" class="btn secondary">Cancel</button></div><div class="import-message">Review or correct any field before saving.</div></div>`;
 document.getElementById("cancelParsed").onclick=()=>w.innerHTML="";
 document.getElementById("saveParsed").onclick=()=>{const title=document.getElementById("parsedTitle").value.trim()||typeLabel(type);const lines=[...w.querySelectorAll("[data-key]")].map(i=>[i.dataset.key,i.value.trim()]).filter(x=>x[1]).map(([k,v])=>`${k}: ${v}`);day.sections.push({id:uid(),title,content:lines.join("\n")});queueSave();renderEditor();renderDates()}
}

function summarize(day){const f=filled(day);return f.length?`${f.length} item${f.length===1?"":"s"}: ${f.slice(0,3).map(s=>s.title).join(", ")}${f.length>3?"…":""}`:"No plans added yet."}
function updateSummary(){
 const c=data.filter(complete).length;document.getElementById("completeCount").textContent=c;document.getElementById("progressBar").style.width=`${c/data.length*100}%`;
 const now=new Date(),start=new Date("2026-08-08T00:00:00"),end=new Date("2026-08-19T23:59:59");let active;
 if(now<start)active=data[0];else if(now>end)active=data[data.length-1];else active=data.find(d=>d.date===now.toISOString().slice(0,10))||data[0];
 const next=data[Math.min(data.indexOf(active)+1,data.length-1)];
 document.getElementById("todayTitle").textContent=now<start?`Trip begins ${fmtDate(data[0].date)}`:`${fmtDate(active.date)} · ${active.city}`;
 document.getElementById("todaySummary").textContent=summarize(active);document.getElementById("nextTitle").textContent=`${fmtDate(next.date)} · ${next.city}`;document.getElementById("nextSummary").textContent=summarize(next)
}
function renderPrint(){
 const p=data.filter(complete);document.getElementById("printItinerary").innerHTML=`<section class="print-cover"><div class="eyebrow">SWITZERLAND · AUGUST 8–19, 2026</div><h1>Yelena & Sasha’s Trip</h1><p>A personal day-by-day itinerary</p></section>${p.map(day=>`<section class="print-day"><h2>${day.weekday}, ${fmtDate(day.date)}</h2><div class="print-city">${esc(day.city)}</div>${filled(day).map(s=>`<div class="print-section"><h3>${esc(s.title)}</h3><p>${esc(s.content)}</p></div>`).join("")}</section>`).join("")}`
}
function setMode(mode){currentMode=mode;const it=mode==="itinerary";document.getElementById("itineraryWorkspace").classList.toggle("hidden",!it);document.getElementById("editWorkspace").classList.toggle("hidden",it);document.getElementById("itineraryTab").classList.toggle("active",it);document.getElementById("editTab").classList.toggle("active",!it);if(it)renderItinerary();else{renderDates();renderEditor()}}
function updateEditingUI(){document.getElementById("editTab").classList.toggle("hidden",!editing);document.getElementById("editAccessBtn").textContent=editing?"Lock editing":"Unlock editing";if(!editing&&currentMode==="edit")setMode("itinerary");renderItinerary()}
function render(){updateEditingUI();updateSummary();renderPrint();setMode(currentMode)}

document.getElementById("itineraryTab").onclick=()=>setMode("itinerary");
document.getElementById("editTab").onclick=()=>setMode("edit");
document.getElementById("printBtn").onclick=()=>{renderPrint();requestAnimationFrame(()=>window.print())};
document.getElementById("editAccessBtn").onclick=()=>{if(editing){editing=false;sessionStorage.removeItem("trip-editing");updateEditingUI()}else{document.getElementById("pinInput").value="";document.getElementById("pinMessage").textContent="";document.getElementById("pinDialog").showModal();setTimeout(()=>document.getElementById("pinInput").focus(),50)}};
document.getElementById("pinSubmit").onclick=()=>{if(document.getElementById("pinInput").value===EDIT_PIN){editing=true;sessionStorage.setItem("trip-editing","yes");document.getElementById("pinDialog").close();updateEditingUI();setMode("edit")}else document.getElementById("pinMessage").textContent="Incorrect PIN."};
document.getElementById("pinInput").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();document.getElementById("pinSubmit").click()}};

render();loadRemote();

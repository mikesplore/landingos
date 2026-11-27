import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'dist/landing-os/browser');
const port = Number(process.env.PORT || 8080);
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.png':'image/png', '.woff2':'font/woff2' };

function factsFrom(data = {}) {
  const events = Array.isArray(data.events) ? data.events : [];
  const reservations = Array.isArray(data.reservations) ? data.reservations : [];
  const summarizeResources = (kind) => {
    const resources = Array.isArray(data[kind]) ? data[kind] : [];
    return { available: resources.reduce((sum, row) => sum + (Number(row.available) || 0), 0), capacity: resources.reduce((sum, row) => sum + (Number(row.total) || 0), 0), rows: resources };
  };
  const ice = summarizeResources('ice');
  const storage = summarizeResources('storage');
  const siteFor = (event) => ['Mikindani','Likoni','Tudor','Mtwapa','Vanga','Shimoni'].find((name) => String(event.site || '').toLowerCase().includes(name.toLowerCase()));
  const localAvailable = (resources, event) => {
    const location = siteFor(event);
    const row = resources.rows.find((resource) => location && String(resource.location || '').toLowerCase() === location.toLowerCase());
    return row ? Number(row.available) || 0 : resources.available;
  };
  let networkIceRemaining = ice.available;
  let networkStorageRemaining = storage.available;
  const eventFacts = events.map((event) => {
    const reserved = reservations.filter((reservation) => Number(reservation.eventId) === Number(event.id) && reservation.status !== 'Cancelled').reduce((sum, reservation) => sum + (Number(reservation.kg) || 0), 0);
    const iceAvailable = localAvailable(ice, event);
    const storageAvailable = localAvailable(storage, event);
    const iceGap = Math.max(0, (Number(event.iceKg) || 0) - (Number(event.iceAllocated) || 0) - iceAvailable);
    const storageGap = Math.max(0, (Number(event.storageKg) || 0) - (Number(event.storageAllocated) || 0) - storageAvailable);
    const suggestedIceAllocationKg=Math.min(Math.max(0,(Number(event.iceKg)||0)-(Number(event.iceAllocated)||0)),networkIceRemaining);
    const suggestedStorageAllocationKg=Math.min(Math.max(0,(Number(event.storageKg)||0)-(Number(event.storageAllocated)||0)),networkStorageRemaining);
    networkIceRemaining-=suggestedIceAllocationKg;
    networkStorageRemaining-=suggestedStorageAllocationKg;
    const buyerDemandKg=Number(event.buyerKg)||0;
    return { id:event.id, species:event.species, fisher:event.fisher, site:event.site, status:event.status, catchKg:Number(event.kg)||0, reservedKg:reserved, unallocatedKg:Math.max(0,(Number(event.kg)||0)-reserved), buyerDemandKg, buyerDemandUnfilledKg:Math.max(0,buyerDemandKg-reserved), iceRequiredKg:Number(event.iceKg)||0, iceAllocatedKg:Number(event.iceAllocated)||0, localIceAvailableKg:iceAvailable, iceGapKg:iceGap, suggestedIceAllocationKg, storageRequiredKg:Number(event.storageKg)||0, storageAllocatedKg:Number(event.storageAllocated)||0, localStorageAvailableKg:storageAvailable, storageGapKg:storageGap, suggestedStorageAllocationKg, minutesSinceLanding:Number(event.age)||0 };
  });
  return { events:eventFacts, ice:{availableKg:ice.available,capacityKg:ice.capacity}, storage:{availableKg:storage.available,capacityKg:storage.capacity}, urgentCount:eventFacts.filter((event)=>event.iceGapKg>0||event.storageGapKg>0||event.minutesSinceLanding>60).length };
}

function deterministicSummary(facts) {
  const attention = facts.events.filter((event)=>event.unallocatedKg>0||event.iceGapKg>0||event.storageGapKg>0||event.minutesSinceLanding>60);
  if (!attention.length) return 'All registered catch is allocated to buyers, and no event has a remaining local ice or cold-storage gap. Continue monitoring incoming landings and available resources.';
  const lines = attention.map((event)=>`${event.site} — ${event.fisher}, ${event.species}: ${event.catchKg} kg catch, ${event.reservedKg} kg reserved, ${event.unallocatedKg} kg unallocated. Buyer demand is ${event.buyerDemandKg} kg with ${event.buyerDemandUnfilledKg} kg still unmatched. Ice: ${event.iceRequiredKg} kg required, ${event.iceAllocatedKg} kg approved, ${event.localIceAvailableKg} kg available at site, ${event.iceGapKg} kg local gap; suggested network allocation ${event.suggestedIceAllocationKg} kg. Cold storage: ${event.storageRequiredKg} kg required, ${event.storageAllocatedKg} kg approved, ${event.localStorageAvailableKg} kg available at site, ${event.storageGapKg} kg local gap; suggested reservation ${event.suggestedStorageAllocationKg} kg.`);
  return `Operational review from current demo data:\n\n${lines.join('\n\n')}\n\nRecommended next step: review each buyer reservation and resource allocation below. Suggested quantities are bounded by catch requirements and current available supply; approve actions individually.`;
}

const server = createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/ai-analysis') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body = {};
    try { body = JSON.parse(raw); } catch {}
    const facts = factsFrom(body.data);
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      try {
        const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: 'You are an operational assistant for LandingOS fisheries coordination. The input contains deterministic operational facts calculated from live demo state. Use only those facts. Never invent capacities, quantities, events, or actions already completed. Explain urgency and recommended next actions. Do not recalculate or alter any quantities.' }] }, contents: [{ parts: [{ text: `Explain the urgent events, resource gaps, buyer mismatches, and next actions using only these verified facts: ${JSON.stringify(facts)}` }] }] })
        });
        const result = await response.json();
        const text = result.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('\n') || '';
        if (response.ok && text) { res.writeHead(200, { 'Content-Type':'application/json' }); res.end(JSON.stringify({ source:'Gemini', summary:text })); return; }
        console.error(`Gemini analysis returned HTTP ${response.status}`);
      } catch (error) { console.error(`Gemini analysis failed: ${error?.name || 'request error'}`); }
    }
    res.writeHead(200, { 'Content-Type':'application/json' });
    res.end(JSON.stringify({ source:'Deterministic fallback', summary:deterministicSummary(facts) }));
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const relative = normalize(pathname).replace(/^([/\\]|\.\.(?:[/\\]|$))+/, '');
  let file = join(root, relative || 'index.html');
  try { if (!(await stat(file)).isFile()) throw new Error('not file'); }
  catch { file = join(root, 'index.html'); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type':mime[extname(file)] || 'application/octet-stream', 'Cache-Control':extname(file)==='.html'?'no-cache':'public, max-age=31536000, immutable' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end('Not found'); }
});
server.listen(port, '0.0.0.0', () => console.log(`LandingOS listening on port ${port}`));

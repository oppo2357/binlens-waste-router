import { CITIES, WASTE_ITEMS, searchWasteItems, type CityId, type WasteItem } from './data/rules';
import {
  SAMPLE_PARTNERS,
  SAMPLE_SURPLUS_LOTS,
  capacityUpgradeInsights,
  computeRescuePlan,
  exportRescuePlanCsv,
  type RescuePartner,
  type SurplusLot,
} from './engine/rescueRouter';

const LOG_KEY = 'binlens_diversion_log_v1';

interface DiversionLog {
  items: number;
  co2eKg: number;
}

const ESC_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch] ?? ch);
}

function loadLog(): DiversionLog {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return { items: 0, co2eKg: 0 };
    const parsed = JSON.parse(raw) as DiversionLog;
    return { items: Number(parsed.items) || 0, co2eKg: Number(parsed.co2eKg) || 0 };
  } catch {
    return { items: 0, co2eKg: 0 };
  }
}

function saveLog(log: DiversionLog): void {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    // Ignore storage errors
  }
}

let activeCity: CityId = 'tokyo';
let selectedItemId: string = WASTE_ITEMS[0].id;
let diversionLog: DiversionLog = loadLog();
const surplusLots: SurplusLot[] = [...SAMPLE_SURPLUS_LOTS];
const partners: RescuePartner[] = [...SAMPLE_PARTNERS];

const tabSorter = document.getElementById('tab-sorter') as HTMLButtonElement;
const tabRescue = document.getElementById('tab-rescue') as HTMLButtonElement;
const viewSorter = document.getElementById('view-sorter') as HTMLElement;
const viewRescue = document.getElementById('view-rescue') as HTMLElement;
const hdrImpact = document.getElementById('hdr-impact')!;
hdrImpact.setAttribute('aria-live', 'polite');

const cityPillsEl = document.getElementById('city-pills')!;
const cityNoteEl = document.getElementById('city-note')!;
const searchInput = document.getElementById('item-search') as HTMLInputElement;
const catFilter = document.getElementById('cat-filter') as HTMLSelectElement;
const matchCountEl = document.getElementById('match-count')!;
const itemListEl = document.getElementById('item-list')!;
const itemDetailEl = document.getElementById('item-detail')!;
const btnResetLog = document.getElementById('btn-reset-log') as HTMLButtonElement;

const kpiRescued = document.getElementById('kpi-rescued')!;
const kpiDiversion = document.getElementById('kpi-diversion')!;
const kpiCo2 = document.getElementById('kpi-co2')!;
const kpiUnmatched = document.getElementById('kpi-unmatched')!;
const lotsListEl = document.getElementById('lots-list')!;
const dispatchListEl = document.getElementById('dispatch-list')!;
const unmatchedBox = document.getElementById('unmatched-box') as HTMLElement;
const partnersListEl = document.getElementById('partners-list')!;
const addLotForm = document.getElementById('add-lot-form') as HTMLFormElement;
const btnExportCsv = document.getElementById('btn-export-csv') as HTMLButtonElement;

function updateHeaderImpact(): void {
  hdrImpact.textContent = `${diversionLog.items} items · ${diversionLog.co2eKg.toFixed(2)} kg CO₂e`;
}

function renderCities(restoreFocus = false): void {
  cityPillsEl.innerHTML = CITIES.map(
    (c) =>
      `<button type="button" class="city-pill ${c.id === activeCity ? 'active' : ''}" aria-pressed="${
        c.id === activeCity ? 'true' : 'false'
      }" data-city="${esc(c.id)}">${esc(c.name)}</button>`,
  ).join('');
  const current = CITIES.find((c) => c.id === activeCity)!;
  cityNoteEl.textContent = `${current.authority}: ${current.shortNote}`;

  cityPillsEl.querySelectorAll<HTMLButtonElement>('.city-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCity = btn.dataset.city as CityId;
      renderCities(true);
      renderSorterList();
    });
  });

  if (restoreFocus) {
    cityPillsEl.querySelector<HTMLButtonElement>(`[data-city="${activeCity}"]`)?.focus();
  }
}

function renderDetail(item: WasteItem): void {
  const rule = item.rules[activeCity];
  const itemCo2 = (item.avgWeightKg * item.co2eSavedPerKg).toFixed(3);
  const riskLabel =
    item.contaminationRisk === 'high'
      ? 'HIGH CONTAMINATION / SAFETY RISK'
      : item.contaminationRisk === 'medium'
        ? 'MEDIUM CONTAMINATION RISK'
        : 'LOW RISK — HIGH RECOVERY VALUE';
  const activeCityName = CITIES.find((c) => c.id === activeCity)!.name;

  itemDetailEl.innerHTML = `
    <div class="detail-header">
      <div>
        <div class="detail-cat">${esc(item.category)} · ~${Math.round(item.avgWeightKg * 1000)}g · ~${esc(itemCo2)} kg CO₂e saved</div>
        <h1 class="detail-title">${esc(item.name)}</h1>
      </div>
      <span class="stream-badge stream-${esc(rule.stream)}">${esc(rule.binName)}</span>
    </div>

    <div class="prep-box">
      <h3>Required Prep Steps (${esc(activeCityName)})</h3>
      <ol>
        ${rule.prepSteps.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ol>
    </div>

    <div class="contam-alert ${esc(item.contaminationRisk)}">
      <strong>${esc(riskLabel)}:</strong> ${esc(rule.contaminationNote)}
    </div>

    <button id="btn-log-sort" type="button" class="primary-btn">Log Correctly Sorted (+${esc(itemCo2)} kg CO₂e)</button>

    <div class="cross-city">
      <h3>Why Location Rules Matter — Same Item Across 4 Cities</h3>
      <div class="cross-grid">
        ${CITIES.map(
          (c) => `
          <div class="cross-cell ${c.id === activeCity ? 'current' : ''}">
            <div class="cross-city-name">${esc(c.name)}</div>
            <div class="cross-bin">${esc(item.rules[c.id].binName)}</div>
          </div>`,
        ).join('')}
      </div>
    </div>
  `;

  const logBtn = document.getElementById('btn-log-sort') as HTMLButtonElement | null;
  logBtn?.addEventListener('click', () => {
    diversionLog.items += 1;
    diversionLog.co2eKg = Number((diversionLog.co2eKg + item.avgWeightKg * item.co2eSavedPerKg).toFixed(3));
    saveLog(diversionLog);
    updateHeaderImpact();
    logBtn.textContent = `✓ Logged (+${itemCo2} kg CO₂e) · Log Another`;
  });
}

function renderSorterList(restoreFocus = false): void {
  const matches = searchWasteItems(searchInput.value, catFilter.value);
  matchCountEl.textContent = String(matches.length);

  if (matches.length === 0) {
    itemListEl.innerHTML = `<div class="row-sub" style="padding:12px">No matching items. Try "pizza", "battery", "coffee", or "ペットボトル".</div>`;
    return;
  }

  if (!matches.some((m) => m.id === selectedItemId)) {
    selectedItemId = matches[0].id;
  }

  itemListEl.innerHTML = matches
    .map(
      (item) => `
      <button type="button" class="item-btn ${item.id === selectedItemId ? 'active' : ''}" aria-pressed="${
        item.id === selectedItemId ? 'true' : 'false'
      }" data-id="${esc(item.id)}">
        <span class="item-btn-title">${esc(item.name)}</span>
        <span class="item-btn-meta">
          <span>${esc(item.category)}</span>
          <span>${esc(item.rules[activeCity].binName)}</span>
        </span>
      </button>`,
    )
    .join('');

  itemListEl.querySelectorAll<HTMLButtonElement>('.item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedItemId = btn.dataset.id!;
      renderSorterList(true);
    });
  });

  if (restoreFocus) {
    itemListEl.querySelector<HTMLButtonElement>(`[data-id="${selectedItemId}"]`)?.focus();
  }

  const activeItem = matches.find((m) => m.id === selectedItemId) ?? matches[0];
  renderDetail(activeItem);
}

function renderRescue(): void {
  const plan = computeRescuePlan(surplusLots, partners);
  const insights = capacityUpgradeInsights(surplusLots, partners, 20);
  const topInsight = insights[0];

  kpiRescued.textContent = `${plan.totalRescuedKg} kg`;
  kpiDiversion.textContent = `${plan.diversionPct}%`;
  kpiCo2.textContent = `${plan.totalCo2eAvoidedKg} kg`;
  kpiUnmatched.textContent = `${plan.unmatchedLots.length} lots`;

  lotsListEl.innerHTML = surplusLots
    .map(
      (lot) => `
      <div class="lot-row">
        <div>
          <div class="row-main">${esc(lot.donorName)} · ${esc(lot.weightKg)} kg</div>
          <div class="row-sub">${esc(lot.itemSummary)} · Expires ${esc(lot.expiresInHours)}h · ${esc(lot.distanceKm)} km</div>
        </div>
        <span class="chip ${lot.requiresColdChain ? 'cold' : 'ambient'}">${lot.requiresColdChain ? 'COLD 4°C' : 'AMBIENT'}</span>
      </div>`,
    )
    .join('');

  dispatchListEl.innerHTML = plan.assignments
    .map(
      (a) => `
      <div class="dispatch-row">
        <div>
          <div class="row-main">${esc(a.donorName)} → ${esc(a.partnerName)}</div>
          <div class="row-sub">${esc(a.assignedKg)} kg (${esc(a.itemSummary)}) · Window ${esc(a.expiresInHours)}h · Avoids ${esc(a.co2eAvoidedKg)} kg CO₂e</div>
        </div>
        <span class="chip ${a.requiresColdChain ? 'cold' : 'ambient'}">${a.requiresColdChain ? 'COLD' : 'DRY'}</span>
      </div>`,
    )
    .join('');

  if (plan.unmatchedLots.length > 0) {
    unmatchedBox.hidden = false;
    const unmatchedText = plan.unmatchedLots
      .map((u) => `${u.donorName}: ${u.remainingKg} kg unmatched (${u.reason})`)
      .join(' | ');
    const roiHint =
      topInsight && topInsight.gainKg > 0
        ? ` — Capacity ROI: adding +${topInsight.deltaKg} kg to ${topInsight.partnerName} rescues +${topInsight.gainKg} kg (+${topInsight.co2eGainKg} kg CO₂e, FAO/WRAP 2.5 factor).`
        : '';
    unmatchedBox.textContent = unmatchedText + roiHint;
  } else {
    unmatchedBox.hidden = true;
  }

  partnersListEl.innerHTML = partners
    .map((p) => {
      const used = plan.assignments.filter((a) => a.partnerId === p.id).reduce((s, a) => s + a.assignedKg, 0);
      return `
        <div class="partner-row">
          <div>
            <div class="row-main">${esc(p.name)}</div>
            <div class="row-sub">Max range ${esc(p.maxRangeKm)} km · Used ${used.toFixed(1)} / ${esc(p.remainingCapacityKg)} kg</div>
          </div>
          <span class="chip ${p.hasRefrigeration ? 'cold' : 'ambient'}">${p.hasRefrigeration ? 'FRIDGE READY' : 'DRY ONLY'}</span>
        </div>`;
    })
    .join('');
}

tabSorter.addEventListener('click', () => {
  tabSorter.classList.add('active');
  tabRescue.classList.remove('active');
  tabSorter.setAttribute('aria-selected', 'true');
  tabRescue.setAttribute('aria-selected', 'false');
  viewSorter.hidden = false;
  viewRescue.hidden = true;
});

tabRescue.addEventListener('click', () => {
  tabRescue.classList.add('active');
  tabSorter.classList.remove('active');
  tabRescue.setAttribute('aria-selected', 'true');
  tabSorter.setAttribute('aria-selected', 'false');
  viewRescue.hidden = false;
  viewSorter.hidden = true;
  renderRescue();
});

searchInput.addEventListener('input', () => renderSorterList());
catFilter.addEventListener('change', () => renderSorterList());

btnResetLog.addEventListener('click', () => {
  diversionLog = { items: 0, co2eKg: 0 };
  saveLog(diversionLog);
  updateHeaderImpact();
});

addLotForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const donor = (document.getElementById('lot-donor') as HTMLInputElement).value.trim();
  const item = (document.getElementById('lot-item') as HTMLInputElement).value.trim();
  const kg = Number((document.getElementById('lot-kg') as HTMLInputElement).value);
  const hours = Number((document.getElementById('lot-hours') as HTMLInputElement).value);
  const km = Number((document.getElementById('lot-km') as HTMLInputElement).value);
  const cold = (document.getElementById('lot-cold') as HTMLInputElement).checked;
  if (!donor || !item || !Number.isFinite(kg) || kg <= 0 || !Number.isFinite(hours) || hours <= 0 || !Number.isFinite(km) || km < 0) {
    return;
  }

  surplusLots.push({
    id: `LOT-${105 + surplusLots.length}`,
    donorName: donor,
    itemSummary: item,
    weightKg: kg,
    requiresColdChain: cold,
    expiresInHours: hours,
    distanceKm: km,
  });
  addLotForm.reset();
  (document.getElementById('lot-kg') as HTMLInputElement).value = '15';
  (document.getElementById('lot-hours') as HTMLInputElement).value = '2';
  (document.getElementById('lot-km') as HTMLInputElement).value = '2.5';
  (document.getElementById('lot-cold') as HTMLInputElement).checked = true;
  renderRescue();
});

btnExportCsv.addEventListener('click', () => {
  const plan = computeRescuePlan(surplusLots, partners);
  const csv = exportRescuePlanCsv(plan);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `binlens-rescue-manifest-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

updateHeaderImpact();
renderCities();
renderSorterList();
renderRescue();

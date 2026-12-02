import { CITIES, WASTE_ITEMS, searchWasteItems, type CityId, type WasteItem } from './data/rules';
import {
  SAMPLE_PARTNERS,
  SAMPLE_SURPLUS_LOTS,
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
let surplusLots: SurplusLot[] = [...SAMPLE_SURPLUS_LOTS];
const partners: RescuePartner[] = [...SAMPLE_PARTNERS];

const tabSorter = document.getElementById('tab-sorter') as HTMLButtonElement;
const tabRescue = document.getElementById('tab-rescue') as HTMLButtonElement;
const viewSorter = document.getElementById('view-sorter') as HTMLElement;
const viewRescue = document.getElementById('view-rescue') as HTMLElement;
const hdrImpact = document.getElementById('hdr-impact')!;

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

function renderCities(): void {
  cityPillsEl.innerHTML = CITIES.map(
    (c) => `<button type="button" class="city-pill ${c.id === activeCity ? 'active' : ''}" data-city="${c.id}">${c.name}</button>`,
  ).join('');
  const current = CITIES.find((c) => c.id === activeCity)!;
  cityNoteEl.textContent = `${current.authority}: ${current.shortNote}`;

  cityPillsEl.querySelectorAll<HTMLButtonElement>('.city-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCity = btn.dataset.city as CityId;
      renderCities();
      renderSorterList();
    });
  });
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

  itemDetailEl.innerHTML = `
    <div class="detail-header">
      <div>
        <div class="detail-cat">${item.category} · ~${Math.round(item.avgWeightKg * 1000)}g · ~${itemCo2} kg CO₂e saved</div>
        <h1 class="detail-title">${item.name}</h1>
      </div>
      <span class="stream-badge stream-${rule.stream}">${rule.binName}</span>
    </div>

    <div class="prep-box">
      <h3>Required Prep Steps (${CITIES.find((c) => c.id === activeCity)!.name})</h3>
      <ol>
        ${rule.prepSteps.map((s) => `<li>${s}</li>`).join('')}
      </ol>
    </div>

    <div class="contam-alert ${item.contaminationRisk}">
      <strong>${riskLabel}:</strong> ${rule.contaminationNote}
    </div>

    <button id="btn-log-sort" type="button" class="primary-btn">Log Correctly Sorted (+${itemCo2} kg CO₂e)</button>

    <div class="cross-city">
      <h3>Why Location Rules Matter — Same Item Across 4 Cities</h3>
      <div class="cross-grid">
        ${CITIES.map(
          (c) => `
          <div class="cross-cell ${c.id === activeCity ? 'current' : ''}">
            <div class="cross-city-name">${c.name}</div>
            <div class="cross-bin">${item.rules[c.id].binName}</div>
          </div>`,
        ).join('')}
      </div>
    </div>
  `;

  document.getElementById('btn-log-sort')?.addEventListener('click', () => {
    diversionLog.items += 1;
    diversionLog.co2eKg = Number((diversionLog.co2eKg + item.avgWeightKg * item.co2eSavedPerKg).toFixed(3));
    saveLog(diversionLog);
    updateHeaderImpact();
  });
}

function renderSorterList(): void {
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
      <button type="button" class="item-btn ${item.id === selectedItemId ? 'active' : ''}" data-id="${item.id}">
        <span class="item-btn-title">${item.name}</span>
        <span class="item-btn-meta">
          <span>${item.category}</span>
          <span>${item.rules[activeCity].binName}</span>
        </span>
      </button>`,
    )
    .join('');

  itemListEl.querySelectorAll<HTMLButtonElement>('.item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedItemId = btn.dataset.id!;
      renderSorterList();
    });
  });

  const activeItem = matches.find((m) => m.id === selectedItemId) ?? matches[0];
  renderDetail(activeItem);
}

function renderRescue(): void {
  const plan = computeRescuePlan(surplusLots, partners);
  kpiRescued.textContent = `${plan.totalRescuedKg} kg`;
  kpiDiversion.textContent = `${plan.diversionPct}%`;
  kpiCo2.textContent = `${plan.totalCo2eAvoidedKg} kg`;
  kpiUnmatched.textContent = `${plan.unmatchedLots.length} lots`;

  lotsListEl.innerHTML = surplusLots
    .map(
      (lot) => `
      <div class="lot-row">
        <div>
          <div class="row-main">${lot.donorName} · ${lot.weightKg} kg</div>
          <div class="row-sub">${lot.itemSummary} · Expires ${lot.expiresInHours}h · ${lot.distanceKm} km</div>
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
          <div class="row-main">${a.donorName} → ${a.partnerName}</div>
          <div class="row-sub">${a.assignedKg} kg (${a.itemSummary}) · Window ${a.expiresInHours}h · Avoids ${a.co2eAvoidedKg} kg CO₂e</div>
        </div>
        <span class="chip ${a.requiresColdChain ? 'cold' : 'ambient'}">${a.requiresColdChain ? 'COLD' : 'DRY'}</span>
      </div>`,
    )
    .join('');

  if (plan.unmatchedLots.length > 0) {
    unmatchedBox.hidden = false;
    unmatchedBox.textContent = plan.unmatchedLots
      .map((u) => `${u.donorName}: ${u.remainingKg} kg unmatched (${u.reason})`)
      .join(' | ');
  } else {
    unmatchedBox.hidden = true;
  }

  partnersListEl.innerHTML = partners
    .map((p) => {
      const used = plan.assignments.filter((a) => a.partnerId === p.id).reduce((s, a) => s + a.assignedKg, 0);
      return `
        <div class="partner-row">
          <div>
            <div class="row-main">${p.name}</div>
            <div class="row-sub">Max range ${p.maxRangeKm} km · Used ${used.toFixed(1)} / ${p.remainingCapacityKg} kg</div>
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

searchInput.addEventListener('input', renderSorterList);
catFilter.addEventListener('change', renderSorterList);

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
  if (!donor || !item || kg <= 0) return;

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

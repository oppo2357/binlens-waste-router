export interface SurplusLot {
  id: string;
  donorName: string;
  itemSummary: string;
  weightKg: number;
  requiresColdChain: boolean;
  expiresInHours: number;
  distanceKm: number;
}

export interface RescuePartner {
  id: string;
  name: string;
  remainingCapacityKg: number;
  hasRefrigeration: boolean;
  maxRangeKm: number;
}

export interface RescueAssignment {
  lotId: string;
  donorName: string;
  itemSummary: string;
  partnerId: string;
  partnerName: string;
  assignedKg: number;
  expiresInHours: number;
  requiresColdChain: boolean;
  co2eAvoidedKg: number;
}

export interface CapacityUpgradeInsight {
  partnerId: string;
  partnerName: string;
  deltaKg: number;
  gainKg: number;
  co2eGainKg: number;
}

export interface RescuePlan {
  assignments: RescueAssignment[];
  unmatchedLots: { lotId: string; donorName: string; remainingKg: number; reason: string }[];
  totalRescuedKg: number;
  totalOfferedKg: number;
  diversionPct: number;
  totalCo2eAvoidedKg: number;
}

/**
 * Food waste full-lifecycle emission factor (~2.5 kg CO2e avoided per kg rescued food).
 * Source: FAO (2013) Food Wastage Footprint & WRAP UK lifecycle averages (2.1–3.1 kg CO2e/kg).
 */
export const FOOD_CO2E_PER_KG = 2.5;

export const SAMPLE_SURPLUS_LOTS: SurplusLot[] = [
  {
    id: 'LOT-101',
    donorName: 'Aoyama Bakery Co.',
    itemSummary: 'Unsold sourdough loaves & pastries',
    weightKg: 28,
    requiresColdChain: false,
    expiresInHours: 3,
    distanceKm: 1.8,
  },
  {
    id: 'LOT-102',
    donorName: 'Shibuya Bento Kitchen',
    itemSummary: 'Chilled bento trays (unopened, 4°C)',
    weightKg: 35,
    requiresColdChain: true,
    expiresInHours: 2,
    distanceKm: 2.4,
  },
  {
    id: 'LOT-103',
    donorName: 'GreenLeaf Grocer',
    itemSummary: 'Cosmetic-imperfect produce & leafy greens',
    weightKg: 44,
    requiresColdChain: true,
    expiresInHours: 6,
    distanceKm: 3.1,
  },
  {
    id: 'LOT-104',
    donorName: 'Campus Event Catering',
    itemSummary: 'Sealed sandwiches & packaged fruit cups',
    weightKg: 19,
    requiresColdChain: true,
    expiresInHours: 1.5,
    distanceKm: 4.0,
  },
];

export const SAMPLE_PARTNERS: RescuePartner[] = [
  {
    id: 'P-01',
    name: 'Harajuku Community Fridge',
    remainingCapacityKg: 45,
    hasRefrigeration: true,
    maxRangeKm: 3.5,
  },
  {
    id: 'P-02',
    name: 'Meguro Food Pantry',
    remainingCapacityKg: 55,
    hasRefrigeration: true,
    maxRangeKm: 5.0,
  },
  {
    id: 'P-03',
    name: 'Yoyogi Dry-Goods Shelter',
    remainingCapacityKg: 35,
    hasRefrigeration: false,
    maxRangeKm: 4.5,
  },
];

/**
 * Deterministic urgency-first constrained rescue matcher:
 * 1. Rejects invalid/NaN/non-positive or expired lots cleanly without NaN propagation.
 * 2. Sorts valid lots by earliest expiry (tie-break: cold-chain first, then larger mass).
 * 3. Preserves scarce partner resources:
 *    - Ambient lots prefer non-refrigerated partners first.
 *    - All lots prefer narrower `maxRangeKm` partners first so scarce long-range capacity stays
 *      available for distant lots (eliminates greedy long-range depletion failure!).
 * 4. Classifies unmatched lots into exact root causes (range vs refrigeration vs capacity).
 */
export function computeRescuePlan(lots: SurplusLot[], partners: RescuePartner[]): RescuePlan {
  const capMap = new Map<string, number>();
  for (const p of partners) {
    const cap = Number.isFinite(p.remainingCapacityKg) ? Math.max(0, p.remainingCapacityKg) : 0;
    capMap.set(p.id, cap);
  }

  const orderedLots = [...lots].sort((a, b) => {
    const ea = Number.isFinite(a.expiresInHours) ? a.expiresInHours : -1;
    const eb = Number.isFinite(b.expiresInHours) ? b.expiresInHours : -1;
    if (ea !== eb) return ea - eb;
    if (a.requiresColdChain !== b.requiresColdChain) return a.requiresColdChain ? -1 : 1;
    const wa = Number.isFinite(a.weightKg) ? a.weightKg : 0;
    const wb = Number.isFinite(b.weightKg) ? b.weightKg : 0;
    return wb - wa;
  });

  const assignments: RescueAssignment[] = [];
  const unmatchedLots: RescuePlan['unmatchedLots'] = [];
  let totalRescuedKg = 0;
  let totalOfferedKg = 0;

  for (const lot of orderedLots) {
    const validInputs =
      Number.isFinite(lot.weightKg) &&
      lot.weightKg > 0 &&
      Number.isFinite(lot.distanceKm) &&
      lot.distanceKm >= 0 &&
      Number.isFinite(lot.expiresInHours);

    if (!validInputs) {
      unmatchedLots.push({
        lotId: lot.id,
        donorName: lot.donorName,
        remainingKg: 0,
        reason: 'Invalid lot weight, distance, or expiry input',
      });
      continue;
    }

    const qty = lot.weightKg;
    totalOfferedKg += qty;

    if (lot.expiresInHours <= 0) {
      unmatchedLots.push({
        lotId: lot.id,
        donorName: lot.donorName,
        remainingKg: Number(qty.toFixed(1)),
        reason: 'Lot expired (safety window <= 0h)',
      });
      continue;
    }

    // Check dispatch reachability: assume conservative 15 km/h urban van/cargo-bike speed
    const minTransitHours = lot.distanceKm / 15;
    if (minTransitHours > lot.expiresInHours) {
      unmatchedLots.push({
        lotId: lot.id,
        donorName: lot.donorName,
        remainingKg: Number(qty.toFixed(1)),
        reason: `Unreachable before expiry (ETA ${minTransitHours.toFixed(1)}h > ${lot.expiresInHours}h window)`,
      });
      continue;
    }

    let remaining = qty;
    const inRangePartners = partners.filter((p) => Number.isFinite(p.maxRangeKm) && lot.distanceKm <= p.maxRangeKm);
    const coldCapableInRange = inRangePartners.filter((p) => !lot.requiresColdChain || p.hasRefrigeration);

    const eligible = coldCapableInRange
      .filter((p) => (capMap.get(p.id) ?? 0) > 1e-6)
      .sort((a, b) => {
        // 1. Preserve refrigerated space when lot is ambient
        if (!lot.requiresColdChain && a.hasRefrigeration !== b.hasRefrigeration) {
          return a.hasRefrigeration ? 1 : -1;
        }
        // 2. Consume narrower-range partners first so scarce long-range partners remain available for distant lots
        if (a.maxRangeKm !== b.maxRangeKm) {
          return a.maxRangeKm - b.maxRangeKm;
        }
        return (capMap.get(b.id) ?? 0) - (capMap.get(a.id) ?? 0);
      });

    for (const p of eligible) {
      if (remaining <= 1e-6) break;
      const avail = capMap.get(p.id) ?? 0;
      const take = Math.min(remaining, avail);
      if (take > 1e-6) {
        capMap.set(p.id, avail - take);
        remaining -= take;
        totalRescuedKg += take;
        assignments.push({
          lotId: lot.id,
          donorName: lot.donorName,
          itemSummary: lot.itemSummary,
          partnerId: p.id,
          partnerName: p.name,
          assignedKg: Number(take.toFixed(1)),
          expiresInHours: lot.expiresInHours,
          requiresColdChain: lot.requiresColdChain,
          co2eAvoidedKg: Number((take * FOOD_CO2E_PER_KG).toFixed(1)),
        });
      }
    }

    if (remaining > 0.01) {
      let reason: string;
      if (inRangePartners.length === 0) {
        reason = `No partner within ${lot.distanceKm} km range`;
      } else if (coldCapableInRange.length === 0) {
        reason = `No refrigerated partner within ${lot.distanceKm} km range`;
      } else {
        reason = lot.requiresColdChain
          ? 'In-range refrigerated partner capacity exhausted'
          : 'In-range partner capacity exhausted';
      }
      unmatchedLots.push({
        lotId: lot.id,
        donorName: lot.donorName,
        remainingKg: Number(remaining.toFixed(1)),
        reason,
      });
    }
  }

  return {
    assignments,
    unmatchedLots,
    totalRescuedKg: Number(totalRescuedKg.toFixed(1)),
    totalOfferedKg: Number(totalOfferedKg.toFixed(1)),
    diversionPct: totalOfferedKg > 0 ? Math.round((totalRescuedKg / totalOfferedKg) * 100) : 0,
    totalCo2eAvoidedKg: Number((totalRescuedKg * FOOD_CO2E_PER_KG).toFixed(1)),
  };
}

/**
 * Civic infrastructure counterfactual: computes which partner's +deltaKg capacity expansion
 * unlocks the largest additional rescued food mass and CO2e diversion.
 */
export function capacityUpgradeInsights(
  lots: SurplusLot[],
  partners: RescuePartner[],
  deltaKg = 20,
): CapacityUpgradeInsight[] {
  const base = computeRescuePlan(lots, partners).totalRescuedKg;
  return partners
    .map((p) => {
      const upgraded = partners.map((q) =>
        q.id === p.id ? { ...q, remainingCapacityKg: q.remainingCapacityKg + deltaKg } : q,
      );
      const next = computeRescuePlan(lots, upgraded).totalRescuedKg;
      const gainKg = Number(Math.max(0, next - base).toFixed(1));
      return {
        partnerId: p.id,
        partnerName: p.name,
        deltaKg,
        gainKg,
        co2eGainKg: Number((gainKg * FOOD_CO2E_PER_KG).toFixed(1)),
      };
    })
    .sort((a, b) => b.gainKg - a.gainKg);
}

function csvSafeCell(value: string | number): string {
  let s = String(value);
  // Neutralize Excel/Sheets CSV formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Exports an RFC 4180 CRLF CSV manifest with UTF-8 BOM (Excel Japanese-safe),
 * formula-injection escaping, and both matched and unmatched lot rows.
 */
export function exportRescuePlanCsv(plan: RescuePlan): string {
  const header = 'Status,LotID,Donor,Items,Partner,AssignedKg,ExpiresHours,ColdChain,CO2eAvoidedKg,Notes';
  const matchedRows = plan.assignments.map((a) =>
    [
      'ASSIGNED',
      csvSafeCell(a.lotId),
      csvSafeCell(a.donorName),
      csvSafeCell(a.itemSummary),
      csvSafeCell(a.partnerName),
      a.assignedKg,
      a.expiresInHours,
      a.requiresColdChain ? 'YES' : 'NO',
      a.co2eAvoidedKg,
      '""',
    ].join(','),
  );
  const unmatchedRows = plan.unmatchedLots.map((u) =>
    [
      'UNMATCHED',
      csvSafeCell(u.lotId),
      csvSafeCell(u.donorName),
      '""',
      '""',
      u.remainingKg,
      '',
      '',
      0,
      csvSafeCell(u.reason),
    ].join(','),
  );
  return '\uFEFF' + [header, ...matchedRows, ...unmatchedRows].join('\r\n');
}

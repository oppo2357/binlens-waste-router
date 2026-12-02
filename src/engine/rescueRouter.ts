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

export interface RescuePlan {
  assignments: RescueAssignment[];
  unmatchedLots: { lotId: string; donorName: string; remainingKg: number; reason: string }[];
  totalRescuedKg: number;
  totalOfferedKg: number;
  diversionPct: number;
  totalCo2eAvoidedKg: number;
}

/** Food waste landfill emission factor (~2.5 kg CO2e avoided per kg rescued food). */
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
 * 1. Sorts lots by earliest expiry (tie-break: cold-chain first, then larger mass).
 * 2. Matches each lot only to eligible partners respecting cold-chain & maxRangeKm.
 * 3. Prefers non-refrigerated partners for ambient lots to preserve scarce cold-chain capacity!
 */
export function computeRescuePlan(lots: SurplusLot[], partners: RescuePartner[]): RescuePlan {
  const capMap = new Map<string, number>();
  for (const p of partners) {
    capMap.set(p.id, Math.max(0, p.remainingCapacityKg));
  }

  const orderedLots = [...lots].sort((a, b) => {
    if (a.expiresInHours !== b.expiresInHours) return a.expiresInHours - b.expiresInHours;
    if (a.requiresColdChain !== b.requiresColdChain) return a.requiresColdChain ? -1 : 1;
    return b.weightKg - a.weightKg;
  });

  const assignments: RescueAssignment[] = [];
  const unmatchedLots: RescuePlan['unmatchedLots'] = [];
  let totalRescuedKg = 0;
  let totalOfferedKg = 0;

  for (const lot of orderedLots) {
    const qty = Math.max(0, lot.weightKg);
    totalOfferedKg += qty;
    let remaining = qty;

    const eligible = partners
      .filter((p) => {
        if ((capMap.get(p.id) ?? 0) <= 0) return false;
        if (lot.requiresColdChain && !p.hasRefrigeration) return false;
        if (lot.distanceKm > p.maxRangeKm) return false;
        return true;
      })
      .sort((a, b) => {
        // Preserve cold-chain space when lot is ambient!
        if (!lot.requiresColdChain && a.hasRefrigeration !== b.hasRefrigeration) {
          return a.hasRefrigeration ? 1 : -1;
        }
        return (capMap.get(b.id) ?? 0) - (capMap.get(a.id) ?? 0);
      });

    for (const p of eligible) {
      if (remaining <= 0) break;
      const avail = capMap.get(p.id) ?? 0;
      const take = Math.min(remaining, avail);
      if (take > 0) {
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
      const reason = lot.requiresColdChain
        ? 'Insufficient in-range refrigerated partner capacity'
        : 'Insufficient in-range partner capacity';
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

export function exportRescuePlanCsv(plan: RescuePlan): string {
  const header = 'LotID,Donor,Items,Partner,AssignedKg,ExpiresHours,ColdChain,CO2eAvoidedKg';
  const rows = plan.assignments.map((a) =>
    [
      a.lotId,
      `"${a.donorName.replace(/"/g, '""')}"`,
      `"${a.itemSummary.replace(/"/g, '""')}"`,
      `"${a.partnerName.replace(/"/g, '""')}"`,
      a.assignedKg,
      a.expiresInHours,
      a.requiresColdChain ? 'YES' : 'NO',
      a.co2eAvoidedKg,
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

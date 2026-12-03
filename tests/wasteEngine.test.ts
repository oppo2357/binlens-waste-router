import { describe, expect, it } from 'vitest';
import { WASTE_ITEMS, searchWasteItems } from '../src/data/rules';
import {
  SAMPLE_PARTNERS,
  SAMPLE_SURPLUS_LOTS,
  capacityUpgradeInsights,
  computeRescuePlan,
  exportRescuePlanCsv,
} from '../src/engine/rescueRouter';

describe('BinLens municipal sorting rules', () => {
  it('differentiates greasy pizza box accurately across Tokyo, SF, Berlin, and London', () => {
    const pizza = WASTE_ITEMS.find((i) => i.id === 'greasy-pizza-box')!;
    expect(pizza.rules.sf.stream).toBe('compost');
    expect(pizza.rules.tokyo.stream).toBe('residual');
    expect(pizza.rules.berlin.stream).toBe('residual');
    expect(pizza.rules.london.stream).toBe('residual');
  });

  it('enforces Tokyo 3-part PET separation vs SF cap-on vs Berlin Pfand', () => {
    const pet = WASTE_ITEMS.find((i) => i.id === 'pet-bottle')!;
    expect(pet.rules.tokyo.prepSteps.length).toBeGreaterThanOrEqual(3);
    expect(pet.rules.sf.prepSteps.join(' ').toLowerCase()).toContain('cap');
    expect(pet.rules.berlin.binName.toLowerCase()).toContain('pfand');
  });

  it('flags lithium batteries as hazard across all four cities', () => {
    const batt = WASTE_ITEMS.find((i) => i.id === 'lithium-battery')!;
    expect(batt.contaminationRisk).toBe('high');
    (['tokyo', 'sf', 'berlin', 'london'] as const).forEach((city) => {
      expect(batt.rules[city].stream).toBe('hazard');
    });
  });

  it('supports bilingual English and Japanese alias search', () => {
    expect(searchWasteItems('ペットボトル').some((i) => i.id === 'pet-bottle')).toBe(true);
    expect(searchWasteItems('battery').some((i) => i.id === 'lithium-battery')).toBe(true);
    expect(searchWasteItems('', 'Electronics & Hazard').length).toBe(2);
  });
});

describe('BinLens constrained surplus rescue router', () => {
  it('matches all sample lots within cold-chain and distance limits with 100% diversion', () => {
    const plan = computeRescuePlan(SAMPLE_SURPLUS_LOTS, SAMPLE_PARTNERS);
    expect(plan.diversionPct).toBe(100);
    expect(plan.unmatchedLots.length).toBe(0);
    expect(plan.totalRescuedKg).toBe(126);
    expect(plan.totalCo2eAvoidedKg).toBe(315);
  });

  it('preserves scarce long-range partners for distant lots (100% diversion vs naive 69% greedy failure)', () => {
    const lots = [
      { id: 'A', donorName: 'Near Deli', itemSummary: 'Salads', weightKg: 40, requiresColdChain: true, expiresInHours: 1, distanceKm: 1.0 },
      { id: 'B', donorName: 'Far Kitchen', itemSummary: 'Bento', weightKg: 40, requiresColdChain: true, expiresInHours: 2, distanceKm: 4.0 },
    ];
    const partners = [
      { id: 'P-01', name: 'Local Fridge', remainingCapacityKg: 45, hasRefrigeration: true, maxRangeKm: 3.5 },
      { id: 'P-02', name: 'Regional Hub', remainingCapacityKg: 55, hasRefrigeration: true, maxRangeKm: 5.0 },
    ];
    const plan = computeRescuePlan(lots, partners);
    expect(plan.diversionPct).toBe(100);
    expect(plan.unmatchedLots.length).toBe(0);
    expect(plan.assignments.find((a) => a.lotId === 'A')?.partnerId).toBe('P-01');
    expect(plan.assignments.find((a) => a.lotId === 'B')?.partnerId).toBe('P-02');
  });

  it('rejects expired and NaN lots cleanly without NaN KPI propagation and distinguishes failure causes', () => {
    const lots = [
      { id: 'EXP', donorName: 'Old Cafe', itemSummary: 'Milk', weightKg: 10, requiresColdChain: true, expiresInHours: 0, distanceKm: 1 },
      { id: 'NAN', donorName: 'Bad Form', itemSummary: 'Item', weightKg: Number.NaN, requiresColdChain: false, expiresInHours: 2, distanceKm: Number.NaN },
      { id: 'FAR', donorName: 'Outskirts', itemSummary: 'Meals', weightKg: 15, requiresColdChain: true, expiresInHours: 3, distanceKm: 12 },
    ];
    const plan = computeRescuePlan(lots, SAMPLE_PARTNERS);
    expect(Number.isNaN(plan.diversionPct)).toBe(false);
    expect(plan.unmatchedLots.length).toBe(3);
    expect(plan.unmatchedLots.find((u) => u.lotId === 'EXP')?.reason).toContain('expired');
    expect(plan.unmatchedLots.find((u) => u.lotId === 'FAR')?.reason).toContain('range');
  });

  it('never assigns cold-chain lots to non-refrigerated partners', () => {
    const coldLot = [
      { id: 'L1', donorName: 'Sushi Prep', itemSummary: 'Chilled fish trays', weightKg: 20, requiresColdChain: true, expiresInHours: 1, distanceKm: 1.0 },
    ];
    const dryOnly = [
      { id: 'P1', name: 'Dry Pantry', remainingCapacityKg: 100, hasRefrigeration: false, maxRangeKm: 10 },
    ];
    const plan = computeRescuePlan(coldLot, dryOnly);
    expect(plan.assignments.length).toBe(0);
    expect(plan.unmatchedLots[0].reason).toContain('refrigerated');
  });

  it('computes counterfactual capacity ROI insights and exports formula-safe UTF-8 BOM CRLF CSV including unmatched rows', () => {
    const surgeLots = [
      ...SAMPLE_SURPLUS_LOTS,
      { id: 'LOT-200', donorName: '=SUM(A1:A2)', itemSummary: 'Chilled wraps', weightKg: 25, requiresColdChain: true, expiresInHours: 2, distanceKm: 4.2 },
    ];
    const plan = computeRescuePlan(surgeLots, SAMPLE_PARTNERS);
    expect(plan.unmatchedLots.length).toBeGreaterThan(0);

    const insights = capacityUpgradeInsights(surgeLots, SAMPLE_PARTNERS, 20);
    expect(['P-01', 'P-02']).toContain(insights[0].partnerId);
    expect(insights[0].gainKg).toBe(20);

    const csv = exportRescuePlanCsv(plan);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv).toContain("\"'=SUM(A1:A2)\"");
    expect(csv).toContain('UNMATCHED');
  });
});

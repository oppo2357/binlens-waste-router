import { describe, expect, it } from 'vitest';
import { WASTE_ITEMS, searchWasteItems } from '../src/data/rules';
import {
  SAMPLE_PARTNERS,
  SAMPLE_SURPLUS_LOTS,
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

  it('never assigns cold-chain lots to non-refrigerated partners', () => {
    const coldLot = [
      {
        id: 'L1',
        donorName: 'Sushi Prep',
        itemSummary: 'Chilled fish trays',
        weightKg: 20,
        requiresColdChain: true,
        expiresInHours: 1,
        distanceKm: 1.0,
      },
    ];
    const dryOnly = [
      { id: 'P1', name: 'Dry Pantry', remainingCapacityKg: 100, hasRefrigeration: false, maxRangeKm: 10 },
    ];
    const plan = computeRescuePlan(coldLot, dryOnly);
    expect(plan.assignments.length).toBe(0);
    expect(plan.unmatchedLots.length).toBe(1);
    expect(plan.unmatchedLots[0].reason).toContain('refrigerated');
  });

  it('preserves scarce refrigerated capacity by routing ambient bakery lots to dry shelters first', () => {
    const lots = [
      { id: 'AMB', donorName: 'Bakery', itemSummary: 'Bread', weightKg: 20, requiresColdChain: false, expiresInHours: 1, distanceKm: 1 },
      { id: 'CLD', donorName: 'Kitchen', itemSummary: 'Bento', weightKg: 20, requiresColdChain: true, expiresInHours: 2, distanceKm: 1 },
    ];
    const partners = [
      { id: 'COLD-P', name: 'Cold Hub', remainingCapacityKg: 20, hasRefrigeration: true, maxRangeKm: 5 },
      { id: 'DRY-P', name: 'Dry Shelter', remainingCapacityKg: 20, hasRefrigeration: false, maxRangeKm: 5 },
    ];
    const plan = computeRescuePlan(lots, partners);
    expect(plan.diversionPct).toBe(100);
    const ambAssign = plan.assignments.find((a) => a.lotId === 'AMB')!;
    const cldAssign = plan.assignments.find((a) => a.lotId === 'CLD')!;
    expect(ambAssign.partnerId).toBe('DRY-P');
    expect(cldAssign.partnerId).toBe('COLD-P');
  });

  it('exports valid RFC-friendly CSV manifest', () => {
    const plan = computeRescuePlan(SAMPLE_SURPLUS_LOTS, SAMPLE_PARTNERS);
    const csv = exportRescuePlanCsv(plan);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toContain('CO2eAvoidedKg');
    expect(lines.length).toBe(plan.assignments.length + 1);
  });
});

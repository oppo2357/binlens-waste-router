export type CityId = 'tokyo' | 'sf' | 'berlin' | 'london';

export type StreamKind = 'recycle' | 'compost' | 'plastics' | 'residual' | 'hazard';

export interface CityProfile {
  id: CityId;
  name: string;
  authority: string;
  shortNote: string;
}

export interface CityRule {
  binName: string;
  stream: StreamKind;
  prepSteps: string[];
  contaminationNote: string;
}

export interface WasteItem {
  id: string;
  name: string;
  aliases: string[];
  category: 'Beverage' | 'Food & Paper' | 'Plastics' | 'Electronics & Hazard' | 'Metals & Glass';
  avgWeightKg: number;
  co2eSavedPerKg: number;
  contaminationRisk: 'low' | 'medium' | 'high';
  rules: Record<CityId, CityRule>;
}

export const CITIES: CityProfile[] = [
  {
    id: 'tokyo',
    name: 'Tokyo (Shibuya)',
    authority: 'Shibuya-ku Municipal Rules',
    shortNote: 'Strict 3-part PET separation; plastics separated from burnables.',
  },
  {
    id: 'sf',
    name: 'San Francisco',
    authority: 'Recology 3-Bin System',
    shortNote: 'Food-soiled paper goes in green Compost; caps stay on PET bottles.',
  },
  {
    id: 'berlin',
    name: 'Berlin',
    authority: 'BSR Wertstofftonne & Pfand',
    shortNote: 'Deposit bottles return to Pfand; packaging enters Gelbe Tonne.',
  },
  {
    id: 'london',
    name: 'London',
    authority: 'Mixed Dry Recycling + Food Caddy',
    shortNote: 'Clean rigid plastics & paper in dry recycling; films returned to store.',
  },
];

export const WASTE_ITEMS: WasteItem[] = [
  {
    id: 'pet-bottle',
    name: 'PET Beverage Bottle (Water / Tea)',
    aliases: ['plastic bottle', 'water bottle', 'soda bottle', 'ペットボトル'],
    category: 'Beverage',
    avgWeightKg: 0.032,
    co2eSavedPerKg: 2.1,
    contaminationRisk: 'medium',
    rules: {
      tokyo: {
        binName: 'PET Bottles (Resource)',
        stream: 'recycle',
        prepSteps: ['Twist off plastic cap -> Plastics bin', 'Peel off wrap label -> Plastics bin', 'Quick water rinse & flatten horizontally'],
        contaminationNote: 'Leaving caps or labels forces manual line stops at Japanese PET flake sorters.',
      },
      sf: {
        binName: 'Blue Recycling',
        stream: 'recycle',
        prepSteps: ['Empty liquid completely', 'Keep plastic cap screwed ON bottle', 'Place loose (never bagged) in Blue bin'],
        contaminationNote: 'Loose caps under 2 inches fall through MRF sorting screens into landfill residue.',
      },
      berlin: {
        binName: 'Pfand Return Machine (€0.25)',
        stream: 'recycle',
        prepSteps: ['Do NOT crush (barcode must stay readable)', 'Keep cap attached', 'Return to supermarket Pfand reverse-vending machine'],
        contaminationNote: 'Crushing damages the DPG Pfand symbol and forfeits both deposit and high-grade loop.',
      },
      london: {
        binName: 'Dry Mixed Recycling',
        stream: 'recycle',
        prepSteps: ['Empty & quick rinse', 'Squash to save space and replace cap', 'Place loose in recycling bin'],
        contaminationNote: 'Residual liquid soaks nearby cardboard in mixed dry collection trucks.',
      },
    },
  },
  {
    id: 'greasy-pizza-box',
    name: 'Greasy Pizza Box',
    aliases: ['pizza', 'cardboard greasy', 'oil stained box', 'ピザ箱'],
    category: 'Food & Paper',
    avgWeightKg: 0.24,
    co2eSavedPerKg: 0.9,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'Burnable (Combustible)',
        stream: 'residual',
        prepSteps: ['Tear off clean lid for Cardboard bundle if spotless', 'Fold greasy bottom into Burnable bag'],
        contaminationNote: 'Oil binds to paper pulp fibers and ruins recycled linerboard batches.',
      },
      sf: {
        binName: 'Green Compost',
        stream: 'compost',
        prepSteps: ['Remove any plastic pizza table', 'Place entire greasy box in Green Compost bin'],
        contaminationNote: 'Never put oil-soaked cardboard in Blue Recycling; industrial composting breaks it down cleanly.',
      },
      berlin: {
        binName: 'Restmüll (Residual)',
        stream: 'residual',
        prepSteps: ['Separate unsoiled lid for Blaue Tonne if clean', 'Dispose greasy base in Restmüll'],
        contaminationNote: 'Food grease contaminates Blaue Tonne paper mills and is excluded from Berlin Biotonne.',
      },
      london: {
        binName: 'General Waste (Base) / Recycling (Clean Lid)',
        stream: 'residual',
        prepSteps: ['Tear off clean lid -> Dry Recycling', 'Put cheese/grease-stained base -> General Waste'],
        contaminationNote: 'Greasy boxes are one of the top reasons UK paper bales get rejected.',
      },
    },
  },
  {
    id: 'lithium-battery',
    name: 'Lithium-Ion Battery / Power Bank / Vape',
    aliases: ['battery', 'power bank', 'li-ion', 'phone battery', 'モバイルバッテリー', '電池'],
    category: 'Electronics & Hazard',
    avgWeightKg: 0.16,
    co2eSavedPerKg: 4.8,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'JBRC Drop-Off Box (Electronics Store)',
        stream: 'hazard',
        prepSteps: ['Tape over metal terminals with vinyl tape', 'NEVER place in Burnable or Non-burnable bags', 'Drop at Bic Camera / Yodobashi / Ward Office JBRC box'],
        contaminationNote: 'Crushed Li-ion cells cause thermal runaway fires inside garbage compactor trucks.',
      },
      sf: {
        binName: 'Household Hazardous Waste / Retail Drop-Off',
        stream: 'hazard',
        prepSteps: ['Tape battery terminals', 'Place in clear bag', 'Drop at Recology HHW or participating hardware store'],
        contaminationNote: 'Lithium batteries are the #1 cause of MRF sorting facility fires across North America.',
      },
      berlin: {
        binName: 'Supermarket Batterie-Sammelbox',
        stream: 'hazard',
        prepSteps: ['Tape exposed poles', 'Drop free at any supermarket or drugstore selling batteries'],
        contaminationNote: 'Illegal and fire-hazardous in Restmüll or Gelbe Tonne.',
      },
      london: {
        binName: 'Supermarket Battery Bin / WEEE Point',
        stream: 'hazard',
        prepSteps: ['Keep dry and tape terminals', 'Return to retail battery tube or council WEEE bank'],
        contaminationNote: 'Compacted cells ignite waste trucks and recycling centers.',
      },
    },
  },
  {
    id: 'coffee-cup',
    name: 'Takeaway Paper Coffee Cup + Lid',
    aliases: ['paper cup', 'latte cup', 'starbucks cup', 'コーヒーカップ'],
    category: 'Beverage',
    avgWeightKg: 0.018,
    co2eSavedPerKg: 1.1,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'Burnable (Cup) + Plastics (Lid)',
        stream: 'residual',
        prepSteps: ['Rinse & put plastic lid in Plastics bin', 'Put PE-lined paper cup in Burnable'],
        contaminationNote: 'Inner polyethylene waterproof lining prevents standard paper recycling.',
      },
      sf: {
        binName: 'Green Compost (BPI Cup) or Landfill (PE Cup)',
        stream: 'compost',
        prepSteps: ['Snap off plastic lid -> Blue Recycling', 'Check cup bottom for BPI Compostable -> Green Compost; otherwise Black bin'],
        contaminationNote: 'Conventional plastic-lined paper cups contaminate Blue paper streams.',
      },
      berlin: {
        binName: 'Restmüll (Cup) + Gelbe Tonne (Lid)',
        stream: 'residual',
        prepSteps: ['Separate plastic lid -> Gelbe Tonne', 'Put coated paper cup -> Restmüll'],
        contaminationNote: 'Composite paper-plastic cups do not pulp cleanly in Blaue Tonne.',
      },
      london: {
        binName: 'Café Cup Take-Back Bin / General Waste',
        stream: 'residual',
        prepSteps: ['Recycle rigid plastic lid in Dry Recycling', 'Drop cup at specialist café cup-collection bin; otherwise General Waste'],
        contaminationNote: 'Standard kerbside paper mills reject plastic-lined takeaway cups.',
      },
    },
  },
  {
    id: 'aluminum-can',
    name: 'Aluminum Drink Can',
    aliases: ['soda can', 'beer can', 'tin can', 'アルミ缶'],
    category: 'Metals & Glass',
    avgWeightKg: 0.015,
    co2eSavedPerKg: 9.1,
    contaminationRisk: 'low',
    rules: {
      tokyo: {
        binName: 'Cans (Resource Collection)',
        stream: 'recycle',
        prepSteps: ['Empty & quick rinse', 'Do not place cigarette butts inside', 'Put in designated Cans crate/bag'],
        contaminationNote: 'Recycling aluminum saves ~95% of energy vs primary smelting.',
      },
      sf: {
        binName: 'Blue Recycling (or CRV Return)',
        stream: 'recycle',
        prepSteps: ['Empty completely', 'Place loose in Blue bin or redeem California CRV'],
        contaminationNote: 'High-value metal stream; keep food residue out.',
      },
      berlin: {
        binName: 'Pfand Return Machine (€0.25)',
        stream: 'recycle',
        prepSteps: ['Do NOT crush barcode', 'Return to supermarket Pfand machine'],
        contaminationNote: 'Intact DPG symbol is required for deposit return.',
      },
      london: {
        binName: 'Dry Mixed Recycling',
        stream: 'recycle',
        prepSteps: ['Empty & quick rinse', 'Place loose in recycling bin'],
        contaminationNote: 'Eddy-current separators recover aluminum cans with high purity.',
      },
    },
  },
  {
    id: 'black-plastic-tray',
    name: 'Black Plastic Takeout Tray',
    aliases: ['bento box', 'black tray', 'sushi tray', '弁当容器', '黒プラスチック'],
    category: 'Plastics',
    avgWeightKg: 0.042,
    co2eSavedPerKg: 1.5,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'Plastics Resource (if clean) / Burnable (if oily)',
        stream: 'plastics',
        prepSteps: ['Wipe/rinse oil completely', 'Look for プラ mark -> Plastics bin', 'If heavy sauce won’t wash off -> Burnable'],
        contaminationNote: 'Food oil ruins plastic recycling bales; clean rinse is mandatory.',
      },
      sf: {
        binName: 'Black Landfill Bin',
        stream: 'residual',
        prepSteps: ['Empty food scraps into Green Compost', 'Place black plastic tray in Black Landfill bin'],
        contaminationNote: 'Carbon-black pigment absorbs near-infrared optical sorter beams, making it invisible to MRFs.',
      },
      berlin: {
        binName: 'Gelbe Tonne / Wertstofftonne',
        stream: 'plastics',
        prepSteps: ['Scrape spoon-clean (löffelrein)', 'Separate film lid from tray before dropping in Gelbe Tonne'],
        contaminationNote: 'Nested/attached multi-polymer lids confuse optical resin scanners.',
      },
      london: {
        binName: 'General Waste (Most Boroughs)',
        stream: 'residual',
        prepSteps: ['Scrape food into Food Caddy', 'Place black plastic tray in General Waste unless borough accepts NIR-detectable black trays'],
        contaminationNote: 'Conventional carbon-black trays are missed by UK optical sorting lines.',
      },
    },
  },
  {
    id: 'milk-carton',
    name: 'Paper Milk Carton (Gable-Top)',
    aliases: ['milk', 'juice carton', 'tetrapak', '牛乳パック'],
    category: 'Beverage',
    avgWeightKg: 0.034,
    co2eSavedPerKg: 1.4,
    contaminationRisk: 'medium',
    rules: {
      tokyo: {
        binName: 'Paper Packs (Supermarket Box / Resource)',
        stream: 'recycle',
        prepSteps: ['Rinse inside clean', 'Cut open flat along seam', 'Dry and bundle (white-lined cartons only; foil-lined go to Burnable)'],
        contaminationNote: 'Foil-lined sake/juice cartons belong in Burnable, not white-pulp milk carton streams.',
      },
      sf: {
        binName: 'Blue Recycling',
        stream: 'recycle',
        prepSteps: ['Empty & quick rinse', 'Leave cap on and place loose in Blue bin'],
        contaminationNote: 'Spoiled milk inside cartons ruins adjacent dry paper.',
      },
      berlin: {
        binName: 'Gelbe Tonne (Getränkekarton)',
        stream: 'plastics',
        prepSteps: ['Empty completely and flatten', 'Place in Gelbe Tonne (NOT Blaue Tonne paper!)'],
        contaminationNote: 'Drink cartons are composite packaging and must go in Gelbe Tonne, not paper.',
      },
      london: {
        binName: 'Dry Mixed Recycling / Bring Bank',
        stream: 'recycle',
        prepSteps: ['Empty, rinse, squash flat', 'Check borough kerbside acceptance or drop at Tetra Pak bank'],
        contaminationNote: 'Unrinsed dairy cartons contaminate paper fibers.',
      },
    },
  },
  {
    id: 'plastic-film-bag',
    name: 'Soft Plastic Shopping Bag / Stretch Film',
    aliases: ['grocery bag', 'poly bag', 'bubble wrap', 'レジ袋', 'ビニール袋'],
    category: 'Plastics',
    avgWeightKg: 0.012,
    co2eSavedPerKg: 1.8,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'Plastics Resource (プラ)',
        stream: 'plastics',
        prepSteps: ['Confirm プラ mark and ensure dry & clean', 'Do not tie in tight knots around non-plastics'],
        contaminationNote: 'Dirty food wrap with grease goes in Burnable.',
      },
      sf: {
        binName: 'Blue Recycling (Bagged Together) or Store Drop-Off',
        stream: 'plastics',
        prepSteps: ['Stuff clean dry plastic bags into ONE single tied plastic bag', 'Never drop loose floating film into Blue bin'],
        contaminationNote: 'Loose plastic film wraps around MRF rotating star-screens and shuts down entire plants.',
      },
      berlin: {
        binName: 'Gelbe Tonne',
        stream: 'plastics',
        prepSteps: ['Empty completely', 'Place loose in Gelbe Tonne'],
        contaminationNote: 'Never put plastic bags inside Biotonne compost!',
      },
      london: {
        binName: 'Supermarket Soft-Plastic Drop-Off',
        stream: 'plastics',
        prepSteps: ['Keep clean and dry', 'Return to front-of-store soft-plastic collection (NOT kerbside wheelie bin)'],
        contaminationNote: 'Kerbside sorting machinery jams on soft film bags.',
      },
    },
  },
  {
    id: 'coffee-grounds',
    name: 'Used Coffee Grounds & Paper Filter',
    aliases: ['espresso', 'tea bag', 'organic', 'コーヒーかす'],
    category: 'Food & Paper',
    avgWeightKg: 0.085,
    co2eSavedPerKg: 0.75,
    contaminationRisk: 'low',
    rules: {
      tokyo: {
        binName: 'Burnable (Drain Moisture Well)',
        stream: 'residual',
        prepSteps: ['Squeeze/drain water thoroughly before bagging', 'Keep paper filter together with grounds'],
        contaminationNote: 'Excess water in kitchen waste lowers incinerator efficiency and increases municipal fuel burn.',
      },
      sf: {
        binName: 'Green Compost',
        stream: 'compost',
        prepSteps: ['Drop grounds + unbleached paper filter directly into Green Compost'],
        contaminationNote: 'Diverting organics from landfill prevents potent methane emissions.',
      },
      berlin: {
        binName: 'Biotonne (Organic)',
        stream: 'compost',
        prepSteps: ['Place grounds + paper filter loose or in paper bag (never plastic) in Biotonne'],
        contaminationNote: 'Even "biodegradable" plastic bags are banned in Berlin Biotonne.',
      },
      london: {
        binName: 'Food Waste Caddy',
        stream: 'compost',
        prepSteps: ['Place grounds + paper filter (check tea bags are plastic-free) in Food Caddy'],
        contaminationNote: 'Anaerobic digestion turns coffee grounds into biogas and fertilizer.',
      },
    },
  },
  {
    id: 'glass-jar',
    name: 'Glass Jam / Sauce Jar + Metal Lid',
    aliases: ['glass bottle', 'jar', 'ガラス瓶'],
    category: 'Metals & Glass',
    avgWeightKg: 0.28,
    co2eSavedPerKg: 0.55,
    contaminationRisk: 'low',
    rules: {
      tokyo: {
        binName: 'Glass Bottles (Resource)',
        stream: 'recycle',
        prepSteps: ['Remove metal lid -> Non-burnable / Metal', 'Rinse jar clean (paper label can stay)', 'Place gently in Bottles crate'],
        contaminationNote: 'Broken glass or Pyrex heat-resistant glass must NOT enter bottle recycling.',
      },
      sf: {
        binName: 'Blue Recycling',
        stream: 'recycle',
        prepSteps: ['Empty & quick rinse', 'Metal lid can be placed separately or loosely in Blue bin'],
        contaminationNote: 'Ceramics and window glass melt at different temps and spoil cullet.',
      },
      berlin: {
        binName: 'Altglascontainer (Color-Sorted)',
        stream: 'recycle',
        prepSteps: ['Sort strictly by White / Green / Brown container (blue glass -> Green)', 'Metal lid -> Gelbe Tonne', 'Respect quiet hours (07:00-20:00)'],
        contaminationNote: 'Wrong color glass ruins clear-flint remelting batches.',
      },
      london: {
        binName: 'Dry Mixed Recycling / Glass Bank',
        stream: 'recycle',
        prepSteps: ['Rinse out food residue', 'Replace metal lid loosely (or recycle lid separately)'],
        contaminationNote: 'Keep drinking glasses and Pyrex out of packaging glass.',
      },
    },
  },
  {
    id: 'usb-cable',
    name: 'Broken USB Cable / Small Charger',
    aliases: ['charger', 'cable', 'cord', 'earbuds', '充電ケーブル'],
    category: 'Electronics & Hazard',
    avgWeightKg: 0.09,
    co2eSavedPerKg: 3.4,
    contaminationRisk: 'high',
    rules: {
      tokyo: {
        binName: 'Small Appliances Collection Box (小型家電)',
        stream: 'hazard',
        prepSteps: ['Drop into ward-office / library Small Appliances box for copper & rare-metal recovery'],
        contaminationNote: 'Cables tangle sorting drums if tossed into plastics.',
      },
      sf: {
        binName: 'E-Waste Drop-Off (Never Blue Bin)',
        stream: 'hazard',
        prepSteps: ['Bundle cord and drop at Goodwill/Best Buy/Recology e-waste'],
        contaminationNote: 'Cords are "tanglers" that wrap around MRF shafts and require dangerous manual cutting.',
      },
      berlin: {
        binName: 'BSR Recyclinghof / Electronics Retailer',
        stream: 'hazard',
        prepSteps: ['Retailers >400 m² must accept small e-waste (<25 cm) free without purchase'],
        contaminationNote: 'Illegal to put WEEE electronics in Restmüll.',
      },
      london: {
        binName: 'Small WEEE Bank / Retailer Take-Back',
        stream: 'hazard',
        prepSteps: ['Drop at council small-electricals pink/blue bank or retailer WEEE box'],
        contaminationNote: 'Recovers copper and prevents heavy-metal leaching.',
      },
    },
  },
  {
    id: 'styrofoam-meat-tray',
    name: 'White Foam Food Tray (EPS / Styrofoam)',
    aliases: ['styrofoam', 'foam tray', 'meat tray', '食品トレイ', '発泡スチロール'],
    category: 'Plastics',
    avgWeightKg: 0.014,
    co2eSavedPerKg: 1.9,
    contaminationRisk: 'medium',
    rules: {
      tokyo: {
        binName: 'Supermarket Foam Tray Box (Clean) / Plastics',
        stream: 'plastics',
        prepSteps: ['Wash completely free of meat juices & dry', 'Drop white trays at supermarket recycling box (colored/dirty -> Plastics or Burnable)'],
        contaminationNote: 'Clean supermarket EPS trays achieve near-100% tray-to-tray recycling in Japan.',
      },
      sf: {
        binName: 'Black Landfill Bin',
        stream: 'residual',
        prepSteps: ['Dispose in Black bin (foam foodware is banned/non-recyclable kerbside in SF)'],
        contaminationNote: 'Expanded polystyrene shatters into beads that contaminate paper and glass streams.',
      },
      berlin: {
        binName: 'Gelbe Tonne',
        stream: 'plastics',
        prepSteps: ['Empty & wipe clean', 'Place in Gelbe Tonne'],
        contaminationNote: 'Absorbent meat pads underneath belong in Restmüll.',
      },
      london: {
        binName: 'General Waste',
        stream: 'residual',
        prepSteps: ['Remove meat pad & put EPS foam tray in General Waste'],
        contaminationNote: 'Expanded polystyrene is not accepted in UK kerbside recycling.',
      },
    },
  },
];

export function searchWasteItems(query: string, category: string = 'All'): WasteItem[] {
  const q = query.trim().toLowerCase();
  return WASTE_ITEMS.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });
}

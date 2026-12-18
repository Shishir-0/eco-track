import {
  ChallengeFrequency,
  ChallengeLifecycleStatus,
  PlasticCategory,
  PrismaClient,
  WasteStream,
} from '@prisma/client';

const globalForCatalog = globalThis as unknown as {
  ecotrackCatalogPromise?: Promise<void>;
};

const STARTER_INSTITUTIONS = [
  {
    name: 'EcoTrack Community Network',
    slug: 'ecotrack-community',
    type: 'COMMUNITY',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    latitude: 12.9716,
    longitude: 77.5946,
    departments: [{ name: 'General Community', code: 'GEN' }],
  },
  {
    name: 'Green Valley Institute of Technology',
    slug: 'green-valley-institute',
    type: 'COLLEGE',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    latitude: 12.9716,
    longitude: 77.5946,
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE' },
      { name: 'Environmental Engineering', code: 'ENV' },
      { name: 'Mechanical Engineering', code: 'MECH' },
    ],
  },
  {
    name: 'Riverfront Sustainability Campus',
    slug: 'riverfront-sustainability-campus',
    type: 'UNIVERSITY',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    latitude: 18.5204,
    longitude: 73.8567,
    departments: [{ name: 'Campus Operations', code: 'OPS' }],
  },
] as const;

const PRODUCT_CATALOG = [
  {
    name: 'PET Water Bottle (500 ml)',
    category: PlasticCategory.BOTTLES,
    estimatedWeightGrams: 18.5,
    unit: 'bottle',
    description: 'Standard single-use clear PET drinking water bottle.',
  },
  {
    name: 'PET Beverage Bottle (1 L)',
    category: PlasticCategory.BOTTLES,
    estimatedWeightGrams: 32.0,
    unit: 'bottle',
    description: 'Large carbonated or still beverage PET bottle.',
  },
  {
    name: 'Multi-Layer Snack Wrapper',
    category: PlasticCategory.SNACK_WRAPPERS,
    estimatedWeightGrams: 4.5,
    unit: 'wrapper',
    description: 'Metallized multi-layer plastic chips or biscuit packet.',
  },
  {
    name: 'Chocolate / Candy Wrapper',
    category: PlasticCategory.SNACK_WRAPPERS,
    estimatedWeightGrams: 2.2,
    unit: 'wrapper',
    description: 'Small laminated confectionery wrapper.',
  },
  {
    name: 'Single-Use Retail Carry Bag',
    category: PlasticCategory.CARRY_BAGS,
    estimatedWeightGrams: 8.0,
    unit: 'bag',
    description: 'LDPE/HDPE shopping carry bag.',
  },
  {
    name: 'Disposable Plastic Cup (250 ml)',
    category: PlasticCategory.DISPOSABLE_CUPS,
    estimatedWeightGrams: 6.5,
    unit: 'cup',
    description: 'Clear PP/PS cold beverage cup.',
  },
  {
    name: 'Plastic-Lined Paper Coffee Cup',
    category: PlasticCategory.DISPOSABLE_CUPS,
    estimatedWeightGrams: 11.0,
    unit: 'cup',
    description: 'Paper cup with inner LDPE waterproofing film.',
  },
  {
    name: 'Disposable Plastic Plate',
    category: PlasticCategory.DISPOSABLE_PLATES,
    estimatedWeightGrams: 14.0,
    unit: 'plate',
    description: 'Single-use cafeteria or event plate.',
  },
  {
    name: 'Single-Use Plastic Straw',
    category: PlasticCategory.STRAWS,
    estimatedWeightGrams: 0.8,
    unit: 'straw',
    description: 'Polypropylene drinking straw.',
  },
  {
    name: 'Plastic Spoon / Fork Set',
    category: PlasticCategory.CUTLERY,
    estimatedWeightGrams: 5.5,
    unit: 'piece',
    description: 'Single-use takeout cutlery piece.',
  },
  {
    name: 'Takeout Food Container with Lid',
    category: PlasticCategory.FOOD_PACKAGING,
    estimatedWeightGrams: 28.0,
    unit: 'container',
    description: 'Rigid PP food delivery box and lid.',
  },
  {
    name: 'Shrink Wrap / Miscellaneous Film',
    category: PlasticCategory.OTHER,
    estimatedWeightGrams: 9.0,
    unit: 'piece',
    description: 'Other packaging film or miscellaneous plastic item.',
  },
];

const ALTERNATIVE_CATALOG = [
  {
    name: 'Insulated Stainless Steel Bottle (750 ml)',
    targetCategory: PlasticCategory.BOTTLES,
    description: 'Double-walled food-grade 304 steel bottle for campus refill stations.',
    environmentalBenefit: 'Replaces single-use PET bottles when refilled regularly.',
    estimatedCostRange: 'INR 450 - 900',
  },
  {
    name: 'Foldable Cotton Canvas Tote Bag',
    targetCategory: PlasticCategory.CARRY_BAGS,
    description: 'Compact washable cloth tote that fits in backpacks.',
    environmentalBenefit: 'Eliminates single-use retail carry bags across groceries and campus stores.',
    estimatedCostRange: 'INR 120 - 250',
  },
  {
    name: 'Reusable Steel or Ceramic Travel Mug',
    targetCategory: PlasticCategory.DISPOSABLE_CUPS,
    description: 'Leak-proof mug accepted at campus cafes.',
    environmentalBenefit: 'Avoids PE-lined paper cups and plastic lids.',
    estimatedCostRange: 'INR 350 - 750',
  },
  {
    name: 'Stainless Steel Tiffin / Lunch Box',
    targetCategory: PlasticCategory.FOOD_PACKAGING,
    description: 'Multi-compartment steel lunch box for canteen takeaways.',
    environmentalBenefit: 'Replaces rigid single-use takeout tubs.',
    estimatedCostRange: 'INR 400 - 850',
  },
  {
    name: 'Reusable Bamboo or Steel Cutlery Roll',
    targetCategory: PlasticCategory.CUTLERY,
    description: 'Lightweight pocket pouch with spoon, fork, and chopsticks.',
    environmentalBenefit: 'Replaces disposable takeout plastic utensils.',
    estimatedCostRange: 'INR 180 - 350',
  },
  {
    name: 'Reusable Glass or Steel Plate Set',
    targetCategory: PlasticCategory.DISPOSABLE_PLATES,
    description: 'Durable washable plates for club meetings and hostel events.',
    environmentalBenefit: 'Prevents event-related disposable plate waste.',
    estimatedCostRange: 'INR 300 - 600',
  },
  {
    name: 'Skip Straw / Silicone & Steel Straw',
    targetCategory: PlasticCategory.STRAWS,
    description: 'Decline straws by default or carry a cleanable reusable straw.',
    environmentalBenefit: 'Prevents hard-to-recover small straw litter.',
    estimatedCostRange: 'INR 0 - 150',
  },
  {
    name: 'Bulk Snack Jar Refills',
    targetCategory: PlasticCategory.SNACK_WRAPPERS,
    description: 'Purchase nuts, biscuits, and dry snacks in bulk into reusable jars.',
    environmentalBenefit: 'Reduces non-recyclable multi-layer packaging (MLP).',
    estimatedCostRange: 'INR 150 - 300',
  },
];

async function runBootstrapCatalog(prisma: PrismaClient): Promise<void> {
  // 1. Seed starter institutions & departments only when no active institutions exist
  const activeInstitutions = await prisma.institution.count({ where: { isActive: true } });
  if (activeInstitutions === 0) {
    for (const inst of STARTER_INSTITUTIONS) {
      const created = await prisma.institution.upsert({
        where: { slug: inst.slug },
        update: {},
        create: {
          name: inst.name,
          slug: inst.slug,
          type: inst.type,
          city: inst.city,
          state: inst.state,
          country: inst.country,
          latitude: inst.latitude,
          longitude: inst.longitude,
          isActive: true,
          isDemoData: false,
        },
      });
      for (const dept of inst.departments) {
        await prisma.department.upsert({
          where: { institutionId_code: { institutionId: created.id, code: dept.code } },
          update: {},
          create: {
            institutionId: created.id,
            name: dept.name,
            code: dept.code,
          },
        });
      }
    }
  }

  // 2. Seed missing plastic products catalog (non-destructive)
  const productCount = await prisma.plasticProduct.count();
  if (productCount === 0) {
    await prisma.plasticProduct.createMany({ data: PRODUCT_CATALOG });
  }

  // 3. Seed missing sustainable alternatives catalog
  const altCount = await prisma.alternative.count();
  if (altCount === 0) {
    await prisma.alternative.createMany({ data: ALTERNATIVE_CATALOG });
  }

  // 4. Seed missing waste segregation guides
  const guideCount = await prisma.segregationGuide.count();
  if (guideCount === 0) {
    await prisma.segregationGuide.createMany({
      data: [
        {
          itemName: 'PET Water & Beverage Bottles (#1)',
          wasteStream: WasteStream.DRY,
          materialType: 'PET (Polyethylene Terephthalate)',
          isRecyclable: true,
          recyclabilityNote: 'Widely accepted by dry waste aggregators and MRFs when empty and clean.',
          disposalInstructions: 'Place in the Blue / Dry Waste bin.',
          preparationSteps: 'Empty all liquid, rinse lightly, crush flat, and keep cap screwed on.',
          contaminationWarning: 'Do not fill with oil, chemicals, or food scraps.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'Multi-Layer Snack Wrappers (MLP)',
          wasteStream: WasteStream.DRY,
          materialType: 'Laminated Plastic / Aluminum Film',
          isRecyclable: false,
          recyclabilityNote: 'Generally not mechanically recyclable; sent to co-processing where EPR channels exist.',
          disposalInstructions: 'Place clean, dry wrappers in the Dry Waste bin.',
          preparationSteps: 'Shake out crumbs and wipe dry so it does not spoil paper or PET in dry waste.',
          contaminationWarning: 'Grease or wet food residue contaminates the entire dry waste batch.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'HDPE Detergent & Shampoo Bottles (#2)',
          wasteStream: WasteStream.DRY,
          materialType: 'HDPE (High-Density Polyethylene)',
          isRecyclable: true,
          recyclabilityNote: 'High-value recyclable resin in municipal and campus dry waste streams.',
          disposalInstructions: 'Place in the Dry Waste bin.',
          preparationSteps: 'Drain completely, rinse once, and dry before binning.',
          contaminationWarning: 'Avoid mixing bottles containing residual hazardous cleaners.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'PP Takeout Food Containers (#5)',
          wasteStream: WasteStream.DRY,
          materialType: 'PP (Polypropylene)',
          isRecyclable: true,
          recyclabilityNote: 'Recyclable when thoroughly cleaned of oil and gravy; soiled containers may be rejected.',
          disposalInstructions: 'Rinse clean and place in Dry Waste.',
          preparationSteps: 'Wash with mild soapy water and air-dry before disposal.',
          contaminationWarning: 'Food-soiled containers attract pests and downgrade dry recyclables.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'Fruit Peels, Leftover Food & Tea Leaves',
          wasteStream: WasteStream.WET,
          materialType: 'Organic / Biodegradable Matter',
          isRecyclable: false,
          recyclabilityNote: 'Compostable or suitable for biomethanation.',
          disposalInstructions: 'Place in the Green / Wet Waste bin without plastic bags.',
          preparationSteps: 'Drain excess liquid; remove rubber bands or plastic stickers.',
          contaminationWarning: 'Plastic bags mixed into wet waste ruin compost quality.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'Sanitary Pads, Diapers & Medical Masks',
          wasteStream: WasteStream.SANITARY,
          materialType: 'Absorbent Composite / Bio-contaminated',
          isRecyclable: false,
          recyclabilityNote: 'Non-recyclable; requires safe wrapping and separate sanitary stream collection.',
          disposalInstructions: 'Wrap securely in newspaper or biodegradable pouch and place in the Red / Sanitary bin.',
          preparationSteps: 'Never flush down toilets or mix with dry recyclables.',
          contaminationWarning: 'Poses biological hazard to sanitation workers if left unwrapped.',
          jurisdiction: 'IN-SWM-2016',
        },
        {
          itemName: 'Used Batteries, CFL Bulbs & E-Waste Cables',
          wasteStream: WasteStream.SPECIAL_CARE,
          materialType: 'Hazardous / Electronic Waste',
          isRecyclable: true,
          recyclabilityNote: 'Must only be processed by authorized e-waste / hazardous waste recyclers.',
          disposalInstructions: 'Deposit at designated E-Waste / Special Care drop-off boxes.',
          preparationSteps: 'Tape battery terminals to prevent short-circuits; keep bulbs intact.',
          contaminationWarning: 'Never place in regular dry or wet bins.',
          jurisdiction: 'IN-SWM-2016',
        },
      ],
    });
  }

  // 5. Seed missing quiz questions
  const quizCount = await prisma.segregationQuizQuestion.count();
  if (quizCount === 0) {
    await prisma.segregationQuizQuestion.createMany({
      data: [
        {
          question: 'Which bin should a rinsed and crushed 500 ml PET water bottle be placed into?',
          options: ['Green (Wet Waste)', 'Blue (Dry Waste)', 'Red (Sanitary Waste)', 'Black (E-Waste)'],
          correctIndex: 1,
          explanation: 'Clean, empty PET bottles belong in the Blue / Dry Waste stream for material recovery.',
          wasteStream: WasteStream.DRY,
        },
        {
          question: 'What should you do with a greasy polypropylene (PP) takeout food box before putting it in Dry Waste?',
          options: [
            'Throw it with leftover gravy inside',
            'Put it in Wet Waste',
            'Rinse away oil/food residue and let it dry',
            'Wrap it in tissue and flush it',
          ],
          correctIndex: 2,
          explanation: 'Food and oil residue contaminates dry recyclables; rinsing ensures MRF acceptance.',
          wasteStream: WasteStream.DRY,
        },
        {
          question: 'How should sanitary waste and disposable masks be disposed of under Indian SWM Rules?',
          options: [
            'Mixed into Dry Waste',
            'Flushed down drains',
            'Wrapped securely in paper/pouch and placed in Sanitary (Red) waste',
            'Composted with Wet Waste',
          ],
          correctIndex: 2,
          explanation: 'Wrapping and isolating sanitary waste protects sanitation workers from exposure.',
          wasteStream: WasteStream.SANITARY,
        },
      ],
    });
  }

  // 6. Seed missing global challenges & achievements
  const challengeCount = await prisma.challenge.count();
  if (challengeCount === 0) {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 86400000);
    await prisma.challenge.createMany({
      data: [
        {
          institutionId: null,
          title: 'Carry a Reusable Bottle for 7 Days',
          description: 'Use your own refillable bottle instead of buying single-use bottled water.',
          frequency: ChallengeFrequency.WEEKLY,
          targetCount: 7,
          pointsReward: 120,
          status: ChallengeLifecycleStatus.ACTIVE,
          verificationRule: 'ACTIVITY_OR_CHECKIN',
          startsAt: new Date(now.getTime() - 2 * 86400000),
          endsAt: nextMonth,
        },
        {
          institutionId: null,
          title: 'Zero Plastic Carry Bags (5 Days)',
          description: 'Carry a cloth tote or backpack for all shopping and canteen trips across 5 days.',
          frequency: ChallengeFrequency.WEEKLY,
          targetCount: 5,
          pointsReward: 90,
          status: ChallengeLifecycleStatus.ACTIVE,
          verificationRule: 'ACTIVITY_OR_CHECKIN',
          startsAt: new Date(now.getTime() - 2 * 86400000),
          endsAt: nextMonth,
        },
        {
          institutionId: null,
          title: 'Pass the Waste Segregation Quiz',
          description: 'Score at least 70% on the EcoTrack Segregation Assistant quiz.',
          frequency: ChallengeFrequency.DAILY,
          targetCount: 1,
          pointsReward: 50,
          status: ChallengeLifecycleStatus.ACTIVE,
          verificationRule: 'SEGREGATION_QUIZ_PASS',
          startsAt: new Date(now.getTime() - 2 * 86400000),
          endsAt: nextMonth,
        },
      ],
    });
  }

  const achCount = await prisma.achievement.count();
  if (achCount === 0) {
    await prisma.achievement.createMany({
      data: [
        {
          code: 'FIRST_100_PTS',
          title: 'Centurion Tracker',
          description: 'Earned 100 sustainability points through verified actions.',
          iconName: 'Award',
          pointsBonus: 20,
          criteriaType: 'POINTS',
          criteriaThreshold: 100,
        },
        {
          code: 'STREAK_5',
          title: 'Consistent Habit',
          description: 'Maintained a 5-day plastic tracking streak.',
          iconName: 'Flame',
          pointsBonus: 25,
          criteriaType: 'STREAK',
          criteriaThreshold: 5,
        },
        {
          code: 'FIRST_ADOPTION',
          title: 'Reusable Pioneer',
          description: 'Adopted your first sustainable plastic alternative.',
          iconName: 'Leaf',
          pointsBonus: 15,
          criteriaType: 'ADOPTIONS',
          criteriaThreshold: 1,
        },
        {
          code: 'CHALLENGE_FINISHER',
          title: 'Action Taker',
          description: 'Completed your first sustainability challenge.',
          iconName: 'Trophy',
          pointsBonus: 30,
          criteriaType: 'CHALLENGES',
          criteriaThreshold: 1,
        },
      ],
    });
  }
}

/**
 * Safely and idempotently initializes starter institutions and core reference catalogs
 * when a fresh production database has no institutions yet. Never creates demo user accounts
 * or deletes/overwrites existing data.
 */
export async function ensureProductionCatalog(prisma: PrismaClient): Promise<void> {
  if (!globalForCatalog.ecotrackCatalogPromise) {
    globalForCatalog.ecotrackCatalogPromise = runBootstrapCatalog(prisma).finally(() => {
      globalForCatalog.ecotrackCatalogPromise = undefined;
    });
  }
  await globalForCatalog.ecotrackCatalogPromise;
}

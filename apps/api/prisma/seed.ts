import {
  AdoptionStatus,
  ChallengeFrequency,
  ChallengeLifecycleStatus,
  CollectionStatus,
  PeriodType,
  PlasticCategory,
  PrismaClient,
  UserRole,
  WasteReportStatus,
  WasteStream,
} from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const prisma = new PrismaClient();

function hashPortablePassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.ENABLE_DEMO_SEED === 'false') {
    console.log('Demo seed disabled in production or when ENABLE_DEMO_SEED=false.');
    return;
  }

  console.log('Seeding EcoTrack database with structured demonstration data...');

  const demoPasswordHash = hashPortablePassword('EcoDemo!2026');

  // 1. Institutions
  const greenValley = await prisma.institution.upsert({
    where: { slug: 'green-valley-institute' },
    update: {},
    create: {
      name: 'Green Valley Institute of Technology',
      slug: 'green-valley-institute',
      type: 'COLLEGE',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      latitude: 12.9716,
      longitude: 77.5946,
      isDemoData: true,
    },
  });

  const riverfront = await prisma.institution.upsert({
    where: { slug: 'riverfront-sustainability-campus' },
    update: {},
    create: {
      name: 'Riverfront Sustainability Campus',
      slug: 'riverfront-sustainability-campus',
      type: 'UNIVERSITY',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
      latitude: 18.5204,
      longitude: 73.8567,
      isDemoData: true,
    },
  });

  // 2. Departments
  const deptCSE = await prisma.department.upsert({
    where: { institutionId_code: { institutionId: greenValley.id, code: 'CSE' } },
    update: {},
    create: { institutionId: greenValley.id, name: 'Computer Science & Engineering', code: 'CSE' },
  });
  const deptENV = await prisma.department.upsert({
    where: { institutionId_code: { institutionId: greenValley.id, code: 'ENV' } },
    update: {},
    create: { institutionId: greenValley.id, name: 'Environmental Engineering', code: 'ENV' },
  });
  const deptMECH = await prisma.department.upsert({
    where: { institutionId_code: { institutionId: greenValley.id, code: 'MECH' } },
    update: {},
    create: { institutionId: greenValley.id, name: 'Mechanical Engineering', code: 'MECH' },
  });
  await prisma.department.upsert({
    where: { institutionId_code: { institutionId: riverfront.id, code: 'OPS' } },
    update: {},
    create: { institutionId: riverfront.id, name: 'Campus Operations', code: 'OPS' },
  });

  // 3. Demo Users for all 4 roles
  const student = await prisma.user.upsert({
    where: { email: 'student@greenvalley.edu' },
    update: { passwordHash: demoPasswordHash },
    create: {
      email: 'student@greenvalley.edu',
      passwordHash: demoPasswordHash,
      firstName: 'Aarav',
      lastName: 'Mehta',
      role: UserRole.USER,
      isEmailVerified: true,
      onboardingCompleted: true,
      sustainabilityPoints: 185,
      currentStreak: 5,
      longestStreak: 9,
      lastActivityDate: new Date(),
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'diya.nair@greenvalley.edu' },
    update: {},
    create: {
      email: 'diya.nair@greenvalley.edu',
      passwordHash: demoPasswordHash,
      firstName: 'Diya',
      lastName: 'Nair',
      role: UserRole.USER,
      isEmailVerified: true,
      onboardingCompleted: true,
      sustainabilityPoints: 240,
      currentStreak: 7,
      longestStreak: 12,
      lastActivityDate: new Date(),
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  const instAdmin = await prisma.user.upsert({
    where: { email: 'admin@greenvalley.edu' },
    update: { passwordHash: demoPasswordHash },
    create: {
      email: 'admin@greenvalley.edu',
      passwordHash: demoPasswordHash,
      firstName: 'Priya',
      lastName: 'Rao',
      role: UserRole.INSTITUTION_ADMIN,
      isEmailVerified: true,
      onboardingCompleted: true,
      sustainabilityPoints: 320,
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  const riverfrontAdmin = await prisma.user.upsert({
    where: { email: 'admin@riverfront.edu' },
    update: { passwordHash: demoPasswordHash },
    create: {
      email: 'admin@riverfront.edu',
      passwordHash: demoPasswordHash,
      firstName: 'Rohan',
      lastName: 'Kulkarni',
      role: UserRole.INSTITUTION_ADMIN,
      isEmailVerified: true,
      onboardingCompleted: true,
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  const partner = await prisma.user.upsert({
    where: { email: 'partner@cleanearth.org' },
    update: { passwordHash: demoPasswordHash },
    create: {
      email: 'partner@cleanearth.org',
      passwordHash: demoPasswordHash,
      firstName: 'Vikram',
      lastName: 'Desai',
      role: UserRole.WASTE_PARTNER,
      isEmailVerified: true,
      onboardingCompleted: true,
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@ecotrack.io' },
    update: { passwordHash: demoPasswordHash },
    create: {
      email: 'superadmin@ecotrack.io',
      passwordHash: demoPasswordHash,
      firstName: 'Elena',
      lastName: 'Vance',
      role: UserRole.SUPER_ADMIN,
      isEmailVerified: true,
      onboardingCompleted: true,
      isDemoData: true,
      notificationPreference: { create: {} },
    },
  });

  // Link users to institutions
  for (const link of [
    { userId: student.id, institutionId: greenValley.id, departmentId: deptCSE.id, memberRole: 'STUDENT' },
    { userId: student2.id, institutionId: greenValley.id, departmentId: deptENV.id, memberRole: 'STUDENT' },
    { userId: instAdmin.id, institutionId: greenValley.id, departmentId: deptMECH.id, memberRole: 'ADMIN' },
    { userId: riverfrontAdmin.id, institutionId: riverfront.id, departmentId: null, memberRole: 'ADMIN' },
  ]) {
    await prisma.userInstitution.upsert({
      where: { userId_institutionId: { userId: link.userId, institutionId: link.institutionId } },
      update: { departmentId: link.departmentId },
      create: { ...link, isPrimary: true },
    });
  }

  // 4. Plastic Products Catalogue (all 9 categories)
  const productSeeds = [
    { name: 'PET Water Bottle (500 ml)', category: PlasticCategory.BOTTLES, estimatedWeightGrams: 18.5, unit: 'bottle', description: 'Standard single-use clear PET drinking water bottle.' },
    { name: 'PET Beverage Bottle (1 L)', category: PlasticCategory.BOTTLES, estimatedWeightGrams: 32.0, unit: 'bottle', description: 'Large carbonated or still beverage PET bottle.' },
    { name: 'Multi-Layer Snack Wrapper', category: PlasticCategory.SNACK_WRAPPERS, estimatedWeightGrams: 4.5, unit: 'wrapper', description: 'Metallized multi-layer plastic chips or biscuit packet.' },
    { name: 'Chocolate / Candy Wrapper', category: PlasticCategory.SNACK_WRAPPERS, estimatedWeightGrams: 2.2, unit: 'wrapper', description: 'Small laminated confectionery wrapper.' },
    { name: 'Single-Use Retail Carry Bag', category: PlasticCategory.CARRY_BAGS, estimatedWeightGrams: 8.0, unit: 'bag', description: 'LDPE/HDPE shopping carry bag.' },
    { name: 'Disposable Plastic Cup (250 ml)', category: PlasticCategory.DISPOSABLE_CUPS, estimatedWeightGrams: 6.5, unit: 'cup', description: 'Clear PP/PS cold beverage cup.' },
    { name: 'Plastic-Lined Paper Coffee Cup', category: PlasticCategory.DISPOSABLE_CUPS, estimatedWeightGrams: 11.0, unit: 'cup', description: 'Paper cup with inner LDPE waterproofing film.' },
    { name: 'Disposable Plastic Plate', category: PlasticCategory.DISPOSABLE_PLATES, estimatedWeightGrams: 14.0, unit: 'plate', description: 'Single-use cafeteria or event plate.' },
    { name: 'Single-Use Plastic Straw', category: PlasticCategory.STRAWS, estimatedWeightGrams: 0.8, unit: 'straw', description: 'Polypropylene drinking straw.' },
    { name: 'Plastic Spoon / Fork Set', category: PlasticCategory.CUTLERY, estimatedWeightGrams: 5.5, unit: 'piece', description: 'Single-use takeout cutlery piece.' },
    { name: 'Takeout Food Container with Lid', category: PlasticCategory.FOOD_PACKAGING, estimatedWeightGrams: 28.0, unit: 'container', description: 'Rigid PP food delivery box and lid.' },
    { name: 'Shrink Wrap / Miscellaneous Film', category: PlasticCategory.OTHER, estimatedWeightGrams: 9.0, unit: 'piece', description: 'Other packaging film or miscellaneous plastic item.' },
  ];

  const existingProducts = await prisma.plasticProduct.findMany();
  const productByName = new Map(existingProducts.map((p) => [p.name, p]));
  for (const p of productSeeds) {
    if (!productByName.has(p.name)) {
      const created = await prisma.plasticProduct.create({ data: p });
      productByName.set(created.name, created);
    }
  }

  // 5. Sustainable Alternatives
  const altSeeds = [
    { name: 'Insulated Stainless Steel Bottle (750 ml)', targetCategory: PlasticCategory.BOTTLES, description: 'Double-walled food-grade 304 steel bottle for campus refill stations.', environmentalBenefit: 'Replaces single-use PET bottles when refilled regularly.', estimatedCostRange: '₹450 – ₹900' },
    { name: 'Foldable Cotton Canvas Tote Bag', targetCategory: PlasticCategory.CARRY_BAGS, description: 'Compact washable cloth tote that fits in backpacks.', environmentalBenefit: 'Eliminates single-use retail carry bags across groceries and campus stores.', estimatedCostRange: '₹120 – ₹250' },
    { name: 'Reusable Steel or Ceramic Travel Mug', targetCategory: PlasticCategory.DISPOSABLE_CUPS, description: 'Leak-proof mug accepted at campus cafes.', environmentalBenefit: 'Avoids PE-lined paper cups and plastic lids.', estimatedCostRange: '₹350 – ₹750' },
    { name: 'Stainless Steel Tiffin / Lunch Box', targetCategory: PlasticCategory.FOOD_PACKAGING, description: 'Multi-compartment steel lunch box for canteen takeaways.', environmentalBenefit: 'Replaces rigid single-use takeout tubs.', estimatedCostRange: '₹400 – ₹850' },
    { name: 'Reusable Bamboo or Steel Cutlery Roll', targetCategory: PlasticCategory.CUTLERY, description: 'Lightweight pocket pouch with spoon, fork, and chopsticks.', environmentalBenefit: 'Replaces disposable takeout plastic utensils.', estimatedCostRange: '₹180 – ₹350' },
    { name: 'Reusable Glass or Steel Plate Set', targetCategory: PlasticCategory.DISPOSABLE_PLATES, description: 'Durable washable plates for club meetings and hostel events.', environmentalBenefit: 'Prevents event-related disposable plate waste.', estimatedCostRange: '₹300 – ₹600' },
    { name: 'Skip Straw / Silicone & Steel Straw', targetCategory: PlasticCategory.STRAWS, description: 'Decline straws by default or carry a cleanable reusable straw.', environmentalBenefit: 'Prevents hard-to-recover small straw litter.', estimatedCostRange: '₹0 – ₹150' },
    { name: 'Bulk Snack Jar Refills', targetCategory: PlasticCategory.SNACK_WRAPPERS, description: 'Purchase nuts, biscuits, and dry snacks in bulk into reusable jars.', environmentalBenefit: 'Reduces non-recyclable multi-layer packaging (MLP).', estimatedCostRange: '₹150 – ₹300' },
  ];

  const existingAlts = await prisma.alternative.findMany();
  const altByName = new Map(existingAlts.map((a) => [a.name, a]));
  for (const a of altSeeds) {
    if (!altByName.has(a.name)) {
      const created = await prisma.alternative.create({ data: a });
      altByName.set(created.name, created);
    }
  }

  // 6. Segregation Guides & Quiz Questions (Indian SWM Framework)
  const guideCount = await prisma.segregationGuide.count();
  if (guideCount === 0) {
    await prisma.segregationGuide.createMany({
      data: [
        { itemName: 'PET Water & Beverage Bottles (#1)', wasteStream: WasteStream.DRY, materialType: 'PET (Polyethylene Terephthalate)', isRecyclable: true, recyclabilityNote: 'Widely accepted by dry waste aggregators and MRFs when empty and clean.', disposalInstructions: 'Place in the Blue / Dry Waste bin.', preparationSteps: 'Empty all liquid, rinse lightly, crush flat, and keep cap screwed on.', contaminationWarning: 'Do not fill with oil, chemicals, or food scraps.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'Multi-Layer Snack Wrappers (MLP)', wasteStream: WasteStream.DRY, materialType: 'Laminated Plastic / Aluminum Film', isRecyclable: false, recyclabilityNote: 'Generally not mechanically recyclable; sent to co-processing/cement kilns where municipal EPR channels exist.', disposalInstructions: 'Place clean, dry wrappers in the Dry Waste bin.', preparationSteps: 'Shake out crumbs and wipe dry so it does not spoil paper or PET in dry waste.', contaminationWarning: 'Grease or wet food residue contaminates the entire dry waste batch.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'HDPE Detergent & Shampoo Bottles (#2)', wasteStream: WasteStream.DRY, materialType: 'HDPE (High-Density Polyethylene)', isRecyclable: true, recyclabilityNote: 'High-value recyclable resin in municipal and campus dry waste streams.', disposalInstructions: 'Place in the Dry Waste bin.', preparationSteps: 'Drain completely, rinse once, and dry before binning.', contaminationWarning: 'Avoid mixing bottles containing residual hazardous cleaners.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'PP Takeout Food Containers (#5)', wasteStream: WasteStream.DRY, materialType: 'PP (Polypropylene)', isRecyclable: true, recyclabilityNote: 'Recyclable when thoroughly cleaned of oil and gravy; soiled containers may be rejected by MRFs.', disposalInstructions: 'Rinse clean and place in Dry Waste; if heavily grease-soaked, follow local MRF guidance.', preparationSteps: 'Wash with mild soapy water and air-dry before disposal.', contaminationWarning: 'Food-soiled containers attract pests and downgrade dry recyclables.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'Plastic-Lined Paper Coffee Cups', wasteStream: WasteStream.DRY, materialType: 'Paper + LDPE Lining', isRecyclable: false, recyclabilityNote: 'Mixed paper-plastic lamination makes standard paper pulping impossible in most local facilities.', disposalInstructions: 'Empty liquid completely and place in Dry Waste (or special collection if available).', preparationSteps: 'Separate plastic lid and pour out remaining beverage.', contaminationWarning: 'Never put in Wet Waste composters due to plastic inner liner.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'Fruit Peels, Leftover Food & Tea Leaves', wasteStream: WasteStream.WET, materialType: 'Organic / Biodegradable Matter', isRecyclable: false, recyclabilityNote: 'Compostable or suitable for biomethanation.', disposalInstructions: 'Place in the Green / Wet Waste bin without plastic bags.', preparationSteps: 'Drain excess liquid; remove rubber bands or plastic stickers.', contaminationWarning: 'Plastic bags mixed into wet waste ruin campus compost quality.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'Sanitary Pads, Diapers & Medical Masks', wasteStream: WasteStream.SANITARY, materialType: 'Absorbent Composite / Bio-contaminated', isRecyclable: false, recyclabilityNote: 'Non-recyclable; requires safe wrapping and separate sanitary stream collection.', disposalInstructions: 'Wrap securely in newspaper or biodegradable pouch, mark clearly, and place in the Red / Sanitary bin.', preparationSteps: 'Never flush down toilets or mix with dry recyclables.', contaminationWarning: 'Poses biological hazard to waste workers if left unwrapped.', jurisdiction: 'IN-SWM-2016' },
        { itemName: 'Used Batteries, CFL Bulbs & E-Waste Cables', wasteStream: WasteStream.SPECIAL_CARE, materialType: 'Hazardous / Electronic Waste', isRecyclable: true, recyclabilityNote: 'Must only be processed by authorized e-waste / hazardous waste recyclers.', disposalInstructions: 'Deposit at designated Campus E-Waste / Special Care drop-off boxes.', preparationSteps: 'Tape battery terminals to prevent short-circuits; keep bulbs intact.', contaminationWarning: 'Never place in regular dry or wet bins; toxic heavy metals leach into soil.', jurisdiction: 'IN-SWM-2016' },
      ],
    });
  }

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
          options: ['Throw it with leftover gravy inside', 'Put it in Wet Waste', 'Rinse away oil/food residue and let it dry', 'Wrap it in tissue and flush it'],
          correctIndex: 2,
          explanation: 'Food and oil residue contaminates dry recyclables and attracts pests; rinsing ensures MRF acceptance.',
          wasteStream: WasteStream.DRY,
        },
        {
          question: 'Why should plastic-lined paper coffee cups NOT be placed in Wet Waste composting bins?',
          options: ['They dissolve too quickly', 'They contain an inner LDPE plastic lining that does not compost', 'They turn compost blue', 'They are considered e-waste'],
          correctIndex: 1,
          explanation: 'The thin polyethylene waterproofing film persists as microplastic in compost.',
          wasteStream: WasteStream.DRY,
        },
        {
          question: 'How should sanitary waste and disposable masks be disposed of under Indian SWM Rules?',
          options: ['Mixed into Dry Waste', 'Flushed down drains', 'Wrapped securely in paper/pouch and placed in Sanitary (Red) waste', 'Composted with Wet Waste'],
          correctIndex: 2,
          explanation: 'Wrapping and isolating sanitary waste protects sanitation workers from exposure.',
          wasteStream: WasteStream.SANITARY,
        },
      ],
    });
  }

  // 7. Challenges & Achievements
  const challengeCount = await prisma.challenge.count();
  if (challengeCount === 0) {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 86400000);
    await prisma.challenge.createMany({
      data: [
        {
          institutionId: null,
          title: 'Carry a Reusable Bottle for 7 Days',
          description: 'Use your own refillable bottle on campus for seven days instead of buying bottled water.',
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
          description: 'Carry a cloth tote or backpack for all store and canteen trips across 5 days.',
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
          description: 'Score at least 70% on the EcoTrack Segregation Assistant quiz to verify sorting literacy.',
          frequency: ChallengeFrequency.DAILY,
          targetCount: 1,
          pointsReward: 50,
          status: ChallengeLifecycleStatus.ACTIVE,
          verificationRule: 'SEGREGATION_QUIZ_PASS',
          startsAt: new Date(now.getTime() - 2 * 86400000),
          endsAt: nextMonth,
        },
        {
          institutionId: greenValley.id,
          title: 'Green Valley Campus Plastic Audit Month',
          description: 'Log plastic consumption consistently across 14 days to build campus baseline data.',
          frequency: ChallengeFrequency.MONTHLY,
          targetCount: 14,
          pointsReward: 200,
          status: ChallengeLifecycleStatus.ACTIVE,
          verificationRule: 'ACTIVITY_OR_CHECKIN',
          startsAt: new Date(now.getTime() - 5 * 86400000),
          endsAt: nextMonth,
        },
      ],
    });
  }

  const achCount = await prisma.achievement.count();
  if (achCount === 0) {
    await prisma.achievement.createMany({
      data: [
        { code: 'FIRST_100_PTS', title: 'Centurion Tracker', description: 'Earned 100 sustainability points through verified actions.', iconName: 'Award', pointsBonus: 20, criteriaType: 'POINTS', criteriaThreshold: 100 },
        { code: 'STREAK_5', title: 'Consistent Habit', description: 'Maintained a 5-day plastic tracking streak.', iconName: 'Flame', pointsBonus: 25, criteriaType: 'STREAK', criteriaThreshold: 5 },
        { code: 'FIRST_ADOPTION', title: 'Reusable Pioneer', description: 'Adopted your first sustainable plastic alternative.', iconName: 'Leaf', pointsBonus: 15, criteriaType: 'ADOPTIONS', criteriaThreshold: 1 },
        { code: 'CHALLENGE_FINISHER', title: 'Action Taker', description: 'Completed your first sustainability challenge.', iconName: 'Trophy', pointsBonus: 30, criteriaType: 'CHALLENGES', criteriaThreshold: 1 },
      ],
    });
  }

  // 8. Seed Baseline, Goal & Consumption Logs (tagged isDemoData: true)
  const logCount = await prisma.consumptionLog.count();
  if (logCount === 0) {
    const bottle = productByName.get('PET Water Bottle (500 ml)')!;
    const wrapper = productByName.get('Multi-Layer Snack Wrapper')!;
    const cup = productByName.get('Plastic-Lined Paper Coffee Cup')!;
    const bag = productByName.get('Single-Use Retail Carry Bag')!;
    const container = productByName.get('Takeout Food Container with Lid')!;

    await prisma.baselineRecord.create({
      data: {
        userId: student.id,
        institutionId: greenValley.id,
        periodType: PeriodType.WEEKLY,
        baselineWeightGrams: 420,
        baselineItemCount: 24,
        periodStart: new Date(Date.now() - 28 * 86400000),
        periodEnd: new Date(Date.now() - 21 * 86400000),
        methodology: 'DEMO_SEED_WEEKLY_BASELINE',
      },
    });

    await prisma.sustainabilityGoal.create({
      data: {
        userId: student.id,
        institutionId: greenValley.id,
        periodType: PeriodType.WEEKLY,
        targetWeightGrams: 220,
        targetReductionPct: 45,
        startsAt: new Date(Date.now() - 7 * 86400000),
        endsAt: new Date(Date.now() + 23 * 86400000),
        isActive: true,
      },
    });

    const sampleDays = [
      { daysAgo: 18, user: student, deptId: deptCSE.id, product: bottle, qty: 3, notes: 'Demo: Sports day hydration' },
      { daysAgo: 16, user: student, deptId: deptCSE.id, product: container, qty: 2, notes: 'Demo: Hostel dinner takeout' },
      { daysAgo: 14, user: student, deptId: deptCSE.id, product: wrapper, qty: 4, notes: 'Demo: Exam study snacks' },
      { daysAgo: 11, user: student, deptId: deptCSE.id, product: cup, qty: 2, notes: 'Demo: Campus cafe' },
      { daysAgo: 9, user: student, deptId: deptCSE.id, product: bottle, qty: 2, notes: 'Demo: Lab workshop' },
      { daysAgo: 6, user: student, deptId: deptCSE.id, product: wrapper, qty: 2, notes: 'Demo: Evening snack' },
      { daysAgo: 4, user: student, deptId: deptCSE.id, product: cup, qty: 1, notes: 'Demo: Library kiosk' },
      { daysAgo: 2, user: student, deptId: deptCSE.id, product: bag, qty: 1, notes: 'Demo: Stationery purchase' },
      { daysAgo: 1, user: student, deptId: deptCSE.id, product: wrapper, qty: 1, notes: 'Demo: Canteen snack' },
      { daysAgo: 10, user: student2, deptId: deptENV.id, product: cup, qty: 3, notes: 'Demo: Club meeting' },
      { daysAgo: 5, user: student2, deptId: deptENV.id, product: container, qty: 1, notes: 'Demo: Takeout lunch' },
      { daysAgo: 2, user: student2, deptId: deptENV.id, product: bottle, qty: 1, notes: 'Demo: Field trip' },
    ];

    for (const s of sampleDays) {
      await prisma.consumptionLog.create({
        data: {
          userId: s.user.id,
          institutionId: greenValley.id,
          departmentId: s.deptId,
          productId: s.product.id,
          quantity: s.qty,
          unitWeightGrams: s.product.estimatedWeightGrams,
          totalWeightGrams: Number((s.qty * s.product.estimatedWeightGrams).toFixed(2)),
          consumedAt: new Date(Date.now() - s.daysAgo * 86400000),
          notes: s.notes,
          isDemoData: true,
        },
      });
    }

    // Seed adopted alternative
    const steelBottle = altByName.get('Insulated Stainless Steel Bottle (750 ml)');
    if (steelBottle) {
      await prisma.userAlternative.create({
        data: {
          userId: student.id,
          alternativeId: steelBottle.id,
          status: AdoptionStatus.ADOPTED,
          adoptedAt: new Date(Date.now() - 8 * 86400000),
          notes: 'Using campus RO water refill stations daily.',
        },
      });
    }

    // Seed Waste Reports with PostGIS geography point
    const report1 = await prisma.wasteReport.create({
      data: {
        reporterId: student.id,
        institutionId: greenValley.id,
        category: PlasticCategory.BOTTLES,
        description: 'Overflowing PET bottle bin near Main Auditorium steps (Demo seed report)',
        latitude: 12.9721,
        longitude: 77.5952,
        addressText: 'Main Auditorium Steps, Green Valley Campus',
        status: WasteReportStatus.RESOLVED,
        reviewerId: instAdmin.id,
        reviewNotes: 'Verified and dispatched CleanEarth partner.',
        resolvedAt: new Date(Date.now() - 3 * 86400000),
        isDemoData: true,
      },
    });
    await prisma.$executeRaw`
      UPDATE waste_reports SET location_point = ST_SetSRID(ST_MakePoint(77.5952, 12.9721), 4326)::geography WHERE id = ${report1.id}
    `;

    const report2 = await prisma.wasteReport.create({
      data: {
        reporterId: student2.id,
        institutionId: greenValley.id,
        category: PlasticCategory.SNACK_WRAPPERS,
        description: 'Accumulated multi-layer snack wrappers behind Hostel Block B (Demo seed report)',
        latitude: 12.9708,
        longitude: 77.5938,
        addressText: 'Hostel Block B Courtyard, Green Valley Campus',
        status: WasteReportStatus.APPROVED,
        reviewerId: instAdmin.id,
        reviewNotes: 'Approved for next dry waste pickup batch.',
        isDemoData: true,
      },
    });
    await prisma.$executeRaw`
      UPDATE waste_reports SET location_point = ST_SetSRID(ST_MakePoint(77.5938, 12.9708), 4326)::geography WHERE id = ${report2.id}
    `;

    // Seed Collection Assignments & Verified Record
    const assignment1 = await prisma.collectionAssignment.create({
      data: {
        institutionId: greenValley.id,
        wasteReportId: report1.id,
        partnerId: partner.id,
        assignedById: instAdmin.id,
        wasteCategory: PlasticCategory.BOTTLES,
        estimatedWeightKg: 18.0,
        locationText: 'Main Auditorium & Central Dry Waste Bay',
        latitude: 12.9721,
        longitude: 77.5952,
        scheduledFor: new Date(Date.now() - 4 * 86400000),
        status: CollectionStatus.VERIFIED,
        isDemoData: true,
      },
    });

    await prisma.collectionRecord.create({
      data: {
        assignmentId: assignment1.id,
        partnerId: partner.id,
        actualWeightKg: 19.4,
        destinationFacility: 'CleanEarth Material Recovery Facility (Peenya)',
        disposalMethod: 'Baled PET Mechanical Recycling',
        collectedAt: new Date(Date.now() - 3 * 86400000),
        notes: 'Sorted clean PET batch weighed at MRF gate.',
        verifiedById: instAdmin.id,
        verifiedAt: new Date(Date.now() - 3 * 86400000),
        verificationNotes: 'Weighbridge slip verified by campus sustainability office.',
      },
    });

    await prisma.collectionAssignment.create({
      data: {
        institutionId: greenValley.id,
        wasteReportId: report2.id,
        partnerId: partner.id,
        assignedById: instAdmin.id,
        wasteCategory: PlasticCategory.SNACK_WRAPPERS,
        estimatedWeightKg: 9.5,
        locationText: 'Hostel Block B Dry Waste Point',
        latitude: 12.9708,
        longitude: 77.5938,
        scheduledFor: new Date(Date.now() + 24 * 3600 * 1000),
        status: CollectionStatus.PENDING,
        isDemoData: true,
      },
    });

    // Seed Campaign
    await prisma.campaign.create({
      data: {
        institutionId: greenValley.id,
        createdById: instAdmin.id,
        title: 'Plastic-Free Freshers & Campus Refill Drive',
        description: 'Eliminating single-use PET bottles across academic blocks via 18 filtered water refill stations.',
        startsAt: new Date(Date.now() - 10 * 86400000),
        endsAt: new Date(Date.now() + 25 * 86400000),
        targetGoal: '50% reduction in campus PET bottle purchases',
        status: 'ACTIVE',
      },
    });
  }

  console.log('Seed completed successfully.');
  console.log(`Demo accounts ready (password: EcoDemo!2026):`);
  console.log(` - USER: ${student.email}`);
  console.log(` - INSTITUTION_ADMIN: ${instAdmin.email}`);
  console.log(` - WASTE_PARTNER: ${partner.email}`);
  console.log(` - SUPER_ADMIN: ${superAdmin.email}`);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

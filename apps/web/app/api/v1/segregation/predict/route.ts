import { NextRequest } from 'next/server';
import { WasteStream } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const schema = z.object({ filenameOrHint: z.string().min(1) });

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req);
    const { filenameOrHint } = schema.parse(await req.json());
    const text = filenameOrHint.toLowerCase();

    let predictedStream: WasteStream = WasteStream.DRY;
    let suggestedMaterial = 'Mixed Plastic / Packaging';
    let confidence = 0.62;
    let warning =
      'AI-assisted prediction only. Does NOT confirm local municipal or campus recycling acceptance. Inspect resin code and contamination before sorting.';

    if (text.includes('bottle') || text.includes('pet') || text.includes('water')) {
      predictedStream = WasteStream.DRY;
      suggestedMaterial = 'PET (#1) Plastic Bottle';
      confidence = 0.84;
    } else if (text.includes('wrapper') || text.includes('chip') || text.includes('snack') || text.includes('mlp')) {
      predictedStream = WasteStream.DRY;
      suggestedMaterial = 'Multi-Layer Packaging (MLP)';
      confidence = 0.78;
      warning =
        'Prediction: Multi-layer snack wrappers belong in Dry Waste, though mechanical recycling acceptance varies by local MRF.';
    } else if (text.includes('food') || text.includes('peel') || text.includes('organic') || text.includes('wet')) {
      predictedStream = WasteStream.WET;
      suggestedMaterial = 'Organic / Food Residue';
      confidence = 0.81;
    } else if (text.includes('diaper') || text.includes('sanitary') || text.includes('pad') || text.includes('mask')) {
      predictedStream = WasteStream.SANITARY;
      suggestedMaterial = 'Sanitary / Hygiene Waste';
      confidence = 0.83;
    } else if (text.includes('battery') || text.includes('bulb') || text.includes('ewaste') || text.includes('chemical')) {
      predictedStream = WasteStream.SPECIAL_CARE;
      suggestedMaterial = 'Hazardous / E-Waste';
      confidence = 0.86;
    }

    const relatedGuides = await prisma.segregationGuide.findMany({
      where: { wasteStream: predictedStream },
      take: 3,
    });

    return jsonOk({
      isPrediction: true,
      disclaimer: warning,
      predictedStream,
      suggestedMaterial,
      confidence,
      allowManualCorrection: true,
      relatedGuides,
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation/predict');
  }
}

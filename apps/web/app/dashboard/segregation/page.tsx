'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Search, Sparkles, Upload } from 'lucide-react';
import { SegregationGuideDTO, WASTE_STREAM_LABELS, WasteStream } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  wasteStream: WasteStream;
}

interface PredictionResult {
  isPrediction: boolean;
  disclaimer: string;
  predictedStream: WasteStream;
  suggestedMaterial: string;
  confidence: number;
  relatedGuides: SegregationGuideDTO[];
}

export default function SegregationPage() {
  const { toast } = useToast();
  const [guides, setGuides] = useState<SegregationGuideDTO[]>([]);
  const [streamFilter, setStreamFilter] = useState<string>('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    totalCount: number;
    passed: boolean;
    pointsEarned: number;
    feedback: Array<{ questionId: string; correct: boolean; explanation: string }>;
  } | null>(null);

  // AI Prediction state
  const [hintText, setHintText] = useState('');
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [manualCorrection, setManualCorrection] = useState<WasteStream | ''>('');

  const loadGuides = useCallback(async () => {
    setLoading(true);
    try {
      const data = query.trim()
        ? await apiFetch<SegregationGuideDTO[]>(
            `/segregation/search?q=${encodeURIComponent(query.trim())}`,
          )
        : await apiFetch<SegregationGuideDTO[]>(
            `/segregation${streamFilter ? `?wasteStream=${streamFilter}` : ''}`,
          );
      setGuides(data);
    } catch {
      setGuides([]);
    } finally {
      setLoading(false);
    }
  }, [query, streamFilter]);

  useEffect(() => {
    loadGuides();
  }, [loadGuides]);

  useEffect(() => {
    apiFetch<QuizQuestion[]>('/segregation/quiz/questions')
      .then(setQuizQuestions)
      .catch(() => {});
  }, []);

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quizQuestions.some((q) => answers[q.id] === undefined)) {
      toast({
        title: 'Answer all questions',
        description: 'Select an option for each quiz question before submitting.',
        variant: 'error',
      });
      return;
    }
    const payload = quizQuestions.map((q) => ({
      questionId: q.id,
      selectedIndex: answers[q.id],
    }));
    try {
      const res = await apiFetch<NonNullable<typeof quizResult>>('/segregation/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setQuizResult(res);
      toast({
        title: res.passed ? 'Quiz Passed!' : 'Quiz Completed',
        description:
          res.pointsEarned > 0
            ? `Scored ${res.score}/${res.totalCount} (+${res.pointsEarned} pts)`
            : `Scored ${res.score}/${res.totalCount}`,
        variant: res.passed ? 'success' : 'info',
      });
    } catch (err) {
      toast({
        title: 'Quiz submission failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const runPrediction = async (filenameOrHint: string) => {
    if (!filenameOrHint.trim()) return;
    try {
      const res = await apiFetch<PredictionResult>('/segregation/predict', {
        method: 'POST',
        body: JSON.stringify({ filenameOrHint }),
      });
      setPrediction(res);
      setManualCorrection(res.predictedStream);
    } catch (err) {
      toast({
        title: 'Prediction unavailable',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHintText(file.name);
    await runPrediction(`${file.name} ${hintText}`);
  };

  const streamTone = (stream: WasteStream) => {
    if (stream === WasteStream.WET) return 'emerald';
    if (stream === WasteStream.DRY) return 'blue';
    if (stream === WasteStream.SANITARY) return 'red';
    return 'amber';
  };

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Waste Segregation Assistant
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Search disposal protocols aligned with Indian Solid Waste Management Rules (SWM 2016)
            and local institutional sorting rules.
          </p>
        </div>

        {/* Search & Filter */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <Input
                className="pl-9"
                placeholder="Search item or material (e.g., PET bottle, snack wrapper, battery)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select
              className="sm:w-64"
              value={streamFilter}
              onChange={(e) => {
                setQuery('');
                setStreamFilter(e.target.value);
              }}
            >
              <option value="">All Waste Streams</option>
              {Object.entries(WASTE_STREAM_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </CardContent>
        </Card>

        {/* Segregation Guides Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : guides.length === 0 ? (
          <EmptyState
            title="No matching segregation guides"
            description="Try searching a broader keyword like bottle, cup, wrapper, or organic."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {guides.map((guide) => (
              <Card key={guide.id}>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={streamTone(guide.wasteStream)}>{guide.wasteStream}</Badge>
                    <Badge tone={guide.isRecyclable ? 'emerald' : 'neutral'}>
                      {guide.isRecyclable ? 'Recyclable Stream' : 'Non-Recyclable / Special'}
                    </Badge>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-ink">{guide.itemName}</h3>
                  <p className="text-xs font-medium text-ink-muted">
                    Material: {guide.materialType} · Rule: {guide.jurisdiction}
                  </p>

                  <div className="mt-3 space-y-2 text-xs text-ink-secondary">
                    <p>
                      <strong className="text-ink">Disposal:</strong> {guide.disposalInstructions}
                    </p>
                    <p>
                      <strong className="text-ink">Preparation:</strong> {guide.preparationSteps}
                    </p>
                    <p>
                      <strong className="text-ink">Recyclability:</strong> {guide.recyclabilityNote}
                    </p>
                  </div>

                  {guide.contaminationWarning && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{guide.contaminationWarning}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* AI-Assisted Identifier + Interactive Quiz */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                AI-Assisted Waste Identification (Advisory)
              </CardTitle>
              <CardDescription>
                Upload an item image or describe the waste item. Predictions are advisory only and allow manual correction.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input
                  placeholder="Describe item (e.g., PET water bottle, snack wrapper)..."
                  value={hintText}
                  onChange={(e) => setHintText(e.target.value)}
                />
                <Button type="button" onClick={() => runPrediction(hintText)}>
                  Classify
                </Button>
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-surface-border bg-surface-canvas px-4 py-3 text-xs font-medium text-ink-secondary hover:bg-surface-muted">
                <Upload className="h-4 w-4 text-emerald-700" />
                Upload photo for filename/assisted classification
                <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
              </label>

              {prediction && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <Badge tone="amber">AI Prediction · {Math.round(prediction.confidence * 100)}% confidence</Badge>
                    <span className="font-semibold text-ink">{prediction.suggestedMaterial}</span>
                  </div>
                  <p className="text-ink-secondary">{prediction.disclaimer}</p>
                  <div>
                    <label className="mb-1 block font-semibold text-ink">
                      Confirm or Manually Correct Waste Stream:
                    </label>
                    <Select
                      value={manualCorrection}
                      onChange={(e) => setManualCorrection(e.target.value as WasteStream)}
                    >
                      {Object.entries(WASTE_STREAM_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Interactive Quiz */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-emerald-600" />
                Segregation Literacy Quiz
              </CardTitle>
              <CardDescription>
                Score 70% or higher to earn +25 verified sustainability points (once daily).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {quizQuestions.length === 0 ? (
                <p className="text-sm text-ink-muted">No quiz questions configured.</p>
              ) : (
                <form onSubmit={handleQuizSubmit} className="space-y-4">
                  {quizQuestions.map((q, idx) => (
                    <div key={q.id} className="rounded-lg border border-surface-border p-3.5">
                      <p className="text-xs font-semibold text-ink">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {q.options.map((opt, optIdx) => (
                          <label
                            key={opt}
                            className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary"
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              checked={answers[q.id] === optIdx}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                      {quizResult && (
                        <div className="mt-2 text-[11px]">
                          {quizResult.feedback.find((f) => f.questionId === q.id)?.correct ? (
                            <span className="flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {quizResult.feedback.find((f) => f.questionId === q.id)?.explanation}
                            </span>
                          ) : (
                            <span className="font-medium text-red-700">
                              {quizResult.feedback.find((f) => f.questionId === q.id)?.explanation}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  <Button type="submit" className="w-full">
                    Submit Quiz Answers
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

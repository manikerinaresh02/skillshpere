import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, Award, Brain, CheckCircle, Clock, ExternalLink, PlayCircle, Plus, XCircle } from 'lucide-react';
import { ASSESSMENTS, QUESTIONS_PER_ATTEMPT, drawQuestions, scoreAnswers, type Assessment } from '@/data/assessments';
import { useAuth } from '@/contexts/AuthContext';
import { useLearningData } from '@/hooks/use-learning-data';
import { normalizeSkills, skillLabel } from '@/lib/skills';
import { logActivity, saveAssessmentResult, type Proficiency } from '@/services/learning';
import { levelForScore } from '@/services/recommendations';

interface CompletedAttempt {
  assessment: Assessment;
  answers: Record<string, number>;
  score: number;
  correct: number;
  total: number;
  proficiency: Proficiency;
  timeTakenSeconds: number;
  saved: boolean;
}

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const relativeDay = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
};

export const SkillAssessment = () => {
  const { user, updateProfile } = useAuth();
  const { resources, results, isLoading, error, userId, reload } = useLearningData();
  const [active, setActive] = useState<Assessment | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [attempt, setAttempt] = useState<CompletedAttempt | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const startedAt = useRef(0);

  const trackedSkills = useMemo(() => new Set(normalizeSkills(user?.interests ?? [])), [user?.interests]);

  // Latest and best score per assessment, from the saved results.
  const history = useMemo(() => {
    const byAssessment = new Map<string, { latest: (typeof results)[number]; best: number; attempts: number }>();
    for (const result of results) {
      const entry = byAssessment.get(result.assessmentId);
      if (!entry) byAssessment.set(result.assessmentId, { latest: result, best: result.score, attempts: 1 });
      else byAssessment.set(result.assessmentId, { ...entry, best: Math.max(entry.best, result.score), attempts: entry.attempts + 1 });
    }
    return byAssessment;
  }, [results]);

  // Tracked skills first.
  const ordered = useMemo(
    () => [...ASSESSMENTS].sort((a, b) => Number(trackedSkills.has(b.skill)) - Number(trackedSkills.has(a.skill))),
    [trackedSkills],
  );

  const start = (assessment: Assessment) => {
    // Always draw from the full pool, also when retaking from a results screen.
    const pool = ASSESSMENTS.find(a => a.id === assessment.id) ?? assessment;
    setActive(drawQuestions(pool));
    setQuestionIndex(0);
    setAnswers({});
    setAttempt(null);
    setTimeRemaining(assessment.timeLimitMinutes * 60);
    startedAt.current = Date.now();
  };

  const submit = useCallback(async (assessment: Assessment, finalAnswers: Record<string, number>) => {
    const { score, correct, total, proficiency } = scoreAnswers(assessment, finalAnswers);
    const timeTakenSeconds = Math.min(assessment.timeLimitMinutes * 60, Math.round((Date.now() - startedAt.current) / 1000));
    setActive(null);
    const result: CompletedAttempt = { assessment, answers: finalAnswers, score, correct, total, proficiency, timeTakenSeconds, saved: false };
    setAttempt(result);
    if (!userId) return;

    setIsSubmitting(true);
    try {
      await saveAssessmentResult(userId, {
        assessmentId: assessment.id,
        skill: assessment.skill,
        score,
        correctAnswers: correct,
        totalQuestions: total,
        timeTakenSeconds,
        proficiency,
      });
      await logActivity(userId, {
        minutes: Math.max(1, Math.round(timeTakenSeconds / 60)),
        skill: assessment.skill,
        kind: 'assessment',
      });
      setAttempt({ ...result, saved: true });
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save your result.');
    } finally {
      setIsSubmitting(false);
    }
  }, [userId, reload]);

  // Countdown; submits what has been answered when time runs out.
  const answersRef = useRef(answers);
  answersRef.current = answers;
  useEffect(() => {
    if (!active) return;
    if (timeRemaining <= 0) {
      toast.info('Time is up. Your answers have been submitted.');
      void submit(active, answersRef.current);
      return;
    }
    const timer = setTimeout(() => setTimeRemaining(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [active, timeRemaining, submit]);

  const addSkill = async (skill: string) => {
    try {
      await updateProfile({ interests: [...(user?.interests ?? []), skillLabel(skill)] });
      toast.success(`Now tracking ${skillLabel(skill)}.`);
    } catch {
      toast.error('Could not add the skill.');
    }
  };

  if (attempt) {
    const { assessment } = attempt;
    const level = levelForScore(attempt.score) ?? 'beginner';
    const nextResources = resources
      .filter(r => r.skills.includes(assessment.skill))
      .sort((a, b) => Number(b.level === level) - Number(a.level === level) || a.hours - b.hours)
      .slice(0, 3);
    const missed = assessment.questions.filter(question => attempt.answers[question.id] !== question.answer);
    const passed = attempt.score >= assessment.passingScore;

    return (
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Award className="h-[18px] w-[18px] text-subtle" />
                <span>{assessment.title} assessment complete</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center">
                <div className="text-6xl font-medium tabular-nums mb-2">{attempt.score}%</div>
                <div className="text-lg text-muted-foreground mb-4">
                  {attempt.correct} out of {attempt.total} correct · {passed ? 'Passed' : `${assessment.passingScore}% needed to pass`}
                </div>
                <Badge variant={passed ? 'default' : 'outline'} className="text-lg px-4 py-2 capitalize">
                  {attempt.proficiency} level
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="p-4 rounded-lg bg-raised">
                  <div className="text-2xl font-medium">{attempt.score}%</div>
                  <div className="text-sm text-muted-foreground">Score</div>
                </div>
                <div className="p-4 rounded-lg bg-raised">
                  <div className="text-2xl font-medium">{Math.floor(attempt.timeTakenSeconds / 60)}m {attempt.timeTakenSeconds % 60}s</div>
                  <div className="text-sm text-muted-foreground">Time taken</div>
                </div>
                <div className="p-4 rounded-lg bg-raised">
                  <div className="text-2xl font-medium">{history.get(assessment.id)?.best ?? attempt.score}%</div>
                  <div className="text-sm text-muted-foreground">Best score</div>
                </div>
              </div>

              <p className="text-sm text-muted-foreground text-center">
                {isSubmitting ? 'Saving your result…' : attempt.saved ? 'Saved to your learning analytics.' : userId ? 'This result could not be saved.' : ''}
              </p>

              {missed.length > 0 && (
                <div>
                  <h3 className="text-base font-medium mb-3">Review what you missed</h3>
                  <ul className="space-y-3">
                    {missed.map(question => (
                      <li key={question.id} className="p-3 rounded-lg border border-border text-sm space-y-1">
                        <p className="font-medium flex items-start gap-2"><XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />{question.question}</p>
                        <p className="text-muted-foreground">Correct answer: <span className="text-foreground">{question.options[question.answer]}</span></p>
                        <p className="text-muted-foreground">{question.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {nextResources.length > 0 && (
                <div>
                  <h3 className="text-base font-medium mb-3">Recommended next steps</h3>
                  <ul className="space-y-2">
                    {nextResources.map(resource => (
                      <li key={resource.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{resource.title}</p>
                          <p className="text-xs text-muted-foreground capitalize">{resource.provider} · {resource.level} · {resource.hours}h</p>
                        </div>
                        <Button asChild variant="outline" size="sm">
                          <a href={resource.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink className="w-3 h-3 ml-1" /></a>
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <Link to="/dashboard?tab=ai" className="text-sm text-primary hover:underline inline-block mt-2">See all recommendations</Link>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                {!trackedSkills.has(assessment.skill) && (
                  <Button variant="outline" className="flex-1" onClick={() => addSkill(assessment.skill)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Track {skillLabel(assessment.skill)}
                  </Button>
                )}
                <Button variant="outline" className="flex-1" onClick={() => start(assessment)}>Retake</Button>
                <Button className="flex-1" onClick={() => setAttempt(null)}>Take another assessment</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (active) {
    const question = active.questions[questionIndex];
    const isLast = questionIndex === active.questions.length - 1;
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="space-y-6">
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2 font-medium tabular-nums" aria-label="Time remaining">
                  <Clock className="w-4 h-4 text-subtle" />{formatTime(timeRemaining)}
                </span>
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  Question {questionIndex + 1} of {active.questions.length}
                </span>
              </div>
              <Progress value={((questionIndex + 1) / active.questions.length) * 100} className="w-32" />
            </div>
          </CardContent>
        </Card>

        <motion.div key={question.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Brain className="h-[18px] w-[18px] text-subtle" />
                <span>{active.title} assessment</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <fieldset>
                <legend className="text-lg font-medium mb-4">{question.question}</legend>
                <div className="space-y-2">
                  {question.options.map((option, index) => {
                    const id = `${question.id}-option-${index}`;
                    return (
                      <label key={id} htmlFor={id} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-raised transition-colors cursor-pointer">
                        <input
                          type="radio"
                          id={id}
                          name={question.id}
                          checked={answers[question.id] === index}
                          onChange={() => setAnswers(prev => ({ ...prev, [question.id]: index }))}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="flex-1">{option}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex items-center justify-between">
                <Button variant="outline" onClick={() => setQuestionIndex(i => i - 1)} disabled={questionIndex === 0}>Previous</Button>
                {isLast ? (
                  <Button
                    onClick={() => {
                      if (answeredCount < active.questions.length
                        && !window.confirm(`You have answered ${answeredCount} of ${active.questions.length} questions. Submit anyway?`)) return;
                      void submit(active, answers);
                    }}
                  >
                    Submit assessment
                  </Button>
                ) : (
                  <Button onClick={() => setQuestionIndex(i => i + 1)}>Next question</Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Brain className="h-[18px] w-[18px] text-subtle" />
            <span>Skill assessments</span>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Short quizzes that measure where you stand. Results feed your recommendations and learning analytics.
          </p>
        </CardHeader>
        <CardContent>
          {error && (
            <p className="text-sm text-destructive flex items-center gap-2 mb-4"><AlertCircle className="w-4 h-4" />{error}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ordered.map(assessment => {
              const past = history.get(assessment.id);
              return (
                <div key={assessment.id} className="p-4 rounded-xl border border-border hover:border-foreground/20 transition-colors flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-medium text-foreground">{assessment.title}</h4>
                    <div className="flex items-center gap-2 shrink-0">
                      {trackedSkills.has(assessment.skill) && (
                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />Your skill</span>
                      )}
                      <Badge variant="outline" className="text-xs capitalize">{assessment.difficulty}</Badge>
                    </div>
                  </div>
                  <p className="meta mt-1.5">
                    {assessment.timeLimitMinutes} min · {Math.min(QUESTIONS_PER_ATTEMPT, assessment.questions.length)} questions · pass {assessment.passingScore}%
                  </p>
                  <div className="mt-4 text-sm flex-1">
                    {isLoading ? null : past ? (
                      <p className="flex items-center gap-2 text-foreground">
                        <CheckCircle className="w-4 h-4 text-secondary shrink-0" />
                        <span className="tabular-nums">Last score {past.latest.score}% ({relativeDay(past.latest.completedAt)}) · best {past.best}%</span>
                      </p>
                    ) : (
                      <p className="text-muted-foreground">Not taken yet</p>
                    )}
                  </div>
                  <Button variant="outline" className="mt-4 self-start" size="sm" onClick={() => start(assessment)}>
                    <PlayCircle className="w-4 h-4 mr-2" />
                    {past ? 'Retake assessment' : 'Start assessment'}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

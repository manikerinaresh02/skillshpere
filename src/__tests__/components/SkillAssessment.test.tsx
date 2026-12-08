import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SkillAssessment } from '../../components/dashboard/SkillAssessment';
import { ASSESSMENTS, QUESTIONS_PER_ATTEMPT, proficiencyFor, scoreAnswers, type Assessment } from '@/data/assessments';
import { clearResourceCache } from '@/services/learning';
import { clearMarketCache } from '@/services/marketData';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';
import { resourceRows } from '../../test/fixtures';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

// Draw the first questions of each pool in their written order, so tests can predict them.
jest.mock('@/data/assessments', () => {
  const actual = jest.requireActual('@/data/assessments');
  return {
    ...actual,
    drawQuestions: (assessment: Assessment) => ({ ...assessment, questions: assessment.questions.slice(0, actual.QUESTIONS_PER_ATTEMPT) }),
  };
});

const firstAttempt = (id: string): Assessment => {
  const pool = ASSESSMENTS.find(a => a.id === id)!;
  return { ...pool, questions: pool.questions.slice(0, QUESTIONS_PER_ATTEMPT) };
};
const react = firstAttempt('react');

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearResourceCache();
  clearMarketCache();
  signInTestUser({ interests: 'React' });
  setTableRows('learning_resources', resourceRows);
});

afterEach(() => {
  jest.useRealTimers();
});

const assessmentCard = (title: string) => {
  const heading = screen.getByRole('heading', { name: title });
  return within(heading.closest('div.p-4') as HTMLElement);
};

// Renders and waits until the profile (tracked skills) and saved results have loaded.
const renderLoaded = async () => {
  renderWithProviders(<SkillAssessment />);
  await screen.findByRole('heading', { name: 'React' });
  await waitFor(() => expect(assessmentCard('React').getByText('Your skill')).toBeInTheDocument());
};

const startReact = async () => {
  await renderLoaded();
  await waitFor(() => expect(assessmentCard('React').getByText('Not taken yet')).toBeInTheDocument());
  fireEvent.click(assessmentCard('React').getByRole('button', { name: 'Start assessment' }));
};

// Answers question i of the React assessment, correctly or not.
const answer = (index: number, correct: boolean) => {
  const question = react.questions[index];
  const choice = correct ? question.answer : (question.answer + 1) % question.options.length;
  fireEvent.click(screen.getByLabelText(question.options[choice]));
};

describe('scoring', () => {
  it('scores answers and maps the score to a proficiency', () => {
    const allRight = Object.fromEntries(react.questions.map(q => [q.id, q.answer]));
    expect(scoreAnswers(react, allRight)).toEqual({ correct: 6, total: 6, score: 100, proficiency: 'expert' });
    expect(scoreAnswers(react, {})).toMatchObject({ correct: 0, score: 0, proficiency: 'beginner' });
    expect(proficiencyFor(75)).toBe('advanced');
    expect(proficiencyFor(50)).toBe('intermediate');
  });

  it('has a valid answer for every question', () => {
    for (const assessment of ASSESSMENTS) {
      expect(assessment.questions.length).toBeGreaterThanOrEqual(5);
      for (const question of assessment.questions) {
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(question.options.length);
        expect(new Set(question.options).size).toBe(question.options.length);
      }
    }
  });

  it('gives every assessment a pool bigger than one attempt, with unique question ids', () => {
    const ids = ASSESSMENTS.flatMap(a => a.questions.map(q => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const assessment of ASSESSMENTS) expect(assessment.questions.length).toBeGreaterThan(QUESTIONS_PER_ATTEMPT);
  });

  it('draws a random subset and keeps the right answer when options are shuffled', () => {
    const { drawQuestions } = jest.requireActual('@/data/assessments') as typeof import('@/data/assessments');
    const pool = ASSESSMENTS.find(a => a.id === 'sql')!;
    let seed = 42;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let run = 0; run < 20; run++) {
      const drawn = drawQuestions(pool, random);
      expect(drawn.questions).toHaveLength(QUESTIONS_PER_ATTEMPT);
      expect(new Set(drawn.questions.map(q => q.id)).size).toBe(QUESTIONS_PER_ATTEMPT);
      for (const question of drawn.questions) {
        const original = pool.questions.find(q => q.id === question.id)!;
        expect([...question.options].sort()).toEqual([...original.options].sort());
        expect(question.options[question.answer]).toBe(original.options[original.answer]);
      }
    }
  });
});

describe('SkillAssessment', () => {
  it('lists every assessment, tracked skills first, with past results', async () => {
    setTableRows('skill_assessment_results', [
      { id: 'r2', assessment_id: 'python', skill: 'python', score: 83, correct_answers: 5, total_questions: 6, time_taken_seconds: 200, proficiency: 'advanced', completed_at: new Date().toISOString() },
      { id: 'r1', assessment_id: 'python', skill: 'python', score: 50, correct_answers: 3, total_questions: 6, time_taken_seconds: 300, proficiency: 'intermediate', completed_at: '2026-01-01T00:00:00Z' },
    ]);
    await renderLoaded();
    const headings = screen.getAllByRole('heading', { level: 4 });
    expect(headings).toHaveLength(ASSESSMENTS.length);
    expect(headings[0]).toHaveTextContent('React');
    expect(assessmentCard('React').getByText('Your skill')).toBeInTheDocument();
    expect(await screen.findByText('Last score 83% (today) · best 83%')).toBeInTheDocument();
    expect(assessmentCard('Python').getByRole('button', { name: 'Retake assessment' })).toBeInTheDocument();
  });

  it('scores the answers given, saves the result and logs the time', async () => {
    await startReact();
    expect(screen.getByText('Question 1 of 6')).toBeInTheDocument();
    for (let i = 0; i < react.questions.length; i++) {
      answer(i, i < 4); // 4 of 6 right
      if (i < react.questions.length - 1) fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }));

    expect(await screen.findByText('67%', { selector: '.text-6xl' })).toBeInTheDocument();
    expect(screen.getByText(/4 out of 6 correct · 70% needed to pass/)).toBeInTheDocument();
    expect(screen.getByText('intermediate level')).toBeInTheDocument();
    expect(await screen.findByText('Saved to your learning analytics.')).toBeInTheDocument();

    const saved = writes.find(w => w.table === 'skill_assessment_results');
    expect(saved?.payload).toMatchObject({ user_id: 'user-1', assessment_id: 'react', skill: 'react', score: 67, correct_answers: 4, total_questions: 6, proficiency: 'intermediate' });
    expect(writes.find(w => w.table === 'learning_activity')?.payload).toMatchObject({ kind: 'assessment', skill: 'react' });

    // The two missed questions are explained.
    expect(screen.getByText(react.questions[4].question)).toBeInTheDocument();
    expect(screen.getByText(react.questions[4].explanation)).toBeInTheDocument();
    expect(screen.queryByText(react.questions[0].explanation)).not.toBeInTheDocument();
    // Next steps come from the catalog, closest to the user's level first.
    const nextSteps = screen.getAllByRole('link', { name: /open/i }).map(link => link.closest('li')?.textContent ?? '');
    expect(nextSteps[0]).toContain('React TypeScript Cheatsheet');
    expect(nextSteps[0]).toContain('intermediate');
    expect(nextSteps[1]).toContain('React Escape Hatches');
  });

  it('keeps answers when moving between questions', async () => {
    await startReact();
    answer(0, true);
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    expect(screen.getByText('Question 2 of 6')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByLabelText(react.questions[0].options[react.questions[0].answer])).toBeChecked();
  });

  it('asks before submitting with unanswered questions', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    await startReact();
    for (let i = 0; i < react.questions.length - 1; i++) fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }));
    expect(confirm).toHaveBeenCalledWith('You have answered 0 of 6 questions. Submit anyway?');
    expect(screen.getByText('Question 6 of 6')).toBeInTheDocument();
    confirm.mockRestore();
  });

  it('submits automatically when time runs out', async () => {
    jest.useFakeTimers();
    await startReact();
    answer(0, true);
    expect(screen.getByLabelText('Time remaining')).toHaveTextContent('10:00');
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByLabelText('Time remaining')).toHaveTextContent('9:59');
    for (let i = 0; i < 600; i++) act(() => { jest.advanceTimersByTime(1000); });
    expect(await screen.findByText('17%', { selector: '.text-6xl' })).toBeInTheDocument();
    expect(screen.getByText(/1 out of 6 correct/)).toBeInTheDocument();
  });

  it('offers to track the skill when it is not tracked yet', async () => {
    await renderLoaded();
    fireEvent.click(assessmentCard('Docker').getByRole('button', { name: 'Start assessment' }));
    const docker = firstAttempt('docker');
    for (let i = 0; i < docker.questions.length; i++) {
      fireEvent.click(screen.getByLabelText(docker.questions[i].options[docker.questions[i].answer]));
      if (i < docker.questions.length - 1) fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }));
    expect(await screen.findByText('100%', { selector: '.text-6xl' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Track Docker' }));
    await waitFor(() => expect(writes.find(w => w.table === 'profiles')?.payload).toMatchObject({ interests: 'React,Docker' }));

    fireEvent.click(screen.getByRole('button', { name: 'Take another assessment' }));
    expect(screen.getByText('Skill assessments')).toBeInTheDocument();
  });
});

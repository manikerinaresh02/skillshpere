import { render, screen, fireEvent, act } from '@testing-library/react';
import { SkillAssessment } from '../../components/dashboard/SkillAssessment';

// SkillAssessment uses built-in sample assessments and results rather than a
// service, so these tests drive the real component end to end.

const startReactAssessment = async () => {
  render(<SkillAssessment />);
  fireEvent.click(await screen.findByText('React Development'));
};

describe('SkillAssessment Component', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the available assessments', async () => {
    render(<SkillAssessment />);

    expect(await screen.findByText('Skill Assessments')).toBeInTheDocument();
    expect(screen.getByText('React Development')).toBeInTheDocument();
    expect(screen.getByText('JavaScript Fundamentals')).toBeInTheDocument();
    expect(screen.getByText('30 minutes')).toBeInTheDocument();
    expect(screen.getByText('2 questions')).toBeInTheDocument();
    expect(screen.getByText('70% to pass')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /start assessment/i })).toHaveLength(2);
  });

  it('starts an assessment when one is clicked', async () => {
    await startReactAssessment();

    expect(screen.getByText('React Development Assessment')).toBeInTheDocument();
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('What is the purpose of useState in React?')).toBeInTheDocument();
    expect(screen.getByText('30:00')).toBeInTheDocument();
  });

  it('records the selected answer', async () => {
    await startReactAssessment();

    const option = screen.getByLabelText('To manage component state');
    expect(option).not.toBeChecked();
    fireEvent.click(option);
    expect(option).toBeChecked();
  });

  it('navigates between questions and keeps answers', async () => {
    await startReactAssessment();

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('To manage component state'));

    fireEvent.click(screen.getByRole('button', { name: 'Next Question' }));
    expect(screen.getByText('Question 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('What is the correct way to update state in React?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Assessment' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
    expect(screen.getByLabelText('To manage component state')).toBeChecked();
  });

  it('submits the assessment and shows results with recommendations', async () => {
    await startReactAssessment();

    fireEvent.click(screen.getByRole('button', { name: 'Next Question' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Assessment' }));

    expect(await screen.findByText('Assessment Complete!')).toBeInTheDocument();
    expect(screen.getAllByText('85%').length).toBeGreaterThan(0);
    expect(screen.getByText('1 out of 2 correct')).toBeInTheDocument();
    expect(screen.getByText('Intermediate Level')).toBeInTheDocument();
    expect(screen.getByText('4m 30s')).toBeInTheDocument();

    expect(screen.getByText('Recommended Next Steps')).toBeInTheDocument();
    expect(screen.getByText('$120,000/year')).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
    expect(screen.getByText('medium')).toBeInTheDocument();
  });

  it('counts the timer down while an assessment is active', async () => {
    jest.useFakeTimers();
    await startReactAssessment();

    expect(screen.getByText('30:00')).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('29:59')).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('29:58')).toBeInTheDocument();
  });

  it('returns to the assessment list after "Take Another Assessment"', async () => {
    await startReactAssessment();
    fireEvent.click(screen.getByRole('button', { name: 'Next Question' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Assessment' }));
    await screen.findByText('Assessment Complete!');

    fireEvent.click(screen.getByRole('button', { name: 'Take Another Assessment' }));

    expect(screen.getByText('Skill Assessments')).toBeInTheDocument();
    expect(screen.queryByText('Assessment Complete!')).not.toBeInTheDocument();
  });
});

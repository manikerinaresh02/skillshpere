import { screen, fireEvent, within } from '@testing-library/react';
import { StudyGroup } from '../../components/collaboration/StudyGroup';
import { LiveSession } from '../../components/collaboration/LiveSession';
import { renderWithProviders } from '../../test/renderWithProviders';

// Both components render built-in sample data rather than calling the
// collaboration service, so these tests drive the real components.

// Radix Select relies on browser APIs that jsdom does not implement.
beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
});

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

const groupCard = (name: string) => {
  const card = screen.getByRole('heading', { name }).closest('.glass-card');
  if (!card) throw new Error(`No card for "${name}"`);
  return within(card as HTMLElement);
};

const chooseOption = async (trigger: HTMLElement, option: string) => {
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

describe('StudyGroup Component', () => {
  it('renders the study groups list', async () => {
    renderWithProviders(<StudyGroup />);

    expect(await screen.findByText('Study Groups')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'React Study Group' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Python Data Science' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cloud Computing Basics' })).toBeInTheDocument();

    const react = groupCard('React Study Group');
    expect(react.getByText('4/10')).toBeInTheDocument();
    expect(react.getByText('+1 more')).toBeInTheDocument();
    expect(react.getByText('Created by John Doe')).toBeInTheDocument();
  });

  it('shows and hides the create group form', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByText('Study Groups');

    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    expect(screen.getByText('Create New Study Group')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter group name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Describe your group')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Create New Study Group')).not.toBeInTheDocument();
  });

  it('requires all fields before creating a group', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByText('Study Groups');

    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    fireEvent.change(screen.getByPlaceholderText('Enter group name'), { target: { value: 'TypeScript Club' } });

    const submit = screen.getAllByRole('button', { name: 'Create Group' }).at(-1)!;
    fireEvent.click(submit);

    expect(screen.getByText('Please fill in all required fields.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'TypeScript Club' })).not.toBeInTheDocument();
  });

  it('creates a new study group', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByText('Study Groups');

    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    fireEvent.change(screen.getByPlaceholderText('Enter group name'), { target: { value: 'TypeScript Club' } });
    fireEvent.change(screen.getByPlaceholderText('Describe your group'), {
      target: { value: 'Weekly sessions on advanced TypeScript.' },
    });
    const categoryTrigger = screen.getByText('Select category').closest('button') as HTMLElement;
    await chooseOption(categoryTrigger, 'Frontend Development');

    const submit = screen.getAllByRole('button', { name: 'Create Group' }).at(-1)!;
    fireEvent.click(submit);

    expect(screen.queryByText('Create New Study Group')).not.toBeInTheDocument();
    const created = groupCard('TypeScript Club');
    expect(created.getByText('1/10')).toBeInTheDocument();
    expect(created.getByText('Member')).toBeInTheDocument();
    expect(created.getByText('Created by You')).toBeInTheDocument();
  });

  it('filters groups by search term and shows an empty state', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByText('Study Groups');

    const search = screen.getByPlaceholderText('Search groups...');
    fireEvent.change(search, { target: { value: 'python' } });
    expect(screen.getByRole('heading', { name: 'Python Data Science' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'React Study Group' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cloud Computing Basics' })).not.toBeInTheDocument();

    // Tags are searched too.
    fireEvent.change(search, { target: { value: 'aws' } });
    expect(screen.getByRole('heading', { name: 'Cloud Computing Basics' })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'no-such-group' } });
    expect(screen.getByText('No groups found')).toBeInTheDocument();
  });

  it('joins a study group', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByText('Study Groups');

    const react = groupCard('React Study Group');
    fireEvent.click(react.getByRole('button', { name: 'Join Group' }));

    expect(react.getByText('5/10')).toBeInTheDocument();
    expect(react.getByText('Member')).toBeInTheDocument();
    expect(react.queryByRole('button', { name: 'Join Group' })).not.toBeInTheDocument();
  });
});

describe('LiveSession Component', () => {
  it('renders the list of sessions', async () => {
    renderWithProviders(<LiveSession />);

    expect(await screen.findByText('Live Sessions')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'React Hooks Deep Dive' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'JavaScript Best Practices' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Live Coding: Building a Todo App' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Join Session' })).toHaveLength(2);
  });

  it('lets people join a session that is already live', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByText('Live Sessions');

    const liveButton = screen.getByRole('button', { name: 'Join Live' });
    expect(liveButton).toBeEnabled();
    fireEvent.click(liveButton);
    expect(screen.getByText('Live Session in Progress')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Live Coding: Building a Todo App' })).toBeInTheDocument();
  });

  it('toggles the in-session chat and sends a message', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByText('Live Sessions');
    fireEvent.click(screen.getAllByRole('button', { name: 'Join Session' })[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
    expect(screen.getByText('No messages yet. Say hello!')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Chat message'), { target: { value: 'Hi everyone' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(screen.getByText('Hi everyone')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chat (1)' })).toBeInTheDocument();
  });

  it('joins a session and ends it', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByText('Live Sessions');

    fireEvent.click(screen.getAllByRole('button', { name: 'Join Session' })[0]);
    expect(screen.getByText('Live Session in Progress')).toBeInTheDocument();
    expect(screen.getByText('LIVE')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'End Session' }));
    expect(screen.queryByText('Live Session in Progress')).not.toBeInTheDocument();
    // Ending a session removes it from the list.
    expect(screen.queryByRole('heading', { name: 'React Hooks Deep Dive' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'JavaScript Best Practices' })).toBeInTheDocument();
  });

  it('creates a new session', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByText('Live Sessions');

    fireEvent.click(screen.getByRole('button', { name: 'Create Session' }));
    fireEvent.change(screen.getByPlaceholderText('Enter session title'), { target: { value: 'Testing Workshop' } });
    fireEvent.change(screen.getByPlaceholderText('Describe the session topic'), {
      target: { value: 'Writing reliable tests' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /create session/i }).at(-1)!);

    expect(screen.queryByPlaceholderText('Enter session title')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Testing Workshop' })).toBeInTheDocument();
    expect(screen.getByText('Writing reliable tests')).toBeInTheDocument();
  });
});

import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { useTiltCards } from '@/hooks/use-tilt-cards';

const Area = () => {
  const ref = useRef<HTMLDivElement>(null);
  useTiltCards(ref);
  return (
    <div ref={ref} data-testid="area">
      <div className="glass-card" data-testid="plain"><p data-testid="plain-text">Card</p></div>
      <div className="glass-card" data-testid="form"><input data-testid="field" /></div>
      <div className="glass-card" data-no-tilt data-testid="opted-out"><p data-testid="opted-text">Card</p></div>
    </div>
  );
};

const setMedia = (finePointer: boolean, reduced = false) => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query.includes('pointer: fine') ? finePointer : query.includes('reduce') ? reduced : false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

const move = (el: Element, pointerType = 'mouse') => {
  const event = new MouseEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => {
    el.dispatchEvent(event);
  });
};

beforeEach(() => {
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
    cb(0);
    return 1;
  });
});
afterEach(() => jest.restoreAllMocks());

describe('useTiltCards', () => {
  it('tilts a small card under the mouse and resets when the mouse leaves', () => {
    setMedia(true);
    const { getByTestId } = render(<Area />);
    move(getByTestId('plain-text'));
    const card = getByTestId('plain');
    expect(card.style.transform).toContain('rotateX');
    expect(card).toHaveClass('tilt-active');

    act(() => {
      getByTestId('area').dispatchEvent(new MouseEvent('pointerleave'));
    });
    expect(card.style.transform).toBe('');
    expect(card).not.toHaveClass('tilt-active');
  });

  it('never moves cards with form fields or cards that opt out', () => {
    setMedia(true);
    const { getByTestId } = render(<Area />);
    move(getByTestId('field'));
    move(getByTestId('opted-text'));
    expect(getByTestId('form').style.transform).toBe('');
    expect(getByTestId('opted-out').style.transform).toBe('');
  });

  it('does nothing for touch, or when reduce-motion is on', () => {
    setMedia(true);
    const first = render(<Area />);
    move(first.getByTestId('plain-text'), 'touch');
    expect(first.getByTestId('plain').style.transform).toBe('');
    first.unmount();

    setMedia(true, true);
    const second = render(<Area />);
    move(second.getByTestId('plain-text'));
    expect(second.getByTestId('plain').style.transform).toBe('');
  });
});

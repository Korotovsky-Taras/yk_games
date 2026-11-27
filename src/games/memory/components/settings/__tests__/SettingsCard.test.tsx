import { fireEvent, render, screen, within } from '@testing-library/react';

import { SettingsCard } from '../SettingsCard';

describe('SettingsCard', () => {
  it('Should call onDone with the selected settings', async () => {
    const onDone = vi.fn();

    render(<SettingsCard onDone={onDone} />);

    const playersGroup = await screen.findByLabelText(/players/i);
    fireEvent.click(within(playersGroup).getByLabelText(/4/));

    const gridGroup = await screen.findByLabelText(/grid/);
    fireEvent.click(within(gridGroup).getByLabelText(/6x6/));

    fireEvent.click(screen.getByText(/Пачаць гульню/));

    expect(onDone).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledWith({
      players: '4',
      grid: '6x6',
    });
  });
});

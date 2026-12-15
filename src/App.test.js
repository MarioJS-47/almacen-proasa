import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

test('solicita el nombre al iniciar y actualiza asignado y hora de inicio', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [{
        rpk: 'RPK-1',
        asignado: null,
        inicio: null,
        fin: null,
        status: 'Pendiente',
      }],
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        asignado: 'Mario',
        campo: 'inicio',
        hora: '08:15:00',
        status: 'Iniciado',
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [{
        rpk: 'RPK-1',
        asignado: 'Mario',
        inicio: '08:15:00',
        fin: null,
        status: 'Iniciado',
      }],
    });

  render(<App />);
  await userEvent.click(screen.getByRole('button', { name: 'Embarques' }));
  await screen.findByText('RPK-1');
  expect(screen.getByText('RPK-1').closest('.rpk-record')).toHaveClass('rpk-record-pending');
  await userEvent.click(screen.getByRole('button', { name: 'Iniciar', exact: true }));

  const dialog = screen.getByRole('dialog', { name: 'Iniciar RPK' });
  await userEvent.type(within(dialog).getByLabelText('Ingresa tu nombre'), 'Mario');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Iniciar' }));

  await screen.findByText('Mario');
  expect(screen.getByText('08:15:00')).toBeInTheDocument();
  expect(screen.getByText('RPK-1').closest('.rpk-record')).toHaveClass('rpk-record-started');
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
  expect(global.fetch).toHaveBeenNthCalledWith(2, '/api/rpk/iniciar', expect.objectContaining({
    method: 'PATCH',
    body: JSON.stringify({ rpk: 'RPK-1', asignado: 'Mario' }),
  }));
  expect(global.fetch).toHaveBeenNthCalledWith(3, '/api/rpks');
});

import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { router } from 'expo-router';
import React from 'react';
import RegisterScreen from '../../app/(auth)/register';

const mockRegister = vi.fn();

vi.mock('../../src/auth/AuthContext', () => ({
  useAuth: () => ({ register: mockRegister }),
}));

beforeEach(() => vi.clearAllMocks());

async function fill(password: string, confirmation = password) {
  await fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: ' Cécile ' } });
  await fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Vexe' } });
  await fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'cecile@goodfood.fr' } });
  await fireEvent.change(screen.getByLabelText('Mot de passe (12 caractères minimum)'), { target: { value: password } });
  await fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), { target: { value: confirmation } });
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

describe('écran d’inscription', () => {
  it('désactive l’inscription tant que le formulaire est incomplet', async () => {
    await render(<RegisterScreen />);

    expect(screen.getByRole('button', { name: 'Créer mon compte' })).toBeDisabled();
  });

  it('refuse un mot de passe de moins de 12 caractères', async () => {
    await render(<RegisterScreen />);
    await fill('court');

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/au moins 12 caractères/);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('refuse une confirmation différente', async () => {
    await render(<RegisterScreen />);
    await fill('un-mot-de-passe-long', 'un-autre-mot-de-passe');

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/ne correspondent pas/);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('crée le compte avec les champs nettoyés puis ouvre l’accueil', async () => {
    mockRegister.mockResolvedValue(undefined);
    await render(<RegisterScreen />);
    await fill('un-mot-de-passe-long');

    await submit();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(mockRegister).toHaveBeenCalledWith({
      firstName: 'Cécile',
      lastName: 'Vexe',
      email: 'cecile@goodfood.fr',
      password: 'un-mot-de-passe-long',
    });
  });

  it('affiche le refus de l’API, par exemple un e-mail déjà utilisé', async () => {
    mockRegister.mockRejectedValue(new Error('E-mail déjà utilisé'));
    await render(<RegisterScreen />);
    await fill('un-mot-de-passe-long');

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/déjà utilisé/);
    expect(router.replace).not.toHaveBeenCalled();
  });
});

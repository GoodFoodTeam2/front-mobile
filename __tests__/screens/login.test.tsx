import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { router } from 'expo-router';
import React from 'react';
import LoginScreen from '../../app/(auth)/login';

const mockSignIn = vi.fn();
let mockPasswordChanged = false;

vi.mock('../../src/auth/AuthContext', () => ({
  useAuth: () => ({ signIn: mockSignIn, passwordChanged: mockPasswordChanged }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockPasswordChanged = false;
});

async function fill(email: string, password: string) {
  await fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: email } });
  await fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: password } });
}

describe('écran de connexion', () => {
  it('désactive la connexion tant que le formulaire est incomplet', async () => {
    await render(<LoginScreen />);

    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeDisabled();
    await fill('a@b.fr', '');
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeDisabled();
  });

  it('connecte l’utilisateur avec son e-mail nettoyé puis ouvre l’accueil', async () => {
    mockSignIn.mockResolvedValue(undefined);
    await render(<LoginScreen />);
    await fill('  cecile@goodfood.fr ', 'secret');

    await fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(mockSignIn).toHaveBeenCalledWith('cecile@goodfood.fr', 'secret');
  });

  it('affiche le refus des identifiants sans changer d’écran', async () => {
    mockSignIn.mockRejectedValue(new Error('Identifiants invalides'));
    await render(<LoginScreen />);
    await fill('a@b.fr', 'mauvais');

    await fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Identifiants invalides/);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('affiche un message par défaut pour une erreur inattendue', async () => {
    mockSignIn.mockRejectedValue('panne');
    await render(<LoginScreen />);
    await fill('a@b.fr', 'x');

    await fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByText('Connexion impossible. Réessayez.')).toBeInTheDocument();
  });

  it('confirme un changement de mot de passe', async () => {
    mockPasswordChanged = true;
    await render(<LoginScreen />);

    expect(screen.getByText('Mot de passe modifié. Reconnectez-vous.')).toBeInTheDocument();
  });

  it('mène à l’oubli de mot de passe', async () => {
    await render(<LoginScreen />);

    await fireEvent.click(screen.getByRole('button', { name: 'Mot de passe oublié ?' }));

    expect(router.push).toHaveBeenCalledWith('/forgot-password');
  });

  it('masque la saisie du mot de passe', async () => {
    await render(<LoginScreen />);

    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('type', 'password');
  });
});

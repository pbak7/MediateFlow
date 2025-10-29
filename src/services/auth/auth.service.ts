// Authentication service stub
// For MVP, this is a simple local auth mock
// Post-MVP: implement magic link email authentication

import { User, UserRole } from '@/domain/types';
import { userStorage } from '../storage/storage.service';

const CURRENT_USER_KEY = 'current-user-id';

/**
 * Get the currently authenticated user
 */
export async function getCurrentUser(): Promise<User | null> {
  const userId = localStorage.getItem(CURRENT_USER_KEY);
  if (!userId) {
    return null;
  }

  const user = await userStorage.getById(userId);
  return user || null;
}

/**
 * Simple mock login for development
 * TODO: Replace with magic link authentication
 */
export async function mockLogin(email: string, role: UserRole, name: string): Promise<User> {
  // Normalize email to lowercase for case-insensitive lookup
  const normalizedEmail = email.toLowerCase().trim();

  // Check if user exists
  let user = await userStorage.getByEmail(normalizedEmail);

  if (!user) {
    // Create new user
    user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      role,
      name,
      createdAt: new Date() as any
    };
    await userStorage.create(user);
  } else {
    // User exists - use their existing role (ignore the role parameter)
    // This ensures that Party A/B users always log in as 'party'
    // and mediators always log in as 'mediator'
    console.log(`User ${normalizedEmail} found with role: ${user.role}`);
  }

  // Set as current user
  localStorage.setItem(CURRENT_USER_KEY, user.id);

  return user;
}

/**
 * Log out the current user
 */
export function logout(): void {
  localStorage.removeItem(CURRENT_USER_KEY);
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null;
}

/**
 * Check if current user is a mediator
 */
export async function isMediator(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === 'mediator';
}

/**
 * Check if current user is a party
 */
export async function isParty(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === 'party';
}

/**
 * TODO: Implement magic link authentication
 * 
 * Flow:
 * 1. User enters email
 * 2. Backend generates secure token and sends email with link
 * 3. User clicks link with token
 * 4. Frontend validates token and creates session
 * 5. Store session token securely
 */
export async function sendMagicLink(email: string): Promise<void> {
  // Placeholder for future implementation
  console.log('Magic link would be sent to:', email);
  throw new Error('Magic link authentication not yet implemented');
}

export async function verifyMagicLink(token: string): Promise<User> {
  // Placeholder for future implementation
  console.log('Verifying token:', token);
  throw new Error('Magic link verification not yet implemented');
}



/**
 * @file src/features/auth/repositories/IAuthRepository.ts
 * @description Repository contract (Dependency Inversion Principle) decoupling
 *              authentication & registration persistence from Firebase or any backend.
 */

import {
  AuthSessionResult,
  RegistrationFormState,
  SignInCredentials,
} from "../domain/auth.types";

export interface IAuthRepository {
  signIn(credentials: SignInCredentials): Promise<AuthSessionResult>;
  register(payload: RegistrationFormState): Promise<AuthSessionResult>;
  sendPasswordReset(email: string): Promise<void>;
  confirmPasswordReset(oobCode: string, newPassword: string): Promise<void>;
}

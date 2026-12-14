import { User } from '@models/user/user.model';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface RefreshTokenResponse {
  accessToken: string;
  user: User;
}

export interface ActivateAccountRequest {
  token: string;
  password: string;
}

export interface ConfirmPasswordResetRequest {
  token: string;
  newPassword: string;
}

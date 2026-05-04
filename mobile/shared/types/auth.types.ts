// ─── Типы авторизации ─────────────────────────────────────────────────────────

export interface SavedAddress {
  id: number;
  city: string;
  addressText: string;
  isDefault: boolean;
}

export interface SavedCard {
  id: number;
  brand: string;
  last4Digits: string;
  cardHolder?: string | null;
  isDefault: boolean;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: "customer" | "admin" | "employee";
  phone?: string | null;
  address?: string | null;
  avatarUrl?: string | null;
  publicName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  savedAddresses?: SavedAddress[];
  savedCards?: SavedCard[];
}

export interface LoginDto {
  login: string;
  password: string;
}

export interface RegisterDto {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  phone: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

export interface ForgotPasswordDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
}

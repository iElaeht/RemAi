export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: string;
  isEmailVerified: boolean;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerColor: string | null;
  bio: string | null;
  themePreference: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface ProfileFormData {
  username: string;
  bio: string;
  bannerColor: string;
}

export type UserStatus = "online" | "idle" | "dnd" | "invisible";

export interface UserPresence {
  userId: string;
  status: UserStatus;
  lastSeen?: Date;
}

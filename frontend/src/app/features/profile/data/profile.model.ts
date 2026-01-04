export interface ProfileDTO {
  userId: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  status: string;
  picture?: string; // URL of the user profile picture
}

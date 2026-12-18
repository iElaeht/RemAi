export interface Comment {
  id: string;
  userId: string;
  mangaId: string;
  content: string;
  username: string;
  avatarUrl: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  replyToUsername?: string | null;
  createdAt: string;
}

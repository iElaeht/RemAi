export interface Comment {
  id: string;
  userId: string | null;
  mangaId: string;
  content: string;
  username: string;
  avatarUrl: string | null;
  imageUrl?: string | null;
  attachmentKey?: string | null;
  attachmentMime?: string | null;
  attachmentName?: string | null;
  parentId?: string | null;
  replyToUsername?: string | null;
  createdAt: string;
  updatedAt?: string;
}
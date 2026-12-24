export interface LibraryItem {
  id: string;
  title: string;
  cover: string;
  genres: string[];
  author: string;
  rating: string;
  status?: string;
  contentRating?: string;
}
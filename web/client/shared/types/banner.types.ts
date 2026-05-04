export interface PromoBanner {
  id: number;
  title: string;
  subtitle: string;
  discount: string | null;
  imageUrl: string;
  targetUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

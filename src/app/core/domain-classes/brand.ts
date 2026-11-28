export interface Brand {
  id?: string;
  name: string;
  imageUrl: string;
  imageUrlData?: string;
  isImageChanged?: boolean;
  /** Parent category this group belongs to. */
  categoryId?: string;
  categoryName?: string;
}

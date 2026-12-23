export interface Product {
  id: string;
  title: string;
  price: number;
  stock?: number;
  category?: string;
  imageUrl?: string;
  description?: string;
  sellerName?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
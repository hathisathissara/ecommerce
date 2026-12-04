export interface StoreSettings {
  storeName: string;
  logo: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  contactAddress: string;
  deliveryCharge: number;
  freeDeliveryThreshold: number;
}

export interface StoreCategory {
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

export interface StoreBrand {
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

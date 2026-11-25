export type Restaurant = {
  id: string;
  slug: string;
  name: string;
  cityName: string;
  countryIsoCode: 'FR' | 'BE' | 'LU';
  addressLine1: string;
  description: string;
  cuisineTypeSlugs: string[];
  deliveryFeeCents: number;
  minimumOrderCents: number;
  preparationMinutes: number;
};

export type ProductSummary = {
  id: string;
  name: string;
  description?: string | null;
  priceCents: number;
  imageUrl?: string | null;
  isVegetarian: boolean;
  isAvailable: boolean;
  hasOptions?: boolean;
  category: { id: string; name: string };
  allergens?: { code: string; name: string }[];
};

export type ProductDetail = ProductSummary & {
  options: ProductOption[];
};

export type ProductOption = {
  id: string;
  label: string;
  description?: string | null;
  minSelections: number;
  maxSelections: number;
  choices: ProductChoice[];
};

export type ProductChoice = {
  id: string;
  label: string;
  priceDeltaCents: number;
  isAvailable: boolean;
};

export type CartLine = {
  id: string;
  restaurantId: string;
  restaurantSlug: string;
  restaurantName: string;
  productId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  choiceIds: string[];
  choiceLabels: string[];
};

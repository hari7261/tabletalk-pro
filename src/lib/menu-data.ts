export type Category = {
  id: string;
  label: string;
  emoji: string;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  veg: boolean;
  rating: number;
  reviews: number;
  prepTime: number;
  popular?: boolean;
  chefSpecial?: boolean;
  isAvailable?: boolean;
  ingredients: string[];
  nutrition: { calories: number; protein: number; carbs: number; fat: number };
};

export const customizations = [
  { id: "extra-cheese", label: "Extra Cheese", price: 60 },
  { id: "extra-sauce", label: "Extra Sauce", price: 0 },
  { id: "less-spicy", label: "Less Spicy", price: 0 },
  { id: "more-spicy", label: "Extra Spicy", price: 0 },
];

export type MenuItemSize = { id: string; label: string; priceDelta: number };

export const itemSizes: MenuItemSize[] = [
  { id: "regular", label: "Regular", priceDelta: 0 },
  { id: "large", label: "Large", priceDelta: 80 },
];

export type MenuItemAddon = { id: string; label: string; price: number };

export type TableStatus = "occupied" | "available" | "reserved" | "cleaning";

export type KitchenStage = "received" | "preparing" | "ready" | "served" | "cancelled";

export type PaymentStatus = "pending" | "paid" | "failed";

export const inr = (value: number) =>
  `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

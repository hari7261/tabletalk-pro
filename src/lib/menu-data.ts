import pizza from "@/assets/food-pizza.jpg";
import burger from "@/assets/food-burger.jpg";
import biryani from "@/assets/food-biryani.jpg";
import dosa from "@/assets/food-dosa.jpg";
import paneer from "@/assets/food-paneer.jpg";
import dessert from "@/assets/food-dessert.jpg";
import coffee from "@/assets/food-coffee.jpg";

export const restaurant = {
  name: "Saffron & Co.",
  tagline: "Modern Indian Kitchen & Café",
  address: "12 Church Street, Bengaluru",
  table: "T-14",
  rating: 4.8,
  reviews: 2413,
};

export type Category = {
  id: string;
  label: string;
  emoji: string;
};

export const categories: Category[] = [
  { id: "all", label: "All", emoji: "🍽️" },
  { id: "pizza", label: "Pizza", emoji: "🍕" },
  { id: "burger", label: "Burger", emoji: "🍔" },
  { id: "south-indian", label: "South Indian", emoji: "🥘" },
  { id: "north-indian", label: "North Indian", emoji: "🍛" },
  { id: "chinese", label: "Chinese", emoji: "🥡" },
  { id: "biryani", label: "Biryani", emoji: "🍚" },
  { id: "desserts", label: "Desserts", emoji: "🍰" },
  { id: "drinks", label: "Drinks", emoji: "🥤" },
  { id: "coffee", label: "Coffee", emoji: "☕" },
  { id: "combos", label: "Combos", emoji: "🎁" },
];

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
  ingredients: string[];
  nutrition: { calories: number; protein: number; carbs: number; fat: number };
};

export const menuItems: MenuItem[] = [
  {
    id: "margherita-fire",
    name: "Wood-Fired Margherita",
    description: "San Marzano tomato, fior di latte, torn basil, cold-pressed olive oil.",
    price: 429,
    image: pizza,
    category: "pizza",
    veg: true,
    rating: 4.8,
    reviews: 512,
    prepTime: 18,
    popular: true,
    ingredients: ["Sourdough base", "San Marzano tomato", "Fior di latte", "Basil", "Olive oil"],
    nutrition: { calories: 780, protein: 28, carbs: 92, fat: 30 },
  },
  {
    id: "peri-chicken-burger",
    name: "Peri Peri Chicken Burger",
    description: "Crispy thigh fillet, smoked chilli mayo, brioche bun, house slaw.",
    price: 349,
    image: burger,
    category: "burger",
    veg: false,
    rating: 4.7,
    reviews: 388,
    prepTime: 14,
    popular: true,
    ingredients: ["Chicken thigh", "Brioche bun", "Peri peri mayo", "Lettuce", "Slaw"],
    nutrition: { calories: 690, protein: 38, carbs: 58, fat: 32 },
  },
  {
    id: "hyderabadi-biryani",
    name: "Hyderabadi Dum Biryani",
    description: "Slow-sealed handi, aged basmati, saffron, burhani raita on the side.",
    price: 469,
    image: biryani,
    category: "biryani",
    veg: false,
    rating: 4.9,
    reviews: 921,
    prepTime: 25,
    chefSpecial: true,
    popular: true,
    ingredients: ["Aged basmati", "Chicken", "Saffron", "Fried onion", "Whole spices"],
    nutrition: { calories: 850, protein: 42, carbs: 96, fat: 30 },
  },
  {
    id: "masala-dosa",
    name: "Ghee Roast Masala Dosa",
    description: "48-hour fermented batter, potato masala, coconut chutney & sambar.",
    price: 219,
    image: dosa,
    category: "south-indian",
    veg: true,
    rating: 4.8,
    reviews: 655,
    prepTime: 12,
    chefSpecial: true,
    ingredients: ["Rice batter", "Potato masala", "Ghee", "Coconut chutney", "Sambar"],
    nutrition: { calories: 520, protein: 12, carbs: 78, fat: 18 },
  },
  {
    id: "paneer-butter-masala",
    name: "Paneer Butter Masala",
    description: "Hand-churned paneer, slow-simmered tomato cream, butter naan.",
    price: 389,
    image: paneer,
    category: "north-indian",
    veg: true,
    rating: 4.6,
    reviews: 430,
    prepTime: 20,
    ingredients: ["Paneer", "Tomato", "Cashew cream", "Kasuri methi", "Butter"],
    nutrition: { calories: 720, protein: 26, carbs: 54, fat: 42 },
  },
  {
    id: "lava-cake",
    name: "Molten Chocolate Lava Cake",
    description: "70% Valrhona centre, salted caramel, Madagascan vanilla scoop.",
    price: 259,
    image: dessert,
    category: "desserts",
    veg: true,
    rating: 4.9,
    reviews: 289,
    prepTime: 10,
    popular: true,
    ingredients: ["Dark chocolate", "Butter", "Caramel", "Vanilla ice cream"],
    nutrition: { calories: 560, protein: 8, carbs: 62, fat: 30 },
  },
  {
    id: "single-origin-cappuccino",
    name: "Single Origin Cappuccino",
    description: "Chikmagalur beans, 18g double shot, silky micro-foam.",
    price: 179,
    image: coffee,
    category: "coffee",
    veg: true,
    rating: 4.7,
    reviews: 340,
    prepTime: 6,
    ingredients: ["Espresso", "Whole milk", "Cocoa dust"],
    nutrition: { calories: 140, protein: 7, carbs: 12, fat: 7 },
  },
  {
    id: "family-feast-combo",
    name: "Family Feast Combo",
    description: "Biryani, butter masala, two naan, dessert & two coolers.",
    price: 1149,
    image: biryani,
    category: "combos",
    veg: false,
    rating: 4.8,
    reviews: 176,
    prepTime: 30,
    chefSpecial: true,
    ingredients: ["Biryani", "Paneer butter masala", "Naan", "Lava cake", "Coolers"],
    nutrition: { calories: 2200, protein: 88, carbs: 240, fat: 96 },
  },
  {
    id: "schezwan-noodles",
    name: "Wok-Tossed Schezwan Noodles",
    description: "Hakka noodles, garlic chilli oil, crunchy garden vegetables.",
    price: 289,
    image: paneer,
    category: "chinese",
    veg: true,
    rating: 4.5,
    reviews: 204,
    prepTime: 15,
    ingredients: ["Hakka noodles", "Schezwan sauce", "Bell pepper", "Spring onion"],
    nutrition: { calories: 610, protein: 16, carbs: 88, fat: 20 },
  },
  {
    id: "masala-lemonade",
    name: "Masala Lemonade",
    description: "Fresh lime, black salt, roasted cumin, sparkling finish.",
    price: 149,
    image: coffee,
    category: "drinks",
    veg: true,
    rating: 4.4,
    reviews: 128,
    prepTime: 5,
    ingredients: ["Lime", "Black salt", "Cumin", "Soda"],
    nutrition: { calories: 90, protein: 0, carbs: 22, fat: 0 },
  },
  {
    id: "truffle-mushroom-pizza",
    name: "Truffle Mushroom Pizza",
    description: "Wild mushroom, truffle cream, aged parmesan, thyme.",
    price: 549,
    image: pizza,
    category: "pizza",
    veg: true,
    rating: 4.7,
    reviews: 233,
    prepTime: 20,
    chefSpecial: true,
    ingredients: ["Mushroom", "Truffle cream", "Parmesan", "Thyme"],
    nutrition: { calories: 820, protein: 30, carbs: 88, fat: 38 },
  },
  {
    id: "filter-coffee",
    name: "Madras Filter Coffee",
    description: "Chicory blend, decoction poured tall in a steel davara.",
    price: 119,
    image: coffee,
    category: "south-indian",
    veg: true,
    rating: 4.9,
    reviews: 512,
    prepTime: 5,
    popular: true,
    ingredients: ["Coffee decoction", "Chicory", "Milk", "Sugar"],
    nutrition: { calories: 120, protein: 4, carbs: 16, fat: 5 },
  },
];

export const customizations = [
  { id: "extra-cheese", label: "Extra Cheese", price: 60 },
  { id: "extra-sauce", label: "Extra Sauce", price: 30 },
  { id: "less-spicy", label: "Less Spicy", price: 0 },
  { id: "more-spicy", label: "Extra Spicy", price: 0 },
];

export const coupons: Record<string, { off: number; label: string }> = {
  SAFFRON20: { off: 0.2, label: "20% off your table order" },
  FIRSTBITE: { off: 0.15, label: "15% off for first-time diners" },
};

export const reviews = [
  {
    name: "Ananya Rao",
    rating: 5,
    text: "Scanned, ordered and paid in under two minutes. The dum biryani arrived piping hot.",
    when: "2 days ago",
  },
  {
    name: "Kabir Menon",
    rating: 5,
    text: "Live tracking meant no chasing waiters. Honestly the smoothest dine-in I've had.",
    when: "1 week ago",
  },
  {
    name: "Fatima Sheikh",
    rating: 4,
    text: "Gorgeous menu photos and the customisation options are spot on.",
    when: "3 weeks ago",
  },
];

export type TableStatus = "occupied" | "available" | "reserved" | "cleaning";

export const tables: { id: string; seats: number; status: TableStatus; guest?: string }[] = [
  { id: "T-01", seats: 2, status: "available" },
  { id: "T-02", seats: 4, status: "occupied", guest: "Rao party" },
  { id: "T-03", seats: 4, status: "reserved", guest: "8:30 PM · Menon" },
  { id: "T-04", seats: 6, status: "cleaning" },
  { id: "T-05", seats: 2, status: "occupied", guest: "Walk-in" },
  { id: "T-06", seats: 8, status: "available" },
  { id: "T-07", seats: 4, status: "occupied", guest: "Sheikh party" },
  { id: "T-08", seats: 2, status: "available" },
  { id: "T-09", seats: 4, status: "reserved", guest: "9:00 PM · Iyer" },
  { id: "T-10", seats: 6, status: "occupied", guest: "Birthday · 6 pax" },
  { id: "T-11", seats: 2, status: "cleaning" },
  { id: "T-14", seats: 4, status: "occupied", guest: "You" },
];

export type KitchenStage = "received" | "preparing" | "ready" | "served";

export const kitchenOrders: {
  id: string;
  table: string;
  placed: string;
  stage: KitchenStage;
  items: { name: string; qty: number; note?: string }[];
}[] = [
  {
    id: "#4821",
    table: "T-02",
    placed: "3 min ago",
    stage: "received",
    items: [
      { name: "Hyderabadi Dum Biryani", qty: 2, note: "Extra spicy" },
      { name: "Masala Lemonade", qty: 2 },
    ],
  },
  {
    id: "#4822",
    table: "T-07",
    placed: "6 min ago",
    stage: "preparing",
    items: [
      { name: "Wood-Fired Margherita", qty: 1, note: "Extra cheese" },
      { name: "Truffle Mushroom Pizza", qty: 1 },
    ],
  },
  {
    id: "#4823",
    table: "T-10",
    placed: "11 min ago",
    stage: "ready",
    items: [
      { name: "Ghee Roast Masala Dosa", qty: 3 },
      { name: "Madras Filter Coffee", qty: 3 },
    ],
  },
  {
    id: "#4824",
    table: "T-05",
    placed: "14 min ago",
    stage: "preparing",
    items: [{ name: "Peri Peri Chicken Burger", qty: 2, note: "No mayo" }],
  },
  {
    id: "#4825",
    table: "T-14",
    placed: "16 min ago",
    stage: "served",
    items: [{ name: "Molten Chocolate Lava Cake", qty: 2 }],
  },
];

export const revenueSeries = [
  { day: "Mon", revenue: 42000, orders: 96 },
  { day: "Tue", revenue: 38500, orders: 88 },
  { day: "Wed", revenue: 51200, orders: 118 },
  { day: "Thu", revenue: 47800, orders: 104 },
  { day: "Fri", revenue: 68400, orders: 152 },
  { day: "Sat", revenue: 82100, orders: 187 },
  { day: "Sun", revenue: 76300, orders: 171 },
];

export const inr = (value: number) =>
  `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
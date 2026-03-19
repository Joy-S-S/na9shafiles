import { db } from '../firebase';
import { collection, doc, setDoc, writeBatch } from 'firebase/firestore';

const LEGACY_CATEGORIES = [
  { id: 'hoodies', name: 'هوديز', image: '/images/hoodie-category.webp' },
  { id: 'long-sleeves', name: 'أكمام طويلة', image: '/images/long-category.webp' },
  { id: 'tote-bags', name: 'توتي باجز', image: '/images/tote-bags.webp' },
  { id: 'backpacks', name: 'حقائب ظهر', image: '/images/backpacks.webp' },
  { id: 'Pouches', name: 'بوكات', image: '/images/Pouches.webp' },
];

const LEGACY_STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'One Size'];

export const LEGACY_CITIES = {
  "القاهرة": 45, "الجيزة": 50, "الإسكندرية": 50, "الدقهلية": 50,
  "العريش": 130, "البحر الأحمر": 130, "البحيرة": 50, "الفيوم": 50,
  "الغربية": 50, "الإسماعيلية": 55, "المنوفية": 50, "المنيا": 60,
  "القليوبية": 50, "الوادي الجديد": 130, "شمال سيناء": 130,
  "جنوب سيناء": 130, "بورسعيد": 55, "قنا": 60, "السويس": 55,
  "اسوان": 65, "اسيوط": 60, "بني سويف": 60, "دمياط": 50,
  "دمنهور": 50, "الشرقية": 50, "سوهاج": 60, "كفر الشيخ": 50,
  "شرم الشيخ": 130, "الغردقة": 130, "الأقصر": 65, "مرسى مطروح": 130
};

const LEGACY_COLOR_MAP = {
  "أسود": "#000000",
  "أبيض": "#ffffff",
  "أحمر": "#a01e1e",
  "أزرق": "#1e50a0",
  "بيبي بلو": "#89CFF0",
  "مينت جرين": "#CBE8D6",
  "بيج": "#D5BCA2",
  "رصاصي": "#CBCBCB",
};

export const LEGACY_SIZE_CHARTS = {
  hoodies: '/size-charts/hoodies-size-chart.webp',
  'long-sleeves': '/size-charts/long-size-chart.webp',
  'tote-bags': '/size-charts/tote-size-chart.webp',
  tshirts: '/size-charts/t-shirt-size-chart.webp',
  backpacks: '/size-charts/backbag-size-chart.webp',
  Pouches: '/size-charts/Pouch-size-chart.webp',
};

export const seedDatabase = async () => {
  const batch = writeBatch(db);

  // 1. Seed Categories
  LEGACY_CATEGORIES.forEach(cat => {
    const catRef = doc(db, 'categories', cat.id);
    batch.set(catRef, {
      name: cat.name,
      image: cat.image,
      id: cat.id,
      order: LEGACY_CATEGORIES.indexOf(cat)
    });
  });

  // 2. Seed Shipping Settings
  const shippingRef = doc(db, 'settings', 'shipping');
  batch.set(shippingRef, {
    cities: LEGACY_CITIES
  });

  // 4. Seed Sizes Config
  const sizingRef = doc(db, 'settings', 'sizing');
  batch.set(sizingRef, {
    standardSizes: LEGACY_STANDARD_SIZES,
    sizeCharts: LEGACY_SIZE_CHARTS
  });

  // 5. Seed Colors
  Object.entries(LEGACY_COLOR_MAP).forEach(([name, hex]) => {
    const colorRef = doc(collection(db, 'colors'));
    batch.set(colorRef, { name, hex });
  });

  await batch.commit();
  console.log('Database seeded successfully!');
};

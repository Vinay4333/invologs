export type MenuCategoryId = 'diaries' | 'milk' | 'curd' | 'lassi' | 'icecream';

export type MenuItem = {
  id: string;
  code: string;
  name: string;
  description: string;
  price: number; // INR
  imageUrl: string;
  categoryId: MenuCategoryId;
  veg: boolean;
};

export const MENU_CATEGORIES: { id: MenuCategoryId; title: string }[] = [
  { id: 'diaries', title: 'Dairies' },
  { id: 'milk', title: 'Milk' },
  { id: 'curd', title: 'Curd & Paneer' },
  { id: 'lassi', title: 'Lassi & Drinks' },
  { id: 'icecream', title: 'Ice Cream' },
];

// Remote images keep the repo lightweight.
// If you prefer offline support, we can switch these to bundled assets later.
export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'heritage-toned-milk-500',
    code: 'MILK-001',
    name: 'Heritage Toned Milk (500ml)',
    description: 'Everyday milk for tea, coffee, and cooking.',
    price: 28,
    veg: true,
    categoryId: 'milk',
    imageUrl:
      'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'amul-gold-1l',
    code: 'MILK-002',
    name: 'Amul Gold Milk (1L)',
    description: 'Rich & creamy full-cream milk.',
    price: 74,
    veg: true,
    categoryId: 'milk',
    imageUrl:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'badam-milk-200',
    code: 'DRNK-001',
    name: 'Badam Milk (200ml)',
    description: 'Chilled almond-flavoured milk.',
    price: 35,
    veg: true,
    categoryId: 'lassi',
    imageUrl:
      'https://images.unsplash.com/photo-1528823872057-9c018a7e2d1a?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'masala-buttermilk-200',
    code: 'DRNK-002',
    name: 'Masala Buttermilk (200ml)',
    description: 'Spiced, chilled and refreshing.',
    price: 20,
    veg: true,
    categoryId: 'lassi',
    imageUrl:
      'https://images.unsplash.com/photo-1560457079-9a6532ccb118?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'farm-curd-500',
    code: 'CURD-001',
    name: 'Fresh Curd (500g)',
    description: 'Thick and creamy dahi.',
    price: 55,
    veg: true,
    categoryId: 'curd',
    imageUrl:
      'https://images.unsplash.com/photo-1621939514649-280e2ee25f71?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'paneer-200',
    code: 'CURD-002',
    name: 'Paneer (200g)',
    description: 'Soft paneer cubes for curries & snacks.',
    price: 95,
    veg: true,
    categoryId: 'curd',
    imageUrl:
      'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'ghee-200',
    code: 'DAIR-001',
    name: 'Cow Ghee (200ml)',
    description: 'Aromatic ghee for daily cooking.',
    price: 185,
    veg: true,
    categoryId: 'diaries',
    imageUrl:
      'https://images.unsplash.com/photo-1627308595229-7830a5c91f9f?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'butter-100',
    code: 'DAIR-002',
    name: 'Salted Butter (100g)',
    description: 'Creamy butter for toast and cooking.',
    price: 62,
    veg: true,
    categoryId: 'diaries',
    imageUrl:
      'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'icecream-vanilla-500',
    code: 'ICE-001',
    name: 'Vanilla Ice Cream (500ml)',
    description: 'Classic, smooth and creamy.',
    price: 159,
    veg: true,
    categoryId: 'icecream',
    imageUrl:
      'https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'icecream-choco-500',
    code: 'ICE-002',
    name: 'Chocolate Ice Cream (500ml)',
    description: 'Rich chocolate flavour, family pack.',
    price: 179,
    veg: true,
    categoryId: 'icecream',
    imageUrl:
      'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=1200&q=80',
  },
];


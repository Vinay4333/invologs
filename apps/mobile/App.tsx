import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MENU_CATEGORIES, MENU_ITEMS, type MenuCategoryId, type MenuItem } from './src/mock/menu';
import { clearOrders, createOrder, initOrdersDb, listOrders, type OrderLineItem, type OrderRow } from './src/db/orders';
import { createProduct, initProductsDb, listProducts, type ProductRow } from './src/db/products';

type OrderType = 'delivery' | 'pickup' | 'dine_in';
type Screen = 'menu' | 'checkout' | 'history' | 'admin';

type CartState = Record<string, number>;

function formatInr(amount: number) {
  return `₹${amount}`;
}

function sumCartTotal(cart: CartState, catalog: Map<string, MenuItem>) {
  let total = 0;
  for (const [id, qty] of Object.entries(cart)) {
    const item = catalog.get(id);
    if (!item) continue;
    total += item.price * qty;
  }
  return total;
}

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [screen, setScreen] = useState<Screen>('menu');
  const [activeCategory, setActiveCategory] = useState<MenuCategoryId>('diaries');

  const catalogById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [cart, setCart] = useState<CartState>({});
  const cartCount = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart]);
  const cartTotal = useMemo(() => sumCartTotal(cart, catalogById), [cart, catalogById]);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('pickup');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [adminId, setAdminId] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminDesc, setAdminDesc] = useState('');
  const [adminPriceText, setAdminPriceText] = useState('');
  const [adminImageUrl, setAdminImageUrl] = useState('');
  const [adminCategory, setAdminCategory] = useState<MenuCategoryId>('diaries');
  const [adminVeg, setAdminVeg] = useState(true);

  const adminPrice = useMemo(() => {
    const n = Number.parseInt(adminPriceText || '0', 10);
    return Number.isFinite(n) ? n : 0;
  }, [adminPriceText]);

  async function refreshOrders() {
    setLoadingOrders(true);
    try {
      const rows = await listOrders(200);
      setOrders(rows);
    } catch (e) {
      Alert.alert('Could not load orders', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoadingOrders(false);
    }
  }

  async function refreshProducts() {
    setLoadingProducts(true);
    try {
      const rows = await listProducts();
      setProducts(rows);
    } catch (e) {
      Alert.alert('Could not load products', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoadingProducts(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await initOrdersDb();
        await initProductsDb();
        if (!cancelled) setDbReady(true);
        setLoadingOrders(true);
        try {
          const rows = await listOrders(200);
          if (!cancelled) setOrders(rows);
        } finally {
          if (!cancelled) setLoadingOrders(false);
        }
        await refreshProducts();
      } catch (e) {
        Alert.alert('DB init failed', e instanceof Error ? e.message : 'Unknown error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function bumpQty(itemId: string, delta: number) {
    setCart((prev) => {
      const next = { ...prev };
      const current = next[itemId] ?? 0;
      const updated = current + delta;
      if (updated <= 0) delete next[itemId];
      else next[itemId] = updated;
      return next;
    });
  }

  function cartToLineItems(): OrderLineItem[] {
    const out: OrderLineItem[] = [];
    for (const [menuItemId, qty] of Object.entries(cart)) {
      const item = catalogById.get(menuItemId);
      if (!item) continue;
      if (qty <= 0) continue;
      out.push({ menuItemId, code: item.code, name: item.name, unitPrice: item.price, qty });
    }
    return out;
  }

  async function onAdminAddProduct() {
    try {
      await createProduct({
        id: adminId,
        code: adminCode,
        name: adminName,
        description: adminDesc,
        price: adminPrice,
        imageUrl: adminImageUrl,
        categoryId: adminCategory,
        veg: adminVeg,
      });
      setAdminId('');
      setAdminCode('');
      setAdminName('');
      setAdminDesc('');
      setAdminPriceText('');
      setAdminImageUrl('');
      setAdminCategory('diaries');
      setAdminVeg(true);
      await refreshProducts();
      Alert.alert('Added', 'Product added to menu.');
    } catch (e) {
      Alert.alert('Could not add product', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  async function onPlaceOrder() {
    if (saving) return;
    setSaving(true);
    try {
      const items = cartToLineItems();
      await createOrder({
        customerName,
        phone,
        orderType,
        address,
        items,
        total: cartTotal,
        notes,
      });
      setCart({});
      setCustomerName('');
      setPhone('');
      setOrderType('pickup');
      setAddress('');
      setNotes('');
      await refreshOrders();
      setScreen('history');
    } catch (e) {
      Alert.alert('Could not place order', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  }

  async function onClear() {
    Alert.alert('Clear all orders?', 'This deletes all saved orders on this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          try {
            await clearOrders();
            await refreshOrders();
          } catch (e) {
            Alert.alert('Could not clear', e instanceof Error ? e.message : 'Unknown error');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>InvoLogs</Text>
            <Text style={styles.subtitle}>Menu • Cart • Checkout</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => setScreen('menu')}
              style={({ pressed }) => [styles.topTab, screen === 'menu' && styles.topTabActive, pressed && styles.btnPressed]}
            >
              <Text style={[styles.topTabText, screen === 'menu' && styles.topTabTextActive]}>Menu</Text>
            </Pressable>
            <Pressable
              onPress={() => setScreen('history')}
              style={({ pressed }) =>
                [styles.topTab, screen === 'history' && styles.topTabActive, pressed && styles.btnPressed]
              }
            >
              <Text style={[styles.topTabText, screen === 'history' && styles.topTabTextActive]}>Orders</Text>
            </Pressable>
            <Pressable
              onPress={() => setScreen('admin')}
              style={({ pressed }) => [styles.topTab, screen === 'admin' && styles.topTabActive, pressed && styles.btnPressed]}
            >
              <Text style={[styles.topTabText, screen === 'admin' && styles.topTabTextActive]}>Admin</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {!dbReady ? (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={styles.muted}>Preparing database…</Text>
        </View>
      ) : (
        <>
          {screen === 'menu' && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>What are you craving?</Text>
                <Pressable
                  onPress={() => setScreen('checkout')}
                  disabled={cartCount === 0}
                  style={({ pressed }) => [
                    styles.cartPill,
                    cartCount === 0 && styles.btnDisabled,
                    pressed && cartCount > 0 && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.cartPillText}>
                    Cart: {cartCount} • {formatInr(cartTotal)}
                  </Text>
                </Pressable>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
                {MENU_CATEGORIES.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setActiveCategory(c.id)}
                    style={({ pressed }) => [
                      styles.chip,
                      activeCategory === c.id && styles.chipActive,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Text style={[styles.chipText, activeCategory === c.id && styles.chipTextActive]}>{c.title}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={styles.grid}>
                {(products.length ? products : MENU_ITEMS)
                  .filter((i) => i.categoryId === activeCategory)
                  .map((item) => {
                  const qty = cart[item.id] ?? 0;
                  return (
                    <View key={item.id} style={styles.menuCard}>
                      {item.imageUrl ? (
                        <Image source={{ uri: item.imageUrl }} style={styles.menuImage} />
                      ) : (
                        <View style={styles.menuImagePlaceholder}>
                          <Text style={styles.menuImagePlaceholderText}>No image</Text>
                        </View>
                      )}
                      <View style={styles.menuBody}>
                        <View style={styles.menuTitleRow}>
                          <Text numberOfLines={1} style={styles.menuName}>
                            {item.name}
                          </Text>
                          <View style={[styles.badge, item.veg ? styles.badgeVeg : styles.badgeNonVeg]}>
                            <Text style={styles.badgeText}>{item.veg ? 'VEG' : 'NON-VEG'}</Text>
                          </View>
                        </View>
                        <Text style={styles.menuCode}>{item.code}</Text>
                        <Text numberOfLines={2} style={styles.menuDesc}>
                          {item.description}
                        </Text>
                        <View style={styles.menuFooter}>
                          <Text style={styles.price}>{formatInr(item.price)}</Text>
                          {qty === 0 ? (
                            <Pressable
                              onPress={() => bumpQty(item.id, 1)}
                              style={({ pressed }) => [styles.addBtn, pressed && styles.btnPressed]}
                            >
                              <Text style={styles.addBtnText}>ADD</Text>
                            </Pressable>
                          ) : (
                            <View style={styles.qtyControls}>
                              <Pressable onPress={() => bumpQty(item.id, -1)} style={({ pressed }) => [styles.qtyBtn, pressed && styles.btnPressed]}>
                                <Text style={styles.qtyBtnText}>−</Text>
                              </Pressable>
                              <Text style={styles.qtyText}>{qty}</Text>
                              <Pressable onPress={() => bumpQty(item.id, 1)} style={({ pressed }) => [styles.qtyBtn, pressed && styles.btnPressed]}>
                                <Text style={styles.qtyBtnText}>+</Text>
                              </Pressable>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {screen === 'checkout' && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Checkout</Text>

                <View style={styles.orderTypeRow}>
                  {([
                    { id: 'delivery', label: 'Delivery' },
                    { id: 'pickup', label: 'Pickup' },
                    { id: 'dine_in', label: 'Dine-in' },
                  ] as const).map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => setOrderType(t.id)}
                      style={({ pressed }) => [
                        styles.orderTypeBtn,
                        orderType === t.id && styles.orderTypeBtnActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <Text style={[styles.orderTypeText, orderType === t.id && styles.orderTypeTextActive]}>{t.label}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.label}>Customer name</Text>
                <TextInput
                  value={customerName}
                  onChangeText={setCustomerName}
                  placeholder="e.g. Ramesh"
                  autoCapitalize="words"
                  style={styles.input}
                />

                <Text style={styles.label}>Phone (optional)</Text>
                <TextInput value={phone} onChangeText={setPhone} placeholder="e.g. 9XXXXXXXXX" keyboardType="phone-pad" style={styles.input} />

                {orderType === 'delivery' && (
                  <>
                    <Text style={styles.label}>Delivery address</Text>
                    <TextInput
                      value={address}
                      onChangeText={setAddress}
                      placeholder="House / Street / Landmark"
                      style={styles.input}
                    />
                  </>
                )}

                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput value={notes} onChangeText={setNotes} placeholder="Any special instructions" style={styles.input} />

                <View style={styles.cardDivider} />

                <Text style={styles.sectionTitle}>Your cart</Text>
                {cartCount === 0 ? (
                  <View style={styles.empty}>
                    <Text style={styles.emptyTitle}>Cart is empty</Text>
                    <Text style={styles.muted}>Go back to Menu and add items.</Text>
                  </View>
                ) : (
                  <View style={styles.cartList}>
                    {cartToLineItems().map((li) => (
                      <View key={li.menuItemId} style={styles.cartRow}>
                        <View style={styles.cartRowLeft}>
                          <Text style={styles.cartRowName} numberOfLines={1}>
                            {li.name}
                          </Text>
                          {!!li.code && <Text style={styles.cartRowCode}>{li.code}</Text>}
                          <Text style={styles.cartRowMeta}>
                            {li.qty} × {formatInr(li.unitPrice)}
                          </Text>
                        </View>
                        <Text style={styles.cartRowTotal}>{formatInr(li.qty * li.unitPrice)}</Text>
                      </View>
                    ))}
                    <View style={styles.cartTotalRow}>
                      <Text style={styles.cartTotalLabel}>Total</Text>
                      <Text style={styles.cartTotalValue}>{formatInr(cartTotal)}</Text>
                    </View>
                  </View>
                )}

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => setScreen('menu')}
                    style={({ pressed }) => [styles.ghostBtn, pressed && styles.btnPressed]}
                  >
                    <Text style={styles.ghostBtnText}>Back to menu</Text>
                  </Pressable>

                  <Pressable
                    onPress={onPlaceOrder}
                    disabled={saving || cartCount === 0}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      (pressed || saving) && styles.btnPressed,
                      (saving || cartCount === 0) && styles.btnDisabled,
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>{saving ? 'Placing…' : 'Place order'}</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          )}

          {screen === 'history' && (
            <FlatList
              data={orders}
              keyExtractor={(o) => String(o.id)}
              contentContainerStyle={styles.content}
              ListHeaderComponent={
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Saved orders</Text>
                  <View style={styles.headerRight}>
                    <Pressable onPress={refreshOrders} style={({ pressed }) => [styles.ghostBtn, pressed && styles.btnPressed]}>
                      <Text style={styles.ghostBtnText}>Refresh</Text>
                    </Pressable>
                    <Pressable onPress={onClear} style={({ pressed }) => [styles.dangerBtn, pressed && styles.btnPressed]}>
                      <Text style={styles.dangerBtnText}>Clear all</Text>
                    </Pressable>
                  </View>
                </View>
              }
              ListEmptyComponent={
                loadingOrders ? (
                  <View style={styles.center}>
                    <ActivityIndicator />
                    <Text style={styles.muted}>Loading…</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <Text style={styles.emptyTitle}>No orders yet</Text>
                    <Text style={styles.muted}>Go to Menu, add items, and checkout.</Text>
                  </View>
                )
              }
              renderItem={({ item }) => {
                let items: OrderLineItem[] = [];
                try {
                  items = JSON.parse(item.itemsJson) as OrderLineItem[];
                } catch {
                  items = [];
                }
                const summary = items
                  .slice(0, 2)
                  .map((li) => `${li.qty}× ${li.name}`)
                  .join(' • ');
                const more = items.length > 2 ? ` • +${items.length - 2} more` : '';

                return (
                  <View style={styles.orderRow}>
                    <View style={styles.orderMain}>
                      <View style={styles.orderTitleRow}>
                        <Text style={styles.orderCustomer}>{item.customerName}</Text>
                        <View style={styles.orderTypePill}>
                          <Text style={styles.orderTypePillText}>{item.orderType.replace('_', '-').toUpperCase()}</Text>
                        </View>
                      </View>
                      <Text style={styles.orderItem}>
                        {summary}
                        {more}
                      </Text>
                      <Text style={styles.orderItem}>{formatInr(item.total)}</Text>
                      {!!item.notes && <Text style={styles.orderNotes}>{item.notes}</Text>}
                    </View>
                    <Text style={styles.orderMeta}>{new Date(item.createdAt).toLocaleString()}</Text>
                  </View>
                );
              }}
              refreshing={loadingOrders}
              onRefresh={refreshOrders}
            />
          )}

          {screen === 'admin' && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Admin • Add product</Text>

                <Text style={styles.label}>Product id (unique)</Text>
                <TextInput value={adminId} onChangeText={setAdminId} placeholder="e.g. milk-pouch-500" style={styles.input} autoCapitalize="none" />

                <Text style={styles.label}>Code</Text>
                <TextInput value={adminCode} onChangeText={setAdminCode} placeholder="e.g. MILK-003" style={styles.input} autoCapitalize="characters" />

                <Text style={styles.label}>Name</Text>
                <TextInput value={adminName} onChangeText={setAdminName} placeholder="e.g. Milk Pouch (500ml)" style={styles.input} />

                <Text style={styles.label}>Description</Text>
                <TextInput value={adminDesc} onChangeText={setAdminDesc} placeholder="Short description" style={styles.input} />

                <Text style={styles.label}>Price (INR)</Text>
                <TextInput value={adminPriceText} onChangeText={setAdminPriceText} placeholder="e.g. 28" style={styles.input} keyboardType="number-pad" />

                <Text style={styles.label}>Image URL</Text>
                <TextInput
                  value={adminImageUrl}
                  onChangeText={setAdminImageUrl}
                  placeholder="(optional) https://..."
                  style={styles.input}
                  autoCapitalize="none"
                />

                <Text style={styles.label}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
                  {MENU_CATEGORIES.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => setAdminCategory(c.id)}
                      style={({ pressed }) => [
                        styles.chip,
                        adminCategory === c.id && styles.chipActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <Text style={[styles.chipText, adminCategory === c.id && styles.chipTextActive]}>{c.title}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={styles.label}>Type</Text>
                <View style={styles.orderTypeRow}>
                  <Pressable
                    onPress={() => setAdminVeg(true)}
                    style={({ pressed }) => [styles.orderTypeBtn, adminVeg && styles.orderTypeBtnActive, pressed && styles.btnPressed]}
                  >
                    <Text style={[styles.orderTypeText, adminVeg && styles.orderTypeTextActive]}>VEG</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setAdminVeg(false)}
                    style={({ pressed }) => [styles.orderTypeBtn, !adminVeg && styles.orderTypeBtnActive, pressed && styles.btnPressed]}
                  >
                    <Text style={[styles.orderTypeText, !adminVeg && styles.orderTypeTextActive]}>NON-VEG</Text>
                  </Pressable>
                </View>

                <View style={styles.actions}>
                  <Pressable onPress={refreshProducts} style={({ pressed }) => [styles.ghostBtn, pressed && styles.btnPressed]}>
                    <Text style={styles.ghostBtnText}>{loadingProducts ? 'Loading…' : 'Reload products'}</Text>
                  </Pressable>
                  <Pressable onPress={onAdminAddProduct} style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}>
                    <Text style={styles.primaryBtnText}>Add</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Current products ({products.length})</Text>
                {loadingProducts ? (
                  <View style={styles.center}>
                    <ActivityIndicator />
                    <Text style={styles.muted}>Loading…</Text>
                  </View>
                ) : products.length === 0 ? (
                  <Text style={styles.muted}>No products found.</Text>
                ) : (
                  products.slice(0, 25).map((p) => (
                    <View key={p.id} style={styles.adminRow}>
                      <View style={styles.adminRowLeft}>
                        <Text style={styles.adminRowName} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text style={styles.adminRowMeta}>
                          {p.code} • {p.categoryId} • {formatInr(p.price)}
                        </Text>
                      </View>
                      <View style={[styles.badge, p.veg ? styles.badgeVeg : styles.badgeNonVeg]}>
                        <Text style={styles.badgeText}>{p.veg ? 'VEG' : 'NON-VEG'}</Text>
                      </View>
                    </View>
                  ))
                )}
                {products.length > 25 && <Text style={styles.muted}>Showing first 25…</Text>}
              </View>
            </ScrollView>
          )}
        </>
      )}

      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1020',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.72)',
    marginTop: 2,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  topTab: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
  },
  topTabActive: {
    backgroundColor: 'rgba(91,140,255,0.18)',
    borderColor: 'rgba(91,140,255,0.55)',
  },
  topTabText: {
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '800',
    fontSize: 12,
  },
  topTabTextActive: {
    color: '#FFFFFF',
  },
  cartPill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(91,140,255,0.18)',
    borderColor: 'rgba(91,140,255,0.55)',
    borderWidth: 1,
  },
  cartPillText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  categoryRow: {
    gap: 10,
    paddingVertical: 6,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
  },
  chipActive: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  chipText: {
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '800',
    fontSize: 12,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  grid: {
    gap: 12,
  },
  menuCard: {
    backgroundColor: '#121A33',
    borderColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  menuImage: {
    height: 150,
    width: '100%',
    backgroundColor: '#0B1020',
  },
  menuImagePlaceholder: {
    height: 150,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomColor: 'rgba(255,255,255,0.08)',
    borderBottomWidth: 1,
  },
  menuImagePlaceholderText: {
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 0.2,
  },
  menuBody: {
    padding: 12,
    gap: 8,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  menuName: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
    flex: 1,
  },
  menuDesc: {
    color: 'rgba(255,255,255,0.70)',
    fontSize: 12,
    lineHeight: 16,
  },
  menuCode: {
    color: 'rgba(255,255,255,0.60)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: -6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeVeg: {
    borderColor: 'rgba(90, 220, 140, 0.6)',
    backgroundColor: 'rgba(90, 220, 140, 0.12)',
  },
  badgeNonVeg: {
    borderColor: 'rgba(255, 140, 140, 0.6)',
    backgroundColor: 'rgba(255, 140, 140, 0.12)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  menuFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  price: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
  addBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(91,140,255,0.22)',
    borderColor: 'rgba(91,140,255,0.6)',
    borderWidth: 1,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 0.3,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  qtyBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
    marginTop: -1,
  },
  qtyText: {
    color: '#FFFFFF',
    fontWeight: '900',
    minWidth: 18,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#121A33',
    borderColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  label: {
    color: 'rgba(255,255,255,0.72)',
    marginBottom: 6,
    marginTop: 10,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  input: {
    backgroundColor: '#0B1020',
    borderColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  orderTypeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    marginBottom: 8,
  },
  orderTypeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    alignItems: 'center',
  },
  orderTypeBtnActive: {
    backgroundColor: 'rgba(91,140,255,0.18)',
    borderColor: 'rgba(91,140,255,0.55)',
  },
  orderTypeText: {
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '900',
    fontSize: 12,
  },
  orderTypeTextActive: {
    color: '#FFFFFF',
  },
  cardDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.10)',
    marginVertical: 14,
  },
  cartList: {
    marginTop: 10,
    gap: 10,
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#0B1020',
  },
  cartRowLeft: {
    flex: 1,
    gap: 2,
  },
  cartRowName: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  cartRowMeta: {
    color: 'rgba(255,255,255,0.70)',
    fontSize: 12,
    fontWeight: '700',
  },
  cartRowCode: {
    color: 'rgba(255,255,255,0.60)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  cartRowTotal: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  cartTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  cartTotalLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '900',
  },
  cartTotalValue: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#5B8CFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#07102B',
    fontWeight: '800',
  },
  ghostBtn: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
  },
  ghostBtnText: {
    color: 'rgba(255,255,255,0.80)',
    fontWeight: '700',
  },
  dangerBtn: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderColor: 'rgba(255,120,120,0.30)',
    borderWidth: 1,
    backgroundColor: 'rgba(255,120,120,0.10)',
  },
  dangerBtnText: {
    color: 'rgba(255,255,255,0.86)',
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  muted: {
    color: 'rgba(255,255,255,0.72)',
  },
  empty: {
    backgroundColor: '#121A33',
    borderColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  orderRow: {
    backgroundColor: '#121A33',
    borderColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  orderMain: {
    gap: 4,
  },
  orderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderCustomer: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  orderTypePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  orderTypePillText: {
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '900',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  orderItem: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    fontWeight: '600',
  },
  orderNotes: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
  },
  orderMeta: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopColor: 'rgba(255,255,255,0.08)',
    borderTopWidth: 1,
  },
  adminRowLeft: {
    flex: 1,
    gap: 2,
  },
  adminRowName: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  adminRowMeta: {
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '700',
    fontSize: 12,
  },
});

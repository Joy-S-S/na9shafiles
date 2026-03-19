import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { collection, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, query, orderBy, serverTimestamp, setDoc, onSnapshot } from 'firebase/firestore';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { db, auth, storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { formatPrice } from '../utils/format';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import AppNotification, { notify } from '../components/AppNotification';
import OptimizedImage from '../components/OptimizedImage';
import { getVariantId } from '../services/inventory';
import { confirmOrderAndDeductStock, cancelOrderAndRestock } from '../services/orderTransactions';
import s from '../styles/Admin.module.css';

const AdminSelect = ({ value, onChange, options, style, placeholder, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentOption = options.find(o => String(o.value) === String(value));

  return (
    <div className={`${s.customDropdown} ${className || ''}`} style={{ ...style, zIndex: isOpen ? 9999 : style?.zIndex }} ref={containerRef}>
      <div 
        className={s.dropdownHeader} 
        onClick={() => setIsOpen(!isOpen)}
        role="button"
        tabIndex={0}
      >
        <span>{currentOption ? currentOption.label : (placeholder || 'اختر...')}</span>
        <i className={`fas fa-chevron-down ${isOpen ? s.rotate : ''}`} />
      </div>
      {isOpen && (
        <div className={s.dropdownMenu}>
          {options.map((opt) => (
            <div 
              key={opt.value} 
              className={`${s.menuItem} ${String(value) === String(opt.value) ? s.menuItemActive : ''}`}
              onClick={() => {
                onChange({ target: { value: opt.value } });
                setIsOpen(false);
              }}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ORDER_STATUSES = {
  pending_confirmation: { label: 'قيد التأكيد', icon: 'fa-clock', color: '#f39c12', step: 1 },
  pending_payment_review: { label: 'مراجعة الدفع', icon: 'fa-search-dollar', color: '#f39c12', step: 1 },
  confirmed: { label: 'تم التأكيد', icon: 'fa-check-circle', color: '#3498db', step: 2 },
  fulfilled: { label: 'تم التنفيذ', icon: 'fa-box-open', color: '#27ae60', step: 3 },
  cancelled: { label: 'ملغي', icon: 'fa-times-circle', color: '#e74c3c', step: 0 }
};

const CHART_COLORS = ['#8A9B6E', '#3498db', '#9b59b6', '#f1c40f', '#e67e22', '#e74c3c'];

const ImageUpload = ({ label, onUpload, currentPath }) => {
  const [uploading, setUploading] = useState(false);

  const compressImage = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            resolve(new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", { type: 'image/webp', lastModified: Date.now() }));
          }, 'image/webp', 0.8);
        };
      };
    });
  };

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const optimizedFile = await compressImage(file);
      const fileRef = ref(storage, `products/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, optimizedFile);
      const url = await getDownloadURL(fileRef);
      onUpload(url);
    } catch (err) {
      console.error("Upload error:", err);
      notify("فشل الرفع");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="form-group" style={{ marginBottom: 16 }}>
      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 800, color: '#444', marginBottom: 8, display: 'block' }}>{label}</label>
      <div
        className={`${s.uploadBox} ${uploading ? s.uploading : ''}`}
        style={{ 
          height: 160, 
          padding: 8, 
          border: '1px dashed #ced4da', 
          borderRadius: 16,
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.3s ease',
          boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
        }}
        onDragOver={e => e.preventDefault()}
        onDrop={e => {
          e.preventDefault();
          handleFile(e.dataTransfer.files[0]);
        }}
        onClick={() => document.getElementById(`file_${label}`).click()}
      >
        {uploading ? (
          <div style={{ textAlign: 'center', color: 'var(--primary)', fontWeight: 600 }}>
            <i className="fas fa-spinner fa-spin" style={{ fontSize: '1.5rem', marginBottom: 8 }} /><br/>جاري الرفع...
          </div>
        ) : currentPath ? (
          <>
            <OptimizedImage 
              src={currentPath} 
              alt="" 
              style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, objectFit: 'cover' }} 
            />
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.3)', opacity: 0, transition: 'opacity 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className={s.overlayHover}>
               <div style={{ background: '#fff', padding: '8px 16px', borderRadius: 50, fontSize: '0.85rem', fontWeight: 700, color: '#333' }}>
                 تغيير الصورة
               </div>
            </div>
            <div style={{ position: 'absolute', top: 8, left: 8, background: 'var(--primary)', color: '#fff', width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem' }}>
              <i className="fas fa-check" />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center', color: '#6c757d' }}>
            <i className="fas fa-cloud-upload-alt" style={{ fontSize: '2rem', marginBottom: 10, opacity: 0.5 }} /><br/>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>اضغط لرفع {label}</span>
          </div>
        )}
      </div>
      <input
        id={`file_${label}`} type="file" hidden
        onChange={e => handleFile(e.target.files[0])}
      />
    </div>
  );
};

export default function Admin() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]); // Re-added for dynamic categories
  const [orders, setOrders] = useState([]);
  const [globalColors, setGlobalColors] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [adminUids, setAdminUids] = useState([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [tab, setTab] = useState('dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [settings, setSettings] = useState({
    visibleCategoryIds: [],
    featuredProductIds: [],
    maintenanceMode: false,
    autoNewBadge: true,
    categoryLimit: 6,
    featuredLimit: 8,
    promoVideoUrl: '',
    whatsapp: '', // Added for branding
    heroTitle: '', // Added for branding
    heroSubtitle: '', // Added for branding
    instagram: '', // Added for branding
    facebook: '', // Added for branding
    tiktok: '' // Added for branding
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [shippingConfig, setShippingConfig] = useState({ cities: {} });
  const [sizingConfig, setSizingConfig] = useState({ charts: {} }); // Added for size charts management
  const [selectedInventoryCategory, setSelectedInventoryCategory] = useState('hoodies');
  const [selectedInventorySize, setSelectedInventorySize] = useState('XS');
  const [selectedInventoryColor, setSelectedInventoryColor] = useState('');
  const [selectedInventoryStock, setSelectedInventoryStock] = useState(0);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [selectedMapColor, setSelectedMapColor] = useState('');
  const [productFilterCategory, setProductFilterCategory] = useState('all');
  const [sortField, setSortField] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');

  const getProductStockStatus = useCallback((category) => {
    const productInv = inventory.filter(inv => inv.category === category);
    if (productInv.length === 0) return { label: 'غير مسجل', color: '#999', count: 0 };

    let totalStock = 0;
    let isUnlimited = false;

    productInv.forEach(inv => {
      const sVal = parseInt(inv.stock);
      if (sVal === -1) isUnlimited = true;
      else totalStock += (sVal || 0);
    });

    if (isUnlimited) return { label: 'متوفر', color: '#8A9B6E', count: '∞' };
    if (totalStock > 0) return { label: `متوفر (${totalStock})`, color: '#8A9B6E', count: totalStock };
    return { label: 'نفذت', color: '#e74c3c', count: 0 };
  }, [inventory]);

  const filteredAndSortedProducts = useMemo(() => {
    return products
      .filter(p => {
        const name = String(p.name || '').toLowerCase();
        const id = String(p.id || '').toLowerCase();
        const cat = String(p.category || '').toLowerCase();
        const search = searchTerm.toLowerCase();
        const matchesSearch = name.includes(search) || id.includes(search) || cat.includes(search);
        const matchesCategory = productFilterCategory === 'all' || p.category === productFilterCategory;
        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];
        if (sortField === 'price') {
          valA = parseFloat(valA) || 0;
          valB = parseFloat(valB) || 0;
        } else {
          valA = String(valA || '').toLowerCase();
          valB = String(valB || '').toLowerCase();
        }
        if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
  }, [products, searchTerm, productFilterCategory, sortField, sortDirection]);

  // Color Form states
  const [showColorForm, setShowColorForm] = useState(false);
  const [editingColor, setEditingColor] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [colorFormData, setColorFormData] = useState({ name: '', hex: '#000000' });

  // Category Management State
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryFormData, setCategoryFormData] = useState({ id: '', name: '', image: '', sizeChart: '', showInNavbar: true, sizes: [], colors: [], description: '', details: [] });
  const [categoryUploading, setCategoryUploading] = useState(false);

  // Form states
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productFormData, setProductFormData] = useState({
    id: '', name: '', price: '', category: 'hoodies', image: '', isNew: false,
    altImages: [], colorImages: {},
    stock: -1, // -1 = unlimited stock
  });

  const [selectedProducts, setSelectedProducts] = useState([]);
  const [selectedOrders, setSelectedOrders] = useState([]);
  const [selectedMessages, setSelectedMessages] = useState([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', u.uid));
          setIsAdmin(adminDoc.exists());
        } catch (error) {
          console.error("Auth check error:", error);
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
      setCheckingAuth(false);
    });
    return () => unsubscribe();
  }, []);
  // Fetch non-realtime data
  const loadStaticData = useCallback(async () => {
    try {
      // Fetch Categories
      const catSnap = await getDocs(collection(db, 'categories'));
      const fetched = catSnap.docs.map(d => ({ docId: d.id, ...d.data() }));

      setCategories(fetched);

      // Set default inventory category if not set
      if (fetched.length > 0) {
        const firstId = fetched[0].id || fetched[0].docId;
        setSelectedInventoryCategory(prev => prev || firstId);
      }

      // Fetch Shipping
      const shipSnap = await getDoc(doc(db, 'settings', 'shippingConfig'));
      if (shipSnap.exists()) {
        setShippingConfig(shipSnap.data());
      } else {
        setShippingConfig({ cities: {} });
      }

      // Fetch Global Settings
      const setSnap = await getDoc(doc(db, 'settings', 'global'));
      if (setSnap.exists()) {
        setSettings(prev => ({ ...prev, ...setSnap.data() }));
      }

      // Fetch Admin UIDs
      const adminSnap = await getDocs(collection(db, 'admins'));
      setAdminUids(adminSnap.docs.map(d => d.id));

      // Fetch Messages
      const msgSnap = await getDocs(query(collection(db, 'messages'), orderBy('createdAt', 'desc')));
      setMessages(msgSnap.docs.map(d => ({ docId: d.id, ...d.data() })));

      // Fetch Inventory
      const invSnap = await getDocs(collection(db, 'inventory'));
      setInventory(invSnap.docs.map(d => ({ docId: d.id, ...d.data() })));

      // Fetch Products
      const prodSnap = await getDocs(collection(db, 'products'));
      setProducts(prodSnap.docs.map(d => ({ docId: d.id, ...d.data() })));

      // Fetch Colors
      const colorSnap = await getDocs(collection(db, 'colors'));
      setGlobalColors(colorSnap.docs.map(d => ({ docId: d.id, ...d.data() })));
    } catch (err) {
      console.error("Error loading static data:", err);
    }
  }, []);

  // Real-time orders listener + static data fetch
  useEffect(() => {
    if (!user || !isAdmin) return;

    loadStaticData();

    // Real-time listener for orders
    const ordersQuery = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubOrders = onSnapshot(ordersQuery, (snap) => {
      setOrders(snap.docs.map(d => ({ docId: d.id, ...d.data() })));
    }, (err) => {
      console.error('Orders snapshot error:', err);
    });

    return () => unsubOrders();
  }, [user, isAdmin, loadStaticData]);


  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setLoginError('');
    } catch {
      setLoginError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setProductFormData({
      id: product.id || '',
      name: product.name || '',
      price: product.price || '',
      category: product.category || 'hoodies',
      image: product.image || '',
      isNew: product.isNew || false,
      altImages: product.altImages || [],
      colorImages: product.colorImages || {},
      stock: product.stock !== undefined ? product.stock : -1,
    });
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const data = {
      ...productFormData,
      price: Number(productFormData.price)
    };

    try {
      if (editingProduct) {
        // Update
        if (editingProduct.docId) {
          await updateDoc(doc(db, 'products', editingProduct.docId), data);
        }
        setProducts(prev => prev.map(p => p.docId === editingProduct.docId ? { ...p, ...data } : p));
      } else {
        // Add
        const docRef = await addDoc(collection(db, 'products'), data);
        setProducts(prev => [...prev, { docId: docRef.id, ...data }]);
      }
      setShowProductForm(false);
      setEditingProduct(null);
      setProductFormData({
        id: '', name: '', price: '', category: 'hoodies', image: '', isNew: false,
        altImages: [], colorImages: {}
      });
    } catch (err) {
      console.error('Error saving product:', err);
      notify('حدث خطأ أثناء حفظ المنتج');
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    try {
      if (product.docId) await deleteDoc(doc(db, 'products', product.docId));
      setProducts(prev => prev.filter(p => p.docId !== product.docId));
      notify("تم حذف المنتج بنجاح");
    } catch (err) { console.error(err); notify("حدث خطأ أثناء الحذف"); }
  };

  const handleDeleteInventoryItem = async (docId) => {
    if (!confirm('هل أنت متأكد من حذف هذا الصنف من المخزن؟')) return;
    try {
      await deleteDoc(doc(db, 'inventory', docId));
      setInventory(prev => prev.filter(item => item.docId !== docId));
      notify("تم حذف الصنف من المخزن بنجاح");
    } catch (err) {
      console.error(err);
      notify("حدث خطأ أثناء الحذف");
    }
  };

  const handleUpdateOrderStatus = async (docId, newStatus) => {
    try {
      const order = orders.find(o => o.docId === docId);
      if (!order) return;

      if (newStatus === 'confirmed') {
        if (!confirm('تأكيد الطلب سيقوم بخصم المخزون. هل أنت متأكد؟')) return;

        await confirmOrderAndDeductStock(db, docId, user.uid, {
          final_subtotal: order.reference_subtotal,
          final_shipping: order.reference_shipping
        });

        notify('تم تأكيد الطلب وخصم المخزون بنجاح');
      } else if (newStatus === 'cancelled') {
        if (!confirm('سيتم إلغاء الطلب. هل أنت متأكد؟')) return;

        const reason = prompt('الرجاء إدخال سبب الإلغاء (اختياري):') || '';
        await cancelOrderAndRestock(db, docId, reason);

        notify('تم إلغاء الطلب بنجاح');
      } else {
        await updateDoc(doc(db, 'orders', docId), { status: newStatus });
        notify('تم تحديث حالة الطلب');
      }
    } catch (err) {
      console.error('Error updating order status:', err);
      notify(err.message || 'حدث خطأ أثناء تحديث الطلب');
    }
  };

  const handleSaveColor = async (e) => {
    e.preventDefault();
    try {
      if (editingColor) {
        await updateDoc(doc(db, 'colors', editingColor.docId), colorFormData);
        setGlobalColors(prev => prev.map(c => c.docId === editingColor.docId ? { ...c, ...colorFormData } : c));
      } else {
        const docRef = await addDoc(collection(db, 'colors'), colorFormData);
        setGlobalColors(prev => [...prev, { docId: docRef.id, ...colorFormData }]);
      }
      setShowColorForm(false);
      setEditingColor(null);
      setColorFormData({ name: '', hex: '#000000' });
      notify("تم حفظ اللون");
    } catch (err) { console.error(err); notify("حدث خطأ أثناء حفظ اللون"); }
  };

  const handleEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryFormData({
      id: cat.id || '',
      name: cat.name || '',
      image: cat.image || '',
      sizeChart: cat.sizeChart || '',
      showInNavbar: cat.showInNavbar !== undefined ? cat.showInNavbar : true,
      sizes: cat.sizes || [],
      colors: cat.colors || [],
      description: cat.description || '',
      details: cat.details || []
    });
    setShowCategoryForm(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      const data = { ...categoryFormData };

      if (editingCategory?.docId) {
        // Update existing Firestore doc
        await updateDoc(doc(db, 'categories', editingCategory.docId), data);
        setCategories(prev => prev.map(c => c.docId === editingCategory.docId ? { ...c, ...data } : c));
      } else {
        // This is either a brand new category OR a Built-in being "Registered"
        // We use the 'id' (slug) as the document ID if available, otherwise let Firestore generate one
        const targetId = data.id || null;
        if (targetId) {
          await setDoc(doc(db, 'categories', targetId), data);
          const newDoc = { docId: targetId, ...data };
          setCategories(prev => {
            const idx = prev.findIndex(c => c.id === targetId);
            if (idx !== -1) {
              const next = [...prev];
              next[idx] = newDoc;
              return next;
            }
            return [...prev, newDoc];
          });
        } else {
          const docRef = await addDoc(collection(db, 'categories'), data);
          setCategories(prev => [...prev, { docId: docRef.id, ...data }]);
        }
      }

      setShowCategoryForm(false);
      setEditingCategory(null);
      setCategoryFormData({ id: '', name: '', image: '', sizeChart: '', showInNavbar: true, sizes: [], colors: [], description: '', details: [] });
      notify("تم حفظ الفئة");

      // Reload categories to ensure list is perfectly synced with sources
      loadStaticData();
    } catch (err) {
      console.error("Save error:", err);
      notify("فشل حفظ الفئة");
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!confirm(`هل أنت متأكد من حذف فئة "${cat.name}"؟`)) return;
    try {
      await deleteDoc(doc(db, 'categories', cat.docId));
      setCategories(prev => prev.filter(c => c.docId !== cat.docId));
      notify("تم حذف الفئة");
    } catch (err) {
      console.error(err);
      notify("فشل الحذف");
    }
  };

  const handleDeleteColor = async (color) => {
    // Check if color is in use
    const inUse = products.some(p => {
      const colorImages = Object.keys(p.colorImages || {});
      return colorImages.includes(color.name);
    }) || inventory.some(inv => inv.color === color.name);

    if (inUse) {
      return notify(`لا يمكن حذف اللون "${color.name}" لأنه مستخدم في بعض المنتجات. يرجى إزالته من المنتجات أولاً.`);
    }

    if (!confirm('حذف هذا اللون؟')) return;
    try {
      await deleteDoc(doc(db, 'colors', color.docId));
      setGlobalColors(prev => prev.filter(c => c.docId !== color.docId));
    } catch (err) { console.error(err); }
  };

  const handleUpdateMessageStatus = async (docId, newStatus) => {
    try {
      await updateDoc(doc(db, 'messages', docId), { status: newStatus });
      setMessages(prev => prev.map(m => m.docId === docId ? { ...m, status: newStatus } : m));
    } catch (err) {
      console.error('Error updating message status:', err);
    }
  };

  const handleDeleteMessage = async (msg) => {
    if (!confirm('هل أنت متأكد من حذف هذه الرسالة؟')) return;
    try {
      await deleteDoc(doc(db, 'messages', msg.docId));
      setMessages(prev => prev.filter(m => m.docId !== msg.docId));
    } catch (err) {
      console.error('Error deleting message:', err);
    }
  };

  const handleSyncColors = async () => {
    if (!confirm('سيتم استخراج كافة الألوان من المنتجات الحالية وإضافتها للسجل. هل تريد الاستمرار؟')) return;
    try {
      const uniqueColors = new Set();
      products.forEach(p => {
        Object.keys(p.colorImages || {}).forEach(c => {
          if (c) uniqueColors.add(c);
        });
      });
      inventory.forEach(inv => {
        if (inv.color) uniqueColors.add(inv.color);
      });

      const newColorsAdded = [];
      for (const colorName of uniqueColors) {
        if (!globalColors.some(gc => gc.name === colorName)) {
          const hex = '#000000'; // Default to black for new discovered colors
          const payload = { name: colorName, hex };
          const docRef = await addDoc(collection(db, 'colors'), payload);
          newColorsAdded.push({ docId: docRef.id, ...payload });
        }
      }

      if (newColorsAdded.length > 0) {
        setGlobalColors(prev => [...prev, ...newColorsAdded]);
        notify(`تمت إضافة ${newColorsAdded.length} لون جديد بنجاح!`);
      } else {
        notify("كافة الألوان موجودة بالفعل في السجل.");
      }
    } catch (err) {
      console.error(err);
      notify("حدث خطأ أثناء مزامنة الألوان");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsLoading(true);
    try {
      // 1. Save Global Settings
      await setDoc(doc(db, 'settings', 'global'), settings);

      // 2. Save Shipping Configuration
      await setDoc(doc(db, 'settings', 'shippingConfig'), shippingConfig);

      notify('تم حفظ الإعدادات بنجاح');
    } catch (err) {
      console.error('Error saving settings:', err);
      notify('حدث خطأ أثناء حفظ الإعدادات');
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    if (!newAdminUid.trim()) return;
    if (adminUids.includes(newAdminUid.trim())) return notify("هذا المعرف مضاف بالفعل");

    try {
      await setDoc(doc(db, 'admins', newAdminUid.trim()), { role: 'admin', createdAt: serverTimestamp() });
      setAdminUids(prev => [...prev, newAdminUid.trim()]);
      setNewAdminUid('');
      notify("تم إضافة المسؤول بنجاح");
    } catch (err) {
      console.error(err);
      notify("حدث خطأ أثناء إضافة المسؤول");
    }
  };

  const handleDeleteAdmin = async (uid) => {
    if (uid === user.uid) return notify("لا يمكنك حذف حسابك الحالي من قائمة المسؤولين");
    if (!confirm("هل أنت متأكد من حذف هذا المسؤول؟")) return;

    try {
      await deleteDoc(doc(db, 'admins', uid));
      setAdminUids(prev => prev.filter(id => id !== uid));
      notify("تم حذف المسؤول");
    } catch (err) {
      console.error(err);
      notify("حدث خطأ أثناء حذف المسؤول");
    }
  };

  const handleUpdateInventoryStock = async (docId, newStock) => {
    try {
      await updateDoc(doc(db, 'inventory', docId), {
        stock: parseInt(newStock),
        updatedAt: serverTimestamp()
      });
      setInventory(prev => prev.map(inv => inv.docId === docId ? { ...inv, stock: parseInt(newStock) } : inv));
      notify("تم تحديث المخزون");
    } catch (err) {
      console.error(err);
      notify("فشل تحديث المخزون");
    }
  };

  const handleAddInventoryItem = async (e) => {
    e.preventDefault();
    const category = selectedInventoryCategory;
    const size = selectedInventorySize;
    const color = selectedInventoryColor || (globalColors[0]?.name || '');
    const stock = selectedInventoryStock;

    if (!category || !size || !color) return notify("الرجاء اختيار الفئة والمقاس واللون");
    const docId = getVariantId(category, size, color);

    try {
      await setDoc(doc(db, 'inventory', docId), {
        category, size, color, stock,
        updatedAt: serverTimestamp()
      });
      setInventory(prev => {
        const existingIdx = prev.findIndex(item => item.docId === docId);
        if (existingIdx !== -1) {
          const next = [...prev];
          next[existingIdx] = { docId, category, size, color, stock };
          return next;
        }
        return [...prev, { docId, category, size, color, stock }];
      });
      notify("تمت إضافة/تحديث الصنف");
      e.target.reset();
    } catch (err) {
      console.error(err);
      notify("حدث خطأ أثناء الإضافة");
    }
  };



  const handleSaveShipping = async () => {
    try {
      await setDoc(doc(db, 'settings', 'shippingConfig'), shippingConfig);
      notify('تم حفظ إعدادات الشحن');
    } catch (err) {
      console.error(err);
      notify('فشل الحفظ');
    }
  };

  const handleUpdateCity = (name, cost) => {
    setShippingConfig(prev => ({
      ...prev,
      cities: {
        ...prev.cities,
        [name]: parseInt(cost) || 0
      }
    }));
  };

  const handleDeleteCity = (name) => {
    setShippingConfig(prev => {
      const next = { ...prev.cities };
      delete next[name];
      return { ...prev, cities: next };
    });
  };

  const syncRemainingConstants = async () => {
    if (!window.confirm('بعد الدمج سيتم استبدال الإعدادات الحالية ببيانات الملف الثابت. هل تود المتابعة؟')) return;
    try {
      const { LEGACY_CITIES, LEGACY_SIZE_CHARTS } = await import('../utils/migration');

      // Update local state
      const newShip = { cities: { ...LEGACY_CITIES } };
      setShippingConfig(newShip);

      // Update each category with its size chart
      const updatedCategories = categories.map(cat => ({
        ...cat,
        sizeChart: LEGACY_SIZE_CHARTS[cat.id] || ''
      }));

      // Save everything
      await setDoc(doc(db, 'settings', 'shippingConfig'), newShip);
      for (const cat of updatedCategories) {
        if (cat.docId) {
          await updateDoc(doc(db, 'categories', cat.docId), { sizeChart: cat.sizeChart });
        }
      }

      setCategories(updatedCategories);
      notify('تم استيراد الإعدادات بنجاح من الملف الثابت');
    } catch (err) {
      console.error(err);
      notify('فشل استيراد البيانات');
    }
  };

  const handleBulkDeleteProducts = async () => {
    if (!selectedProducts.length || !confirm(`حذف ${selectedProducts.length} منتج؟`)) return;
    try {
      for (const docId of selectedProducts) {
        await deleteDoc(doc(db, 'products', docId));
      }
      setProducts(prev => prev.filter(p => !selectedProducts.includes(p.docId)));
      setSelectedProducts([]);
      notify('تم الحذف بنجاح');
    } catch (err) { console.error(err); }
  };

  const handleBulkDeleteOrders = async () => {
    if (!selectedOrders.length || !confirm(`حذف ${selectedOrders.length} طلب؟`)) return;
    try {
      for (const docId of selectedOrders) {
        await deleteDoc(doc(db, 'orders', docId));
      }
      setOrders(prev => prev.filter(o => !selectedOrders.includes(o.docId)));
      setSelectedOrders([]);
      notify('تم الحذف بنجاح');
    } catch (err) { console.error(err); }
  };



  const handleBulkMarkMessagesRead = async () => {
    if (!selectedMessages.length) return;
    try {
      for (const docId of selectedMessages) {
        await updateDoc(doc(db, 'messages', docId), { status: 'read' });
      }
      setMessages(prev => prev.map(m => selectedMessages.includes(m.docId) ? { ...m, status: 'read' } : m));
      setSelectedMessages([]);
      notify('تم التحديث بنجاح');
    } catch (err) { console.error(err); }
  };

  const handleBulkDeleteMessages = async () => {
    if (!selectedMessages.length || !confirm(`حذف ${selectedMessages.length} رسالة؟`)) return;
    try {
      for (const docId of selectedMessages) {
        await deleteDoc(doc(db, 'messages', docId));
      }
      setMessages(prev => prev.filter(m => !selectedMessages.includes(m.docId)));
      setSelectedMessages([]);
      notify('تم الحذف بنجاح');
    } catch (err) { console.error(err); }
  };


  if (checkingAuth) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={s.authWrapper}>
        <div className={s.authCard}>
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <img src="/logo.png" alt="Na9sha" style={{ height: 50, margin: '0 auto 16px' }} />
            <h2 style={{ fontWeight: 800, color: 'var(--primary)' }}>لوحة التحكم</h2>
            <p className="text-muted">سجل الدخول للمتابعة</p>
          </div>
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">البريد الإلكتروني</label>
              <input type="email" className="form-control" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">كلمة المرور</label>
              <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            {loginError && <div className={s.errorBox}>{loginError}</div>}
            <button type="submit" className={`btn btn-primary btn-block ${s.adminBtn}`} style={{ height: 48 }}>دخول</button>
          </form>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={s.authWrapper} style={{ background: 'var(--bg)' }}>
        <div className={s.unauthorizedCard}>
          <i className="fas fa-exclamation-triangle" style={{ fontSize: '3rem', color: 'var(--danger)', marginBottom: 20 }} />
          <h2 style={{ marginBottom: 12 }}>دخول غير مصرح</h2>
          <p className="text-muted" style={{ marginBottom: 24 }}>
            هذا الحساب ليس لديه صلاحيات المسؤول. يرجى التواصل مع المدير لإضافة معرف الخاص بك (UID) إلى قائمة التصاريح.
          </p>
          <div className={s.uidBox}>
            <strong>معرف المستخدم (UID):</strong><br />
            <code style={{ color: 'var(--primary)', fontWeight: 700 }}>{user.uid}</code>
          </div>
          <button className={`btn btn-outline btn-block ${s.adminBtn}`} onClick={() => signOut(auth)}>تسجيل الخروج</button>
        </div>
      </div>
    );
  }

  return (
    <div className={s.adminLayout}>
      <AppNotification />
      {/* Sidebar / Bottom Nav Wrapper */}
      <aside className={s.adminSidebar}>
        <div className={s.sidebarHeader}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>نقشة — التحكم</h2>
        </div>

        <nav className={s.navWrapper}>
          {[
            { id: 'dashboard', label: 'الرئيسية', icon: 'chart-line' },
            { id: 'categories', label: 'الفئات', icon: 'th-large' }, // Added Categories tab
            { id: 'products', label: 'المنتجات', icon: 'box' },
            { id: 'orders', label: 'الطلبات', icon: 'receipt' },
            { id: 'inventory', label: 'المخزن', icon: 'warehouse' },
            { id: 'colors', label: 'الألوان', icon: 'palette' },
            { id: 'shipping', label: 'الشحن', icon: 'truck' }, // Added Shipping tab
            { id: 'sizing', label: 'المقاسات', icon: 'ruler-combined' }, // Added Sizing tab
            { id: 'messages', label: 'الرسائل', icon: 'envelope' },
            { id: 'settings', label: 'الإعدادات', icon: 'cog' }

          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`${s.navBtn} ${tab === t.id ? s.navBtnActive : ''}`}
            >
              <i className={`fas fa-${t.icon}`} />
              <span className={s.navText}>{t.label}</span>

              {t.id === 'orders' && orders.filter(o => o.status === 'pending_confirmation' || o.status === 'pending_payment_review').length > 0 && (
                <span className={s.badgeCircle}>
                  {orders.filter(o => o.status === 'pending_confirmation' || o.status === 'pending_payment_review').length}
                </span>
              )}
              {t.id === 'messages' && messages.filter(m => m.status === 'unread').length > 0 && (
                <span className={s.badgeCircle}>
                  {messages.filter(m => m.status === 'unread').length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <button className={s.logoutBtn} onClick={() => signOut(auth)}>
          <i className="fas fa-sign-out-alt" />
          <span>تسجيل الخروج</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className={s.adminMain}>
        {tab === 'dashboard' && (
          <div className={s.tabContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h1 style={{ fontWeight: 700, fontSize: '1.4rem' }}>نظرة عامة على الأداء</h1>
              <span style={{ fontSize: '0.9rem', color: '#666' }}>تحديث تلقائي للمبيعات والطلبات</span>
            </div>

            {/* KPIs */}
            <div className={s.kpiGrid} style={{ marginBottom: 20 }}>
              <div className={`${s.adminCard} ${s.kpiCard}`}>
                <i className="fas fa-coins" style={{ color: '#8A9B6E' }} />
                <p>إجمالي الإيرادات</p>
                <h2>{formatPrice(orders
                  .filter(o => o.status !== 'cancelled')
                  .reduce((acc, curr) => acc + (curr.final_total !== undefined ? curr.final_total : (curr.reference_total || 0)), 0))}</h2>
              </div>
              <div className={`${s.adminCard} ${s.kpiCard}`}>
                <i className="fas fa-shopping-cart" style={{ color: '#3498db' }} />
                <p>إجمالي الطلبات</p>
                <h2>{orders.length}</h2>
              </div>
              <div className={`${s.adminCard} ${s.kpiCard}`}>
                <i className="fas fa-clock" style={{ color: '#f39c12' }} />
                <p>طلبات معلقة</p>
                <h2>{orders.filter(o => o.status === 'pending_confirmation' || o.status === 'pending_payment_review').length}</h2>
              </div>
              <div className={`${s.adminCard} ${s.kpiCard}`}>
                <i className="fas fa-users" style={{ color: '#9b59b6' }} />
                <p>رسائل غير مقروءة</p>
                <h2>{messages.filter(m => m.status === 'unread').length}</h2>
              </div>
            </div>

            {/* Charts */}
            <div className={s.chartGrid}>
              <div className={s.adminCard} style={{ height: 320 }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 20 }}>حالة الطلبات</h3>
                <ResponsiveContainer width="100%" height="90%">
                  <PieChart margin={{ bottom: 20 }}>
                    <Pie
                      data={Object.keys(ORDER_STATUSES).map(status => ({
                        name: ORDER_STATUSES[status].label,
                        value: orders.filter(o => {
                          // Handle case where order.status might be different case or undefined
                          return o.status === status;
                        }).length
                      })).filter(d => d.value > 0)}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      nameKey="name"
                    >
                      {Object.keys(ORDER_STATUSES).map((status, index) => (
                        <Cell key={`cell-${index}`} fill={ORDER_STATUSES[status].color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className={s.adminCard} style={{ height: 320 }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 20 }}>توزيع الفئات</h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart
                    data={categories.map(c => ({
                      name: c.name || (c.id || c.docId),
                      count: products.filter(p => p.category === (c.id || c.docId)).length
                    }))}
                    margin={{ left: -20, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                    <Bar dataKey="count" fill="#8A9B6E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className={s.tabContainer}>
            <div className={s.colorsHeader} style={{ marginBottom: 32 }}>
              <h1 style={{ fontWeight: 700, fontSize: '1.4rem' }}>إدارة الفئات ({categories.length})</h1>
              <button className={`btn btn-primary ${s.adminBtn}`} onClick={() => {
                setEditingCategory(null);
                setCategoryFormData({ id: '', name: '', image: '', sizeChart: '', showInNavbar: true, sizes: [], colors: [], description: '', details: [] });
                setShowCategoryForm(true);
              }}>
                <i className="fas fa-plus" /> أضف فئة جديدة
              </button>
            </div>

            {showCategoryForm && (
              <div className={s.adminCard} style={{ 
                maxWidth: 900, 
                margin: '0 auto 32px', 
                animation: 'slideDown 0.3s ease-out',
                position: 'relative',
                padding: 0,
                overflow: 'hidden'
              }}>
                {/* Header with Close Button */}
                <div style={{ padding: '20px 24px', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff' }}>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                    {editingCategory ? 'تعديل الفئة' : 'إضافة فئة جديدة'}
                  </h3>
                  <button 
                    onClick={() => setShowCategoryForm(false)} 
                    style={{ background: '#f8f9fa', border: 'none', width: 32, height: 32, borderRadius: '50%', color: '#666', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.background = '#eee'}
                    onMouseOut={e => e.currentTarget.style.background = '#f8f9fa'}
                  >
                    <i className="fas fa-times" />
                  </button>
                </div>

                <div style={{ padding: 24 }}>
                <form onSubmit={handleSaveCategory}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 32, alignItems: 'start' }}>
                    
                    {/* Left Column: Info & Attributes */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 800, fontSize: '0.85rem' }}>الاسم (بالعربية)</label>
                          <input className="form-control" value={categoryFormData.name} onChange={e => setCategoryFormData({ ...categoryFormData, name: e.target.value })} required style={{ height: 44, borderRadius: 10 }} />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontWeight: 800, fontSize: '0.85rem' }}>المعرف (ID)</label>
                          <input className="form-control" value={categoryFormData.id} onChange={e => setCategoryFormData({ ...categoryFormData, id: e.target.value })} required placeholder="hoodies" style={{ height: 44, borderRadius: 10, direction: 'ltr' }} />
                        </div>
                      </div>

                      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 20 }}>
                        <label className="form-label" style={{ fontWeight: 800, marginBottom: 16, display: 'block', color: '#333' }}>
                          <i className="fas fa-palette" style={{ marginLeft: 8, color: 'var(--primary)' }} />
                          الألوان المتاحة للفئة:
                        </label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                          {globalColors.map(color => {
                            const isSelected = (categoryFormData.colors || []).includes(color.name);
                            return (
                              <label key={color.docId} style={{ 
                                position: 'relative', cursor: 'pointer',
                                transition: 'transform 0.2s'
                              }} onMouseOver={e => e.currentTarget.style.transform = 'scale(1.1)'} onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'} title={color.name}>
                                <input type="checkbox" checked={isSelected} onChange={e => {
                                  const curr = categoryFormData.colors || [];
                                  const next = e.target.checked ? [...curr, color.name] : curr.filter(c => c !== color.name);
                                  setCategoryFormData({ ...categoryFormData, colors: next });
                                }} style={{ position: 'absolute', opacity: 0, cursor: 'pointer', height: 0, width: 0 }} />
                                <div style={{ 
                                  width: 36, height: 36, borderRadius: '50%', 
                                  background: color.hex, border: isSelected ? '3px solid var(--primary)' : '1px solid rgba(0,0,0,0.1)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  boxShadow: isSelected ? '0 4px 8px rgba(138,155,110,0.3)' : 'none',
                                  transition: 'all 0.2s'
                                }}>
                                  {isSelected && <i className="fas fa-check" style={{ color: color.hex === '#ffffff' || color.name === 'أبيض' ? '#000' : '#fff', fontSize: '0.8rem' }} />}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                          <label className="form-label" style={{ fontWeight: 800, marginBottom: 0 }}>
                            <i className="fas fa-ruler" style={{ marginLeft: 8, color: 'var(--primary)' }} />
                            المقاسات المتاحة:
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            style={{ width: 140, height: 36, fontSize: '0.8rem', direction: 'ltr', textAlign: 'right', borderRadius: 8 }}
                            placeholder="أضف مقاس..."
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = e.target.value.trim();
                                if (val && !(categoryFormData.sizes || []).includes(val)) {
                                  setCategoryFormData({ ...categoryFormData, sizes: [...(categoryFormData.sizes || []), val] });
                                  e.target.value = '';
                                }
                              }
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {(categoryFormData.sizes || []).map(size => (
                            <span key={size} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)', padding: '6px 14px', borderRadius: 8, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 10, direction: 'ltr', fontWeight: 700, border: '1px solid rgba(138,155,110,0.2)' }}>
                              {size}
                              <i className="fas fa-times" style={{ cursor: 'pointer', fontSize: '0.7rem', opacity: 0.6 }} onClick={() => {
                                setCategoryFormData({ ...categoryFormData, sizes: categoryFormData.sizes.filter(s => s !== size) });
                              }} />
                            </span>
                          ))}
                        </div>
                      </div>

                      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 20 }}>
                        <label className="form-label" style={{ fontWeight: 800, fontSize: '0.85rem' }}>الوصف الخاص بالفئة</label>
                        <textarea className="form-control" rows="2" value={categoryFormData.description} onChange={e => setCategoryFormData({ ...categoryFormData, description: e.target.value })} style={{ borderRadius: 10 }} />
                      </div>
                      
                      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 20 }}>
                        <label className="form-label" style={{ fontWeight: 800, fontSize: '0.85rem' }}>المميزات (Details)</label>
                        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                          <input id="catNewDetail" className="form-control" placeholder="أضف ميزة جديدة..." style={{ height: 36, borderRadius: 8 }} />
                          <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} onClick={() => {
                            const input = document.getElementById('catNewDetail');
                            if (input.value) {
                              setCategoryFormData({ ...categoryFormData, details: [...(categoryFormData.details || []), input.value] });
                              input.value = '';
                            }
                          }}>إضافة</button>
                        </div>
                        <ul style={{ padding: 0, listStyle: 'none', margin: 0 }}>
                          {(categoryFormData.details || []).map((detail, idx) => (
                            <li key={idx} style={{ background: '#fbfbfb', padding: '6px 12px', borderRadius: 8, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #eee', fontSize: '0.8rem' }}>
                              <i className="fas fa-times" style={{ color: '#ff7675', cursor: 'pointer' }} onClick={() => {
                                const newDetails = [...categoryFormData.details];
                                newDetails.splice(idx, 1);
                                setCategoryFormData({ ...categoryFormData, details: newDetails });
                              }} />
                              <span>{detail}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Right Column: Media & Sidebar */}
                    <div style={{ 
                      background: '#fff', 
                      padding: 24, 
                      borderRadius: 20, 
                      border: '1px solid #eee', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: 16,
                      boxShadow: 'inset 0 0 40px rgba(138,155,110,0.05)'
                    }}>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 800, marginBottom: 4, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 10 }}>
                         <i className="fas fa-magic" /> الوسائط والإعدادات
                      </h4>
                      <ImageUpload label="صورة الغلاف" currentPath={categoryFormData.image} onUpload={url => setCategoryFormData({ ...categoryFormData, image: url })} />
                      <ImageUpload label="جدول المقاسات" currentPath={categoryFormData.sizeChart} onUpload={url => setCategoryFormData({ ...categoryFormData, sizeChart: url })} />
                      
                      <div style={{ 
                        marginTop: 4,
                        display: 'flex', alignItems: 'center', gap: 12, 
                        background: '#f8f9fa', padding: '12px 16px', borderRadius: 12, border: '1px solid #eee' 
                      }}>
                        <input type="checkbox" id="showInNavbar" checked={categoryFormData.showInNavbar} onChange={e => setCategoryFormData({ ...categoryFormData, showInNavbar: e.target.checked })} style={{ width: 17, height: 17, cursor: 'pointer' }} />
                        <label htmlFor="showInNavbar" style={{ marginBottom: 0, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem', color: '#333' }}>تثبيت في القائمة الرئيسية</label>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                        <button type="submit" className="btn btn-primary" style={{ height: 46, borderRadius: 12, fontSize: '0.95rem', fontWeight: 700 }}>
                          <i className="fas fa-check-circle" style={{ marginLeft: 8 }} /> {editingCategory ? 'حفظ التغييرات' : 'إنشاء الفئة'}
                        </button>
                        <button type="button" className="btn btn-outline" style={{ height: 46, borderRadius: 12, color: '#ff7675', borderColor: '#ffefef', background: '#fff' }} onClick={() => setShowCategoryForm(false)}>
                          <i className="fas fa-trash-alt" style={{ marginLeft: 8 }} /> إلغاء وإغلاق
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              </div> {/* End of inner padding */}
            </div>
            )}

            <div className={s.colorGrid}>
              {categories.map((cat, idx) => (
                <div key={cat.docId || cat.id || idx} className={s.adminCard} style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <OptimizedImage src={cat.image} categoryId={cat.id || cat.docId} alt={cat.name} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, background: '#eee' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{cat.name || cat.id}</div>
                      <div style={{ fontSize: '0.75rem', color: '#888' }}>{cat.id}</div>
                      <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap', minHeight: 44, alignItems: 'flex-start' }}>
                        {cat.showInNavbar !== false ? (
                          <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(138,155,110,0.1)', color: 'var(--primary)', fontWeight: 600 }}>القائمة: نشط</span>
                        ) : (
                          <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 4, background: '#eee', color: '#888', fontWeight: 600 }}>القائمة: مخفي</span>
                        )}
                        {cat.docId ? (
                          <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(52,152,219,0.1)', color: '#3498db', fontWeight: 600 }}>قاعدة البيانات</span>
                        ) : (
                          <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(231,76,60,0.1)', color: '#e74c3c', fontWeight: 600 }}>غير مسجل</span>
                        )}
                        {cat.sizes && cat.sizes.length > 0 && (
                          <span style={{ fontSize: '0.65rem', width: '100%', marginTop: 4, color: '#666', direction: 'ltr', textAlign: 'right', display: 'block' }}>
                            <i className="fas fa-ruler-combined" style={{ marginLeft: 4 }} />
                            {cat.sizes.length} مقاسات
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, paddingRight: 12 }}>
                      <button className={s.actionCircle} onClick={() => handleEditCategory(cat)} title="تعديل">
                        <i className="fas fa-edit" />
                      </button>
                      <button className={`${s.actionCircle} ${s.actionCircleDanger}`} onClick={() => handleDeleteCategory(cat)} title="حذف">
                        <i className="fas fa-trash" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className={s.tabContainer}>
            <div className={s.adminHeader} style={{ marginBottom: 32 }}>
              <h1 style={{ fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>
                {productFilterCategory === 'all' 
                  ? `المنتجات (${filteredAndSortedProducts.length})` 
                  : `${categories.find(c => (c.id || c.docId) === productFilterCategory)?.name || 'المنتجات'} (${filteredAndSortedProducts.length})`
                }
              </h1>
              <div className="header-actions" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 260, position: 'relative' }}>
                  <i className="fas fa-search" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#999' }} />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="بحث عن منتج..."
                    style={{ paddingRight: 36, width: '100%', height: 42 }}
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>
                <div style={{ minWidth: 160 }}>
                  <AdminSelect
                    value={productFilterCategory}
                    onChange={e => setProductFilterCategory(e.target.value)}
                    options={[
                      { value: 'all', label: 'كل الفئات' },
                      ...categories.map(c => ({ value: c.id || c.docId, label: c.name }))
                    ]}
                    style={{ width: '100%' }}
                  />
                </div>
                <button className={`btn btn-primary ${s.adminBtn}`} onClick={() => {
                  setProductFormData({
                    id: '', name: '', price: '', category: 'hoodies', image: '', isNew: false,
                    altImages: [], colorImages: {}
                  });
                  setEditingProduct(null);
                  setShowProductForm(true);
                }} style={{ whiteSpace: 'nowrap', height: 42, padding: '0 24px' }}>
                  <i className="fas fa-plus" /> أضف منتج
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                </div>
              </div>
            </div>

            {selectedProducts.length > 0 && (
              <div style={{
                background: 'var(--primary)', color: 'white', padding: '12px 20px',
                borderRadius: 12, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                boxShadow: '0 4px 12px rgba(138,155,110,0.3)', animation: 'slideDown 0.3s ease'
              }}>
                <span style={{ fontWeight: 600 }}>تم تحديد {selectedProducts.length} منتجات</span>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.3)' }} onClick={handleBulkDeleteProducts}>
                    <i className="fas fa-trash" /> حذف المحدد
                  </button>
                  <button className="btn btn-sm" style={{ background: 'transparent', color: 'white', border: '1px solid white' }} onClick={() => setSelectedProducts([])}>إلغاء</button>
                </div>
              </div>
            )}

            {showProductForm && (
              <div className={s.adminCard} style={{ marginBottom: 40 }}>
                <div className="product-edit-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 12 }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>{editingProduct ? 'تعديل منتج (Enterprise)' : 'إضافة منتج جديد (Enterprise)'}</h2>
                  <button type="button" className="btn btn-sm btn-outline" style={{ minWidth: 80 }} onClick={() => setShowProductForm(false)}>إلغاء</button>
                </div>

                <form onSubmit={handleSaveProduct}>
                  <div className={s.productEditGrid}>
                    {/* Right Column: Information */}
                    <div className="product-info-column">
                      <div className={s.formSection}>
                        <h3 className={s.sectionTitleCompact}><i className="fas fa-info-circle" /> المعلومات الأساسية</h3>
                        <div className={s.productBaseInfoGrid}>
                          <div className={s.fieldFull}>
                            <label className="form-label">اسم المنتج</label>
                            <input className="form-control" value={productFormData.name} onChange={e => setProductFormData({ ...productFormData, name: e.target.value })} required />
                          </div>
                          <div className={s.fieldSmall}>
                            <label className="form-label">المعرف (ID)</label>
                            <input className="form-control" value={productFormData.id} onChange={e => setProductFormData({ ...productFormData, id: e.target.value })} required disabled={!!editingProduct} />
                          </div>
                          <div className={s.fieldSmall}>
                            <label className="form-label">السعر (ج.م)</label>
                            <input type="number" className="form-control" value={productFormData.price} onChange={e => setProductFormData({ ...productFormData, price: e.target.value })} required />
                          </div>
                          <div className={s.fieldGrow}>
                            <label className="form-label">الفئة</label>
                            <AdminSelect 
                              value={productFormData.category} 
                              onChange={e => setProductFormData({ ...productFormData, category: e.target.value })}
                              options={categories.map(c => ({ value: c.id || c.docId, label: c.name }))}
                              style={{ width: '100%' }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className={s.formSection}>
                        <h3 className={s.sectionTitleCompact}><i className="fas fa-palette" /> ربط الألوان بالصور</h3>
                        <div className={s.compactColorMap} style={{ marginBottom: 16 }}>
                          {Object.entries(productFormData.colorImages || {}).map(([color, img]) => (
                            <div key={color} className={s.colorMapItem}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 12, height: 12, borderRadius: '50%', background: globalColors.find(c => c.name === color)?.hex || '#ccc', border: '1px solid #ddd' }} />
                                <span style={{ fontWeight: 600 }}>{color}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <img src={img} style={{ width: 30, height: 30, objectFit: 'cover', borderRadius: 4 }} alt="" />
                                <button type="button" onClick={() => {
                                  const newMap = { ...productFormData.colorImages };
                                  delete newMap[color];
                                  setProductFormData({ ...productFormData, colorImages: newMap });
                                }} className={`${s.actionCircleSm} ${s.actionCircleDanger}`} title="حذف" style={{ width: 24, height: 24, padding: 0 }}>
                                  <i className="fas fa-times" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className={s.compactContainer} style={{ background: '#fbfbfb', padding: 16, borderRadius: 12, border: '1px solid #eee' }}>
                          <p style={{ fontSize: '0.8rem', marginBottom: 8, fontWeight: 700 }}>إضافة ربط جديد:</p>
                          <AdminSelect
                            value={selectedMapColor}
                            onChange={e => setSelectedMapColor(e.target.value)}
                            options={[
                              { value: '', label: 'اختر اللون...' },
                              ...globalColors.map(c => ({ value: c.name, label: c.name }))
                            ]}
                            style={{ width: '100%', marginBottom: 10 }}
                          />
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {[productFormData.image, ...(productFormData.altImages || [])].filter(Boolean).map((img, idx) => (
                              <div
                                key={idx}
                                onClick={() => {
                                  if (!selectedMapColor) return notify("الرجاء اختيار اللون أولاً");
                                  setProductFormData({
                                    ...productFormData,
                                    colorImages: { ...(productFormData.colorImages || {}), [selectedMapColor]: img }
                                  });
                                  setSelectedMapColor('');
                                }}
                                style={{
                                  cursor: 'pointer', position: 'relative', width: 45, height: 45,
                                  border: '2px solid transparent', borderRadius: 6, overflow: 'hidden'
                                }}
                                className="img-hover-pick"
                              >
                                <img src={img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* Left Column: Media & Color Mapping */}
                    <div className="product-media-column">
                      <div className={s.formSection}>
                        <h3 className={s.sectionTitleCompact}><i className="fas fa-images" /> إدارة الصور والوسائط</h3>
                        <ImageUpload
                          label="الصورة الرئيسية"
                          currentPath={productFormData.image}
                          onUpload={url => setProductFormData({ ...productFormData, image: url })}
                        />
                        <div style={{ marginTop: 20 }}>
                          <label className="form-label">معرض الصور (Gallery)</label>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                            {(productFormData.altImages || []).map((img, idx) => (
                              <div key={idx} style={{ position: 'relative' }}>
                                <img src={img} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid #eee' }} alt="" />
                                <button type="button" className={`${s.actionCircleSm} ${s.actionCircleDanger}`} style={{
                                  position: 'absolute', top: -8, right: -8, zIndex: 2, boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                  width: 24, height: 24, padding: 0
                                }} onClick={() => {
                                  const newAlts = [...productFormData.altImages];
                                  newAlts.splice(idx, 1);
                                  setProductFormData({ ...productFormData, altImages: newAlts });
                                }}>
                                  <i className="fas fa-times" />
                                </button>
                              </div>
                            ))}
                          </div>
                          <ImageUpload
                            label="إضافة صورة للمعرض"
                            onUpload={url => setProductFormData({ ...productFormData, altImages: [...(productFormData.altImages || []), url] })}
                          />
                        </div>
                      </div>

                    </div>
                    <div className={s.formActionsRow}>
                      <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 0 }}>
                        <input type="checkbox" id="isNew" checked={productFormData.isNew} onChange={e => setProductFormData({ ...productFormData, isNew: e.target.checked })} />
                        <label className="form-label" htmlFor="isNew" style={{ marginBottom: 0, fontWeight: 700 }}>جديد (New)</label>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button type="button" className="btn btn-outline btn-sm" style={{ height: 42, padding: '0 28px', borderRadius: 100, fontSize: '0.9rem' }} onClick={() => setShowProductForm(false)}>إلغاء</button>
                        <button type="submit" className="btn btn-primary btn-sm" style={{ height: 42, padding: '0 36px', borderRadius: 100, fontWeight: 700, fontSize: '0.9rem' }}>{editingProduct ? 'حفظ التغييرات' : 'إضافة المنتج'}</button>
                      </div>
                    </div>
                  </div>

                </form>
              </div>
            )}

            <div className={s.tableScroll}>
              <table className={s.compactTable} style={{ tableLayout: 'fixed', minWidth: 900 }}>
                <thead>
                  <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #eee', textAlign: 'right' }}>
                    <th style={{ padding: '16px 20px', width: 60 }}>
                      <input
                        type="checkbox"
                        checked={selectedProducts.length === products.length && products.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedProducts(products.map(p => p.docId));
                          else setSelectedProducts([]);
                        }}
                      />
                    </th>
                    <th style={{ width: '30%', cursor: 'pointer' }} onClick={() => {
                      if (sortField === 'name') setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                      else { setSortField('name'); setSortDirection('asc'); }
                    }}>
                      المنتج {sortField === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className={s.hideOnMobile} style={{ width: '15%' }}>الفئة</th>
                    <th style={{ width: '15%', textAlign: 'center' }}>الحالة</th>
                    <th className={s.hideOnMobile} style={{ width: '15%', cursor: 'pointer' }} onClick={() => {
                      if (sortField === 'price') setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                      else { setSortField('price'); setSortDirection('asc'); }
                    }}>
                      السعر {sortField === 'price' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th style={{ textAlign: 'center', width: '15%' }}>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedProducts.map(p => {
                    const stockStatus = getProductStockStatus(p.category);
                    return (
                      <tr key={p.id} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '12px 20px' }}>
                          <input
                            type="checkbox"
                            checked={selectedProducts.includes(p.docId)}
                            onChange={() => {
                              if (selectedProducts.includes(p.docId)) {
                                setSelectedProducts(prev => prev.filter(id => id !== p.docId));
                              } else {
                                setSelectedProducts(prev => [...prev, p.docId]);
                              }
                            }}
                          />
                        </td>
                        <td style={{ padding: '12px 12px', overflow: 'hidden' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <OptimizedImage src={p.image} categoryId={p.category} alt="" width={40} height={40} style={{ objectFit: 'cover', borderRadius: 6, background: '#eee', flexShrink: 0 }} />
                            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                              <span className="product-name-txt" style={{ fontWeight: 600, fontSize: '0.9rem', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {p.name}
                              </span>
                              <span style={{ fontSize: '0.7rem', color: '#888' }}>{p.id}</span>
                            </div>
                          </div>
                        </td>
                        <td className={s.hideOnMobile} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span style={{ background: 'var(--primary)', color: '#fff', padding: '4px 12px', borderRadius: '50rem', fontSize: '0.7rem', fontWeight: 800 }}>{p.category}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            fontSize: '0.7rem', fontWeight: 800, padding: '4px 10px',
                            borderRadius: '50rem', background: stockStatus.color, color: '#fff',
                            border: '1px solid transparent',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                            whiteSpace: 'nowrap'
                          }}>
                            {stockStatus.label}
                          </span>
                        </td>
                        <td className={s.hideOnMobile} style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>{formatPrice(p.price)}</td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                            <button className={s.actionCircle} onClick={() => handleEditProduct(p)} title="تعديل">
                              <i className="fas fa-edit" />
                            </button>
                            <button className={`${s.actionCircle} ${s.actionCircleDanger}`} onClick={() => handleDeleteProduct(p)} title="حذف">
                              <i className="fas fa-trash" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'shipping' && (
          <div className={s.tabContainer}>
            <div className={s.adminHeader}>
              <h1 style={{ fontWeight: 800, fontSize: '1.4rem' }}>إدارة أسعار الشحن ({Object.keys(shippingConfig.cities || {}).length})</h1>
              <button className="btn btn-primary" onClick={handleSaveShipping}>حفظ التغييرات</button>
            </div>
            <div className={s.adminCard} style={{ padding: 24 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
                {Object.entries(shippingConfig.cities || {}).sort().map(([name, cost]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, background: '#f9f9f9', borderRadius: 12, border: '1px solid #eee' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '0.8rem', color: '#666', display: 'block', marginBottom: 4 }}>المدينة</label>
                      <input
                        className="form-control"
                        value={name}
                        readOnly
                        style={{ background: 'transparent', border: 'none', fontWeight: 700, padding: 0 }}
                      />
                    </div>
                    <div style={{ width: 100 }}>
                      <label style={{ fontSize: '0.8rem', color: '#666', display: 'block', marginBottom: 4 }}>التكلفة (ج.م)</label>
                      <input
                        type="number"
                        className="form-control"
                        value={cost}
                        onChange={e => handleUpdateCity(name, e.target.value)}
                        style={{ padding: '8px 12px' }}
                      />
                    </div>
                    <button
                      className={`${s.actionCircle} ${s.actionCircleDanger}`}
                      style={{ marginTop: 22 }}
                      onClick={() => handleDeleteCity(name)}
                    >
                      <i className="fas fa-trash" />
                    </button>
                  </div>
                ))}

                {/* Add New City */}
                <div style={{ 
                  padding: 16, 
                  background: '#f9f9f9', 
                  borderRadius: 12, 
                  border: '1px solid #eee', 
                  display: 'flex', 
                  alignItems: 'flex-end', 
                  gap: 12,
                  transition: 'all 0.2s'
                }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: '0.8rem', color: '#666', display: 'block', marginBottom: 4 }}>اسم المدينة</label>
                    <input
                      id="newCityName"
                      className="form-control"
                      placeholder="e.g. القاهرة"
                      style={{ padding: '8px 12px' }}
                    />
                  </div>
                  <div style={{ width: 100 }}>
                    <label style={{ fontSize: '0.8rem', color: '#666', display: 'block', marginBottom: 4 }}>التكلفة (ج.م)</label>
                    <input
                      id="newCityCost"
                      type="number"
                      className="form-control"
                      defaultValue={0}
                      style={{ padding: '8px 12px' }}
                    />
                  </div>
                  <button
                    className={s.actionCircle}
                    onClick={() => {
                      const name = document.getElementById('newCityName').value.trim();
                      const cost = document.getElementById('newCityCost').value;
                      if (name) {
                        handleUpdateCity(name, cost);
                        document.getElementById('newCityName').value = '';
                      }
                    }}
                  >
                    <i className="fas fa-plus" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'messages' && (
          <div className={s.tabContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
              <h1 style={{ fontWeight: 700, fontSize: '1.4rem' }}>الرسائل والدعم ({messages.length})</h1>
              <div style={{ display: 'flex', gap: 12 }}>
                <button className={`btn btn-outline ${s.adminBtn}`} onClick={() => loadStaticData()}>
                  <i className="fas fa-sync" /> تحديث
                </button>
              </div>
            </div>

            {selectedMessages.length > 0 && (
              <div style={{
                background: 'var(--primary)', color: 'white', padding: '12px 20px',
                borderRadius: 12, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                boxShadow: '0 4px 12px rgba(138,155,110,0.3)', animation: 'slideDown 0.3s ease'
              }}>
                <span style={{ fontWeight: 600 }}>تم تحديد {selectedMessages.length} رسائل</span>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-sm" style={{ background: 'white', color: 'var(--primary)' }} onClick={handleBulkMarkMessagesRead}>
                    <i className="fas fa-check-double" /> تحديد كمقروء
                  </button>
                  <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.3)' }} onClick={handleBulkDeleteMessages}>
                    <i className="fas fa-trash" /> حذف المحدد
                  </button>
                  <button className="btn btn-sm" style={{ background: 'transparent', color: 'white', border: '1px solid white' }} onClick={() => setSelectedMessages([])}>إلغاء</button>
                </div>
              </div>
            )}

            {messages.length === 0 ? (
              <div className={s.adminCard} style={{ padding: 40, textAlign: 'center', color: '#888' }}>
                <i className="fas fa-envelope-open" style={{ fontSize: '2rem', marginBottom: 16, opacity: 0.3 }} />
                <p>لا يوجد رسائل حالياً</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {messages.map(msg => (
                  <div key={msg.docId} className={s.adminCard} style={{
                    padding: 0,
                    border: '1px solid var(--border)',
                    overflow: 'hidden'
                  }}>
                    <div style={{ padding: 20, background: msg.status === 'unread' ? 'rgba(138,155,110,0.03)' : 'transparent', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                      <input
                        type="checkbox"
                        style={{ marginTop: 6 }}
                        checked={selectedMessages.includes(msg.docId)}
                        onChange={() => {
                          if (selectedMessages.includes(msg.docId)) {
                            setSelectedMessages(prev => prev.filter(id => id !== msg.docId));
                          } else {
                            setSelectedMessages(prev => [...prev, msg.docId]);
                          }
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div className="message-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, alignItems: 'flex-start', gap: 16 }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.name}</h3>
                            <div className="message-info" style={{ display: 'flex', gap: 12, fontSize: '0.85rem', color: '#666', flexWrap: 'wrap' }}>
                              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={msg.email}><i className="fas fa-envelope" style={{ marginLeft: 4 }} />{msg.email || 'بدون إيميل'}</span>
                              <span><i className="fas fa-phone" style={{ marginLeft: 4 }} />{msg.phone}</span>
                              <span><i className="fas fa-clock" style={{ marginLeft: 4 }} />{msg.createdAt?.toDate ? msg.createdAt.toDate().toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : 'الآن'}</span>
                            </div>
                          </div>
                          <div className="message-actions" style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                            {msg.status === 'unread' ? (
                              <button className={s.actionCircle} onClick={() => handleUpdateMessageStatus(msg.docId, 'read')} title="تحديد كمقروء">
                                <i className="fas fa-check" />
                              </button>
                            ) : (
                              <button className={s.actionCircle} onClick={() => handleUpdateMessageStatus(msg.docId, 'unread')} title="إعادة كغير مقروء">
                                <i className="fas fa-envelope-open" />
                              </button>
                            )}
                            <button className={`${s.actionCircle} ${s.actionCircleDanger}`} onClick={() => handleDeleteMessage(msg)} title="حذف">
                              <i className="fas fa-trash" />
                            </button>
                          </div>
                        </div>

                        <div style={{
                          background: '#fcfcfc', border: '1px solid #eee',
                          padding: 16, borderRadius: 8, fontSize: '0.95rem',
                          lineHeight: 1.6, whiteSpace: 'pre-wrap'
                        }}>
                          {msg.message}
                        </div>

                        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                          <a
                            href={`mailto:${msg.email}?subject=رد على استفسارك من متجر نقشة`}
                            className="btn btn-sm btn-outline"
                            style={{ textDecoration: 'none' }}
                          >
                            <i className="fas fa-reply" style={{ marginLeft: 6 }} /> الرد عبر الإيميل
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'orders' && (
          <div className={s.tabContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
              <h1 style={{ fontWeight: 700, fontSize: '1.4rem' }}>الطلبات ({orders.length})</h1>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <AdminSelect
                  value={orderFilter}
                  onChange={e => setOrderFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'الكل' },
                    ...Object.entries(ORDER_STATUSES).map(([val, info]) => ({ value: val, label: info.label }))
                  ]}
                  style={{ width: 160 }}
                />
              </div>
            </div>

            {selectedOrders.length > 0 && (
              <div style={{
                background: 'var(--primary)', color: 'white', padding: '12px 20px',
                borderRadius: 12, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                boxShadow: '0 4px 12px rgba(138,155,110,0.3)', animation: 'slideDown 0.3s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontWeight: 600 }}>تم تحديد {selectedOrders.length} طلبات</span>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.3)' }} onClick={handleBulkDeleteOrders}>
                    <i className="fas fa-trash" /> حذف المحدد
                  </button>
                  <button className="btn btn-sm" style={{ background: 'transparent', color: 'white', border: '1px solid white' }} onClick={() => setSelectedOrders([])}>إلغاء</button>
                </div>
              </div>
            )}
            {orders.length === 0 ? (
              <p className="text-muted">لا توجد طلبات بعد</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {orders
                  .filter(o => orderFilter === 'all' || o.status === orderFilter)
                  .map(order => (
                    <div key={order.docId} className={s.adminCard} style={{ padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <input
                            type="checkbox"
                            checked={selectedOrders.includes(order.docId)}
                            onChange={() => {
                              if (selectedOrders.includes(order.docId)) {
                                setSelectedOrders(prev => prev.filter(id => id !== order.docId));
                              } else {
                                setSelectedOrders(prev => [...prev, order.docId]);
                              }
                            }}
                          />
                          <span style={{ fontWeight: 700, color: 'var(--primary)' }}>#{order.docId?.slice(0, 8)}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <AdminSelect
                            value={order.status || 'pending_confirmation'}
                            onChange={(e) => handleUpdateOrderStatus(order.docId, e.target.value)}
                            options={Object.entries(ORDER_STATUSES).map(([val, info]) => ({ value: val, label: info.label }))}
                            style={{ 
                              width: 140, 
                              color: (ORDER_STATUSES[order.status] || ORDER_STATUSES.pending_confirmation).color, 
                              borderColor: (ORDER_STATUSES[order.status] || ORDER_STATUSES.pending_confirmation).color 
                            }}
                          />
                        </div>
                      </div>
                      <p style={{ fontSize: '0.9rem' }}><strong>العميل:</strong> {order.customer?.name} — {order.customer?.phone}</p>
                      <p style={{ fontSize: '0.9rem' }}><strong>العنوان:</strong> {order.customer?.address}, {order.customer?.city}</p>

                      <div style={{ marginTop: 12, padding: '12px', background: '#f8f9fa', borderRadius: 8, border: '1px solid #eee' }}>
                        <p style={{ fontSize: '0.85rem', marginBottom: 4 }}>
                          <strong>طريقة الدفع:</strong>
                          <span style={{ marginRight: 8, color: order.payment_method === 'wallet' ? 'var(--primary)' : 'inherit', fontWeight: 600 }}>
                            {order.payment_method === 'wallet' ? 'محفظة إلكترونية' : 'دفع نقداً عند الاستلام'}
                          </span>
                        </p>

                        {order.payment_method === 'wallet' && (
                          <div style={{ marginTop: 8 }}>
                            <p style={{ fontSize: '0.85rem', marginBottom: 4 }}>
                              <strong>رقم المرسل:</strong>{' '}
                              <span style={{ fontFamily: 'monospace' }}>{order.wallet_sender}</span>
                            </p>
                            <p style={{ fontSize: '0.8rem', color: '#666', borderTop: '1px solid #ddd', paddingTop: 8, marginTop: 8 }}>
                              <i className="fas fa-info-circle" style={{ marginLeft: 4 }} />
                              صورة تحويل المحفظة يتم تأكيدها يدوياً عبر واتساب.
                            </p>
                          </div>
                        )}
                      </div>

                      <p style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary)', marginTop: 12 }}>المجموع: {formatPrice(order.final_total !== undefined ? order.final_total : (order.reference_total || 0))}</p>
                      <details style={{ marginTop: 8 }}>
                        <summary style={{ cursor: 'pointer', fontSize: '0.85rem', color: 'var(--accent)' }}>عرض المنتجات ({order.items?.length})</summary>
                        <ul style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                          {order.items?.map((item, i) => (
                            <li key={i} style={{ marginBottom: 4, listStyle: 'disc' }}>
                              {item.name} — {item.quantity}× — {item.size} — {item.color}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
        {tab === 'colors' && (
          <div className={s.tabContainer}>
            <div className={s.colorsHeader}>
              <h1>سجل الألوان ({globalColors.length})</h1>
              <div style={{ display: 'flex', gap: 12 }}>
                <button className={`btn btn-outline ${s.adminBtn}`} onClick={handleSyncColors}>
                  <i className="fas fa-sync" /> مزامنة من المنتجات
                </button>
                <button className={`btn btn-primary ${s.adminBtn}`} onClick={() => { setShowColorForm(true); setEditingColor(null); setColorFormData({ name: '', hex: '#000000' }); }}>
                  <i className="fas fa-plus" /> أضف لون جديد
                </button>
              </div>
            </div>

            {showColorForm && (
              <div className={s.adminCard} style={{ marginBottom: 32, maxWidth: 500 }}>
                <h3 style={{ marginBottom: 20 }}>{editingColor ? 'تعديل لون' : 'إضافة لون جديد'}</h3>
                <form onSubmit={handleSaveColor}>
                  <div className="form-group">
                    <label className="form-label">اسم اللون (مثال: أحمر)</label>
                    <input className="form-control" value={colorFormData.name} onChange={e => setColorFormData({ ...colorFormData, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">كود اللون (Hex)</label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <input type="color" style={{ width: 50, height: 44, padding: 0, border: 'none' }} value={colorFormData.hex} onChange={e => setColorFormData({ ...colorFormData, hex: e.target.value })} />
                      <input className="form-control" value={colorFormData.hex} onChange={e => setColorFormData({ ...colorFormData, hex: e.target.value })} required />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                    <button type="submit" className={`btn btn-primary ${s.adminBtn}`}>حفظ اللون</button>
                    <button type="button" className={`btn btn-outline ${s.adminBtn}`} onClick={() => setShowColorForm(false)}>إلغاء</button>
                  </div>
                </form>
              </div>
            )}

            <div className={s.colorGrid}>
              {globalColors.map(c => (
                <div key={c.docId} className={s.colorItemCard}>
                  <div className={s.colorIdentity}>
                    <div className={s.colorSwatch} style={{ background: c.hex }} />
                    <span className={s.colorName}>{c.name}</span>
                  </div>
                  <div className={s.colorActions}>
                    <button className={s.actionCircle} title="تعديل" onClick={() => { setEditingColor(c); setColorFormData({ name: c.name, hex: c.hex }); setShowColorForm(true); }}>
                      <i className="fas fa-edit" />
                    </button>
                    <button className={`${s.actionCircle} ${s.actionCircleDanger}`} title="حذف" onClick={() => handleDeleteColor(c)}>
                      <i className="fas fa-trash" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === 'inventory' && (
          <div className={s.tabContainer}>
            <div className={s.colorsHeader}>
              <h1>مخزن المواد الخام (المشترك)</h1>
              <div style={{ display: 'flex', gap: 12 }}>
                <button className={`btn btn-outline ${s.adminBtn}`} onClick={loadStaticData}><i className="fas fa-sync" /> تحديث</button>
              </div>
            </div>

            <div className={s.adminCard} style={{ padding: 24, marginBottom: 32 }}>
              <h3 style={{ marginBottom: 20 }}><i className="fas fa-database" style={{ marginLeft: 10 }} /> البيانات الثابتة (Migration)</h3>
              <p className="text-muted" style={{ marginBottom: 20, fontSize: '0.9rem' }}>
                يمكنك استيراد الإعدادات الافتراضية للمدن وجداول المقاسات من الملفات الثابتة في الكود البرمجي مرة واحدة إذا كنت قد أفرغت قاعدة البيانات.
              </p>
              <button className="btn btn-outline" onClick={syncRemainingConstants}>
                <i className="fas fa-sync" style={{ marginLeft: 8 }} /> استيراد الإعدادات من الملفات الثابتة
              </button>
            </div>

            <div className={s.adminCard} style={{ padding: 24, marginBottom: 32 }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 20 }}>إضافة/تحديث كمية (خامة خام)</h3>
              <form onSubmit={handleAddInventoryItem} className={s.productForm}>
                <div>
                  <label className="form-label">الفئة</label>
                  <AdminSelect
                    value={selectedInventoryCategory}
                    onChange={(e) => {
                      const catId = e.target.value;
                      setSelectedInventoryCategory(catId);

                      const catObj = categories.find(c => (c.id || c.docId) === catId);
                      if (catObj && catObj.sizes && catObj.sizes.length > 0) {
                        setSelectedInventorySize(catObj.sizes[0]);
                      } else {
                        setSelectedInventorySize('');
                      }

                      if (catObj && catObj.colors && catObj.colors.length > 0) {
                        setSelectedInventoryColor(catObj.colors[0]);
                      } else if (globalColors.length > 0) {
                        setSelectedInventoryColor(globalColors[0].name);
                      }
                    }}
                    options={categories.map(c => ({ value: c.id || c.docId, label: c.name }))}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <label className="form-label">المقاس</label>
                  <AdminSelect
                    value={selectedInventorySize}
                    onChange={(e) => setSelectedInventorySize(e.target.value)}
                    options={(() => {
                      const catObj = categories.find(c => (c.id || c.docId) === selectedInventoryCategory);
                      const sizes = (catObj && catObj.sizes && catObj.sizes.length > 0) 
                        ? catObj.sizes 
                        : ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
                      return sizes.map(s => ({ value: s, label: s }));
                    })()}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <label className="form-label">اللون</label>
                  <AdminSelect
                    value={selectedInventoryColor || (globalColors[0]?.name || '')}
                    onChange={(e) => setSelectedInventoryColor(e.target.value)}
                    options={(() => {
                      const catObj = categories.find(c => (c.id || c.docId) === selectedInventoryCategory);
                      const colors = (catObj && catObj.colors && catObj.colors.length > 0) 
                        ? catObj.colors.map(c => ({ value: c, label: c }))
                        : globalColors.map(c => ({ value: c.name, label: c.name }));
                      return [{ value: '', label: 'اختر اللون...' }, ...colors];
                    })()}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <label className="form-label">الكمية</label>
                  <input
                    type="number"
                    name="stock"
                    className="form-control"
                    required
                    value={selectedInventoryStock}
                    onChange={(e) => setSelectedInventoryStock(parseInt(e.target.value) || 0)}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button type="submit" className={`btn btn-primary btn-block ${s.adminBtn}`}>حفظ الصنف</button>
                </div>
              </form>
            </div>

            <div className={s.tableScroll}>
              <table className={s.compactTable}>
                <thead>
                  <tr>
                    <th>الصنف (خامة خام)</th>
                    <th>الفئة</th>
                    <th>الكمية الحالية</th>
                    <th>تحديث سريع</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.sort((a, b) => a.category.localeCompare(b.category)).map((item) => (
                    <tr key={item.docId}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 12, height: 12, borderRadius: '50%', background: globalColors.find(c => c.name === item.color)?.hex || '#ccc' }} />
                          <span style={{ fontWeight: 600 }}>{item.color} — {item.size}</span>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.8rem', color: '#666' }}>{categories.find(c => (c.id || c.docId) === item.category)?.name || item.category}</span>
                      </td>
                      <td>
                        <span style={{
                          fontWeight: 700,
                          color: item.stock <= 5 ? 'var(--danger)' : 'inherit'
                        }}>{item.stock}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input
                            type="number"
                            defaultValue={item.stock}
                            className="form-control"
                            style={{ width: 80, height: 32, padding: '0 8px', fontSize: '0.85rem' }}
                            onBlur={(e) => {
                              if (parseInt(e.target.value) !== item.stock) {
                                handleUpdateInventoryStock(item.docId, e.target.value);
                              }
                            }}
                          />
                          <button
                            className={`${s.actionCircle} ${s.actionCircleDanger}`}
                            title="حذف"
                            onClick={() => handleDeleteInventoryItem(item.docId)}
                          >
                            <i className="fas fa-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {inventory.length === 0 && (
                    <tr><td colSpan="4" style={{ padding: 60, textAlign: 'center', color: '#999' }}>لا يوجد بيانات في المخزن حالياً. أضف أصنافاً أعلاه.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'sizing' && (
          <div className={s.tabContainer}>
            <div className={s.colorsHeader}>
              <h1>إدارة جداول المقاسات</h1>
            </div>
            <div className={s.adminCard}>
              <p style={{ marginBottom: 20, color: '#666' }}>يتم إدارة جداول المقاسات حالياً لكل فئة على حدة. انتقل إلى تبويب <strong>"الفئات"</strong> لتعديل جدول المقاسات الخاص بكل فئة.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 20 }}>
                {categories.map(cat => (
                  <div key={cat.docId} className={s.adminCard} style={{ padding: 15, marginBottom: 0 }}>
                    <h4 style={{ marginBottom: 10 }}>{cat.name}</h4>
                    {cat.sizeChart ? (
                      <div onClick={() => setPreviewImage(cat.sizeChart)} style={{ cursor: 'pointer' }}>
                        <img src={cat.sizeChart} alt={cat.name} style={{ width: '100%', height: 150, objectFit: 'contain', background: '#f9f9f9', borderRadius: 8 }} />
                      </div>
                    ) : (
                      <div style={{ height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5', borderRadius: 8, color: '#999', fontSize: '0.8rem' }}>
                        لا يوجد جدول مقاسات
                      </div>
                    )}
                    <button
                      className="btn btn-sm btn-outline btn-block"
                      style={{ marginTop: 12 }}
                      onClick={() => {
                        setTab('categories');
                        handleEditCategory(cat);
                      }}
                    >
                      تعديل في الفئة
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className={s.tabContainer} style={{ paddingBottom: 60 }}>
            <h1 style={{ fontWeight: 700, fontSize: '1.4rem', marginBottom: 32 }}>إعدادات المتجر الرئيسية</h1>

            <div className={s.settingsGrid}>

              {/* Visible Categories */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-th-large" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>الفئات المعروضة</h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: 20 }}>اختر الفئات التي ستظهر في الشبكة الرئيسية</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {categories.map(cat => (
                    <label key={cat.docId} className={`${s.selectionLabel} ${(settings.visibleCategoryIds || []).includes(cat.id || cat.docId) ? s.selectionLabelActive : ''}`}>
                      <span style={{ fontWeight: 600 }}>{cat.name}</span>
                      <input
                        type="checkbox"
                        style={{ width: 18, height: 18 }}
                        checked={(settings.visibleCategoryIds || []).includes(cat.id || cat.docId)}
                        onChange={e => {
                          const ids = settings.visibleCategoryIds || [];
                          if (e.target.checked) setSettings({ ...settings, visibleCategoryIds: [...ids, cat.id || cat.docId] });
                          else setSettings({ ...settings, visibleCategoryIds: ids.filter(id => id !== (cat.id || cat.docId)) });
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Featured Products */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-star" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>المنتجات المميزة</h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: 20 }}>اختر المتجات التي ستظهر في شريط "منتجاتنا المميزة"</p>

                <div style={{ maxHeight: 400, overflowY: 'auto', paddingRight: 4, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {products.map(p => (
                    <label key={p.docId} className={`${s.selectionLabel} ${(settings.featuredProductIds || []).includes(p.id) ? s.selectionLabelActive : ''}`}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                        <OptimizedImage src={p.image} categoryId={p.category} alt="" style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover', background: '#eee' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          <div style={{ fontSize: '0.7rem', color: '#888' }}>{p.id}</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        style={{ width: 18, height: 18 }}
                        checked={(settings.featuredProductIds || []).includes(p.id)}
                        onChange={e => {
                          const ids = settings.featuredProductIds || [];
                          if (e.target.checked) setSettings({ ...settings, featuredProductIds: [...ids, p.id] });
                          else setSettings({ ...settings, featuredProductIds: ids.filter(id => id !== p.id) });
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Store Options */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-sliders-h" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>خيارات المتجر</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label className={s.selectionLabel}>
                    <span>تفعيل وضع الصيانة</span>
                    <input
                      type="checkbox"
                      style={{ width: 18, height: 18 }}
                      checked={settings.maintenanceMode || false}
                      onChange={e => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                    />
                  </label>
                  <label className={s.selectionLabel}>
                    <span>إظهار شارة "جديد" تلقائياً</span>
                    <input
                      type="checkbox"
                      style={{ width: 18, height: 18 }}
                      checked={settings.autoNewBadge !== false}
                      onChange={e => setSettings({ ...settings, autoNewBadge: e.target.checked })}
                    />
                  </label>
                </div>
              </div>

              {/* Promo Video */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-video" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>فيديو ترويجي</h3>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.85rem' }}>رابط الفيديو (YouTube/Vimeo)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="https://..."
                    style={{ fontSize: '0.85rem' }}
                    value={settings.promoVideoUrl || ''}
                    onChange={e => setSettings({ ...settings, promoVideoUrl: e.target.value })}
                  />
                </div>
              </div>

              {/* Store Branding */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-bullhorn" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>هوية المتجر (Branding)</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>عنوان الهيرو (الأعلا)</label>
                    <input className="form-control" value={settings.heroTitle || ''} onChange={e => setSettings({ ...settings, heroTitle: e.target.value })} style={{ fontSize: '0.85rem' }} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>الوصف الفرعي للهيرو</label>
                    <input className="form-control" value={settings.heroSubtitle || ''} onChange={e => setSettings({ ...settings, heroSubtitle: e.target.value })} style={{ fontSize: '0.85rem' }} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>رقم الواتساب (للسكان والطلب)</label>
                    <input className="form-control" value={settings.whatsapp || ''} onChange={e => setSettings({ ...settings, whatsapp: e.target.value })} placeholder="مثال: 201012345678" style={{ fontSize: '0.85rem' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.85rem' }}>Instagram</label>
                      <input className="form-control" value={settings.instagram || ''} onChange={e => setSettings({ ...settings, instagram: e.target.value })} style={{ fontSize: '0.85rem' }} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.85rem' }}>Facebook</label>
                      <input className="form-control" value={settings.facebook || ''} onChange={e => setSettings({ ...settings, facebook: e.target.value })} style={{ fontSize: '0.85rem' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Shipping Rates */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-truck-loading" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>أسعار الشحن (المحافظات)</h3>
                </div>
                <div className={s.compactContainer} style={{ maxHeight: 300, overflowY: 'auto', paddingRight: 8, display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 16 }}>
                  {Object.entries(shippingConfig.cities || {}).map(([city, price]) => (
                    <div key={city} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input className="form-control" value={city} readOnly style={{ flex: 1, fontSize: '0.85rem', background: '#f9f9f9' }} />
                      <input type="number" className="form-control" value={price} onChange={e => {
                        const newCities = { ...shippingConfig.cities, [city]: Number(e.target.value) };
                        setShippingConfig({ ...shippingConfig, cities: newCities });
                      }} style={{ width: 80, fontSize: '0.85rem' }} />
                      <button className={`${s.actionCircle} ${s.actionCircleDanger}`} onClick={() => {
                        const newCities = { ...shippingConfig.cities };
                        delete newCities[city];
                        setShippingConfig({ ...shippingConfig, cities: newCities });
                      }}>
                        <i className="fas fa-trash" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className={s.compactContainer} style={{ display: 'flex', gap: 8 }}>
                  <input id="newCity" className="form-control" placeholder="اسم المحافظة..." style={{ fontSize: '0.85rem' }} />
                  <input id="newCityPrice" type="number" className="form-control" placeholder="السعر" style={{ width: 80, fontSize: '0.85rem' }} />
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => {
                    const cityInp = document.getElementById('newCity');
                    const priceInp = document.getElementById('newCityPrice');
                    if (cityInp.value && priceInp.value) {
                      setShippingConfig({ ...shippingConfig, cities: { ...shippingConfig.cities, [cityInp.value]: Number(priceInp.value) } });
                      cityInp.value = '';
                      priceInp.value = '';
                    }
                  }}>إضافة</button>
                </div>
              </div>

              {/* Admins Management */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-user-shield" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>إدارة المسؤولين</h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: 20 }}>إضافة أو حذف معرّفات المسؤولين (UID)</p>

                <form onSubmit={handleAddAdmin} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                  <input
                    className="form-control"
                    placeholder="أدخل الـ UID الجديد..."
                    value={newAdminUid}
                    onChange={e => setNewAdminUid(e.target.value)}
                    style={{ fontSize: '0.85rem' }}
                  />
                  <button type="submit" className="btn btn-primary" style={{ padding: '0 16px', minWidth: 0 }}>إضافة</button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {adminUids.map(uid => (
                    <div key={uid} className={s.uidItem}>
                      <div className={s.uidInfo}>
                        <div className={s.uidCode}>{uid}</div>
                        {uid === user.uid && <span className={s.youBadge}>أنت</span>}
                      </div>
                      <button
                        onClick={() => handleDeleteAdmin(uid)}
                        disabled={uid === user.uid}
                        className={s.deleteBtnTiny}
                        title="إزالة مسؤول"
                      >
                        <i className="fas fa-trash-alt" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Additional Settings (Limits) */}
              <div className={s.adminCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div className={s.iconCircle} style={{ background: 'rgba(138,155,110,0.1)', color: 'var(--primary)' }}>
                    <i className="fas fa-layer-group" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>حدود العرض (Limits)</h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: 20 }}>التحكم في عدد العناصر المعروضة في الصفحة الرئيسية</p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>عدد الفئات (Desktop)</label>
                    <input
                      type="number" className="form-control"
                      value={settings.categoryLimit}
                      onChange={e => setSettings({ ...settings, categoryLimit: parseInt(e.target.value) || 0 })}
                      min="0"
                      style={{ fontSize: '0.85rem' }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>عدد المنتجات المميزة</label>
                    <input
                      type="number" className="form-control"
                      value={settings.featuredLimit}
                      onChange={e => setSettings({ ...settings, featuredLimit: parseInt(e.target.value) || 0 })}
                      min="0"
                      style={{ fontSize: '0.85rem' }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Save All Button Fixed to Bottom on Scroll/Mobile */}
            <div className={s.settingsFloatingFooter}>
              <button
                className={`btn btn-primary ${s.adminBtnLg}`}
                disabled={settingsLoading}
                onClick={handleSaveSettings}
              >
                {settingsLoading ? 'جاري الحفظ...' : 'حفظ كافة إعدادات المتجر'}
              </button>
            </div>

          </div>
        )}
      </main>

      {/* Image Preview Modal */}
      {previewImage && (
        <div className={s.modalOverlay} onClick={() => setPreviewImage(null)}>
          <div className={s.modalContent} onClick={e => e.stopPropagation()}>
            <img src={previewImage} alt="Preview" />
            <button className={s.modalClose} onClick={() => setPreviewImage(null)}>
              <i className="fas fa-times" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

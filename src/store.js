const fs = require('fs');
const path = require('path');
const { PRODUCTS } = require('./voiceParser');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'swardairy.json');

function createSeedState() {
  const products = {
    toned_milk: { ...PRODUCTS.toned_milk, category: 'Milk', stock: 120, lowStockThreshold: 25, active: true },
    full_cream: { ...PRODUCTS.full_cream, category: 'Milk', stock: 85, lowStockThreshold: 20, active: true },
    curd: { ...PRODUCTS.curd, category: 'Fermented', stock: 45, lowStockThreshold: 10, active: true },
    buttermilk: { ...PRODUCTS.buttermilk, category: 'Beverages', stock: 60, lowStockThreshold: 15, active: true },
    paneer: { ...PRODUCTS.paneer, category: 'Fresh Cheese', stock: 18, lowStockThreshold: 8, active: true }
  };

  return {
    activeCustomerId: 'c1',
    business: {
      name: 'SwarDairy Fresh Booth #14',
      vendorName: 'Ramesh Yadav',
      vendorCode: 'SWAR-014',
      voiceNumber: '1800-7927-014',
      phone: '+91 98765 43210',
      city: 'Hyderabad',
      upiId: 'swardairy@upi'
    },
    products,
    settings: {
      language: 'en-IN',
      autoDetectLanguage: true,
      speechRate: 1.0,
      voiceReplyEnabled: true,
      confirmThreshold: 5,
      providerMode: 'auto',
      routeTime: '05:30 AM',
      runtimeKeys: {
        WISPR_API_KEY: '',
        OPENAI_API_KEY: '',
        GEMINI_API_KEY: ''
      }
    },
    customers: [
      {
        id: 'c1',
        name: 'Sharma Ji',
        flat: '102',
        lane: 'Lane 1',
        phone: '+91 98111 22334',
        address: 'Flat 102, Green Park Residency, Lane 1',
        preferences: 'Leave in insulated bag at main gate before 6:30 AM',
        language: 'Hinglish',
        joinedDate: '2026-08-12',
        dailyPlan: { productId: 'toned_milk', quantity: 1 },
        monthlyBill: 1120,
        cashPaid: 500,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c2',
        name: 'Ananya Rao',
        flat: '204',
        lane: 'Lane 2',
        phone: '+91 98490 55667',
        address: 'Flat 204, Sai Enclave, Lane 2',
        preferences: 'Ring bell once; prefers Telugu or English',
        language: 'Telugu / English',
        joinedDate: '2026-09-03',
        dailyPlan: { productId: 'full_cream', quantity: 1 },
        monthlyBill: 1360,
        cashPaid: 1000,
        todayStatus: 'pending',
        tomorrowPaused: true,
        extraOrders: [{ day: 'today', productId: 'curd', quantity: 1, price: 35 }]
      },
      {
        id: 'c3',
        name: 'Meena Aunty',
        flat: '301',
        lane: 'Lane 2',
        phone: '+91 98220 77889',
        address: 'Flat 301, Sai Enclave, Lane 2',
        preferences: 'Hand over to watchman if door is locked',
        language: 'Hindi',
        joinedDate: '2026-07-19',
        dailyPlan: { productId: 'toned_milk', quantity: 0.5 },
        monthlyBill: 640,
        cashPaid: 400,
        todayStatus: 'delivered',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c4',
        name: 'Karthik',
        flat: '105',
        lane: 'Lane 1',
        phone: '+91 99001 33445',
        address: 'Flat 105, Green Park Residency, Lane 1',
        preferences: 'UPI monthly settlement on 1st',
        language: 'Tamil / English',
        joinedDate: '2026-10-01',
        dailyPlan: { productId: 'toned_milk', quantity: 2 },
        monthlyBill: 1680,
        cashPaid: 1200,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c5',
        name: 'Verma Family',
        flat: '402',
        lane: 'Lane 3',
        phone: '+91 97654 11223',
        address: 'Flat 402, Lotus Heights, Lane 3',
        preferences: 'Extra chaas on weekends',
        language: 'Hindi',
        joinedDate: '2026-10-15',
        dailyPlan: { productId: 'full_cream', quantity: 1.5 },
        monthlyBill: 1840,
        cashPaid: 1500,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: [{ day: 'today', productId: 'buttermilk', quantity: 2, price: 20 }]
      }
    ],
    payments: [
      { id: 'p1', customerId: 'c2', customerName: 'Ananya Rao', flat: '204', amount: 1000, method: 'UPI', note: 'Monthly partial UPI', timestamp: '28 Nov, 08:15 AM' },
      { id: 'p2', customerId: 'c4', customerName: 'Karthik', flat: '105', amount: 1200, method: 'UPI', note: 'GPay transfer', timestamp: '27 Nov, 07:40 PM' },
      { id: 'p3', customerId: 'c1', customerName: 'Sharma Ji', flat: '102', amount: 500, method: 'Cash', note: 'Morning cash', timestamp: '26 Nov, 06:30 AM' },
      { id: 'p4', customerId: 'c5', customerName: 'Verma Family', flat: '402', amount: 1500, method: 'Cash', note: 'Advance settled', timestamp: '25 Nov, 07:10 AM' }
    ],
    voiceLogs: [],
    undoStack: []
  };
}

function loadState() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.customers) && parsed.products) {
        // Never persist runtime API keys on disk
        if (parsed.settings && parsed.settings.runtimeKeys) {
          parsed.settings.runtimeKeys = { WISPR_API_KEY: '', OPENAI_API_KEY: '', GEMINI_API_KEY: '' };
        }
        return parsed;
      }
    }
  } catch (_) {
    // Fall back to clean seed if corrupted
  }
  const seed = createSeedState();
  saveState(seed);
  return seed;
}

function saveState(state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const clone = JSON.parse(JSON.stringify(state));
    if (clone.settings && clone.settings.runtimeKeys) {
      clone.settings.runtimeKeys = { WISPR_API_KEY: '', OPENAI_API_KEY: '', GEMINI_API_KEY: '' };
    }
    clone.undoStack = (clone.undoStack || []).slice(-10);
    fs.writeFileSync(DATA_FILE, JSON.stringify(clone, null, 2), 'utf8');
  } catch (_) {
    // Non-fatal in read-only containers
  }
}

module.exports = {
  createSeedState,
  loadState,
  saveState
};

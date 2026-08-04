import React, { useState, useEffect } from 'react';
import { UserRole, Material, Pipe, LabourProcess, Customer, Quotation, FormulaConfig, InvoiceRecord } from './types';
import {
  DEFAULT_MATERIALS,
  DEFAULT_PIPES,
  DEFAULT_LABOUR_PROCESSES,
  DEFAULT_CUSTOMERS,
  DEFAULT_FORMULA_CONFIG,
  DEFAULT_QUOTATIONS,
  DEFAULT_INVOICES,
} from './data/defaults';

// Firebase core integration
import { 
  db, 
  auth, 
  loginWithGoogle, 
  logoutUser, 
  handleFirestoreError, 
  OperationType,
  loginWithEmail,
  registerWithEmail,
  sendVerification,
  reloadUser 
} from './lib/firebase';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';

// Components
import { AsLogo } from './components/AsLogo';
import Dashboard from './components/Dashboard';
import Masters from './components/Masters';
import QuotationForm from './components/QuotationForm';
import QuotationList from './components/QuotationList';
import CostSheetPrint from './components/CostSheetPrint';
import InvoiceModule from './components/InvoiceModule';
import { QuotationReport, InvoiceReport, RevenueReport } from './components/ReportModules';

// Icons
import {
  LayoutDashboard,
  FileText,
  Database,
  Sliders,
  Shield,
  CircleCheck,
  Compass,
  Zap,
  Receipt,
  Coins,
  Flame,
  Users,
  TrendingUp,
  Cloud,
  CloudOff,
  LogOut,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  AlertTriangle,
  Upload,
  Trash2,
  Image as ImageIcon,
  Menu,
  X
} from 'lucide-react';

type NavTab = 
  | 'dashboard' 
  | 'ledger' 
  | 'invoice' 
  | 'masters-customer' 
  | 'masters-material' 
  | 'settings'
  | 'quotation-report'
  | 'invoice-report'
  | 'revenue-report';

export default function App() {
  // Navigation & Role states
  const [role, setRole] = useState<UserRole>('admin');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Database States
  const [materials, setMaterials] = useState<Material[]>([]);
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [labourProcesses, setLabourProcesses] = useState<LabourProcess[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [config, setConfig] = useState<FormulaConfig>(DEFAULT_FORMULA_CONFIG);
  
  // Invoices Global State
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [activeInvoice, setActiveInvoice] = useState<InvoiceRecord | null>(null);
  const [invoiceViewState, setInvoiceViewState] = useState<'list' | 'form' | 'print'>('list');

  const isAdmin = role === 'admin';

  // Active form state or active print state
  const [formMode, setFormMode] = useState<'view' | 'create' | 'edit'>('view');
  const [activeEditQuotation, setActiveEditQuotation] = useState<Quotation | undefined>(undefined);
  const [activePrintQuotation, setActivePrintQuotation] = useState<Quotation | undefined>(undefined);

  // Auth & Cloud Sync States
  const [user, setUser] = useState<any>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Email/Password login states
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Success Notification banner
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Custom Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Toast triggers
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // Shared global path builder so all users see and edit the exact same company database for configs, but user-specific subcollections for documents (materials, pipes, customer data, invoices, etc.)
  const getUserCollectionPath = (collectionName: string) => {
    if (!auth.currentUser) throw new Error("A valid authenticated session is required to perform this cloud synchronisation query.");
    if (collectionName === 'config') {
      return collectionName;
    }
    return `users/${auth.currentUser.uid}/${collectionName}`;
  };

  const uColl = (collectionName: string) => {
    return collection(db, getUserCollectionPath(collectionName));
  };

  const uDoc = (collectionName: string, docId: string) => {
    return doc(db, getUserCollectionPath(collectionName), docId);
  };

  // Main high-fidelity Cloud Firestore synchronization logic
  const loadFirebaseData = async () => {
    setIsSyncing(true);
    try {
      // 0. Materialize parent user account profile document to make parent node reflective in Firestore dashboard
      if (auth.currentUser) {
        try {
          const userDocRef = doc(db, 'users', auth.currentUser.uid);
          await setDoc(userDocRef, {
            userId: auth.currentUser.uid,
            email: auth.currentUser.email || 'anonymous@portal.com',
            lastActive: new Date().toISOString()
          }, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${auth.currentUser.uid}`);
        }
      }

      // 1. Materials
      let fetchedMats: Material[] = [];
      try {
        const matSnap = await getDocs(uColl('materials'));
        matSnap.forEach(d => fetchedMats.push(d.data() as Material));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('materials'));
      }

      if (fetchedMats.length > 0) {
        setMaterials(fetchedMats);
      } else {
        // Seed default materials to firestore
        for (const m of DEFAULT_MATERIALS) {
          try {
            await setDoc(uDoc('materials', m.id), m);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, getUserCollectionPath(`materials/${m.id}`));
          }
        }
        setMaterials(DEFAULT_MATERIALS);
      }

      // 2. Pipes
      let fetchedPipes: Pipe[] = [];
      try {
        const pipeSnap = await getDocs(uColl('pipes'));
        pipeSnap.forEach(d => fetchedPipes.push(d.data() as Pipe));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('pipes'));
      }

      if (fetchedPipes.length > 0) {
        setPipes(fetchedPipes);
      } else {
        // Seed default pipes
        for (const p of DEFAULT_PIPES) {
          try {
            await setDoc(uDoc('pipes', p.id), p);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, getUserCollectionPath(`pipes/${p.id}`));
          }
        }
        setPipes(DEFAULT_PIPES);
      }

      // 3. Labour Processes
      let fetchedLab: LabourProcess[] = [];
      try {
        const labSnap = await getDocs(uColl('labour_processes'));
        labSnap.forEach(d => fetchedLab.push(d.data() as LabourProcess));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('labour_processes'));
      }

      if (fetchedLab.length > 0) {
        setLabourProcesses(fetchedLab);
      } else {
        // Seed default processes
        for (const lp of DEFAULT_LABOUR_PROCESSES) {
          try {
            await setDoc(uDoc('labour_processes', lp.id), lp);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, getUserCollectionPath(`labour_processes/${lp.id}`));
          }
        }
        setLabourProcesses(DEFAULT_LABOUR_PROCESSES);
      }

      // 4. Customers
      let fetchedCusts: Customer[] = [];
      try {
        const custSnap = await getDocs(uColl('customers'));
        custSnap.forEach(d => fetchedCusts.push(d.data() as Customer));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('customers'));
      }

      if (fetchedCusts.length > 0) {
        setCustomers(fetchedCusts);
      } else {
        for (const c of DEFAULT_CUSTOMERS) {
          try {
            await setDoc(uDoc('customers', c.id), c);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, getUserCollectionPath(`customers/${c.id}`));
          }
        }
        setCustomers(DEFAULT_CUSTOMERS);
      }

      // 5. Config
      let configDoc;
      try {
        configDoc = await getDoc(uDoc('config', 'main'));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('config/main'));
      }

      if (configDoc && configDoc.exists()) {
        const loadedConfig = configDoc.data() as FormulaConfig;
        
        let needsUpgrade = false;

        // Auto-upgrade old IDBI bank config or missing details to Cosmos Bank details
        if (
          !loadedConfig.companyBankDetails ||
          loadedConfig.companyBankDetails.includes('IDBI') ||
          loadedConfig.companyBankDetails.includes('0470102000014854')
        ) {
          loadedConfig.companyBankDetails = DEFAULT_FORMULA_CONFIG.companyBankDetails;
          needsUpgrade = true;
        }

        // Auto-upgrade empty or missing corporate signature and stamp
        if (!loadedConfig.companySignature) {
          loadedConfig.companySignature = DEFAULT_FORMULA_CONFIG.companySignature;
          needsUpgrade = true;
        }
        if (!loadedConfig.companyStamp) {
          loadedConfig.companyStamp = DEFAULT_FORMULA_CONFIG.companyStamp;
          needsUpgrade = true;
        }
        
        if (needsUpgrade) {
          try {
            await setDoc(uDoc('config', 'main'), loadedConfig);
            console.log('Automated Firestore upgrade complete: Copied corporate signature and stamp configuration.');
          } catch (e) {
            console.error('Failed to auto-upgrade config with Cosmos Bank/Signature/Stamp on firestore:', e);
          }
        }
        
        setConfig(loadedConfig);
      } else {
        try {
          await setDoc(uDoc('config', 'main'), DEFAULT_FORMULA_CONFIG);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, getUserCollectionPath('config/main'));
        }
        setConfig(DEFAULT_FORMULA_CONFIG);
      }

      // 6. Quotations
      let fetchedQuotes: Quotation[] = [];
      try {
        const quoteSnap = await getDocs(uColl('quotations'));
        quoteSnap.forEach(d => fetchedQuotes.push(d.data() as Quotation));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('quotations'));
      }
      setQuotations(fetchedQuotes);

      // 7. Invoices
      let fetchedInvs: InvoiceRecord[] = [];
      try {
        const invSnap = await getDocs(uColl('invoices'));
        invSnap.forEach(d => fetchedInvs.push(d.data() as InvoiceRecord));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, getUserCollectionPath('invoices'));
      }
      setInvoices(fetchedInvs);

      triggerToast("Connected successfully to Cloud Firestore database!");
    } catch (err: any) {
      console.error("Firestore database sync failed: ", err);
      triggerToast("Firestore sync failed. Please check your network connection.");
    } finally {
      setIsSyncing(false);
    }
  };

  // Listen to Auth State and reload accordingly
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      if (currentUser) {
        if (currentUser.emailVerified) {
          loadFirebaseData();
        } else {
          // If signed in but unverified, make sure state is empty
          setMaterials([]);
          setPipes([]);
          setLabourProcesses([]);
          setCustomers([]);
          setQuotations([]);
          setConfig(DEFAULT_FORMULA_CONFIG);
          setInvoices([]);
        }
      } else {
        // Offline clear state to guarantee zero unauthenticated residual data exposure
        setMaterials([]);
        setPipes([]);
        setLabourProcesses([]);
        setCustomers([]);
        setQuotations([]);
        setConfig(DEFAULT_FORMULA_CONFIG);
        setInvoices([]);
      }
    });

    return () => unsubscribe();
  }, []);

  // Syncing write methods to Firestore
  const handleUpdateMaterials = async (mats: Material[]) => {
    const previous = materials;
    setMaterials(mats);
    if (user) {
      try {
        const deleted = previous.filter(p => !mats.some(n => n.id === p.id));
        for (const item of deleted) {
          await deleteDoc(uDoc('materials', item.id));
        }
        for (const item of mats) {
          await setDoc(uDoc('materials', item.id), item);
        }
        triggerToast('Material database updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'materials');
      }
    }
  };

  const handleUpdatePipes = async (updatedPipes: Pipe[]) => {
    const previous = pipes;
    setPipes(updatedPipes);
    if (user) {
      try {
        const deleted = previous.filter(p => !updatedPipes.some(n => n.id === p.id));
        for (const item of deleted) {
          await deleteDoc(uDoc('pipes', item.id));
        }
        for (const item of updatedPipes) {
          await setDoc(uDoc('pipes', item.id), item);
        }
        triggerToast('Pipe master database updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'pipes');
      }
    }
  };

  const handleUpdateLabourProcesses = async (procs: LabourProcess[]) => {
    const previous = labourProcesses;
    setLabourProcesses(procs);
    if (user) {
      try {
        const deleted = previous.filter(p => !procs.some(n => n.id === p.id));
        for (const item of deleted) {
          await deleteDoc(uDoc('labour_processes', item.id));
        }
        for (const item of procs) {
          await setDoc(uDoc('labour_processes', item.id), item);
        }
        triggerToast('Labour master layout updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'labour_processes');
      }
    }
  };

  const handleUpdateCustomers = async (custs: Customer[]) => {
    const previous = customers;
    setCustomers(custs);
    if (user) {
      try {
        const deleted = previous.filter(p => !custs.some(n => n.id === p.id));
        for (const item of deleted) {
          await deleteDoc(uDoc('customers', item.id));
        }
        for (const item of custs) {
          await setDoc(uDoc('customers', item.id), item);
        }
        triggerToast('Customer directory updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'customers');
      }
    }
  };

  const handleUpdateConfig = async (cfg: FormulaConfig) => {
    setConfig(cfg);
    if (user) {
      try {
        await setDoc(uDoc('config', 'main'), cfg);
        triggerToast('Company settings updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'config');
      }
    }
  };

  const handleLoadDemoData = async () => {
    setMaterials(DEFAULT_MATERIALS);
    setPipes(DEFAULT_PIPES);
    setLabourProcesses(DEFAULT_LABOUR_PROCESSES);
    setCustomers(DEFAULT_CUSTOMERS);
    setQuotations(DEFAULT_QUOTATIONS);
    setConfig(DEFAULT_FORMULA_CONFIG);
    setInvoices(DEFAULT_INVOICES);

    if (user) {
      try {
        setIsSyncing(true);
        // Clean current collections
        for (const m of materials) {
          await deleteDoc(uDoc('materials', m.id));
        }
        for (const p of pipes) {
          await deleteDoc(uDoc('pipes', p.id));
        }
        for (const lp of labourProcesses) {
          await deleteDoc(uDoc('labour_processes', lp.id));
        }
        for (const c of customers) {
          await deleteDoc(uDoc('customers', c.id));
        }
        for (const q of quotations) {
          await deleteDoc(uDoc('quotations', q.id));
        }
        for (const i of invoices) {
          await deleteDoc(uDoc('invoices', i.id));
        }

        // Write defaults
        for (const m of DEFAULT_MATERIALS) {
          await setDoc(uDoc('materials', m.id), m);
        }
        for (const p of DEFAULT_PIPES) {
          await setDoc(uDoc('pipes', p.id), p);
        }
        for (const lp of DEFAULT_LABOUR_PROCESSES) {
          await setDoc(uDoc('labour_processes', lp.id), lp);
        }
        for (const c of DEFAULT_CUSTOMERS) {
          await setDoc(uDoc('customers', c.id), c);
        }
        for (const q of DEFAULT_QUOTATIONS) {
          await setDoc(uDoc('quotations', q.id), q);
        }
        for (const i of DEFAULT_INVOICES) {
          await setDoc(uDoc('invoices', i.id), i);
        }
        await setDoc(uDoc('config', 'main'), DEFAULT_FORMULA_CONFIG);

        triggerToast('Pristine demo dataset loaded in Cloud Firestore!');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'factory-reset');
      } finally {
        setIsSyncing(false);
      }
    }
  };

  const handleUpdateInvoices = async (updatedInvsOrUpdater: InvoiceRecord[] | ((prev: InvoiceRecord[]) => InvoiceRecord[])) => {
    let next: InvoiceRecord[];
    if (typeof updatedInvsOrUpdater === 'function') {
      next = updatedInvsOrUpdater(invoices);
    } else {
      next = updatedInvsOrUpdater;
    }
    const previous = invoices;
    setInvoices(next);

    if (user) {
      try {
        // Deleted invoices
        const deleted = previous.filter(p => !next.some(n => n.id === p.id));
        for (const item of deleted) {
          await deleteDoc(uDoc('invoices', item.id));
        }
        // Save current updated/inserted invoices
        for (const item of next) {
          const prevItem = previous.find(prev => prev.id === item.id);
          if (!prevItem || JSON.stringify(prevItem) !== JSON.stringify(item)) {
            await setDoc(uDoc('invoices', item.id), item);
          }
        }
        triggerToast('Invoices database updated in Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'invoices');
      }
    }
  };

  // Quotation handlers aligned with Cloud Firestore
  const handleSaveQuotation = async (savedQuote: Quotation) => {
    let list: Quotation[] = [];
    if (formMode === 'edit') {
      list = quotations.map(q => q.id === savedQuote.id ? savedQuote : q);
    } else {
      list = [savedQuote, ...quotations];
    }
    setQuotations(list);

    if (user) {
      try {
        await setDoc(uDoc('quotations', savedQuote.id), savedQuote);
        triggerToast(formMode === 'edit' ? 'Quotation modified in Cloud Firestore!' : 'New quotation synchronized with Cloud Firestore.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'quotations');
      }
    }
    
    // Close forms
    setFormMode('view');
    setActiveEditQuotation(undefined);
    setActiveTab('ledger'); // switch back to ledger index
  };

  const handleDeleteQuotation = (id: string) => {
    showConfirm(
      'Delete Quotation Spec',
      'Are you sure you want to permanently delete this quotation log?',
      async () => {
        const remaining = quotations.filter(q => q.id !== id);
        setQuotations(remaining);
        if (user) {
          try {
            await deleteDoc(uDoc('quotations', id));
            triggerToast('Quotation removed from Cloud Firestore.');
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, 'quotations');
          }
        }
      }
    );
  };

  const editQuotationAction = (quote: Quotation) => {
    setActiveEditQuotation(quote);
    setFormMode('edit');
    setActivePrintQuotation(undefined);
  };

  const printQuotationAction = (quote: Quotation) => {
    setActivePrintQuotation(quote);
    setActiveEditQuotation(undefined);
    setFormMode('view');
  };

  const createQuotationAction = () => {
    setActiveEditQuotation(undefined);
    setFormMode('create');
    setActivePrintQuotation(undefined);
  };

  // Restoration default database
  const restoreDefaultDatabase = () => {
    showConfirm(
      'Factory Reset Database',
      'Are you sure you want to restore the entire database to the original default values listed in the screenshots? This will clear current manual entries.',
      async () => {
        setMaterials(DEFAULT_MATERIALS);
        setPipes(DEFAULT_PIPES);
        setLabourProcesses(DEFAULT_LABOUR_PROCESSES);
        setCustomers(DEFAULT_CUSTOMERS);
        setQuotations(DEFAULT_QUOTATIONS);
        setConfig(DEFAULT_FORMULA_CONFIG);
        const sampleRec = {
          id: 'sample-inv-1',
          invoiceNo: '01',
          invoiceDate: '12/01/2026',
          vehicleNo: '',
          ewayBillNo: '',
          customerName: 'M/S A.K.ENTERPRISERS',
          customerAddress: '172, GUJRAT VEPARI MAHAMADAL\nODHAV, AHMDABAD 382415.',
          customerGst: '24AUCP52622Q1ZB',
          products: [
            {
              id: 'row-1',
              productName: 'S.S. PIPE (304 GRADE)',
              lengthMm: 304,
              idMm: 92,
              odMm: 98,
              thicknessMm: 3,
              quantity: 300,
              rate: 600,
              gstPercent: 18,
            }
          ],
          created_at: new Date().toISOString()
        };
        setInvoices([sampleRec]);

        if (user) {
          try {
            setIsSyncing(true);
            await setDoc(uDoc('config', 'main'), DEFAULT_FORMULA_CONFIG);
            await setDoc(uDoc('invoices', sampleRec.id), sampleRec);
            
            // Clean other collections
            for (const m of materials) await deleteDoc(uDoc('materials', m.id));
            for (const p of pipes) await deleteDoc(uDoc('pipes', p.id));
            for (const lp of labourProcesses) await deleteDoc(uDoc('labour_processes', lp.id));
            for (const c of customers) await deleteDoc(uDoc('customers', c.id));
            for (const q of quotations) await deleteDoc(uDoc('quotations', q.id));

            // Write presets
            for (const m of DEFAULT_MATERIALS) await setDoc(uDoc('materials', m.id), m);
            for (const p of DEFAULT_PIPES) await setDoc(uDoc('pipes', p.id), p);
            for (const lp of DEFAULT_LABOUR_PROCESSES) await setDoc(uDoc('labour_processes', lp.id), lp);
            for (const c of DEFAULT_CUSTOMERS) await setDoc(uDoc('customers', c.id), c);
            for (const q of DEFAULT_QUOTATIONS) await setDoc(uDoc('quotations', q.id), q);

            triggerToast('Database fully reset to clean presets in Cloud Firestore!');
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, 'factory-reset');
          } finally {
            setIsSyncing(false);
          }
        }
        
        setActiveTab('dashboard');
        setFormMode('view');
        setActivePrintQuotation(undefined);
        setActiveEditQuotation(undefined);
      }
    );
  };

  // Email & Password Auth handler (both Login and Register modes)
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authMode === 'register' && passwordInput !== confirmPasswordInput) {
      setAuthError("Passwords do not match.");
      return;
    }

    setAuthLoading(true);

    try {
      if (authMode === 'login') {
        const loggedInUser = await loginWithEmail(emailInput, passwordInput);
        setUser(loggedInUser);
        if (loggedInUser?.emailVerified) {
          triggerToast("Logged in successfully! Database synchronized.");
        } else {
          triggerToast("Account signed in. Verification required.");
        }
      } else {
        const registeredUser = await registerWithEmail(emailInput, passwordInput);
        setUser(registeredUser);
        triggerToast("Account registered successfully! A verification link has been sent to your email.");
      }
    } catch (err: any) {
      console.error("Authentication error: ", err);
      let friendlyMessage = err.message || "An unexpected error occurred during authentication.";
      if (err.code === 'auth/invalid-credential' || err.message?.includes('auth/invalid-credential')) {
        friendlyMessage = "Invalid email or password. Please try again.";
      } else if (err.code === 'auth/email-already-in-use' || err.message?.includes('auth/email-already-in-use')) {
        friendlyMessage = "This email address is already in use by another account.";
      } else if (err.code === 'auth/weak-password' || err.message?.includes('auth/weak-password')) {
        friendlyMessage = "The password is too weak. Please use at least 6 characters.";
      } else if (err.code === 'auth/invalid-email' || err.message?.includes('auth/invalid-email')) {
        friendlyMessage = "The provided email address is invalid.";
      }
      setAuthError(friendlyMessage);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setIsSyncing(true);
    try {
      const updatedUser = await reloadUser();
      setUser(updatedUser ? { ...updatedUser } : null);
      if (updatedUser?.emailVerified) {
        triggerToast("Email verified successfully! Welcome to the portal.");
      } else {
        triggerToast("Email is still not verified. Please check your inbox/spam folder.");
      }
    } catch (e: any) {
      triggerToast("Verification check failed: " + e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResendVerification = async () => {
    setIsSyncing(true);
    try {
      await sendVerification();
      triggerToast("Verification email resent successfully!");
    } catch (e: any) {
      triggerToast("Failed to resend verification email: " + e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOutFromVerification = async () => {
    try {
      await logoutUser();
      setUser(null);
      triggerToast("Logged out successfully.");
    } catch (e: any) {
      triggerToast("Logout failed: " + e.message);
    }
  };

  // Google Sign-In interaction handler
  const handleGoogleSignIn = async () => {
    try {
      await loginWithGoogle();
    } catch (e: any) {
      triggerToast("Sign-In failed: " + e.message);
    }
  };

  // Secure Sign-Out handler using the beautiful custom confirmation modal
  const handleSignOut = () => {
    showConfirm(
      "Confirm Logout",
      "Are you sure you want to log out of your secure cloud costing portal?",
      async () => {
        try {
          await logoutUser();
          triggerToast("Logged out successfully.");
        } catch (e: any) {
          triggerToast("Logout failed: " + e.message);
        }
      }
    );
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Decorative Grid Mesh */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:24px_24px] opacity-70"></div>
        <div className="relative flex flex-col items-center space-y-4">
          <Loader2 className="h-9 w-9 animate-spin text-blue-600" />
          <h2 className="text-slate-800 text-sm font-extrabold tracking-widest uppercase font-mono">
            AS Engineering Work
          </h2>
          <p className="text-xs text-slate-500 font-semibold">Synchronizing Cloud Costing Vault...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans select-none relative overflow-hidden">
        {/* Decorative Grid Mesh */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:24px_24px] opacity-70"></div>
        
        {/* Main Clean Light Card */}
        <div className="relative max-w-sm w-full bg-white border border-slate-200/80 rounded-2xl shadow-[0_10px_40px_-10px_rgba(15,23,42,0.06)] p-6 sm:p-8 z-10 flex flex-col">
          {/* Logo Brand Header */}
          <div className="flex flex-col items-center justify-center mb-5">
            <AsLogo size={196} showText={true} className="drop-shadow-sm" />
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-mono mt-1">Enterprise Cost Costing</span>
          </div>
          
          <div className="space-y-5 flex-1">
            <div className="space-y-1 text-center">
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">SS Pipe Costing Portal</h2>
              <p className="text-xs text-slate-500 leading-normal font-medium max-w-xs mx-auto">
                Access formulas, product specifications, customer directories, and tax invoicing streams with secure cloud sync.
              </p>
            </div>

            {/* Tabs for Email Login / Register */}
            <div className="flex border-b border-slate-100">
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setAuthError(null); setPasswordInput(''); setConfirmPasswordInput(''); }}
                className={`flex-1 pb-2 text-xs font-bold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
                  authMode === 'login'
                    ? 'border-blue-600 text-blue-600 font-bold'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthError(null); setPasswordInput(''); setConfirmPasswordInput(''); }}
                className={`flex-1 pb-2 text-xs font-bold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
                  authMode === 'register'
                    ? 'border-blue-600 text-blue-600 font-bold'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                Sign Up
              </button>
            </div>
 
            {/* Form Fields */}
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
                  <span>{authError}</span>
                </div>
              )}
 
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full h-10 pl-10 pr-4 bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-950 placeholder-slate-455 focus:outline-none focus:border-blue-500 font-semibold transition-colors"
                  />
                </div>
              </div>
 
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full h-10 pl-10 pr-4 bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-950 placeholder-slate-455 focus:outline-none focus:border-blue-500 font-semibold transition-colors"
                  />
                </div>
              </div>

              {authMode === 'register' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      className="w-full h-10 pl-10 pr-4 bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-950 placeholder-slate-455 focus:outline-none focus:border-blue-500 font-semibold transition-colors"
                    />
                  </div>
                </div>
              )}
 
              <button
                type="submit"
                disabled={authLoading}
                className="w-full h-11 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-extrabold text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/10 hover:shadow-blue-500/20 active:scale-[0.98] cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : authMode === 'login' ? (
                  <span>Sign In</span>
                ) : (
                  <span>Sign Up</span>
                )}
              </button>
            </form>
 
            {/* Separator */}
            <div className="flex items-center gap-3 py-1">
              <div className="h-px bg-slate-200/80 flex-1"></div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">or</span>
              <div className="h-px bg-slate-200/80 flex-1"></div>
            </div>
 
            {/* Google Sign In Button */}
            <div>
              <button
                type="button"
                id="login-main-google-btn"
                onClick={handleGoogleSignIn}
                className="w-full h-11 bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-xs tracking-wider rounded-xl border border-slate-200 hover:border-slate-350 flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer shadow-sm"
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <svg className="h-full w-full" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12 5.04c1.7 0 3.2.6 4.4 1.7l3.3-3.3C17.7 1.6 15 1 12 1 7.4 1 3.5 3.7 1.6 7.6l3.9 3C6.4 7.6 9 5.04 12 5.04z" />
                    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.7z" />
                    <path fill="#FBBC05" d="M5.5 14.6c-.2-.7-.4-1.5-.4-2.6s.2-1.9.4-2.6L1.6 6.4C.6 8.4 0 10.6 0 13c0 2.4.6 4.6 1.6 6.6l3.9-3z" />
                    <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.6-2.6-6.5-5.6l-3.9 3C3.5 20.3 7.4 23 12 23z" />
                  </svg>
                </div>
                <span>
                  {authMode === 'login' ? 'Sign in with Google' : 'Sign up with Google'}
                </span>
              </button>
            </div>
          </div>
          
          {/* Card Footer */}
          <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between">
            <span className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-wider">
              Secure Cloud Hubv2.5
            </span>
            <span className="text-[9px] text-slate-450 font-medium">
              AS Engineering Work © 2026
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Verification Screen if user is registered but email is unverified
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans select-none relative overflow-hidden">
        {/* Decorative Grid Mesh */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:24px_24px] opacity-70"></div>
        
        <div className="relative max-w-md w-full bg-white border border-slate-200 shadow-[0_10px_40px_-10px_rgba(15,23,42,0.06)] rounded-2xl p-8 sm:p-10 z-10 flex flex-col text-center">
          <div className="mx-auto w-12 h-12 bg-amber-50 border border-amber-100 rounded-full flex items-center justify-center text-amber-600 mb-6">
            <Mail className="h-5 w-5 animate-pulse" />
          </div>
          
          <h2 className="text-xl font-bold text-slate-900 tracking-tight mb-2">Verify Your Email</h2>
          <p className="text-xs text-slate-600 leading-relaxed font-semibold mb-6">
            We've sent a verification link to <span className="text-blue-600 font-bold">{user.email}</span>. Please click the link in your email to enable account synchronization and access the portal.
          </p>

          <div className="space-y-3">
            <button
              onClick={handleCheckVerification}
              disabled={isSyncing}
              className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/10 hover:shadow-blue-500/20 disabled:opacity-50 cursor-pointer"
            >
              {isSyncing ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : <RefreshCw className="h-4 w-4 text-white" />}
              <span>I HAVE VERIFIED (RELOAD STATE)</span>
            </button>

            <button
              onClick={handleResendVerification}
              disabled={isSyncing}
              className="w-full h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>RESEND VERIFICATION EMAIL</span>
            </button>

            <button
              onClick={handleSignOutFromVerification}
              className="w-full h-11 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-500 font-extrabold text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>LOG OUT / GO BACK</span>
            </button>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-4 text-left">
            <p className="text-[10px] text-slate-500 leading-normal font-semibold flex gap-1.5 items-start">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500/60" />
              <span>
                Don't see the email? Please check your Spam, Junk, or Promotions folders.
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#F8FAFC] flex flex-col font-sans select-none print:bg-white text-slate-900 overflow-hidden print:h-auto print:overflow-visible">
      
      {/* Toast Popup Banner */}
      {toastMessage && (
        <div id="application-toast-notification" className="fixed bottom-5 right-5 z-50 bg-slate-900 border border-slate-800 text-white font-medium py-3 px-5 rounded-lg shadow-md flex items-center space-x-2 text-xs animate-slide-in">
          <CircleCheck className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Global Header Bar with integrated Google Authentication & State Indicators */}
      <header id="global-header" className="h-16 md:h-24 bg-blue-50/40 backdrop-blur-md border-b border-blue-100/80 flex items-center justify-between px-3 sm:px-6 sticky top-0 z-40 print:hidden shrink-0">
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Mobile Hamburger Toggle Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 rounded-lg transition-colors cursor-pointer"
            title="Toggle Navigation Menu"
            type="button"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <AsLogo size={92} showText={false} />
            </div>
            <div className="sm:hidden">
              <AsLogo size={44} showText={false} />
            </div>
            <h1 className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 uppercase truncate max-w-[150px] sm:max-w-none">
              AS Engineering Work
            </h1>
          </div>
          <span className="hidden xs:inline-block text-[10px] text-slate-400 px-2 py-0.5 border border-slate-200 rounded font-mono font-bold uppercase tracking-wider">
            {activePrintQuotation ? 'Print View' : formMode !== 'view' ? 'Formulator' : activeTab.toUpperCase()}
          </span>

          {/* Sync status indicator */}
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200/50">
            <Cloud className="h-3.5 w-3.5 animate-pulse text-emerald-600" />
            <span>Cloud Sync Active</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {/* Authentication UI panel */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Sync progress indicator */}
              {isSyncing && (
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              )}
              <div className="flex flex-col items-end">
                <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-800 leading-tight truncate max-w-[100px] sm:max-w-[160px]">
                  {user?.displayName || "Admin Cloud User"}
                </span>
                <span className="hidden sm:inline text-[8.5px] font-semibold text-slate-400 font-mono">
                  {user?.email}
                </span>
              </div>
              <button
                id="auth-logout-btn"
                onClick={handleSignOut}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                title="Sign Out"
                type="button"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Dark Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" 
            onClick={() => setIsMobileMenuOpen(false)}
          ></div>

          {/* Drawer Content */}
          <div className="relative w-4/5 max-w-xs bg-white h-full shadow-2xl flex flex-col z-10 overflow-y-auto">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-blue-50/50">
              <div className="flex items-center gap-2">
                <AsLogo size={36} showText={false} />
                <span className="text-xs font-bold text-slate-900 uppercase">A S ENGINEERING</span>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-4">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Dashboard</div>
                <div className="mt-1 space-y-1">
                  <button
                    onClick={() => {
                      setActiveTab('dashboard');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'dashboard'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>Overview Stats</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Transactions</div>
                <div className="mt-1 space-y-1">
                  <button
                    onClick={() => {
                      setActiveTab('ledger');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'ledger'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    <span>Quotations</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('invoice');
                      setFormMode('view');
                      setInvoiceViewState('list');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'invoice'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <Receipt className="h-4 w-4 shrink-0" />
                    <span>GST Invoices</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('masters-customer');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'masters-customer'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <Users className="h-4 w-4 shrink-0" />
                    <span>Customer Details</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('masters-material');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'masters-material'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <Flame className="h-4 w-4 shrink-0" />
                    <span>Product Details</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">App Configuration</div>
                <div className="mt-1 space-y-1">
                  <button
                    onClick={() => {
                      setActiveTab('settings');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <Sliders className="h-4 w-4 shrink-0" />
                    <span>Company Settings</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Reports</div>
                <div className="mt-1 space-y-1">
                  <button
                    onClick={() => {
                      setActiveTab('revenue-report');
                      setFormMode('view');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'revenue-report'
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-slate-600 hover:bg-slate-100 font-semibold'
                    }`}
                  >
                    <TrendingUp className="h-4 w-4 shrink-0" />
                    <span>Revenue Report</span>
                  </button>
                </div>
              </div>
            </nav>

            <div className="p-3 border-t border-slate-100 bg-slate-50">
              <button
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-rose-600 text-xs font-bold shadow-2xs hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Structural Layout */}
      <div className="flex-1 flex flex-col md:flex-row w-full mx-auto min-h-0 overflow-hidden print:h-auto print:overflow-visible">
        
        {/* Compact Professional Sidebar for Desktop */}
        {!activePrintQuotation && (
          <aside id="nav-rail" className="hidden md:flex w-52 bg-blue-50/35 flex-col border-r border-blue-100/50 print:hidden shrink-0 self-stretch overflow-y-auto">


            <nav className="flex-1 p-2 space-y-4">
              {/* SECTION: DASHBOARD */}
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Dashboard</div>
                <div className="mt-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setActiveTab('dashboard');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'dashboard'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                    <span>Overview Stats</span>
                  </button>
                </div>
              </div>

              {/* SECTION: TRANSACTIONS */}
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Transactions</div>
                <div className="mt-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setActiveTab('ledger');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'ledger'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span>Quotations</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('invoice');
                      setFormMode('view');
                      setInvoiceViewState('list');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'invoice'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5 shrink-0" />
                    <span>GST Invoices</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('masters-customer');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'masters-customer'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>Customer Details</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('masters-material');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'masters-material'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5 shrink-0" />
                    <span>Product Details</span>
                  </button>
                </div>
              </div>

              {/* SECTION: SETTINGS */}
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">App Configuration</div>
                <div className="mt-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setActiveTab('settings');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <Sliders className="h-3.5 w-3.5 shrink-0" />
                    <span>Company Settings</span>
                  </button>
                </div>
              </div>

              {/* SECTION: REPORTS */}
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-widest font-mono">Reports</div>
                <div className="mt-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setActiveTab('revenue-report');
                      setFormMode('view');
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                      activeTab === 'revenue-report'
                        ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                        : 'text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                    <span>Revenue Report</span>
                  </button>

                </div>
              </div>
            </nav>

            {/* Sidebar Footer spacing */}
            <div className="p-2"></div>
          </aside>
        )}

        {/* Dynamic Display Area */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 overflow-auto pb-16 md:pb-5">
          
          {/* Printable Layout Render Override */}
          {activePrintQuotation ? (
            <CostSheetPrint
              quotation={activePrintQuotation}
              config={config}
              onBack={() => setActivePrintQuotation(undefined)}
            />
          ) : formMode !== 'view' ? (
            /* Creation or Editing forms rendering loop */
            <QuotationForm
              customers={customers}
              pipes={pipes}
              materials={materials}
              labourProcesses={labourProcesses}
              config={config}
              onSave={handleSaveQuotation}
              onCancel={() => {
                setFormMode('view');
                setActiveEditQuotation(undefined);
              }}
              editQuotation={activeEditQuotation}
              onUpdateCustomers={handleUpdateCustomers}
            />
          ) : (
            /* Standard Sub views switcher depending on tab context */
            <>
              {activeTab === 'dashboard' && (
                <Dashboard
                  quotations={quotations}
                  invoices={invoices}
                  materials={materials}
                  customers={customers}
                  onViewQuote={printQuotationAction}
                  onViewInvoice={(invoice) => {
                    setActiveInvoice(invoice);
                    setInvoiceViewState('print');
                    setActiveTab('invoice');
                  }}
                  onCreateQuote={createQuotationAction}
                  onCreateInvoice={() => {
                    setActiveInvoice(null);
                    setInvoiceViewState('form');
                    setActiveTab('invoice');
                  }}
                  onLoadDemoData={handleLoadDemoData}
                />
              )}

              {activeTab === 'ledger' && (
                <QuotationList
                  quotations={quotations}
                  materials={materials}
                  onEdit={editQuotationAction}
                  onPrint={printQuotationAction}
                  onDelete={handleDeleteQuotation}
                  onCreate={createQuotationAction}
                />
              )}

              {activeTab === 'invoice' && (
                <InvoiceModule
                  config={config}
                  customers={customers}
                  invoices={invoices}
                  setInvoices={handleUpdateInvoices}
                  activeInvoice={activeInvoice}
                  setActiveInvoice={setActiveInvoice}
                  viewState={invoiceViewState}
                  setViewState={setInvoiceViewState}
                  onUpdateCustomers={handleUpdateCustomers}
                  materials={materials}
                  onUpdateMaterials={handleUpdateMaterials}
                  quotations={quotations}
                  pipes={pipes}
                  showConfirm={showConfirm}
                  triggerToast={triggerToast}
                />
              )}

              {activeTab === 'masters-customer' && (
                <Masters
                  role={role}
                  materials={materials}
                  pipes={pipes}
                  labourProcesses={labourProcesses}
                  customers={customers}
                  onUpdateMaterials={handleUpdateMaterials}
                  onUpdatePipes={handleUpdatePipes}
                  onUpdateLabourProcesses={handleUpdateLabourProcesses}
                  onUpdateCustomers={handleUpdateCustomers}
                  showConfirm={showConfirm}
                  initialTab="customer"
                />
              )}

              {activeTab === 'masters-material' && (
                <Masters
                  role={role}
                  materials={materials}
                  pipes={pipes}
                  labourProcesses={labourProcesses}
                  customers={customers}
                  onUpdateMaterials={handleUpdateMaterials}
                  onUpdatePipes={handleUpdatePipes}
                  onUpdateLabourProcesses={handleUpdateLabourProcesses}
                  onUpdateCustomers={handleUpdateCustomers}
                  showConfirm={showConfirm}
                  initialTab="material"
                />
              )}

              {activeTab === 'settings' && (
                <div id="settings-view-panel" className="space-y-6">
                  <div className="sticky top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-5 px-5 -mt-5 pt-5 pb-4 border-b border-slate-200/85">
                    <h1 className="text-lg font-bold tracking-tight text-slate-900 mb-1">
                      Company Profile Settings
                    </h1>
                    <p className="text-xs text-slate-500 font-sans font-semibold">Update details for company address, contact information, GSTIN number, and billing bank details layout.</p>
                  </div>

                  {!isAdmin && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-805 text-xs font-semibold">
                      Settings are read-only. Login as Admin to perform any changes.
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!isAdmin) return;
                      handleUpdateConfig(config);
                    }}
                    className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-5"
                  >
                    <div className="space-y-4">
                      <h3 className="text-xs font-extrabold text-slate-400 font-mono uppercase tracking-wider border-b pb-1.5">Company Profile & Layout Details</h3>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-650">Company Name</label>
                          <input
                            id="setting-company-name"
                            disabled={!isAdmin}
                            type="text"
                            value={config.companyName}
                            onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white text-slate-800 font-bold"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-650">GST Registration No.</label>
                          <input
                            id="setting-company-gst"
                            disabled={!isAdmin}
                            type="text"
                            value={config.companyGst}
                            onChange={(e) => setConfig({ ...config, companyGst: e.target.value.toUpperCase() })}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white text-slate-800 font-mono font-bold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-650">Mobile Phone</label>
                          <input
                            id="setting-company-phone"
                            disabled={!isAdmin}
                            type="text"
                            value={config.companyPhone}
                            onChange={(e) => setConfig({ ...config, companyPhone: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white text-slate-800 font-semibold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-650">Email Address</label>
                          <input
                            id="setting-company-email"
                            disabled={!isAdmin}
                            type="email"
                            value={config.companyEmail}
                            onChange={(e) => setConfig({ ...config, companyEmail: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white text-slate-850 font-medium"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-650">Company Standard Address</label>
                        <input
                          id="setting-company-address"
                          disabled={!isAdmin}
                          type="text"
                          value={config.companyAddress}
                          onChange={(e) => setConfig({ ...config, companyAddress: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white text-slate-800"
                        />
                      </div>

                      <div className="space-y-1 pt-1">
                        <label className="text-xs font-semibold text-slate-650">Payment Invoice Bank Details Template</label>
                        <textarea
                          id="setting-company-bank"
                          disabled={!isAdmin}
                          rows={3}
                          value={config.companyBankDetails}
                          onChange={(e) => setConfig({ ...config, companyBankDetails: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-250 rounded bg-white font-mono text-slate-700 leading-snug font-bold"
                          placeholder="IDBI BANK..."
                        />
                      </div>


                    </div>

                    {isAdmin && (
                      <div className="pt-2 text-right">
                        <button
                          id="setting-submit-btn"
                          type="submit"
                          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer inline-flex items-center space-x-1"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          <span>Save Company Settings</span>
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              )}

              {activeTab === 'quotation-report' && (
                <QuotationReport quotations={quotations} materials={materials} />
              )}

              {activeTab === 'invoice-report' && (
                <InvoiceReport invoices={invoices} />
              )}

              {activeTab === 'revenue-report' && (
                <RevenueReport invoices={invoices} />
              )}


            </>
          )}
        </main>
      </div>
      {/* Custom Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
          ></div>
          
          {/* Modal Card */}
          <div className="relative bg-white rounded-xl shadow-xl max-w-sm w-full border border-slate-200 overflow-hidden transform transition-all p-5 animate-scale-in">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider font-sans border-b pb-2 mb-3">
              {confirmModal.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-6 font-medium">
              {confirmModal.message}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="px-3 py-1.5 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-500 rounded transition-all cursor-pointer"
              >
                Proceed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Navigation Bar */}
      {!activePrintQuotation && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 flex items-center justify-around py-1.5 px-2 md:hidden shadow-lg print:hidden">
          <button
            onClick={() => {
              setActiveTab('dashboard');
              setFormMode('view');
            }}
            className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'dashboard' ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span className="text-[9px]">Dashboard</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('ledger');
              setFormMode('view');
            }}
            className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'ledger' ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="h-5 w-5" />
            <span className="text-[9px]">Quotes</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('invoice');
              setFormMode('view');
              setInvoiceViewState('list');
            }}
            className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'invoice' ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Receipt className="h-5 w-5" />
            <span className="text-[9px]">Invoices</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('masters-customer');
              setFormMode('view');
            }}
            className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
              activeTab.startsWith('masters') ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="h-5 w-5" />
            <span className="text-[9px]">Masters</span>
          </button>

          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 p-1 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span className="text-[9px]">Menu</span>
          </button>
        </div>
      )}

    </div>
  );
}

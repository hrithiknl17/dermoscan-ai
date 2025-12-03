import React, { useState, useEffect, useRef } from 'react';
import { 
  Menu, X, Sun, Moon, LogIn, User, UserPlus, Mail, Lock, 
  ArrowRight, Phone, MessageCircle, AlertCircle, Share2, 
  RotateCcw, CheckCircle, Upload, Camera, Clock, Calendar, 
  Activity, Shield, ExternalLink, Loader2, Send, Bot, 
  AlertTriangle 
} from 'lucide-react';
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup, 
  updateProfile, 
  onAuthStateChanged, 
  signOut 
} from "firebase/auth";
import { GoogleGenAI } from "@google/genai";

// --- Types ---
enum RiskLevel {
  LOW = 'Low Risk',
  MODERATE = 'Moderate Risk',
  HIGH = 'High Risk'
}

enum Classification {
  BENIGN = 'Likely Benign',
  INDETERMINATE = 'Indeterminate',
  MALIGNANT = 'Potentially Malignant'
}

interface AnalysisResult {
  riskLevel: RiskLevel;
  classification: Classification;
  confidence: number;
  findings: string[];
  recommendation: string;
}

enum AppState {
  IDLE = 'IDLE',
  SCANNING = 'SCANNING',
  RESULTS = 'RESULTS'
}

enum Page {
  HOME = 'HOME',
  ABOUT = 'ABOUT',
  DOCTORS = 'DOCTORS',
  PREDICTION = 'PREDICTION',
  LOGIN = 'LOGIN',
  SIGNUP = 'SIGNUP',
  PROFILE = 'PROFILE'
}

interface Doctor {
  name: string;
  address?: string;
  rating?: string;
  uri?: string;
  specialty?: string;
  img?: string;
}

interface UserProfileData {
  name: string;
  email: string;
  phone?: string;
  dob?: string;
  avatar?: string;
}

interface PredictionHistoryItem {
  id: string;
  date: string;
  imageUrl: string;
  result: AnalysisResult;
}

// --- Firebase Configuration ---
// Note: In a real app, keep this in a separate file (firebase.ts)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "YOUR_API_KEY_HERE",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase only if config is present (prevents crash in some previews if keys missing)
let auth: any;
let googleProvider: any;
try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
} catch (e) {
  console.warn("Firebase not initialized (check env vars):", e);
}

// --- Services ---

// Analysis Service Mock
const analyzeImage = async (imageFile: File): Promise<AnalysisResult> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const randomVal = Math.random();
      let result: AnalysisResult;

      if (randomVal > 0.7) {
        result = {
          riskLevel: RiskLevel.LOW,
          classification: Classification.BENIGN,
          confidence: 94,
          findings: ["Symmetrical structure detected.", "Uniform pigmentation.", "Smooth borders."],
          recommendation: "Routine check-up advised. Monitor for changes."
        };
      } else if (randomVal > 0.4) {
        result = {
          riskLevel: RiskLevel.MODERATE,
          classification: Classification.INDETERMINATE,
          confidence: 78,
          findings: ["Slight asymmetry observed.", "Minor color variation detected.", "Border irregularity found."],
          recommendation: "Monitor closely. Consult a dermatologist if changes occur."
        };
      } else {
        result = {
          riskLevel: RiskLevel.HIGH,
          classification: Classification.MALIGNANT,
          confidence: 88,
          findings: ["Significant asymmetry detected.", "Multiple colors present (variegation).", "Irregular borders detected."],
          recommendation: "Consult a dermatologist immediately for further examination."
        };
      }
      resolve(result);
    }, 2500);
  });
};

// Gemini Service (Chat & Locator)
const apiKey = import.meta.env.VITE_GEMINI_API_KEY || "";
const genAi = new GoogleGenAI({ apiKey });

const createChatSession = () => {
  return genAi.chats.create({
    model: 'gemini-2.0-flash-exp', // Updated model
    config: {
      systemInstruction: "You are a helpful and empathetic AI assistant for DermoScan AI. You CANNOT diagnose skin cancer. Explain the ABCDE rule and skin health tips. If asked for diagnosis, refuse and suggest a doctor."
    }
  });
};

const MOCK_NEARBY_RESULTS: Doctor[] = [
  { name: "Skin Health Institute", address: "123 Medical Center Blvd, Suite 200", rating: "4.8", uri: "#" },
  { name: "Dr. Sarah Jenning, MD", address: "45 Park Avenue Dermatology", rating: "4.9", uri: "#" },
  { name: "City General Dermatology Clinic", address: "889 Broadway, Floor 4", rating: "4.5", uri: "#" }
];

const findNearbyDermatologists = async (lat: number, lng: number): Promise<Doctor[]> => {
  try {
    // In a real implementation with valid key and tools enabled:
    /*
    const response = await genAi.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: "Find 3 highly-rated dermatologists near my location...",
      config: { tools: [{ googleMaps: {} }] },
    });
    */
    // For this demo/preview, returning mock data to ensure UI renders
    return new Promise(resolve => setTimeout(() => resolve(MOCK_NEARBY_RESULTS), 1000));
  } catch (error) {
    console.warn("Locator error:", error);
    return MOCK_NEARBY_RESULTS;
  }
};

// --- Components ---

const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline'; fullWidth?: boolean }> = ({ 
  children, variant = 'primary', fullWidth = false, className = '', ...props 
}) => {
  const baseStyles = "px-6 py-2.5 rounded-md font-medium text-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-[#00D9A5] text-white hover:bg-[#00b389] shadow-md hover:shadow-lg",
    secondary: "bg-gray-500 text-white hover:bg-gray-600 shadow-md",
    outline: "border border-[#00D9A5] text-[#00D9A5] hover:bg-[#00D9A5] hover:text-white",
  };
  return <button className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`} {...props}>{children}</button>;
};

const Header: React.FC<{ 
  currentPage: Page; onNavigate: (page: Page) => void; toggleTheme: () => void; isDarkMode: boolean; isLoggedIn: boolean; onLogout: () => void; 
}> = ({ currentPage, onNavigate, toggleTheme, isDarkMode, isLoggedIn, onLogout }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navClass = (page: Page) => `cursor-pointer px-3 py-2 text-sm font-medium transition-colors ${currentPage === page ? 'text-primary' : 'text-gray-600 dark:text-gray-300 hover:text-primary'}`;

  return (
    <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-50 border-b border-gray-100 dark:border-gray-700 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex-shrink-0 flex items-center cursor-pointer" onClick={() => onNavigate(Page.HOME)}>
            <span className="text-2xl font-bold text-dark dark:text-white">Skin Cancer<span className="text-primary">-Disease</span></span>
          </div>
          <div className="hidden md:flex items-center space-x-6">
            <a onClick={() => onNavigate(Page.HOME)} className={navClass(Page.HOME)}>Home</a>
            <a onClick={() => onNavigate(Page.ABOUT)} className={navClass(Page.ABOUT)}>About</a>
            <a onClick={() => onNavigate(Page.DOCTORS)} className={navClass(Page.DOCTORS)}>Doctors</a>
            <a onClick={() => onNavigate(Page.PREDICTION)} className={navClass(Page.PREDICTION)}>Prediction</a>
            <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-2"></div>
            <button onClick={toggleTheme} className="p-2 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-primary transition-colors">
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            {isLoggedIn ? (
              <div className="flex items-center gap-2">
                <button onClick={() => onNavigate(Page.PROFILE)} className={`flex items-center gap-2 px-3 py-2 rounded-full transition-colors ${currentPage === Page.PROFILE ? 'bg-primary/10 text-primary' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                   <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary overflow-hidden"><User size={14} /></div>
                   <span className="text-sm font-medium">Profile</span>
                </button>
                <Button variant="outline" onClick={onLogout} className="py-2 px-3 !text-xs border-none text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">Logout</Button>
              </div>
            ) : (
              <div className="flex gap-2">
                 <Button variant="outline" onClick={() => onNavigate(Page.LOGIN)} className="py-2 px-4 !text-xs">Login</Button>
                 <Button onClick={() => onNavigate(Page.SIGNUP)} className="py-2 px-4 !text-xs">Join</Button>
              </div>
            )}
          </div>
          <div className="md:hidden flex items-center gap-4">
            <button onClick={toggleTheme} className="p-2 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-primary">{isDarkMode ? <Sun size={20} /> : <Moon size={20} />}</button>
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="text-gray-600 dark:text-gray-300 hover:text-primary">{isMenuOpen ? <X size={24} /> : <Menu size={24} />}</button>
          </div>
        </div>
      </div>
      {isMenuOpen && (
        <div className="md:hidden bg-white dark:bg-gray-800 border-t dark:border-gray-700">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 flex flex-col">
            <a onClick={() => {onNavigate(Page.HOME); setIsMenuOpen(false);}} className={navClass(Page.HOME)}>Home</a>
            <a onClick={() => {onNavigate(Page.ABOUT); setIsMenuOpen(false);}} className={navClass(Page.ABOUT)}>About</a>
            <a onClick={() => {onNavigate(Page.DOCTORS); setIsMenuOpen(false);}} className={navClass(Page.DOCTORS)}>Doctors</a>
            <a onClick={() => {onNavigate(Page.PREDICTION); setIsMenuOpen(false);}} className={navClass(Page.PREDICTION)}>Prediction</a>
            <div className="border-t dark:border-gray-700 my-2 pt-2 flex flex-col gap-2 p-2">
               {isLoggedIn ? (
                  <><Button fullWidth variant="secondary" onClick={() => { onNavigate(Page.PROFILE); setIsMenuOpen(false); }}><User size={18} /> My Profile</Button><Button fullWidth variant="outline" onClick={() => { onLogout(); setIsMenuOpen(false); }}>Logout</Button></>
               ) : (
                 <><Button fullWidth variant="outline" onClick={() => { onNavigate(Page.LOGIN); setIsMenuOpen(false); }}>Login</Button><Button fullWidth onClick={() => { onNavigate(Page.SIGNUP); setIsMenuOpen(false); }}>Join Now</Button></>
               )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

const Footer: React.FC = () => (
  <footer className="bg-white dark:bg-gray-800 pt-16 pb-8 border-t border-gray-100 dark:border-gray-700 mt-auto transition-colors duration-200">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-gray-500 dark:text-gray-400">
      <p>Copyright &copy; 2024 <span className="text-primary">Skin Cancer AI</span>. All rights reserved</p>
    </div>
  </footer>
);

const Home: React.FC<{ onNavigate: (page: Page) => void }> = ({ onNavigate }) => (
  <div>
    <div className="relative bg-cover bg-center h-[600px] flex items-center" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1579684385127-1ef15d508118?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80")' }}>
      <div className="absolute inset-0 bg-black bg-opacity-40"></div>
      <div className="container mx-auto px-4 relative z-10 text-center">
        <span className="text-white text-lg md:text-xl block mb-4 font-light tracking-wider uppercase">Let's make your life happier</span>
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-8 drop-shadow-md">Healthy Living</h1>
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
          <Button onClick={() => onNavigate(Page.PREDICTION)} className="px-8 py-3.5 text-lg rounded-full shadow-lg transform hover:scale-105 transition-transform">Start Prediction</Button>
          <Button variant="outline" onClick={() => onNavigate(Page.ABOUT)} className="px-8 py-3.5 text-lg rounded-full border-white text-white hover:bg-white hover:text-primary">Learn More</Button>
        </div>
      </div>
    </div>
    <div className="bg-white dark:bg-gray-800 relative z-20 -mt-16 container mx-auto px-4 transition-colors duration-200">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 shadow-soft rounded-lg bg-white dark:bg-gray-800 p-8 border border-gray-100 dark:border-gray-700">
        <div className="flex items-start gap-4 p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
          <div className="bg-primary/10 p-3 rounded-full text-primary"><Activity size={24} /></div>
          <div><h3 className="font-bold text-dark dark:text-white text-lg mb-2">AI Precision</h3><p className="text-gray-500 dark:text-gray-400 text-sm">Advanced neural networks analyze skin lesions with high accuracy.</p></div>
        </div>
        <div className="flex items-start gap-4 p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
          <div className="bg-primary/10 p-3 rounded-full text-primary"><Shield size={24} /></div>
          <div><h3 className="font-bold text-dark dark:text-white text-lg mb-2">Secure & Private</h3><p className="text-gray-500 dark:text-gray-400 text-sm">Your medical data is processed securely.</p></div>
        </div>
        <div className="flex items-start gap-4 p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
          <div className="bg-primary/10 p-3 rounded-full text-primary"><Clock size={24} /></div>
          <div><h3 className="font-bold text-dark dark:text-white text-lg mb-2">24/7 Availability</h3><p className="text-gray-500 dark:text-gray-400 text-sm">Access preliminary screening anytime, anywhere.</p></div>
        </div>
      </div>
    </div>
  </div>
);

const Login: React.FC<{ onNavigate: (page: Page) => void; onLogin: () => void }> = ({ onNavigate, onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
        if (!auth) throw new Error("Firebase Auth not initialized");
        await signInWithEmailAndPassword(auth, email, password);
        onLogin();
    } catch (err: any) {
        console.error(err);
        setError('Invalid email or password.');
    } finally {
        setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
      try {
          if (!auth) throw new Error("Firebase Auth not initialized");
          await signInWithPopup(auth, googleProvider);
          onLogin();
      } catch (err: any) {
          console.error(err);
          setError("Could not sign in with Google.");
      }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-light dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="max-w-md w-full space-y-8 bg-white dark:bg-gray-800 p-8 rounded-xl shadow-soft border border-gray-100 dark:border-gray-700">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-4"><User size={24} /></div>
          <h2 className="text-3xl font-bold text-dark dark:text-white">Welcome Back</h2>
        </div>
        {error && <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400"><Mail size={18} /></div><input type="email" required className="appearance-none relative block w-full px-3 py-3 pl-10 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400"><Lock size={18} /></div><input type="password" required className="appearance-none relative block w-full px-3 py-3 pl-10 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          </div>
          <Button type="submit" fullWidth disabled={loading}>{loading ? 'Signing In...' : 'Sign In'} <ArrowRight size={18} className="ml-2" /></Button>
        </form>
        <div className="mt-6"><button onClick={handleGoogleLogin} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-sm font-medium text-gray-500 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600">Sign in with Google</button></div>
        <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">Don't have an account? <button onClick={() => onNavigate(Page.SIGNUP)} className="font-medium text-primary hover:text-[#00b389]">Sign up now</button></p>
      </div>
    </div>
  );
};

const Signup: React.FC<{ onNavigate: (page: Page) => void; onSignup: () => void }> = ({ onNavigate, onSignup }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (!auth) throw new Error("Firebase Auth not initialized");
      await createUserWithEmailAndPassword(auth, email, password);
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name });
      onSignup();
    } catch (err: any) {
      console.error(err);
      setError(err.message.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-light dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="max-w-md w-full space-y-8 bg-white dark:bg-gray-800 p-8 rounded-xl shadow-soft border border-gray-100 dark:border-gray-700">
        <div className="text-center"><div className="mx-auto h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-4"><UserPlus size={24} /></div><h2 className="text-3xl font-bold text-dark dark:text-white">Create Account</h2></div>
        {error && <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400"><User size={18} /></div><input type="text" required className="appearance-none relative block w-full px-3 py-3 pl-10 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400"><Mail size={18} /></div><input type="email" required className="appearance-none relative block w-full px-3 py-3 pl-10 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400"><Lock size={18} /></div><input type="password" required className="appearance-none relative block w-full px-3 py-3 pl-10 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          </div>
          <Button type="submit" fullWidth disabled={loading}>{loading ? 'Creating Account...' : 'Create Account'}</Button>
        </form>
        <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">Already have an account? <button onClick={() => onNavigate(Page.LOGIN)} className="font-medium text-primary hover:text-[#00b389]">Sign in</button></p>
      </div>
    </div>
  );
};

const UserProfile: React.FC<{ user: UserProfileData; history: PredictionHistoryItem[]; onUpdateUser: (data: UserProfileData) => void }> = ({ user, history, onUpdateUser }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(user);
  
  // Sync form data when user prop changes
  useEffect(() => {
    setFormData(user);
  }, [user]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser(formData);
    setIsEditing(false);
  };

  const getRiskColor = (risk: RiskLevel) => {
    switch (risk) {
      case RiskLevel.HIGH: return 'text-red-500 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      case RiskLevel.MODERATE: return 'text-orange-500 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
      case RiskLevel.LOW: return 'text-green-500 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      default: return 'text-gray-500 bg-gray-50';
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 animate-[fadeIn_0.5s_ease-out]">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-soft border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="h-32 bg-primary/10 relative">
               <div className="absolute -bottom-12 left-1/2 transform -translate-x-1/2">
                  <div className="w-24 h-24 rounded-full border-4 border-white dark:border-gray-800 bg-gray-200 overflow-hidden">
                     <img src={user.avatar || "https://source.unsplash.com/random/200x200?face"} alt="Profile" className="w-full h-full object-cover" />
                  </div>
               </div>
            </div>
            <div className="pt-16 pb-6 px-6">
              <div className="text-center mb-6"><h2 className="text-2xl font-bold text-dark dark:text-white">{user.name}</h2><p className="text-gray-500 dark:text-gray-400 text-sm">Member since 2024</p></div>
              {isEditing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div><label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Name</label><input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full border p-2 rounded dark:bg-gray-700 dark:text-white" /></div>
                  <div className="flex gap-2 pt-2"><Button type="submit" fullWidth>Save</Button><Button type="button" variant="secondary" onClick={() => setIsEditing(false)}>Cancel</Button></div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"><Mail size={18} className="text-primary"/><div className="truncate text-dark dark:text-white">{user.email}</div></div>
                  <Button variant="outline" fullWidth onClick={() => setIsEditing(true)}>Edit Profile</Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-soft border border-gray-100 dark:border-gray-700 p-6">
            <h3 className="text-xl font-bold text-dark dark:text-white mb-6 flex items-center gap-2"><Clock size={20} className="text-primary" /> Prediction History</h3>
            <div className="space-y-4">
               {history.length === 0 ? <p className="text-gray-500">No history yet.</p> : history.map(item => (
                   <div key={item.id} className="border border-gray-100 dark:border-gray-700 rounded-lg p-4 flex gap-4">
                       <img src={item.imageUrl} className="w-16 h-16 rounded object-cover bg-gray-200" alt="scan" />
                       <div>
                           <div className="flex gap-2 items-center mb-1"><span className="text-xs text-gray-500">{item.date}</span><span className={`text-xs px-2 py-0.5 rounded-full border ${getRiskColor(item.result.riskLevel)}`}>{item.result.riskLevel}</span></div>
                           <h4 className="font-bold text-dark dark:text-white">{item.result.classification}</h4>
                       </div>
                   </div>
               ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DoctorLocator: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          findNearbyDermatologists(position.coords.latitude, position.coords.longitude)
            .then(data => { setDoctors(data); setLoading(false); })
            .catch(() => { setError("Could not load doctors."); setLoading(false); });
        },
        () => { setError("Location access denied."); setLoading(false); }
      );
    } else {
      setError("Geolocation not supported.");
    }
  }, []);

  return (
    <div className="py-8">
      {loading ? <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div> : error ? <div className="text-center text-red-500 p-4">{error}</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
           {doctors.map((doc, i) => (
             <div key={i} className="bg-white dark:bg-gray-800 rounded-lg shadow-soft border border-gray-100 dark:border-gray-700 p-6 text-center hover:shadow-md transition-shadow">
               <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 overflow-hidden"><img src={`https://source.unsplash.com/random/100x100?doctor,sig=${i}`} alt="Doc" className="w-full h-full object-cover"/></div>
               <h4 className="font-bold text-lg text-dark dark:text-white mb-1">{doc.name}</h4>
               <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 h-10 line-clamp-2">{doc.address}</p>
               <div className="flex justify-center gap-3"><button className="p-2 rounded-full bg-light dark:bg-gray-700 text-primary hover:bg-primary hover:text-white"><Phone size={18} /></button><a href={doc.uri} className="p-2 rounded-full bg-light dark:bg-gray-700 text-primary hover:bg-primary hover:text-white"><ExternalLink size={18} /></a></div>
             </div>
           ))}
        </div>
      )}
    </div>
  );
};

const ImageCapture: React.FC<{ onImageSelected: (file: File) => void }> = ({ onImageSelected }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-soft p-8 border border-gray-100 dark:border-gray-700 text-center">
      <h2 className="text-2xl font-bold text-dark dark:text-white mb-6">Upload Image</h2>
      <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-md p-10 mb-6 flex flex-col items-center justify-center">
         <Upload className="h-12 w-12 text-gray-400 mb-2" />
         <p className="text-gray-500">Drag and drop or click to upload</p>
         <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => e.target.files?.[0] && onImageSelected(e.target.files[0])} />
      </div>
      <div className="flex gap-4 justify-center">
        <Button onClick={() => fileInputRef.current?.click()}>Choose File</Button>
        <Button variant="outline" onClick={() => fileInputRef.current?.click()}><Camera size={18} className="mr-2"/> Take Photo</Button>
      </div>
    </div>
  );
};

const ScanningOverlay: React.FC<{ imageUrl: string }> = ({ imageUrl }) => (
  <div className="bg-white dark:bg-gray-800 rounded-lg shadow-soft p-8 text-center border border-gray-100 dark:border-gray-700">
    <div className="mb-6 relative inline-block">
      <img src={imageUrl} alt="Analyzing" className="w-64 h-64 object-cover rounded-lg shadow-md mx-auto opacity-50" />
      <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-12 h-12 text-primary animate-spin" /></div>
    </div>
    <h3 className="text-xl font-bold text-dark dark:text-white mb-2">Analyzing Image...</h3>
    <p className="text-gray-500 dark:text-gray-400">Please wait while our AI processes the skin lesion.</p>
  </div>
);

const ResultsDashboard: React.FC<{ result: AnalysisResult; onReset: () => void; imageUrl: string }> = ({ result, onReset, imageUrl }) => {
  const isHighRisk = result.riskLevel === RiskLevel.HIGH || result.riskLevel === RiskLevel.MODERATE;
  return (
    <div className="space-y-8 animate-[fadeIn_0.5s_ease-out]">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-soft border border-gray-100 dark:border-gray-700 p-8">
        <div className="flex flex-col md:flex-row gap-8 items-center mb-8">
           <img src={imageUrl} alt="Result" className="w-full md:w-1/3 h-64 object-cover rounded-lg shadow-sm" />
           <div className="w-full md:w-2/3 space-y-4">
              <div className={`p-4 rounded-lg border-l-4 ${isHighRisk ? 'bg-red-50 border-red-500' : 'bg-green-50 border-green-500'}`}>
                  <h3 className={`font-bold text-lg ${isHighRisk ? 'text-red-800' : 'text-green-800'}`}>{isHighRisk ? 'Attention Required' : 'Likely Benign'}</h3>
                  <p className={`text-lg ${isHighRisk ? 'text-red-700' : 'text-green-700'}`}>Classified as <span className="font-bold">{result.classification}</span> ({result.confidence}%)</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-md"><span className="text-xs text-gray-500 uppercase">Risk Level</span><div className={`font-bold ${isHighRisk ? 'text-red-500' : 'text-green-500'}`}>{result.riskLevel}</div></div>
                  <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-md"><span className="text-xs text-gray-500 uppercase">Confidence</span><div className="font-bold dark:text-white">{result.confidence}%</div></div>
              </div>
              <ul className="list-disc list-inside text-gray-600 dark:text-gray-300 text-sm">{result.findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
           </div>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg border border-blue-100 dark:border-blue-900/30 mb-8 flex gap-3">
            <AlertCircle className="w-6 h-6 text-blue-500 shrink-0" />
            <div><h4 className="font-bold text-blue-800 dark:text-blue-300">Recommendation</h4><p className="text-blue-700 dark:text-blue-200">{result.recommendation}</p></div>
        </div>
        <div className="flex gap-4 justify-center">
           <Button variant="outline" onClick={() => alert("Shared!")}><Share2 size={18} className="mr-2" /> Share</Button>
           <Button onClick={onReset}><RotateCcw size={18} className="mr-2" /> Analyze Another</Button>
        </div>
      </div>
      <DoctorLocator />
    </div>
  );
};

const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([{ role: 'model', text: 'Hello! I am your DermoScan assistant.' }]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatRef = useRef<any>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    const userMsg = input;
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');
    setIsLoading(true);
    try {
      if (!chatRef.current) chatRef.current = createChatSession();
      const result = await chatRef.current.sendMessage(userMsg);
      const responseText = await result.response.text();
      setMessages(prev => [...prev, { role: 'model', text: responseText }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'model', text: "I'm having trouble connecting." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <button onClick={() => setIsOpen(!isOpen)} className="fixed bottom-6 right-6 z-50 p-4 bg-primary text-white rounded-full shadow-lg hover:bg-[#00b389] transition-colors">{isOpen ? <X size={24} /> : <MessageCircle size={24} />}</button>
      {isOpen && (
        <div className="fixed bottom-24 right-6 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50 flex flex-col h-[400px]">
          <div className="bg-primary p-4 rounded-t-lg text-white flex items-center gap-2"><Bot size={20}/> <span className="font-bold text-sm">Support Chat</span></div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900">
            {messages.map((m, i) => <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] p-2 rounded-lg text-xs ${m.role === 'user' ? 'bg-primary text-white' : 'bg-white dark:bg-gray-800 border dark:border-gray-700 dark:text-gray-300'}`}>{m.text}</div></div>)}
            {isLoading && <div className="text-xs text-gray-500">Typing...</div>}
          </div>
          <form onSubmit={handleSend} className="p-3 border-t dark:border-gray-700 flex gap-2"><input value={input} onChange={e => setInput(e.target.value)} className="flex-1 text-sm border rounded px-2 dark:bg-gray-700 dark:text-white" placeholder="Type..." /><button type="submit" disabled={isLoading}><Send size={16} className="text-primary"/></button></form>
        </div>
      )}
    </>
  );
};

const ABCDEGuide: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose}></div>
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl relative z-10 overflow-hidden p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold dark:text-white">ABCDEs of Melanoma</h2><button onClick={onClose}><X size={24} className="text-gray-400"/></button></div>
        <div className="space-y-4">
            {[
                { l: 'A', t: 'Asymmetry', d: 'One half does not match the other half.' },
                { l: 'B', t: 'Border', d: 'The edges are irregular, ragged, notched, or blurred.' },
                { l: 'C', t: 'Color', d: 'The color is not the same all over.' },
                { l: 'D', t: 'Diameter', d: 'The spot is larger than 6mm.' },
                { l: 'E', t: 'Evolving', d: 'The mole is changing in size, shape, or color.' }
            ].map((item, i) => (
                <div key={i} className="flex gap-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <div className="text-3xl font-bold text-primary w-8 text-center">{item.l}</div>
                    <div><h3 className="font-bold dark:text-white">{item.t}</h3><p className="text-sm text-gray-600 dark:text-gray-300">{item.d}</p></div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
};

const About: React.FC = () => (
    <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl font-bold dark:text-white mb-6">About Skin Cancer Disease</h1>
        <p className="text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">Skin cancer is the out-of-control growth of abnormal cells in the epidermis. If found early, it can usually be treated successfully.</p>
    </div>
);

// --- Main App Component ---

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>(Page.HOME);
  const [isDarkMode, setIsDarkMode] = useState(() => (typeof window !== 'undefined' ? localStorage.getItem('theme') === 'dark' : false));
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData>({ name: '', email: '', avatar: '' });
  const [predictionHistory, setPredictionHistory] = useState<PredictionHistoryItem[]>([
    { id: '1', date: '2023-10-15', imageUrl: 'https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?ixlib=rb-4.0.3&auto=format&fit=crop&w=150&q=80', result: { riskLevel: RiskLevel.LOW, classification: Classification.BENIGN, confidence: 95, findings: ['Symmetrical', 'Uniform color'], recommendation: 'Routine checkup.' } }
  ]);
  const [predictState, setPredictState] = useState<AppState>(AppState.IDLE);
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  useEffect(() => {
    if (isDarkMode) { document.documentElement.classList.add('dark'); localStorage.setItem('theme', 'dark'); }
    else { document.documentElement.classList.remove('dark'); localStorage.setItem('theme', 'light'); }
  }, [isDarkMode]);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsLoggedIn(true);
        setUserProfile(prev => ({ ...prev, name: user.displayName || 'User', email: user.email || '', avatar: user.photoURL || 'https://source.unsplash.com/random/200x200?face' }));
      } else {
        setIsLoggedIn(false);
        setUserProfile({ name: '', email: '', avatar: '' });
      }
    });
    return () => unsubscribe();
  }, []);

  const handleNavigate = (page: Page) => { setCurrentPage(page); window.scrollTo(0, 0); };
  const handleLogout = async () => { if(auth) await signOut(auth); handleNavigate(Page.HOME); };
  const handleImageSelected = async (file: File) => {
    const imageUrl = URL.createObjectURL(file); setImage(imageUrl); setPredictState(AppState.SCANNING);
    try {
      const res = await analyzeImage(file); setResult(res); setPredictState(AppState.RESULTS);
      if (isLoggedIn) setPredictionHistory(prev => [{ id: Date.now().toString(), date: new Date().toLocaleDateString(), imageUrl, result: res }, ...prev]);
    } catch { setPredictState(AppState.IDLE); alert("Analysis failed."); }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-900 transition-colors duration-200">
      <Header currentPage={currentPage} onNavigate={handleNavigate} toggleTheme={() => setIsDarkMode(!isDarkMode)} isDarkMode={isDarkMode} isLoggedIn={isLoggedIn} onLogout={handleLogout} />
      <main className="flex-grow">
        {currentPage === Page.HOME && <Home onNavigate={handleNavigate} />}
        {currentPage === Page.ABOUT && <About />}
        {currentPage === Page.LOGIN && <Login onNavigate={handleNavigate} onLogin={() => handleNavigate(Page.HOME)} />}
        {currentPage === Page.SIGNUP && <Signup onNavigate={handleNavigate} onSignup={() => handleNavigate(Page.HOME)} />}
        {currentPage === Page.PROFILE && <UserProfile user={userProfile} history={predictionHistory} onUpdateUser={setUserProfile} />}
        {currentPage === Page.DOCTORS && <div className="container mx-auto px-4 py-12"><DoctorLocator /></div>}
        {currentPage === Page.PREDICTION && (
           <div className="container mx-auto px-4 py-16 max-w-3xl text-center">
             <h1 className="text-3xl font-bold dark:text-white mb-4">Classification of Skin Cancer</h1>
             <button onClick={() => setIsGuideOpen(true)} className="text-primary text-sm font-bold mt-4 underline mb-8 block mx-auto">View ABCDE Guide</button>
             {predictState === AppState.IDLE && <ImageCapture onImageSelected={handleImageSelected} />}
             {predictState === AppState.SCANNING && image && <ScanningOverlay imageUrl={image} />}
             {predictState === AppState.RESULTS && result && image && <ResultsDashboard result={result} onReset={() => { setPredictState(AppState.IDLE); setImage(null); setResult(null); }} imageUrl={image} />}
           </div>
        )}
      </main>
      <Footer />
      <ChatWidget />
      <ABCDEGuide isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </div>
  );
}
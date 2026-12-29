import React, { useState, useEffect } from 'react';
import { Toaster, toast } from 'sonner';
import { 
  Phone, 
  ShieldAlert, 
  Home, 
  Users, 
  Gamepad2, 
  Menu, 
  X, 
  LogOut, 
  User as UserIcon,
  ChevronRight,
  AlertCircle,
  ShoppingBasket,
  Pill,
  Sparkles,
  Truck,
  Send,
  Plus,
  Clock,
  Utensils,
  History,
  CheckCircle2,
  XCircle,
  Upload,
  FileText,
  Camera,
  Save,
  Edit,
  Trash2,
  MessageSquare,
  MapPin,
  Globe,
  Navigation
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { translations, Language } from './translations';
import { 
  auth, 
  signInWithPopup, 
  googleProvider, 
  signOut, 
  onAuthStateChanged, 
  User, 
  db, 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit, 
  Timestamp,
  where,
  updateDoc,
  handleFirestoreError,
  OperationType
} from './firebase';

// --- Types ---
interface EmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  emergencyContacts: EmergencyContact[];
}

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', className = '', icon: Icon, disabled }: any) => {
  const variants: any = {
    primary: 'bg-lavender-400 text-white hover:bg-lavender-500',
    secondary: 'bg-white text-lavender-600 border border-lavender-200 hover:bg-lavender-50',
    danger: 'bg-red-400 text-white hover:bg-red-500',
    outline: 'border-2 border-lavender-300 text-lavender-600 hover:bg-lavender-50',
    ghost: 'text-lavender-500 hover:bg-lavender-50',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-3 px-8 py-4 rounded-3xl font-bold text-xl transition-all active:scale-95 disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {Icon && <Icon size={28} />}
      {children}
    </button>
  );
};

const Card = ({ children, title, icon: Icon, className = '', headerAction }: any) => (
  <div className={`bg-white p-8 rounded-[40px] shadow-sm border border-lavender-100 ${className}`}>
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-4">
        {Icon && <div className="p-3 bg-lavender-50 rounded-2xl text-lavender-500"><Icon size={28} /></div>}
        <h2 className="text-3xl font-black text-slate-800">{title}</h2>
      </div>
      {headerAction}
    </div>
    {children}
  </div>
);

const Greeting = ({ name, t }: { name: string, t: any }) => {
  const [greeting, setGreeting] = useState('');
  
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting(t('morning'));
    else if (hour < 17) setGreeting(t('afternoon'));
    else setGreeting(t('night'));
  }, [t]);

  return (
    <div className="mb-10">
      <div className="flex items-center gap-3 mb-2">
        <Sparkles size={24} className="text-lavender-400" />
        <span className="text-sm font-black text-lavender-400 uppercase tracking-widest">CareBuddy Companion</span>
      </div>
      <h1 className="text-5xl font-black text-slate-900 tracking-tight">{greeting},</h1>
      <p className="text-3xl text-lavender-500 font-bold mt-2">{name}</p>
    </div>
  );
};

const MoodDetector = ({ t }: { t: any }) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [mood, setMood] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (showCamera && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [showCamera, stream]);

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(s);
      setShowCamera(true);
    } catch (err) {
      toast.error('Could not access camera. Please check permissions.');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  };

  const detectMood = async () => {
    if (!videoRef.current) return;
    setIsDetecting(true);

    try {
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      
      // Resize for Gemini (max 768px)
      const MAX_DIM = 768;
      let width = video.videoWidth || 640;
      let height = video.videoHeight || 480;
      
      if (width > height) {
        if (width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        }
      } else {
        if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, width, height);
      const fullDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const base64Data = fullDataUrl.split(',')[1];
      setCapturedImage(fullDataUrl);

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("API Key missing");
      }
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/jpeg",
            },
          },
          {
            text: "Analyze the facial expression in this image. Identify the primary emotion (e.g., Happy, Calm, Sad, Tired, Excited, Anxious) and provide a warm, empathetic, and comforting response suitable for an elderly person. Format: [Mood]: [Response]",
          },
        ],
      });

      setMood(response.text || 'Feeling Good');
      stopCamera();
    } catch (err) {
      console.error(err);
      setMood('Looking wonderful today!');
    } finally {
      setIsDetecting(false);
    }
  };

  return (
    <Card title={t('howAreYou')} icon={Sparkles}>
      <div className="flex flex-col items-center text-center">
        {!showCamera && !mood && (
          <div className="space-y-4">
            <p className="text-xl text-slate-600">{t('letMeSee')}</p>
            <Button onClick={startCamera} icon={Camera}>{t('checkMood')}</Button>
          </div>
        )}

        {showCamera && (
          <div className="w-full max-w-sm space-y-6">
            <div className="relative rounded-[32px] overflow-hidden bg-slate-100 aspect-video border-4 border-lavender-100">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            </div>
            <div className="flex gap-4">
              <Button onClick={detectMood} className="flex-1" disabled={isDetecting}>
                {isDetecting ? t('detecting') : t('capturePhoto')}
              </Button>
              <Button onClick={stopCamera} variant="secondary" icon={X} />
            </div>
          </div>
        )}

        {mood && (
          <div className="space-y-6 py-4 w-full max-w-sm">
            {capturedImage && (
              <div className="relative rounded-[32px] overflow-hidden border-4 border-lavender-100 aspect-video mb-4">
                <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
            )}
            <div className="p-6 bg-lavender-50 rounded-[32px] border border-lavender-100">
              <p className="text-2xl font-bold text-lavender-600 mb-2">{t('observation')}</p>
              <p className="text-xl text-slate-700 leading-relaxed">{mood}</p>
            </div>
            <Button onClick={() => { setMood(null); setCapturedImage(null); }} variant="ghost">{t('checkAgain')}</Button>
          </div>
        )}
      </div>
    </Card>
  );
};

const MedicineManager = ({ user, t }: { user: User; t: any }) => {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [prediction, setPrediction] = useState<{ name: string; frequency: string; mealTiming?: string; timeOfDay?: string[] } | null>(null);
  const [manualEntry, setManualEntry] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualFreq, setManualFreq] = useState('');
  const [manualMealTiming, setManualMealTiming] = useState('post-meal');
  const [manualTimeOfDay, setManualTimeOfDay] = useState<string[]>(['morning']);

  useEffect(() => {
    const q = query(collection(db, 'medicines'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMedicines(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'medicines'));
    return unsubscribe;
  }, [user.uid]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const MAX_DIM = 1024;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          const base64Data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
          
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            throw new Error("API Key missing");
          }
          const ai = new GoogleGenAI({ apiKey });
          const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: [
              {
                inlineData: {
                  data: base64Data,
                  mimeType: "image/jpeg",
                },
              },
              {
                text: "Extract the medicine name, dosage frequency (e.g., '2 times a day'), meal timing (pre-meal or post-meal), and time of day (morning, afternoon, night). Return ONLY a JSON object with fields: 'name', 'frequency', 'mealTiming' (string: 'pre-meal' or 'post-meal'), and 'timeOfDay' (array of strings: 'morning', 'afternoon', 'night').",
              },
            ],
          });

          const text = response.text || '';
          const jsonMatch = text.match(/\{.*\}/s);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            setPrediction(parsed);
          } else {
            toast.error('Could not read prescription. Please enter manually.');
            setManualEntry(true);
          }
          setIsUploading(false);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('AI Error:', error);
      toast.error('Error processing image. Please enter manually.');
      setManualEntry(true);
      setIsUploading(false);
    }
  };

  const saveMedicine = async (name: string, frequency: string, mealTiming: string = 'post-meal', timeOfDay: string[] = ['morning']) => {
    try {
      await addDoc(collection(db, 'medicines'), {
        userId: user.uid,
        name,
        frequency,
        mealTiming,
        timeOfDay,
        createdAt: Timestamp.now()
      });
      setPrediction(null);
      setManualEntry(false);
      setManualName('');
      setManualFreq('');
      setManualMealTiming('post-meal');
      setManualTimeOfDay(['morning']);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'medicines');
    }
  };

  const deleteMedicine = async (id: string) => {
    try {
      await updateDoc(doc(db, 'medicines', id), { deleted: true }); // Simple soft delete for demo
      // In a real app, use deleteDoc
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'medicines');
    }
  };

  return (
    <Card title={t('myMedicines')} icon={Pill}>
      <div className="space-y-4">
        {medicines.filter(m => !m.deleted).map((med) => (
          <div key={med.id} className="flex items-center justify-between p-4 bg-lavender-100 rounded-2xl border border-lavender-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl text-lavender-500"><Pill size={20} /></div>
              <div>
                <p className="font-bold text-slate-900">{med.name}</p>
                <p className="text-sm text-lavender-500">
                  {med.frequency} • {med.mealTiming === 'pre-meal' ? t('preMeal') : t('postMeal')}
                </p>
                <div className="flex gap-1 mt-1">
                  {med.timeOfDay?.map((time: string) => (
                    <span key={time} className="text-[10px] bg-white px-2 py-0.5 rounded-full text-lavender-600 font-bold uppercase">
                      {t(time as any)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <button onClick={() => deleteMedicine(med.id)} className="text-red-400 hover:text-red-600 p-2">
              <Trash2 size={20} />
            </button>
          </div>
        ))}

        {!prediction && !manualEntry && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-lavender-200 rounded-3xl bg-lavender-100/30">
            <input 
              type="file" 
              id="prescription-upload" 
              className="hidden" 
              accept="image/*" 
              onChange={handleFileUpload}
              disabled={isUploading}
            />
            <label 
              htmlFor="prescription-upload" 
              className={`flex flex-col items-center gap-3 cursor-pointer ${isUploading ? 'opacity-50' : 'hover:scale-105'} transition-all`}
            >
              <div className="w-16 h-16 bg-lavender-200 rounded-full flex items-center justify-center text-lavender-500">
                {isUploading ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><Clock size={32} /></motion.div> : <Camera size={32} />}
              </div>
              <span className="font-bold text-lavender-500">{isUploading ? t('readingPrescription') : t('uploadPrescription')}</span>
            </label>
            <button onClick={() => setManualEntry(true)} className="mt-4 text-sm text-lavender-400 hover:text-lavender-500 font-bold">
              {t('orEnterManually')}
            </button>
          </div>
        )}

        {prediction && (
          <div className="p-6 bg-orange-50 rounded-3xl border-2 border-orange-200 space-y-4">
            <h3 className="font-bold text-orange-800 flex items-center gap-2">
              <Sparkles size={20} /> {t('isThisCorrect')}
            </h3>
            <div className="space-y-4">
              <p className="text-lg"><span className="font-bold">{t('medicine')}:</span> {prediction.name}</p>
              <p className="text-lg"><span className="font-bold">{t('frequency')}:</span> {prediction.frequency}</p>
              <p className="text-lg"><span className="font-bold">{t('timing')}:</span> {prediction.mealTiming === 'pre-meal' ? t('preMeal') : t('postMeal')} • {prediction.timeOfDay?.map(t_ => t(t_ as any)).join(', ') || t('morning')}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => saveMedicine(prediction.name, prediction.frequency, prediction.mealTiming || 'post-meal', prediction.timeOfDay || ['morning'])} className="py-3 text-lg bg-orange-500 hover:bg-orange-600">
                {t('yesSave')}
              </Button>
              <Button onClick={() => { setPrediction(null); setManualEntry(true); }} variant="outline" className="py-3 text-lg border-orange-300 text-orange-600">
                {t('noEdit')}
              </Button>
            </div>
          </div>
        )}

        {manualEntry && (
          <div className="p-6 bg-white rounded-3xl border-2 border-lavender-200 space-y-4">
            <h3 className="font-bold text-lavender-800">{t('enterMedDetails')}</h3>
            <div className="space-y-3">
              <input 
                type="text" 
                placeholder={t('medName')} 
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                className="w-full p-4 bg-gray-50 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-lavender-400 outline-none"
              />
              <input 
                type="text" 
                placeholder={t('frequency')} 
                value={manualFreq}
                onChange={(e) => setManualFreq(e.target.value)}
                className="w-full p-4 bg-gray-50 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-lavender-400 outline-none"
              />
              
              <div className="space-y-2">
                <p className="text-sm font-bold text-gray-500">{t('mealTiming')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {['pre-meal', 'post-meal'].map((timing) => (
                    <button
                      key={timing}
                      onClick={() => setManualMealTiming(timing)}
                      className={`p-3 rounded-xl border-2 transition-all font-bold capitalize ${
                        manualMealTiming === timing 
                          ? 'border-lavender-400 bg-lavender-50 text-lavender-600' 
                          : 'border-gray-100 text-gray-400'
                      }`}
                    >
                      {t(timing === 'pre-meal' ? 'preMeal' : 'postMeal')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-bold text-gray-500">{t('timeOfDay')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {['morning', 'afternoon', 'night'].map((time) => (
                    <button
                      key={time}
                      onClick={() => {
                        if (manualTimeOfDay.includes(time)) {
                          setManualTimeOfDay(manualTimeOfDay.filter(t => t !== time));
                        } else {
                          setManualTimeOfDay([...manualTimeOfDay, time]);
                        }
                      }}
                      className={`p-3 rounded-xl border-2 transition-all font-bold capitalize ${
                        manualTimeOfDay.includes(time) 
                          ? 'border-lavender-400 bg-lavender-50 text-lavender-600' 
                          : 'border-gray-100 text-gray-400'
                      }`}
                    >
                      {t(time as any)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => saveMedicine(manualName, manualFreq, manualMealTiming, manualTimeOfDay)} className="py-3 text-lg" disabled={!manualName || !manualFreq || manualTimeOfDay.length === 0}>
                {t('save')}
              </Button>
              <Button onClick={() => setManualEntry(false)} variant="outline" className="py-3 text-lg">
                {t('cancel')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};

// --- Profile Manager ---

const ProfileManager = ({ profile, setProfile, t }: { profile: UserProfile | null, setProfile: any, t: any }) => {
  const [name, setName] = useState(profile?.displayName || '');
  const [contacts, setContacts] = useState<EmergencyContact[]>(profile?.emergencyContacts || []);
  const [isSaving, setIsSaving] = useState(false);

  const addContact = () => {
    if (contacts.length >= 5) return;
    setContacts([...contacts, { name: '', phone: '', relation: '' }]);
  };

  const removeContact = (index: number) => {
    setContacts(contacts.filter((_, i) => i !== index));
  };

  const updateContact = (index: number, field: keyof EmergencyContact, value: string) => {
    const newContacts = [...contacts];
    newContacts[index] = { ...newContacts[index], [field]: value };
    setContacts(newContacts);
  };

  const handleSave = async () => {
    if (!profile) return;
    setIsSaving(true);
    try {
      const updatedProfile = {
        ...profile,
        displayName: name,
        emergencyContacts: contacts.filter(c => c.name && c.phone)
      };
      await setDoc(doc(db, 'users', profile.uid), updatedProfile);
      setProfile(updatedProfile);
      toast.success('Profile updated successfully!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-black text-gray-900">{t('myProfile')}</h2>
      
      <Card title={t('personalInfo')} icon={UserIcon}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-500 mb-1">{t('displayName')}</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-4 bg-gray-50 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-lavender-400 outline-none text-lg font-bold"
            />
          </div>
        </div>
      </Card>

      <Card 
        title={t('emergencyContacts')} 
        icon={Phone}
        headerAction={
          <button 
            onClick={addContact}
            disabled={contacts.length >= 5}
            className="p-2 bg-lavender-100 text-lavender-500 rounded-xl hover:bg-lavender-200 disabled:opacity-50"
          >
            <Plus size={24} />
          </button>
        }
      >
        <div className="space-y-4">
          <p className="text-gray-500 font-medium italic">{t('addEmergencyContacts')}</p>
          {contacts.map((contact, i) => (
            <div key={i} className="p-4 bg-lavender-50 rounded-2xl border border-lavender-100 space-y-3 relative">
              <button 
                onClick={() => removeContact(i)}
                className="absolute top-2 right-2 text-red-400 hover:text-red-600 p-2"
              >
                <Trash2 size={20} />
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input 
                  type="text" 
                  placeholder={t('name')} 
                  value={contact.name}
                  onChange={(e) => updateContact(i, 'name', e.target.value)}
                  className="p-3 bg-white rounded-xl border border-lavender-100 outline-none font-bold"
                />
                <input 
                  type="tel" 
                  placeholder={t('phoneNumber')} 
                  value={contact.phone}
                  onChange={(e) => updateContact(i, 'phone', e.target.value)}
                  className="p-3 bg-white rounded-xl border border-lavender-100 outline-none font-bold"
                />
                <input 
                  type="text" 
                  placeholder={t('relation')} 
                  value={contact.relation}
                  onChange={(e) => updateContact(i, 'relation', e.target.value)}
                  className="p-3 bg-white rounded-xl border border-lavender-100 outline-none font-bold sm:col-span-2"
                />
              </div>
            </div>
          ))}
          {contacts.length === 0 && (
            <div className="text-center py-8 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
              <p className="text-gray-400 font-bold">No contacts added yet.</p>
            </div>
          )}
        </div>
      </Card>

      <Button onClick={handleSave} className="w-full py-5 text-xl" disabled={isSaving}>
        {isSaving ? t('saving') : t('saveChanges')}
      </Button>
    </div>
  );
};

// --- Chatbot ---

const Chatbot = ({ isOpen, onClose, user, t }: { isOpen: boolean, onClose: () => void, user: User, t: any }) => {
  const [messages, setMessages] = useState<{ role: 'user' | 'bot', text: string }[]>([
    { role: 'bot', text: t('chatbotGreeting') }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const quickActions = [
    { label: t('wittyRemark'), prompt: "Give me a clever, witty, and actually funny remark or observation that isn't a cliché dad joke." },
    { label: t('dailyAffirmation'), prompt: "Give me a powerful and genuine affirmation for today, something that feels real and not just fluff." },
    { label: t('guidedBreathing'), prompt: "Guide me through a simple 1-minute deep breathing exercise to center myself." },
    { label: t('feelingLonely'), prompt: "I'm feeling a bit lonely today. Can you talk to me like a real friend?" }
  ];

  const handleSend = async (customPrompt?: string) => {
    const userMessage = customPrompt || input.trim();
    if (!userMessage) return;

    if (!customPrompt) setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsTyping(true);

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("API Key missing");
      }
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { role: 'user', parts: [{ text: `You are CareBuddy, a sophisticated, witty, and deeply compassionate companion for an elderly person. Your goal is to be a genuine friend—avoiding clichés, lame jokes, or robotic responses. Be real, engaging, and actually funny if asked for humor. User says: ${userMessage}` }] }
        ],
        config: {
          systemInstruction: "You are CareBuddy, a warm, witty, and empathetic companion for elderly users. Your tone is gentle yet engaging and intelligent. Avoid medical advice. Crucially, when providing humor, avoid 'dad jokes' or simplistic 'lame' jokes; instead, offer clever observations, witty remarks, or genuinely funny anecdotes that respect the user's intelligence. Be a companion who feels like a real person with a personality.",
        }
      });

      const botText = response.text || t('chatbotFallback');
      setMessages(prev => [...prev, { role: 'bot', text: botText }]);
    } catch (error) {
      console.error("Chatbot error:", error);
      setMessages(prev => [...prev, { role: 'bot', text: t('chatbotError') }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 100, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.9 }}
          className="fixed bottom-24 right-6 w-[90vw] max-w-md h-[60vh] bg-white rounded-[40px] shadow-2xl z-[100] flex flex-col border border-lavender-100 overflow-hidden"
        >
          <div className="bg-lavender-400 p-6 text-white flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <MessageSquare size={24} />
              </div>
              <h3 className="text-xl font-bold">{t('chatbotTitle')}</h3>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
              <X size={24} />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-lavender-50/30 no-scrollbar">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-4 rounded-3xl text-lg ${
                  msg.role === 'user' 
                    ? 'bg-lavender-400 text-white rounded-tr-none' 
                    : 'bg-white text-slate-800 shadow-sm border border-lavender-100 rounded-tl-none'
                }`}>
                  {msg.text}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white p-4 rounded-3xl shadow-sm border border-lavender-100 rounded-tl-none flex gap-1">
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 bg-lavender-400 rounded-full" />
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-2 h-2 bg-lavender-400 rounded-full" />
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-2 h-2 bg-lavender-400 rounded-full" />
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-white border-t border-lavender-100 overflow-x-auto whitespace-nowrap flex gap-2 no-scrollbar">
            {quickActions.map((action, i) => (
              <button
                key={i}
                onClick={() => handleSend(action.prompt)}
                className="px-4 py-2 bg-lavender-100 text-lavender-600 rounded-full text-sm font-bold hover:bg-lavender-200 transition-colors shrink-0"
              >
                {action.label}
              </button>
            ))}
          </div>

          <div className="p-4 bg-white border-t border-lavender-100 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder={t('chatbotPlaceholder')}
              className="flex-1 p-4 bg-lavender-50 rounded-2xl border border-lavender-100 focus:ring-2 focus:ring-lavender-400 outline-none text-lg"
            />
            <button 
              onClick={() => handleSend()}
              disabled={!input.trim() || isTyping}
              className="p-4 bg-lavender-400 text-white rounded-2xl hover:bg-lavender-500 disabled:opacity-50 transition-colors"
            >
              <Send size={24} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [panicActive, setPanicActive] = useState(false);
  const [mealReminder, setMealReminder] = useState<{ type: string; isRetry: boolean } | null>(null);
  const [showMedQuestion, setShowMedQuestion] = useState<{ type: string } | null>(null);
  const [lastPromptedMeal, setLastPromptedMeal] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [language, setLanguage] = useState<Language>('en');
  const [location, setLocation] = useState<{ lat: number; lng: number; locality?: string } | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const t = (key: keyof typeof translations['en'], params?: Record<string, string>) => {
    let text = (translations[language] as any)[key] || (translations['en'] as any)[key];
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{{${k}}}`, v);
      });
    }
    return text;
  };

  const fetchLocality = async (lat: number, lng: number) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      const data = await response.json();
      const address = data.address;
      const locality = address.suburb || address.neighbourhood || address.residential || address.city_district || address.town || address.city || "";
      return locality;
    } catch (error) {
      console.error("Error fetching locality:", error);
      return "";
    }
  };

  const updateLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }
    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords;
        setLocation({ lat, lng });
        
        const locality = await fetchLocality(lat, lng);
        setLocation(prev => prev ? { ...prev, locality } : null);
        
        setIsGettingLocation(false);
      },
      (error) => {
        console.error("Error getting location:", error);
        toast.error("Could not get your location. Please check permissions.");
        setIsGettingLocation(false);
      }
    );
  };

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const maxScroll = 300; 
      const progress = Math.min(scrollY / maxScroll, 1);
      
      // Instant shift: use a more aggressive curve or just linear without transition
      const r = Math.round(230 + (255 - 230) * progress);
      const g = Math.round(225 + (255 - 225) * progress);
      const b = 255;
      
      document.documentElement.style.setProperty('--app-bg-color', `rgb(${r}, ${g}, ${b})`);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Meal Times (Hardcoded for now, could be in profile)
  const MEAL_TIMES = {
    breakfast: "09:00",
    lunch: "13:00",
    dinner: "19:00"
  };

  useEffect(() => {
    const checkMealTime = () => {
      const now = new Date();
      const currentTime = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');
      const todayStr = now.toDateString();

      Object.entries(MEAL_TIMES).forEach(([type, time]) => {
        const promptKey = `${todayStr}-${type}`;
        if (currentTime === time && lastPromptedMeal !== promptKey) {
          setMealReminder({ type, isRetry: false });
          setLastPromptedMeal(promptKey);
        }
      });
    };

    const interval = setInterval(checkMealTime, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, [lastPromptedMeal]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docRef = doc(db, 'users', u.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          const newProfile = {
            uid: u.uid,
            displayName: u.displayName || 'User',
            email: u.email || '',
            photoURL: u.photoURL || '',
            emergencyContacts: [] // Start with empty personal contacts
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error('Login failed', error);
      if (error.code === 'auth/popup-closed-by-user') {
        toast.error('Sign-in window was closed. Please try again without closing the popup.');
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Ignore multiple clicks
      } else if (error.code === 'auth/api-key-not-valid') {
        toast.error('Firebase configuration error. Please contact support.');
      } else {
        toast.error('Login failed: ' + (error.message || 'Unknown error'));
      }
    }
  };

  const handleLogout = () => signOut(auth);

  const triggerPanic = () => {
    setPanicActive(true);
    // In a real app, this would send SMS/Notifications
    console.log('PANIC ALERT SENT TO:', profile?.emergencyContacts);
  };

  const requestHelp = async (type: string) => {
    try {
      await addDoc(collection(db, 'requests'), {
        userId: user.uid,
        type,
        status: 'requested',
        createdAt: Timestamp.now(),
        details: `Request for ${type} assistance.`
      });
      toast.success(`Request for ${type} sent!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'requests');
    }
  };

  const handleMealResponse = async (type: string, response: 'yes' | 'no' | 'skip') => {
    if (response === 'yes') {
      setMealReminder(null);
      setShowMedQuestion({ type });
    } else if (response === 'no') {
      setMealReminder(null);
      // Remind again in 30 mins
      setTimeout(() => {
        setMealReminder({ type, isRetry: true });
      }, 30 * 60 * 1000);
    } else if (response === 'skip') {
      await logMeal(type, 'skipped', false);
      setMealReminder(null);
    }
  };

  const handleMedResponse = async (type: string, taken: boolean) => {
    await logMeal(type, 'consumed', taken);
    setShowMedQuestion(null);
  };

  const logMeal = async (mealType: string, status: string, medicationTaken: boolean) => {
    try {
      await addDoc(collection(db, 'mealLogs'), {
        userId: user!.uid,
        mealType,
        status,
        medicationTaken,
        timestamp: Timestamp.now()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'mealLogs');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-lavender-50 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-lavender-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-lavender-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-10 rounded-[40px] shadow-xl max-w-md w-full">
          <div className="w-24 h-24 bg-lavender-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldAlert size={48} className="text-lavender-500" />
          </div>
          <h1 className="text-4xl font-black text-gray-900 mb-4">CareBuddy</h1>
          <p className="text-xl text-gray-600 mb-8">Your friendly assistant for a safe and happy life.</p>
          <Button onClick={handleLogin} className="w-full py-6 text-2xl">
            Sign In with Google
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans text-slate-800" style={{ backgroundColor: 'var(--app-bg-color, rgb(230, 225, 255))' }}>
      <Toaster position="top-center" richColors />
      {/* Navigation */}
      <nav className="bg-white px-8 py-6 shadow-sm flex items-center justify-between sticky top-0 z-50">
        <button onClick={() => setIsMenuOpen(true)} className="p-3 hover:bg-lavender-50 rounded-2xl transition-colors">
          <Menu size={36} className="text-lavender-500" />
        </button>
        <h1 className="text-3xl font-black text-lavender-500 tracking-tight">CareBuddy</h1>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 bg-lavender-50 px-3 py-2 rounded-xl border border-lavender-100">
            <Globe size={20} className="text-lavender-500" />
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="bg-transparent text-sm font-bold focus:outline-none cursor-pointer"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="es">Español</option>
            </select>
          </div>
          <img src={user.photoURL || ''} className="w-12 h-12 rounded-full border-2 border-lavender-100" />
        </div>
      </nav>

      {/* Side Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 bg-black/40 z-[60]"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="fixed inset-y-0 left-0 w-80 bg-white z-[70] p-6 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-bold">{t('menu')}</h2>
                <button onClick={() => setIsMenuOpen(false)}><X size={32} /></button>
              </div>
              <div className="space-y-4">
                <MenuLink icon={Home} label={t('home')} onClick={() => { setActiveTab('dashboard'); setIsMenuOpen(false); }} />
                <MenuLink icon={Gamepad2} label={t('games')} onClick={() => { setActiveTab('games'); setIsMenuOpen(false); }} />
                <MenuLink icon={Users} label={t('community')} onClick={() => { setActiveTab('community'); setIsMenuOpen(false); }} />
                <MenuLink icon={History} label={t('history')} onClick={() => { setActiveTab('history'); setIsMenuOpen(false); }} />
                <MenuLink icon={UserIcon} label={t('profile')} onClick={() => { setActiveTab('profile'); setIsMenuOpen(false); }} />
                
                <div className="sm:hidden pt-4 border-t border-gray-100">
                  <p className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">{t('language')}</p>
                  <div className="flex gap-2 flex-wrap">
                    {(['en', 'hi', 'kn', 'es'] as Language[]).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => setLanguage(lang)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${language === lang ? 'bg-lavender-500 text-white shadow-md' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                      >
                        {lang === 'en' ? 'EN' : lang === 'hi' ? 'HI' : lang === 'kn' ? 'KN' : 'ES'}
                      </button>
                    ))}
                  </div>
                </div>

                <hr className="my-6 border-gray-100" />
                <MenuLink icon={LogOut} label={t('signOut')} onClick={handleLogout} className="text-red-500" />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="p-8 max-w-4xl mx-auto space-y-10 pb-32">
        {activeTab === 'dashboard' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-8">
              <Greeting name={profile?.displayName || 'User'} t={t} />
              
              {/* Panic Button Section */}
              <motion.button
                animate={panicActive ? { scale: [1, 1.1, 1] } : {}}
                transition={{ repeat: Infinity, duration: 0.5 }}
                onClick={triggerPanic}
                className={`w-36 h-36 rounded-full shadow-xl flex flex-col items-center justify-center transition-colors ${panicActive ? 'bg-red-500' : 'bg-red-400'} border-8 border-white shrink-0`}
              >
                <AlertCircle size={40} className="text-white mb-1" />
                <span className="text-white font-black text-xl">SOS</span>
              </motion.button>
            </div>

            {/* Mood Detector */}
            <MoodDetector t={t} />

            {/* Medicines Section */}
            <MedicineManager user={user} t={t} />

            {/* Housekeeping */}
            <Card title={t('dailyAssistance')} icon={Sparkles}>
              <div className="grid grid-cols-2 gap-6 mb-8">
                <SupportButton 
                  icon={ShoppingBasket} 
                  label={t('groceries')} 
                  onClick={() => window.open('https://blinkit.com', '_blank')} 
                />
                <SupportButton 
                  icon={Pill} 
                  label={t('medicine')} 
                  onClick={() => window.open('https://www.1mg.com', '_blank')} 
                />
                <SupportButton 
                  icon={Home} 
                  label={t('cleaning')} 
                  onClick={() => window.open('https://snabbit.com', '_blank')} 
                />
                <SupportButton 
                  icon={Truck} 
                  label={t('errands')} 
                  onClick={() => window.open('https://porter.in', '_blank')} 
                />
              </div>
              <RecentRequests user={user} t={t} />
            </Card>
          </>
        )}

        {activeTab === 'games' && <GamesSection t={t} />}
        {activeTab === 'community' && <CommunitySection user={user} t={t} />}
        {activeTab === 'history' && <MealHistory user={user} t={t} />}
        {activeTab === 'profile' && <ProfileManager profile={profile} setProfile={setProfile} t={t} />}
      </main>

      {/* Meal Reminder Modal */}
      <AnimatePresence>
        {mealReminder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] p-8 shadow-2xl max-w-sm w-full relative z-[110] text-center"
            >
              <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6 text-orange-600">
                <Utensils size={40} />
              </div>
              <h2 className="text-3xl font-black mb-2 capitalize">{t('mealTime', { type: t(mealReminder.type as any) })}</h2>
              <p className="text-xl text-gray-600 mb-8">{t('finishedMeal', { type: t(mealReminder.type as any) })}</p>
              
              <div className="space-y-3">
                <Button onClick={() => handleMealResponse(mealReminder.type, 'yes')} className="w-full py-5 text-xl">
                  {t('yesFinished')}
                </Button>
                <Button onClick={() => handleMealResponse(mealReminder.type, 'no')} variant="secondary" className="w-full py-5 text-xl">
                  {t('noNotYet')}
                </Button>
                {mealReminder.isRetry && (
                  <Button onClick={() => handleMealResponse(mealReminder.type, 'skip')} variant="outline" className="w-full py-5 text-xl border-gray-300 text-gray-500">
                    {t('skipMeal')}
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Medication Question Modal */}
      <AnimatePresence>
        {showMedQuestion && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] p-8 shadow-2xl max-w-sm w-full relative z-[110] text-center"
            >
              <div className="w-20 h-20 bg-lavender-100 rounded-full flex items-center justify-center mx-auto mb-6 text-lavender-500">
                <Pill size={40} />
              </div>
              <h2 className="text-2xl font-black mb-2">{t('medicationCheck')}</h2>
              <p className="text-lg text-gray-600 mb-8">{t('didYouTakeMeds', { type: t(showMedQuestion.type as any) })}</p>
              
              <div className="grid grid-cols-2 gap-4">
                <Button onClick={() => handleMedResponse(showMedQuestion.type, true)} className="py-5 text-xl">
                  {t('yes')}
                </Button>
                <Button onClick={() => handleMedResponse(showMedQuestion.type, false)} variant="danger" className="py-5 text-xl">
                  {t('no')}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Panic Drawer */}
      <AnimatePresence>
        {panicActive && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPanicActive(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100]"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed inset-x-0 bottom-0 bg-white rounded-t-[50px] z-[160] p-10 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="w-20 h-2 bg-gray-200 rounded-full mx-auto mb-8" />
              <div className="text-center mb-10">
                <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
                  <ShieldAlert size={60} />
                </div>
                <h2 className="text-4xl font-black text-red-600 mb-2">{t('panicAlertSent')}</h2>
                <p className="text-xl text-gray-500 font-bold">{t('helpOnWay')}</p>
              </div>
              
              <div className="space-y-6 mb-10">
                <div className="p-6 bg-lavender-50 rounded-3xl border-2 border-lavender-100">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-2xl font-black text-lavender-600 flex items-center gap-3">
                      <MapPin size={28} /> {t('myLocation')}
                    </h3>
                    <Button onClick={updateLocation} variant="secondary" className="py-2 px-4 text-sm" disabled={isGettingLocation}>
                      {isGettingLocation ? t('detecting') : t('getLocation')}
                    </Button>
                  </div>
                  {location ? (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-gray-700">
                          {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                        </p>
                        {location.locality ? (
                          <p className="text-md font-bold text-lavender-600 flex items-center gap-2">
                            <MapPin size={16} /> {location.locality}
                          </p>
                        ) : isGettingLocation ? (
                          <p className="text-sm text-gray-400 italic">{t('detectingLocality')}</p>
                        ) : null}
                      </div>
                      <Button 
                        onClick={() => {
                          const mapsUrl = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
                          console.log("Sharing location:", mapsUrl);
                          toast.success(t('locationShared'));
                        }} 
                        className="w-full py-4 bg-green-500 hover:bg-green-600"
                        icon={Navigation}
                      >
                        {t('shareLocation')}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-gray-400 italic">{t('notAvailable')}</p>
                  )}
                </div>
              </div>
                
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
                <a href="tel:100" className="flex items-center justify-center gap-4 bg-red-500 text-white py-6 rounded-3xl text-2xl font-black shadow-lg hover:bg-red-600 transition-all active:scale-95">
                  <Phone size={32} /> {t('callPolice')}
                </a>
                <a href="tel:102" className="flex items-center justify-center gap-4 bg-orange-500 text-white py-6 rounded-3xl text-2xl font-black shadow-lg hover:bg-orange-600 transition-all active:scale-95">
                  <Phone size={32} /> {t('callAmbulance')}
                </a>
              </div>

              <div className="space-y-4">
                <h3 className="text-2xl font-black text-gray-900 mb-4">{t('emergencyContacts')}</h3>
                {profile?.emergencyContacts.map((contact, i) => (
                  <div key={i} className="flex items-center justify-between p-6 bg-gray-50 rounded-3xl border border-gray-100">
                    <div>
                      <p className="text-2xl font-black text-gray-900">{contact.name}</p>
                      <p className="text-lg text-gray-500 font-bold uppercase tracking-wider">{contact.relation}</p>
                    </div>
                    <a href={`tel:${contact.phone}`} className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center hover:bg-green-200 transition-colors">
                      <Phone size={32} />
                    </a>
                  </div>
                ))}
              </div>

              <Button onClick={() => setPanicActive(false)} variant="ghost" className="w-full mt-10 py-5 text-xl">
                {t('cancel')}
              </Button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Bottom Nav (Mobile) */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-100 p-4 flex justify-around items-center sm:hidden">
        <BottomNavItem icon={Home} label={t('home')} active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
        <BottomNavItem icon={History} label={t('history')} active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
        <BottomNavItem icon={Users} label={t('community')} active={activeTab === 'community'} onClick={() => setActiveTab('community')} />
        <BottomNavItem icon={Gamepad2} label={t('games')} active={activeTab === 'games'} onClick={() => setActiveTab('games')} />
        <BottomNavItem icon={UserIcon} label={t('profile')} active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
      </div>
      {/* Chatbot Button */}
      <button
        onClick={() => setIsChatOpen(true)}
        className="fixed bottom-24 sm:bottom-6 right-6 w-16 h-16 bg-lavender-400 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-lavender-500 transition-all active:scale-95 z-[90]"
      >
        <MessageSquare size={32} />
      </button>

      <Chatbot isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} user={user} t={t} />
    </div>
  );
}

const MenuLink = ({ icon: Icon, label, onClick, className = '' }: any) => (
  <button onClick={onClick} className={`flex items-center gap-4 w-full p-4 rounded-2xl hover:bg-lavender-100 transition-colors text-xl font-semibold ${className}`}>
    <Icon size={28} />
    {label}
  </button>
);

const SupportButton = ({ icon: Icon, label, onClick }: any) => {
  const handleServiceClick = () => {
    let url = '';
    const lowerLabel = label.toLowerCase();
    
    // We use the English keys for logic to be consistent regardless of current language
    // But since we pass the translated label, we should check what the label represents.
    // Better to pass a 'service' key.
    
    if (onClick) {
      onClick();
    }
  };

  return (
    <button 
      onClick={handleServiceClick}
      className="flex flex-col items-center justify-center p-6 bg-white border-2 border-lavender-100 rounded-3xl hover:border-lavender-400 hover:bg-lavender-50 transition-all group"
    >
      <div className="p-3 bg-lavender-50 rounded-2xl text-lavender-500 group-hover:bg-lavender-500 group-hover:text-white transition-colors mb-2">
        <Icon size={32} />
      </div>
      <span className="font-bold text-gray-700">{label}</span>
    </button>
  );
};

const CommunitySection = ({ user, t }: { user: User, t: any }) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).reverse();
      setMessages(msgs);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'messages'));
    return unsubscribe;
  }, []);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    try {
      await addDoc(collection(db, 'messages'), {
        userId: user.uid,
        userName: user.displayName,
        userPhoto: user.photoURL,
        text: newMessage,
        createdAt: Timestamp.now()
      });
      setNewMessage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'messages');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-black text-gray-900">{t('communityChat')}</h2>
      <div className="bg-white rounded-[40px] shadow-xl p-6 h-[500px] flex flex-col border border-lavender-100">
        <div className="flex-1 overflow-y-auto space-y-4 mb-4 p-2 scrollbar-hide">
          {messages.map((msg) => (
            <ChatMessage 
              key={msg.id} 
              name={msg.userName} 
              text={msg.text} 
              isMe={msg.userId === user.uid} 
              photo={msg.userPhoto}
              t={t}
            />
          ))}
        </div>
        <form onSubmit={sendMessage} className="flex gap-3">
          <input 
            type="text" 
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={t('saySomethingNice')} 
            className="flex-1 bg-gray-100 rounded-2xl px-6 py-4 text-lg focus:outline-none focus:ring-4 focus:ring-lavender-100 transition-all"
          />
          <button type="submit" className="bg-lavender-500 text-white p-4 rounded-2xl hover:bg-lavender-600 transition-all active:scale-90">
            <Send size={28} />
          </button>
        </form>
      </div>
    </div>
  );
};

const ChatMessage = ({ name, text, isMe, photo, t }: any) => (
  <div className={`flex gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
    {!isMe && <img src={photo} className="w-10 h-10 rounded-full mt-auto" />}
    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
      <span className="text-xs font-bold text-gray-400 mb-1 px-2">{isMe ? t('you') : name}</span>
      <div className={`max-w-[260px] p-4 rounded-3xl text-lg shadow-sm ${isMe ? 'bg-lavender-500 text-white rounded-br-none' : 'bg-gray-100 text-gray-800 rounded-tl-none'}`}>
        {text}
      </div>
    </div>
  </div>
);

const GamesSection = ({ t }: { t: any }) => {
  const [activeGame, setActiveGame] = useState<string | null>(null);

  if (activeGame === 'tictactoe') return <TicTacToe onBack={() => setActiveGame(null)} t={t} />;

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-black text-gray-900">{t('funAndGames')}</h2>
      <div className="grid grid-cols-1 gap-6">
        <GameCard 
          title={t('ticTacToe')} 
          description={t('ticTacToeDesc')} 
          color="bg-purple-500" 
          onPlay={() => setActiveGame('tictactoe')}
          t={t}
        />
        <GameCard 
          title={t('memoryMatch')} 
          description={t('memoryMatchDesc')} 
          color="bg-orange-500" 
          t={t}
        />
        <GameCard 
          title={t('snake')} 
          description={t('snakeDesc')} 
          color="bg-green-500" 
          t={t}
        />
      </div>
    </div>
  );
};

const BottomNavItem = ({ icon: Icon, label, active, onClick }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center gap-1 ${active ? 'text-lavender-500' : 'text-gray-400'}`}>
    <Icon size={24} />
    <span className="text-xs font-bold">{label}</span>
  </button>
);

const GameCard = ({ title, description, color, onPlay, t }: any) => (
  <div className="bg-white p-6 rounded-3xl shadow-md border border-gray-100 flex items-center justify-between">
    <div className="flex items-center gap-4">
      <div className={`w-16 h-16 ${color} rounded-2xl flex items-center justify-center text-white`}>
        <Gamepad2 size={32} />
      </div>
      <div>
        <h3 className="text-xl font-bold">{title}</h3>
        <p className="text-gray-500">{description}</p>
      </div>
    </div>
    <Button onClick={onPlay} variant="secondary" className="px-4 py-2 text-sm">{t('playNow')}</Button>
  </div>
);

const RecentRequests = ({ user, t }: { user: User, t: any }) => {
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, 'requests'), 
      where('userId', '==', user.uid), 
      limit(5)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedRequests = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      fetchedRequests.sort((a: any, b: any) => b.createdAt.toMillis() - a.createdAt.toMillis());
      setRequests(fetchedRequests);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'requests'));
    return unsubscribe;
  }, [user.uid]);

  if (requests.length === 0) return null;

  return (
    <div className="mt-6 space-y-3">
      <h3 className="font-bold text-gray-500 uppercase text-xs tracking-widest">{t('recentRequests')}</h3>
      {requests.map((req) => (
        <div key={req.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-lavender-500 animate-pulse" />
            <span className="font-bold capitalize">{t(req.type)}</span>
          </div>
          <span className={`text-xs font-black uppercase px-3 py-1 rounded-full ${
            req.status === 'requested' ? 'bg-lavender-100 text-lavender-700' : 
            req.status === 'accepted' ? 'bg-orange-100 text-orange-700' : 
            'bg-green-100 text-green-700'
          }`}>
            {t(req.status)}
          </span>
        </div>
      ))}
    </div>
  );
};

const MealHistory = ({ user, t }: { user: User, t: any }) => {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, 'mealLogs'),
      where('userId', '==', user.uid),
      limit(20)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedLogs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort in memory to avoid composite index requirement
      fetchedLogs.sort((a: any, b: any) => b.timestamp.toMillis() - a.timestamp.toMillis());
      setLogs(fetchedLogs);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'mealLogs'));
    return unsubscribe;
  }, [user.uid]);

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-black text-gray-900">{t('mealAndMedHistory')}</h2>
      <div className="space-y-4">
        {logs.length === 0 ? (
          <div className="bg-white p-10 rounded-3xl text-center text-gray-500">
            {t('noHistoryYet')}
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="bg-white p-6 rounded-3xl shadow-md border border-lavender-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-2xl ${log.status === 'consumed' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                  {log.status === 'consumed' ? <CheckCircle2 size={28} /> : <XCircle size={28} />}
                </div>
                <div>
                  <h3 className="text-xl font-bold capitalize">{t(log.mealType)}</h3>
                  <p className="text-gray-500">{log.timestamp.toDate().toLocaleString()}</p>
                </div>
              </div>
              <div className="text-right">
                <span className={`block text-sm font-black uppercase mb-1 ${log.status === 'consumed' ? 'text-green-600' : 'text-red-600'}`}>
                  {t(log.status)}
                </span>
                {log.status === 'consumed' && (
                  <span className={`text-xs font-bold px-2 py-1 rounded-lg ${log.medicationTaken ? 'bg-lavender-100 text-lavender-700' : 'bg-gray-100 text-gray-500'}`}>
                    {log.medicationTaken ? t('medicationTaken') : t('medicationNotTaken')}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
const TicTacToe = ({ onBack, t }: any) => {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true);
  
  const calculateWinner = (squares: any[]) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];
    for (let i = 0; i < lines.length; i++) {
      const [a, b, c] = lines[i];
      if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
        return squares[a];
      }
    }
    return null;
  };

  const winner = calculateWinner(board);
  const status = winner 
    ? t('winner', { winner }) 
    : board.every(s => s) 
      ? t('draw') 
      : t('nextPlayer', { player: isXNext ? 'X' : 'O' });

  const handleClick = (i: number) => {
    if (winner || board[i]) return;
    const nextBoard = board.slice();
    nextBoard[i] = isXNext ? 'X' : 'O';
    setBoard(nextBoard);
    setIsXNext(!isXNext);
  };

  return (
    <div className="space-y-6 text-center">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="p-2 bg-white rounded-xl shadow-sm"><X size={24} /></button>
        <h2 className="text-2xl font-bold">{t('ticTacToe')}</h2>
        <div className="w-10" />
      </div>
      <div className="text-2xl font-black text-lavender-500 mb-4">{status}</div>
      <div className="grid grid-cols-3 gap-3 max-w-[300px] mx-auto">
        {board.map((val, i) => (
          <button 
            key={i} 
            onClick={() => handleClick(i)}
            className="w-24 h-24 bg-white rounded-2xl shadow-md text-4xl font-black flex items-center justify-center hover:bg-lavender-50 transition-colors"
          >
            <span className={val === 'X' ? 'text-lavender-500' : 'text-red-500'}>{val}</span>
          </button>
        ))}
      </div>
      <Button onClick={() => { setBoard(Array(9).fill(null)); setIsXNext(true); }} variant="secondary" className="mt-8">
        {t('restartGame')}
      </Button>
    </div>
  );
};

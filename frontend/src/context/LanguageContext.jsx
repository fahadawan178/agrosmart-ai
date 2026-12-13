import { createContext, useContext, useEffect, useState } from 'react';

const dict = {
  en: {
    dashboard: 'Dashboard', farms: 'Farms', fields: 'Fields', crops: 'Crops', weather: 'Weather',
    recommendations: 'Recommendations', disease: 'Disease Screening', irrigation: 'Irrigation',
    assistant: 'AI Assistant', expenses: 'Expenses', harvests: 'Harvests', reports: 'Reports',
    settings: 'Settings', profile: 'Profile', logout: 'Logout', login: 'Login', register: 'Register',
    search: 'Search pages…', add: 'Add', edit: 'Edit', delete: 'Delete', save: 'Save', cancel: 'Cancel',
    welcome: 'Welcome back', notifications: 'Notifications', markAllRead: 'Mark all read',
    noNotifications: 'No notifications yet.', tagline: 'Smart farming, better harvests',
  },
  ur: {
    dashboard: 'ڈیش بورڈ', farms: 'فارم', fields: 'کھیت', crops: 'فصلیں', weather: 'موسم',
    recommendations: 'سفارشات', disease: 'بیماری کی جانچ', irrigation: 'آبپاشی',
    assistant: 'اے آئی اسسٹنٹ', expenses: 'اخراجات', harvests: 'فصل کی کٹائی', reports: 'رپورٹس',
    settings: 'ترتیبات', profile: 'پروفائل', logout: 'لاگ آؤٹ', login: 'لاگ ان', register: 'رجسٹر',
    search: 'صفحات تلاش کریں…', add: 'شامل کریں', edit: 'ترمیم', delete: 'حذف کریں', save: 'محفوظ کریں', cancel: 'منسوخ',
    welcome: 'خوش آمدید', notifications: 'اطلاعات', markAllRead: 'سب پڑھا ہوا نشان لگائیں',
    noNotifications: 'ابھی کوئی اطلاع نہیں۔', tagline: 'سمارٹ کھیتی، بہتر فصل',
  },
};

const LanguageContext = createContext(null);
export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => localStorage.getItem('agrosmart_language') || 'en');
  const setLanguage = (lang) => { setLanguageState(lang); localStorage.setItem('agrosmart_language', lang); };
  useEffect(() => {
    document.documentElement.lang = language === 'ur' ? 'ur' : 'en';
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
  }, [language]);
  const t = (key) => dict[language]?.[key] || dict.en[key] || key;
  return <LanguageContext.Provider value={{ language, setLanguage, t, isUrdu: language === 'ur' }}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);

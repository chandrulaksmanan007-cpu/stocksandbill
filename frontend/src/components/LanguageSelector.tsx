import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../i18n/translations';

interface LanguageSelectorProps {
  compact?: boolean;
}

export default function LanguageSelector({ compact = false }: LanguageSelectorProps) {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="inline-flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 shadow-xs">
      <Globe className="w-4 h-4 text-indigo-600 flex-shrink-0" />
      <select
        aria-label="Select Language"
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className="text-xs font-medium text-gray-700 bg-transparent focus:outline-none cursor-pointer"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {compact ? lang.nativeName : `${lang.nativeName} (${lang.name})`}
          </option>
        ))}
      </select>
    </div>
  );
}

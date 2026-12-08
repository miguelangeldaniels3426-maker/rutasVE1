import React, {useEffect, useRef, useState} from 'react';
import {MapPin} from 'lucide-react';
import {VENEZUELA_CITIES} from '../data/venezuelaCities';

interface CityAutocompleteProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  excludeCity?: string;
}

export const CityAutocomplete: React.FC<CityAutocompleteProps> = ({
  id,
  label,
  placeholder,
  value,
  onChange,
  excludeCity,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const query = value.trim().toLowerCase();
  const filtered = VENEZUELA_CITIES.filter((city) => {
    if (excludeCity && city.nombre.toLowerCase() === excludeCity.trim().toLowerCase()) {
      return false;
    }
    if (!query) return true;
    return (
      city.nombre.toLowerCase().includes(query) ||
      city.estado.toLowerCase().includes(query)
    );
  });

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-slate-500 mb-1"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <MapPin
          className="pointer-events-none absolute left-3 h-4 w-4 text-[#0077B6]"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          autoComplete="off"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0077B6] focus:bg-white focus:outline-none"
        />
      </div>

      {isOpen && filtered.length > 0 && (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {filtered.map((city) => (
            <li key={city.nombre}>
              <button
                type="button"
                onClick={() => {
                  onChange(city.nombre);
                  setIsOpen(false);
                }}
                className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {city.nombre}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {city.estado} · {city.terminal}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

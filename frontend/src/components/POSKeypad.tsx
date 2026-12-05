import { Delete } from 'lucide-react';

interface POSKeypadProps {
  onInput: (value: string) => void;
  onBackspace: () => void;
  onToggleSign?: () => void;
}

const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '±'];

export default function POSKeypad({ onInput, onBackspace, onToggleSign }: POSKeypadProps) {
  const handleClick = (key: string) => {
    if (key === '±') {
      onToggleSign?.();
    } else {
      onInput(key);
    }
  };

  return (
    <div className="grid grid-cols-4 gap-2">
      {keys.map((key) => (
        <button
          key={key}
          onClick={() => handleClick(key)}
          className="bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-gray-800 font-semibold text-lg rounded-lg py-4 transition-colors"
        >
          {key}
        </button>
      ))}
      <button
        onClick={onBackspace}
        className="bg-amber-100 hover:bg-amber-200 active:bg-amber-300 text-amber-800 font-semibold rounded-lg py-4 transition-colors flex items-center justify-center"
      >
        <Delete className="w-5 h-5" />
      </button>
    </div>
  );
}

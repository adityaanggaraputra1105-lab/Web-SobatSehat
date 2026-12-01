import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  isVisible: boolean;
  onClose: () => void;
}

export default function Toast({ message, type, isVisible, onClose }: ToastProps) {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(onClose, 4000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  const config = {
    success: {
      icon: <CheckCircle2 className="text-emerald-500" size={20} />,
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
      title: 'Berhasil'
    },
    error: {
      icon: <AlertCircle className="text-rose-500" size={20} />,
      bg: 'bg-rose-50',
      border: 'border-rose-100',
      title: 'Terjadi Kesalahan'
    },
    info: {
      icon: <Info className="text-blue-500" size={20} />,
      bg: 'bg-blue-50',
      border: 'border-blue-100',
      title: 'Informasi'
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="fixed bottom-8 right-8 z-[100] max-w-sm w-full"
        >
          <div className={`${config[type].bg} border ${config[type].border} p-5 rounded-[24px] shadow-2xl flex gap-4 pr-12 relative`}>
            <div className="flex-shrink-0 mt-0.5">
              {config[type].icon}
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-1">
                {config[type].title}
              </p>
              <p className="text-sm font-bold text-slate-800 leading-relaxed">
                {message}
              </p>
            </div>
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

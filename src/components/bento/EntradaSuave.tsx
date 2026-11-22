'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

/** El contenido de la pantalla entra subiendo apenas, suave. */
export function EntradaSuave({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {children}
    </motion.div>
  );
}

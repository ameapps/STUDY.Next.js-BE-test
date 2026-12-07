'use client';

import { useState } from 'react';

export default function BottoneMossa() {
  const [loading, setLoading] = useState(false);

  const inviaMossa = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/mossa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          partitaId: '123',
          cartaGiocata: '7_denari',
        }),
      });

      if (!response.ok) {
        throw new Error(`Errore HTTP: ${response.status}`);
      }

      const data = await response.json();
      console.log('Risposta dal backend Next.js:', data); // { ok: true }
    } catch (error) {
      console.error('Errore durante la chiamata:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={inviaMossa}
      disabled={loading}
      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
    >
      {loading ? 'Invio in corso...' : 'Gioca Carta'}
    </button>
  );
}

// Member 2: garment photo with a placeholder when the image is missing or fails to load.
import React, { useState } from 'react';
import { Shirt } from 'lucide-react';

export default function GarmentThumb({ src, alt, className = '' }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`flex items-center justify-center bg-[#FFF5EB] text-[#E9C7B7] ${className}`}>
        <Shirt className="w-6 h-6" />
      </div>
    );
  }
  return <img src={src} alt={alt} onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}

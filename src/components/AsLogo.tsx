import React from 'react';
import logoImg from '../logo.png';

interface AsLogoProps {
  className?: string;
  size?: number | string;
  showText?: boolean;
}

export function AsLogo({ className = '', size = '100%', showText = true }: AsLogoProps) {
  const widthVal = typeof size === 'number' ? `${size}px` : size;
  const heightVal = typeof size === 'number' ? `${size / 1.63057}px` : 'auto';

  const style = {
    width: widthVal,
    height: heightVal,
  };

  return (
    <img
      src={logoImg}
      alt="AS Engineering Work Logo"
      style={style}
      className={`object-contain select-none shrink-0 ${className}`}
      referrerPolicy="no-referrer"
    />
  );
}

import React from 'react';
import { generateArtworkSvgDataUrl } from '../../utils/artworks';

interface ArtefactThumbnailProps {
  artworkKey?: string;
  imageDataUrl?: string;
  title: string;
  className?: string;
}

export const ArtefactThumbnail: React.FC<ArtefactThumbnailProps> = ({
  artworkKey,
  imageDataUrl,
  title,
  className = 'w-12 h-9 rounded-md object-cover',
}) => {
  const src = imageDataUrl || generateArtworkSvgDataUrl(artworkKey, title);
  return <img src={src} alt={title} className={`border border-sandstone-200 dark:border-ink-700 ${className}`} />;
};

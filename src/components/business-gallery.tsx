type GalleryImage = { id: string; imageUrl: string; altText: string };

export function BusinessGallery({ images }: { images: GalleryImage[] }) {
  return <div className="gallery-grid">{images.map((image) => {
    let src: string;
    if (/^\/uploads\/[a-f0-9]{36}\.(jpg|png|webp)$/.test(image.imageUrl)) src = image.imageUrl;
    else try {
      const parsed = new URL(image.imageUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      src = parsed.toString();
    } catch { return null; }
    return <figure className="gallery-item" key={image.id}>
      {/* Public images load in the visitor's browser; the server never fetches user supplied URLs. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={image.altText} width={800} height={600} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      <figcaption>{image.altText}</figcaption>
    </figure>;
  })}</div>;
}

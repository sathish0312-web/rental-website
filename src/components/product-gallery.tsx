"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ProductGallery({
  images,
  title,
  placeholderIcon,
}: {
  images: string[];
  title: string;
  placeholderIcon: string;
}) {
  const t = useTranslations("ProductDetails");
  const [selected, setSelected] = useState(0);
  const [failedImages, setFailedImages] = useState<number[]>([]);
  const activeImage = images[selected];
  const showImage =
    activeImage !== undefined && !failedImages.includes(selected);

  function markImageFailed(index: number) {
    setFailedImages((current) =>
      current.includes(index) ? current : [...current, index],
    );
  }

  return (
    <div>
      <div className="customer-gallery-stage relative grid aspect-[4/3] overflow-hidden rounded-[22px] bg-[#e8efeb] sm:aspect-[5/4]">
        {showImage ? (
          <Image
            src={activeImage}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 55vw"
            unoptimized
            className="customer-gallery-image object-contain"
            onError={() => markImageFailed(selected)}
          />
        ) : (
          <span
            aria-label={title}
            className="grid place-items-center text-8xl"
            role="img"
          >
            {placeholderIcon}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => setSelected(index)}
              aria-label={t("viewPhoto", { index: index + 1 })}
              aria-pressed={selected === index}
              className={`relative size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-[#f2f4f7] ${
                selected === index
                  ? "border-[#315f49]"
                  : "border-transparent"
              }`}
            >
              {!failedImages.includes(index) && (
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="64px"
                  unoptimized
                  className="object-cover"
                  onError={() => markImageFailed(index)}
                />
              )}
              {failedImages.includes(index) && (
                <span aria-hidden="true" className="grid size-full place-items-center">
                  {placeholderIcon}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

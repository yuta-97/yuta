"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import Image from "next/image";
import type { Screenshot } from "@/data/case-studies";

type Props = {
  screenshots: Screenshot[];
};

const ScreenshotGallery = ({ screenshots }: Props) => {
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const backdropPressedRef = useRef(false);
  const isOpen = selectedImage !== null;

  useEffect(() => {
    if (!isOpen) return;

    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (dialog && !dialog.open) dialog.showModal();

    return () => {
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [isOpen]);

  const isBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    const target = event.target as HTMLElement;
    return (
      target === event.currentTarget ||
      target.hasAttribute("data-dialog-backdrop")
    );
  };

  // Native modal dialogs hand Tab over to the browser UI at the ends.
  // Wrap focus so it keeps cycling inside the dialog.
  const trapTab = (event: KeyboardEvent<HTMLDialogElement>) => {
    const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not([disabled])",
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;

    const active = document.activeElement;
    if (
      event.shiftKey &&
      (active === first || active === event.currentTarget)
    ) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const showPrevious = () =>
    setSelectedImage(current =>
      current === null
        ? null
        : current > 0
          ? current - 1
          : screenshots.length - 1,
    );

  const showNext = () =>
    setSelectedImage(current =>
      current === null
        ? null
        : current < screenshots.length - 1
          ? current + 1
          : 0,
    );

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {screenshots.map((screenshot, index) => (
          <button
            key={screenshot.url}
            type="button"
            onClick={event => {
              triggerRef.current = event.currentTarget;
              setSelectedImage(index);
            }}
            className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:-translate-y-0.5 hover:border-cyan-600 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900"
            aria-label={`${screenshot.caption} 크게 보기`}
          >
            <span className="relative block aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800">
              <Image
                src={screenshot.url}
                alt={screenshot.caption}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            </span>
            <span className="block px-4 py-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {screenshot.caption}
            </span>
          </button>
        ))}
      </div>

      {selectedImage !== null && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-slate-950/95 p-4 sm:p-6"
          onClose={() => setSelectedImage(null)}
          onMouseDown={event => {
            backdropPressedRef.current = isBackdrop(event);
          }}
          onMouseUp={event => {
            if (!isBackdrop(event)) backdropPressedRef.current = false;
          }}
          onClick={event => {
            if (backdropPressedRef.current && isBackdrop(event)) {
              setSelectedImage(null);
            }
            backdropPressedRef.current = false;
          }}
          onKeyDown={event => {
            if (event.key === "ArrowLeft") showPrevious();
            if (event.key === "ArrowRight") showNext();
            if (event.key === "Tab") trapTab(event);
          }}
        >
          <div
            data-dialog-backdrop
            className="flex min-h-full items-center justify-center"
          >
            <div className="w-full max-w-6xl py-2">
              <div className="mb-4 flex items-center justify-between gap-4 text-white">
                <h2 id={titleId} className="font-semibold">
                  {screenshots[selectedImage].caption}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/30 text-2xl hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
                  aria-label="이미지 크게 보기 닫기"
                >
                  ×
                </button>
              </div>

              <div className="relative h-[65vh] max-h-[720px] min-h-64 overflow-hidden rounded-xl bg-black">
                <Image
                  src={screenshots[selectedImage].url}
                  alt={screenshots[selectedImage].caption}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={showPrevious}
                  className="rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
                >
                  ← 이전
                </button>
                <span className="text-sm text-slate-300">
                  {selectedImage + 1} / {screenshots.length}
                </span>
                <button
                  type="button"
                  onClick={showNext}
                  className="rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
                >
                  다음 →
                </button>
              </div>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
};

export default ScreenshotGallery;

import React, { useEffect, useRef, useState } from "react";
import "./AuthCarousel.scss";

const LOCAL_IMAGES = [
  "/images/auth-carousel/slide-1.png",
  "/images/auth-carousel/slide-2.png",
  "/images/auth-carousel/slide-3.png",
  "/images/auth-carousel/slide-4.png",
  "/images/auth-carousel/slide-5.png",
];

const QUOTES = [
  { text: "记录每一个灵感，让思想持续生长。", attribution: "NotePartner" },
  { text: "协作让笔记不再孤单，知识在碰撞中进化。", attribution: "NotePartner" },
  { text: "结构化整理，让信息触手可及。", attribution: "NotePartner" },
  { text: "从碎片到体系，构建你的第二大脑。", attribution: "NotePartner" },
  { text: "随时随地，捕捉值得记住的一切。", attribution: "NotePartner" },
];

const INTERVAL_MS = 6000;

const AuthCarousel: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const isVisibleRef = useRef(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          isVisibleRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(container);

    const timer = setInterval(() => {
      if (isVisibleRef.current && document.visibilityState === "visible") {
        setActiveIndex((prev) => (prev + 1) % LOCAL_IMAGES.length);
      }
    }, INTERVAL_MS);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);

  return (
    <div ref={containerRef} className="auth-carousel" aria-hidden="true">
      {LOCAL_IMAGES.map((src, index) => (
        <img
          key={index}
          src={src}
          alt={`登录背景图 ${index + 1}`}
          className={`auth-carousel__image ${
            index === activeIndex ? "auth-carousel__image--active" : ""
          }`}
          loading={index === 0 ? "eager" : "lazy"}
        />
      ))}
      <div className="auth-carousel__gradient" />
      <div className="auth-carousel__vignette" />
      <div className="auth-carousel__content">
        <p className="auth-carousel__quote">{QUOTES[activeIndex]?.text}</p>
        <p className="auth-carousel__attribution">
          {QUOTES[activeIndex]?.attribution}
        </p>
      </div>
      <div className="auth-carousel__indicators">
        {LOCAL_IMAGES.map((_, index) => (
          <button
            key={index}
            type="button"
            className={`auth-carousel__dot ${
              index === activeIndex ? "auth-carousel__dot--active" : ""
            }`}
            aria-label={`切换到第 ${index + 1} 张背景图`}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </div>
  );
};

export default AuthCarousel;

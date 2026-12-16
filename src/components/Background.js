import React, { useEffect, useRef, useState } from "react";
import poster from "../damascus.jpg";

// One shared background for the whole app, so the video doesn't restart on every route change.
export default function Background() {
  const videoRef = useRef(null);
  const [reduceMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const onVisibility = () => (document.hidden ? video.pause() : video.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <div className="app-background" aria-hidden="true">
      {reduceMotion ? (
        <img src={poster} alt="" />
      ) : (
        <video ref={videoRef} autoPlay muted loop playsInline preload="auto" poster={poster}>
          <source src="/damascus.mp4" type="video/mp4" />
        </video>
      )}
    </div>
  );
}

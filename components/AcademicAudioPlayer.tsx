"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX, RotateCcw, Loader2 } from "lucide-react";

interface AcademicAudioPlayerProps {
  src: string;
  title?: string;
  subtitle?: string;
  className?: string;
  autoPlay?: boolean;
  onEnded?: () => void;
}

export default function AcademicAudioPlayer({
  src,
  title = "Bài Nghe Audio (Listening Audio)",
  subtitle = "IELTS Academic Recording",
  className = "",
  autoPlay = false,
  onEnded,
}: AcademicAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
      setIsLoading(false);
      if (autoPlay) {
        audio.play().catch(() => setIsPlaying(false));
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      onEnded?.();
    };

    const handleWaiting = () => setIsLoading(true);
    const handleCanPlay = () => setIsLoading(false);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
    };
  }, [src, autoPlay, onEnded]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch((e) => console.error("Playback failed:", e));
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const bar = progressBarRef.current;
    const audio = audioRef.current;
    if (!bar || !audio || !duration) return;

    const rect = bar.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const newPercentage = clickX / rect.width;
    const newTime = newPercentage * duration;

    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = newVol;
      audioRef.current.muted = newVol === 0;
    }
    setIsMuted(newVol === 0);
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    const nextMuted = !isMuted;
    audioRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleRestart = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    audioRef.current.play().catch(() => {});
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      className={`p-4 md:p-5 bg-[#fff8f5] rounded-2xl border border-[#d8c2b6] shadow-xs flex flex-col gap-3 transition-all ${className}`}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Top Row: Play/Pause Button + Title & Animated Waveform + Volume */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            disabled={isLoading && !duration}
            className="w-11 h-11 flex items-center justify-center bg-[#6d3807] hover:bg-[#8a4f1e] active:scale-95 text-white rounded-full transition-all shadow-sm shrink-0"
            title={isPlaying ? "Tạm dừng" : "Phát âm thanh"}
          >
            {isLoading && !duration ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-white" />
            ) : (
              <Play className="w-5 h-5 fill-white ml-0.5" />
            )}
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-headline font-bold text-sm text-[#6d3807]">{title}</span>
              {/* Animated Waveform Equalizer from Stitch */}
              {isPlaying && (
                <div className="flex items-end gap-0.5 h-4 px-1.5 py-0.5 rounded-full bg-[#f9ebe4]">
                  <span className="w-1 bg-[#004d5e] rounded-full animate-waveform-1"></span>
                  <span className="w-1 bg-[#004d5e] rounded-full animate-waveform-2"></span>
                  <span className="w-1 bg-[#004d5e] rounded-full animate-waveform-3"></span>
                  <span className="w-1 bg-[#004d5e] rounded-full animate-waveform-4"></span>
                  <span className="w-1 bg-[#004d5e] rounded-full animate-waveform-5"></span>
                </div>
              )}
            </div>
            <p className="text-xs text-[#52443a] font-medium">{subtitle}</p>
          </div>
        </div>

        {/* Right Tools: Replay + Volume Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRestart}
            className="p-2 text-[#52443a] hover:text-[#6d3807] hover:bg-[#f9ebe4] rounded-lg transition-colors"
            title="Nghe lại từ đầu"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="text-[#52443a] hover:text-[#6d3807] p-1.5 rounded-lg transition-colors"
              title={isMuted ? "Bật âm thanh" : "Tắt tiếng"}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[#ba1a1a]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="w-16 accent-[#6d3807] h-1.5 bg-[#ede0d9] rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Bottom Row: Seeking Progress Bar & Monospaced Timers */}
      <div className="space-y-1.5 pt-1">
        <div
          ref={progressBarRef}
          onClick={handleSeek}
          className="relative w-full h-2 bg-[#ede0d9] rounded-full overflow-hidden cursor-pointer group"
        >
          <div
            className="absolute top-0 left-0 h-full bg-[#6d3807] group-hover:bg-[#8a4f1e] transition-all duration-75 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-xs font-mono text-[#52443a] tabular-nums">
          <span className="font-semibold text-[#6d3807]">{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
        </div>
      </div>
    </div>
  );
}

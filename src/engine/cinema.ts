import type { Scene } from 'three';
import type { CameraRail } from './cameraRail';
import type { createPalette } from './materials';
import { DT, clamp } from './physics';

export interface CinemaBeat {
  start: number;
  title: string;
  dark?: boolean;
  paragraph: string;
  captions: [offset: number, text: string][];
}

export interface CinemaAudioSpec {
  voiceover: string;
  music?: string;
  musicVolume?: number;
}

export interface CinemaTourSpec {
  id: string;
  track: number;
  title: string;
  duration: number;
  audio?: CinemaAudioSpec;
  beats: CinemaBeat[];
  glossary: Record<string, string>;
  rail: CameraRail;
  mount(
    scene: Scene,
    palette: ReturnType<typeof createPalette>,
  ): {
    draw(t: number): void;
    dispose(): void;
  };
}

export type Speed = 0.5 | 1 | 1.5;

export class Timeline {
  private ticks = 0;
  playing = false;
  speed: Speed = 1;
  voiceoverMode = false;
  constructor(readonly tour: CinemaTourSpec) {}
  get time() {
    return this.ticks * DT;
  }
  get beatIndex() {
    const next = this.tour.beats.findIndex((b) => b.start > this.time);
    return (next < 0 ? this.tour.beats.length : next) - 1;
  }
  get caption() {
    const beat = this.tour.beats[this.beatIndex];
    let text = '';
    for (const [offset, line] of beat.captions) {
      if (this.time < beat.start + offset) break;
      text = line;
    }
    return text;
  }
  play() {
    if (this.time >= this.tour.duration) this.seek(0);
    this.playing = true;
  }
  pause() {
    this.playing = false;
  }
  seek(t: number) {
    this.ticks = clamp(t, 0, this.tour.duration) / DT;
    if (this.time >= this.tour.duration) this.pause();
  }
  jumpToBeat(i: number) {
    const beat = this.tour.beats[i];
    if (beat) this.seek(beat.start);
  }
  setSpeed(speed: Speed) {
    this.speed = speed;
  }
  toggleVoiceoverMode() {
    this.voiceoverMode = !this.voiceoverMode;
  }
  step() {
    if (!this.playing) return;
    this.ticks += this.speed;
    if (this.time >= this.tour.duration) this.seek(this.tour.duration);
  }
}

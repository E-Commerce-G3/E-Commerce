interface Player {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
}

interface YouTube {
  Player: new (slot: HTMLElement, options: {
    videoId: string;
    width: number;
    height: number;
    playerVars: Record<string, number | string>;
    events: {
      onReady: () => void;
      onStateChange: (event: { data: number }) => void;
      onError: () => void;
      onAutoplayBlocked: () => void;
    };
  }) => Player;
}

let loading: Promise<YouTube> | undefined;

function loadApi(): Promise<YouTube> {
  const host = window as Window & { YT?: YouTube; onYouTubeIframeAPIReady?: () => void };
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const previous = host.onYouTubeIframeAPIReady;
      host.onYouTubeIframeAPIReady = () => {
        if (host.YT) resolve(host.YT);
        previous?.();
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = () => {
        host.onYouTubeIframeAPIReady = previous;
        loading = undefined;
        script.remove();
        reject(new Error('Player unavailable'));
      };
      document.head.append(script);
    });
  }
  return loading;
}

export class StudioPlayer {
  private player?: Player;
  private fallback?: number;
  private generation = 0;
  private ready = false;
  private muted = false;

  constructor(private readonly state: (value: 'playing' | 'paused' | 'loading' | 'error') => void) {}

  async load(container: HTMLElement, videoId: string, start: number): Promise<void> {
    this.stop();
    this.state('loading');
    const generation = this.generation;
    try {
      const api = await loadApi();
      if (generation !== this.generation) return;
      const slot = container.appendChild(document.createElement('div'));
      let seek = start;
      this.player = new api.Player(slot, {
        videoId, width: 200, height: 200,
        playerVars: { playsinline: 1, controls: 0, origin: location.origin, rel: 0 },
        events: {
          onReady: () => {
            if (generation !== this.generation) return;
            this.ready = true;
            this.setMuted(this.muted);
            this.player?.playVideo();
          },
          onStateChange: ({ data }) => {
            if (generation !== this.generation) return;
            if (data === 1 || data === 2) window.clearTimeout(this.fallback);
            if (data === 1 && seek) {
              const position = seek;
              seek = 0;
              // A stream may play normally but stall when seeking beyond the buffer.
              this.fallback = window.setTimeout(() => {
                if (generation === this.generation) void this.load(container, videoId, 0);
              }, 4000);
              this.player?.seekTo(position, true);
            } else if (data === 1) this.state('playing');
            if (data === 2) this.state('paused');
            if (data === 0) {
              this.player?.seekTo(start, true);
              this.player?.playVideo();
            }
          },
          onAutoplayBlocked: () => {
            if (generation === this.generation) this.state('paused');
          },
          onError: () => {
            if (generation === this.generation) this.state('error');
          },
        },
      });
    } catch {
      if (generation === this.generation) this.state('error');
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ready) return;
    if (muted) this.player?.mute();
    else this.player?.unMute();
  }

  toggle(playing: boolean): void {
    if (!this.ready) return;
    if (playing) this.player?.pauseVideo();
    else this.player?.playVideo();
  }

  stop(): void {
    window.clearTimeout(this.fallback);
    this.generation++;
    this.ready = false;
    this.player?.destroy();
    this.player = undefined;
    this.state('paused');
  }
}

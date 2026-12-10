import { Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';

/**
 * Section ridge (home page, 2026-12-10). The next section's colour rises over the one above it as a wavy ridge and
 * throws a few droplets while you scroll. Ported from the Bridgeway home page ("Section edges" in
 * page-assets/home/home.js): the same shader and the same scroll curve.
 *
 * One shared WebGL context draws every ridge into its own 2D canvas, and only when the scroll position changed, so
 * nothing runs while the page is still. Reduced motion or no WebGL keeps the plain straight edge.
 *
 * Usage: put it inside a positioned section. edge="top" rises above the section's top edge (the section's own colour
 * climbing into the one before); edge="bottom" sits on the section's bottom edge (the following colour climbing in).
 */
@Component({
  selector: 'app-section-ridge',
  template: '<canvas></canvas>',
  host: { 'aria-hidden': 'true', '[attr.data-tone]': 'tone()', '[attr.data-edge]': 'edge()' },
  styles: `
    :host {
      position: absolute; inset-inline: 0; z-index: 1;
      display: block; block-size: 0; pointer-events: none;
      color: var(--bg);
    }
    :host([data-tone='navy']) { color: var(--brand-navy); }
    :host([data-edge='top']) { inset-block-end: 100%; }
    :host([data-edge='bottom']) { inset-block-end: 0; }
    canvas {
      position: absolute; inset-inline: 0; inset-block-end: -1px;
      display: block; inline-size: 100%; block-size: var(--ridge-h, 60vh);
    }
  `,
})
export class SectionRidge {
  /** The rising colour: the page background, or navy. */
  readonly tone = input<'page' | 'navy'>('page');
  readonly edge = input<'top' | 'bottom'>('top');
  /** Changes the ridge's outline so neighbouring ridges don't look alike. */
  readonly seed = input(2);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const canvas = this.host.nativeElement.querySelector('canvas')!;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      let last = -9;
      let lastWidth = 0;
      let frame = 0;

      const draw = () => {
        frame = 0;
        const vh = innerHeight;
        const line = canvas.getBoundingClientRect().bottom; // where the two colours meet
        const up = (vh - line) / vh;
        if (line < 0 || up < -0.1 || (Math.abs(up - last) < 0.0004 && canvas.clientWidth === lastWidth)) return;
        const ink = renderer();
        if (!ink) return;
        last = up;
        lastWidth = canvas.clientWidth;
        const rgb = (getComputedStyle(this.host.nativeElement).color.match(/[\d.]+/g) ?? ['255', '255', '255'])
          .slice(0, 3)
          .map((v) => Number(v) / 255) as [number, number, number];
        ink(canvas, ctx, rgb, this.seed(), 0.05 + 0.4 * smooth(-0.05, 0.62, up), smooth(0.12, 0.85, up), up * 6);
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(draw);
      };
      const onResize = () => {
        last = -9;
        schedule();
      };

      addEventListener('scroll', schedule, { passive: true });
      addEventListener('resize', onResize, { passive: true });
      schedule();
      destroyRef.onDestroy(() => {
        removeEventListener('scroll', schedule);
        removeEventListener('resize', onResize);
        if (frame) cancelAnimationFrame(frame);
      });
    });
  }
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Ink = (
  target: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  rgb: [number, number, number],
  seed: number,
  rise: number,
  splash: number,
  time: number,
) => void;

// Bridgeway's ridge shader, unchanged: a noisy ridge whose height follows uRise, plus eleven droplets that leave its
// crest as uSplash grows and blend back into it with a smooth minimum.
const FRAGMENT = `precision highp float;
uniform vec2 uSize; uniform vec3 uC; uniform float uRise,uSplash,uSeed,uT;
float h1(float n){ return fract(sin(n*91.7)*4375.5); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=i.x+i.y*57.; return mix(mix(h1(a),h1(a+1.),f.x),mix(h1(a+57.),h1(a+58.),f.x),f.y); }
float ridge(float x,float w){ float e=exp(-x*x/(w*w*.2)); return uRise*(.2+.62*e+(n1(x*3.1+uSeed+uT*.05)-.5)*.42+(n1(x*8.+uSeed*2.)-.5)*.16+(n1(x*23.+uSeed)-.5)*.045); }
void main(){
  float z=clamp(uSize.x/uSize.y*.55,.4,1.);
  vec2 p=gl_FragCoord.xy/uSize.y*.7/z; float w=uSize.x/uSize.y*.35/z; p.x-=w;
  float f=ridge(p.x,w)-p.y, rough=(n2(p*26.+uSeed)-.5)*.42+(n2(p*60.)-.5)*.07;
  for(int i=0;i<11;i++){
    float k=float(i), a=h1(k+uSeed), b=h1(k*3.7+uSeed), q=clamp(uSplash*1.5-b*.5,0.,1.);
    float x=(a-.5)*w*.75; vec2 o=vec2(x*(1.+q*.35),ridge(x,w)-.035+q*(.1+.2*b)*(1.6-q));
    float r=(.011+.026*h1(k*9.1+uSeed))*smoothstep(0.,.15,q)*(1.-.55*q);
    float d=r*(1.+rough)-length((p-o)*vec2(1.,.86)), m=clamp(.5+.5*(d-f)/.014,0.,1.);
    f=mix(f,d,m)+.014*m*(1.-m);
  }
  float v=smoothstep(-.0011,.0011,f); gl_FragColor=vec4(uC*v,v);
}`;

let shared: Ink | null | undefined;

/** The shared renderer, created on first use; null when WebGL isn't available. */
function renderer(): Ink | null {
  if (shared !== undefined) return shared;
  shared = null;
  const c = document.createElement('canvas');
  const g = c.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!g) return null;
  const p = g.createProgram()!;
  for (const [type, src] of [
    [g.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'],
    [g.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const s = g.createShader(type)!;
    g.shaderSource(s, src);
    g.compileShader(s);
    g.attachShader(p, s);
  }
  g.bindAttribLocation(p, 0, 'a');
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) {
    console.warn('Section ridge:', g.getProgramInfoLog(p));
    return null;
  }
  g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const u = (n: string) => g.getUniformLocation(p, n);
  const U = { s: u('uSize'), c: u('uC'), r: u('uRise'), p: u('uSplash'), e: u('uSeed'), t: u('uT') };

  shared = (target, ctx, rgb, seed, rise, splash, time) => {
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (innerWidth * innerHeight)));
    const W = Math.round(Math.min(target.clientWidth * dpr, 2200));
    const H = Math.round((W * target.clientHeight) / Math.max(1, target.clientWidth));
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    if (target.width !== W || target.height !== H) {
      target.width = W;
      target.height = H;
    }
    g.viewport(0, 0, W, H);
    g.uniform2f(U.s, W, H);
    g.uniform3fv(U.c, rgb);
    g.uniform1f(U.r, rise);
    g.uniform1f(U.p, splash);
    g.uniform1f(U.e, seed);
    g.uniform1f(U.t, time);
    g.drawArrays(g.TRIANGLES, 0, 3);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(c, 0, 0);
  };
  return shared;
}

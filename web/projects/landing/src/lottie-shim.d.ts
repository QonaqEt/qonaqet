// lottie-web-in yüngül (yalnız SVG) ESM build-i üçün lazım olan minimal tiplər.
declare module 'lottie-web/build/player/esm/lottie_light.min.js' {
  export interface AnimationItem {
    play(): void;
    pause(): void;
    destroy(): void;
  }
  export interface AnimationConfig {
    container: Element;
    renderer: 'svg';
    loop: boolean;
    autoplay: boolean;
    path: string;
    rendererSettings?: { preserveAspectRatio?: string };
  }
  const lottie: { loadAnimation(config: AnimationConfig): AnimationItem };
  export default lottie;
}

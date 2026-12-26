/** What the site uses of the ported kit. The scenes themselves stay in plain JavaScript. */

export interface LessonNote {
  title: string;
  /** HTML with the terms in `<b>`. */
  text: string;
  /** MathML. */
  math: string;
}

export interface LessonText {
  title: string;
  lead: string;
  steps: (LessonNote & { tab: string })[];
  repeat: LessonNote;
  curve: { x: string; y: string; series: string[] };
}

export interface LessonScene {
  loop: [from: number, to: number];
  views: unknown[];
}

export interface MountedLesson {
  /** `seat` counts the places a reader stops at: steps 1 to 4, the repeat, then step 5. */
  readonly state: { seat: number; moving: boolean };
  visit(seat: number): void;
  stop(): void;
  dispose(): void;
}

export interface Kit {
  mount(
    root: HTMLElement,
    options: { scene: LessonScene; text: LessonText; base: string; lang: string; dark: boolean; still: boolean; bail: boolean },
  ): Promise<MountedLesson>;
}

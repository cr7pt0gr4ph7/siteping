import type { ScreenshotContext } from "./types.cjs";
/**
 * The area a built-in screenshot engine pictures: the annotated rect plus the
 * page around it, in the same coordinates. The padding is 60% of the rect's
 * size (48px floor, 280/220px ceiling): small rects still get enough context
 * to be recognizable, huge ones don't balloon the image.
 */
export declare function screenshotArea({ x, y, width, height }: ScreenshotContext["rect"]): ScreenshotContext["rect"];

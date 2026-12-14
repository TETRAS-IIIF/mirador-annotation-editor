import { getCurrentCanvasWorld, getVisibleCanvases } from 'mirador';
import { WindowPlayer } from '../src/playerReferences';

vi.mock('mirador', () => ({
  getCurrentCanvasWorld: vi.fn(),
  getVisibleCanvasAudioResources: vi.fn(() => []),
  getVisibleCanvases: vi.fn(),
  getVisibleCanvasVideoResources: vi.fn(() => []),
}));

/** Minimal stand-in for OpenSeadragon.Point: only what WindowPlayer uses. */
class Point {
  /** */
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  /** */
  plus(point) {
    return new Point(this.x + point.x, this.y + point.y);
  }

  /** */
  times(factor) {
    return new Point(this.x * factor, this.y * factor);
  }
}

/**
 * A viewer whose viewport maps world coordinates to screen pixels like OpenSeadragon:
 * screen = offset + rotate(world) * pixelsPerUnit. Zoom changes `pixelsPerUnit`, pan changes
 * `offset`. `imageBounds` is where the painted image sits in world coordinates: it can differ
 * from the canvas, which must not change the geometry.
 */
const createMedia = ({
  imageBounds = {
    height: 1600, width: 1000, x: 0, y: 0,
  },
  itemCount = 1,
  offset,
  pixelsPerUnit,
  rotation = 0,
}) => {
  const cos = Math.round(Math.cos((rotation * Math.PI) / 180));
  const sin = Math.round(Math.sin((rotation * Math.PI) / 180));
  return {
    current: {
      canvas: { clientHeight: 900, clientWidth: 1400 },
      container: { clientHeight: 900, clientWidth: 1400 },
      viewport: {
        getCenter: vi.fn(() => new Point(700, 450)),
        getMaxZoom: vi.fn(() => 1),
        getZoom: vi.fn(() => 1),
        viewportToViewerElementCoordinates: vi.fn((point) => new Point(
          offset.x + (point.x * cos - point.y * sin) * pixelsPerUnit,
          offset.y + (point.x * sin + point.y * cos) * pixelsPerUnit,
        )),
      },
      world: {
        getItemAt: vi.fn(() => ({ getBounds: vi.fn(() => imageBounds) })),
        getItemCount: vi.fn(() => itemCount),
      },
    },
  };
};

/** A CanvasWorld stand-in placing canvases at the given world bounds. */
const createCanvasWorld = (boundsById) => ({
  canvasToWorldCoordinates: vi.fn((id) => {
    if (!boundsById[id]) throw new TypeError('unknown canvas');
    return boundsById[id];
  }),
  hasDimensions: vi.fn(() => Object.keys(boundsById).length > 0),
});

/** WindowPlayer on the given visible canvases ({ id, width, height }). */
const createPlayer = (canvases, media, canvasWorld) => {
  getVisibleCanvases.mockReturnValue(canvases.map((c) => ({ __jsonld: c, id: c.id })));
  getCurrentCanvasWorld.mockReturnValue(canvasWorld ?? createCanvasWorld(
    Object.fromEntries(canvases.map((c) => [c.id, [0, 0, c.width, c.height]])),
  ));
  return new WindowPlayer({}, 'window-1', media, {});
};

const portrait = { height: 1600, id: 'c1', width: 1000 };

describe('WindowPlayer overlay geometry', () => {
  it('covers a portrait canvas fitted to the window height', () => {
    const player = createPlayer([portrait], createMedia({
      offset: { x: 400, y: 0 },
      pixelsPerUnit: 838 / 1600,
    }));

    expect(player.getOverlayGeometry()).toEqual({
      height: 838, width: 524, x: 400, y: 0,
    });
    expect(player.getDisplayedMediaWidth()).toBe(524);
    expect(player.getDisplayedMediaHeight()).toBe(838);
    expect(player.getImagePosition()).toEqual({ x: 400, y: 0 });
    expect(player.getScale()).toBeCloseTo(524 / 1000, 6);
  });

  it('follows the canvas, not the image, when the image is narrower than its canvas', () => {
    // 1000x1600 image centered on a 1400x1600 canvas: annotation targets are in canvas
    // coordinates, so the drawing area starts at the canvas origin, 200 units left of the image
    const pixelsPerUnit = 838 / 1600;
    const player = createPlayer([{ height: 1600, id: 'c1', width: 1400 }], createMedia({
      imageBounds: {
        height: 1600, width: 1000, x: 200, y: 0,
      },
      offset: { x: 295, y: 0 },
      pixelsPerUnit,
    }));

    expect(player.getOverlayGeometry()).toEqual({
      height: 838, width: Math.round(1400 * pixelsPerUnit), x: 295, y: 0,
    });
  });

  it('follows the canvas when the image is painted on a fragment of it', () => {
    // 1000x1600 image painted at #xywh=500,200,1000,1600 on a 2000x2000 canvas
    const player = createPlayer([{ height: 2000, id: 'c1', width: 2000 }], createMedia({
      imageBounds: {
        height: 1600, width: 1000, x: 500, y: 200,
      },
      offset: { x: 138, y: -105 },
      pixelsPerUnit: 1048 / 2000,
    }));

    expect(player.getOverlayGeometry()).toEqual({
      height: 1048, width: 1048, x: 138, y: -105,
    });
  });

  it('grows with zoom and keeps the same scale on both axes', () => {
    // Zoomed in 4x on the canvas center: the canvas starts off screen, top left
    const pixelsPerUnit = (838 / 1600) * 4;
    const player = createPlayer([portrait], createMedia({
      offset: { x: 700 - 500 * pixelsPerUnit, y: 450 - 800 * pixelsPerUnit },
      pixelsPerUnit,
    }));

    const geometry = player.getOverlayGeometry();
    expect(geometry.width).toBe(Math.round(1000 * pixelsPerUnit));
    expect(geometry.height).toBe(Math.round(1600 * pixelsPerUnit));
    expect(geometry.x).toBe(Math.round(700 - 500 * pixelsPerUnit));
    expect(geometry.y).toBe(Math.round(450 - 800 * pixelsPerUnit));
    expect(player.getScale()).toBeCloseTo(pixelsPerUnit, 2);
    expect(geometry.height / 1600).toBeCloseTo(player.getScale(), 2);
  });

  it('moves with a pan and keeps its size', () => {
    const pixelsPerUnit = 838 / 1600;
    const before = createPlayer([portrait], createMedia({
      offset: { x: 400, y: 0 },
      pixelsPerUnit,
    })).getOverlayGeometry();
    const after = createPlayer([portrait], createMedia({
      offset: { x: 250, y: -120 },
      pixelsPerUnit,
    })).getOverlayGeometry();

    expect(after).toEqual({
      ...before, x: 250, y: -120,
    });
  });

  it('places the first canvas where the canvas world lays it out (book view)', () => {
    // Book view, right to left: the first canvas sits right of the second one and is scaled
    // so both have the same height
    const player = createPlayer(
      [portrait, { height: 800, id: 'c2', width: 500 }],
      createMedia({ offset: { x: 10, y: 20 }, pixelsPerUnit: 0.5 }),
      createCanvasWorld({
        c1: [500, 0, 500, 800],
        c2: [0, 0, 500, 800],
      }),
    );

    expect(player.getOverlayGeometry()).toEqual({
      height: 400, width: 250, x: 260, y: 20,
    });
    // Shapes are converted with this scale: 1000 canvas pixels over 250 screen pixels
    expect(player.getScale()).toBe(0.25);
  });

  it('falls back to the canvas at the world origin when the canvas world has no dimensions', () => {
    const player = createPlayer(
      [portrait],
      createMedia({ offset: { x: 400, y: 0 }, pixelsPerUnit: 0.5 }),
      createCanvasWorld({}),
    );

    expect(player.getOverlayGeometry()).toEqual({
      height: 800, width: 500, x: 400, y: 0,
    });
  });

  it('keeps canvas width and height when the viewer is rotated', () => {
    const player = createPlayer([portrait], createMedia({
      offset: { x: 900, y: 0 },
      pixelsPerUnit: 0.5,
      rotation: 90,
    }));

    const geometry = player.getOverlayGeometry();
    expect(geometry.width).toBe(500);
    expect(geometry.height).toBe(800);
  });

  it('returns undefined geometry when no image is loaded yet', () => {
    const player = createPlayer([portrait], createMedia({
      itemCount: 0,
      offset: { x: 0, y: 0 },
      pixelsPerUnit: 1,
    }));

    expect(player.getOverlayGeometry()).toBeUndefined();
    expect(player.getDisplayedMediaWidth()).toBeUndefined();
    expect(player.getDisplayedMediaHeight()).toBeUndefined();
    expect(player.getImagePosition()).toBeUndefined();
    expect(player.getTargetStrokeWidth()).toBe(3);
  });
});

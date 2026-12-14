import {
  getCurrentCanvasWorld,
  getVisibleCanvases,
  getVisibleCanvasAudioResources,
  getVisibleCanvasVideoResources,
} from 'mirador';
import { MEDIA_TYPES } from './annotationForm/AnnotationFormUtils';

/** ***********************
 * Get media type of visible canvas
 * @param state
 * @param windowId
 */
export function checkMediaType(state, windowId) {
  const audioResources = getVisibleCanvasAudioResources(state, { windowId }) || [];
  const videoResources = getVisibleCanvasVideoResources(state, { windowId }) || [];

  if (videoResources.length > 0) {
    return MEDIA_TYPES.VIDEO;
  }
  if (audioResources.length > 0) {
    return MEDIA_TYPES.AUDIO;
  }

  return MEDIA_TYPES.IMAGE;
}

/** */
export class WindowPlayer {
  actions;

  mediaType;

  canvases;

  windowId;

  overlay;

  isInitCorrectly;

  /**
   * Constructor
   * @param state
   * @param windowId
   * @param media
   * @param miradorActions
   */
  constructor(state, windowId, media, miradorActions) {
    /** ***********************************************************
     * Init stuff
     *********************************************************** */
    this.actions = miradorActions;
    this.media = media;
    this.mediaType = checkMediaType(state, windowId);
    // Get Visible Canvases return an array but inside the array there is only one element
    this.canvases = getVisibleCanvases(state, { windowId });
    // Where Mirador lays out each visible canvas in OpenSeadragon's world coordinates
    this.canvasWorld = getCurrentCanvasWorld(state, { windowId });
    this.windowId = windowId;
    this.isInitCorrectly = false;

    if (this.isInitializedCorrectly()) {
      switch (this.mediaType) {
        case MEDIA_TYPES.IMAGE:
          this.overlay = {
            canvasHeight: this.media.current.canvas.clientHeight,
            canvasWidth: this.media.current.canvas.clientWidth,
            containerHeight: this.media.current.canvas.clientHeight,
            containerWidth: this.media.current.canvas.clientWidth,
          };
          break;
        default:
          console.error('Unknown media type');
          break;
      }
    }
  }

  /**
   * Pauses execution for a specified amount of time.
   *
   * @param {number} ms - The number of milliseconds to sleep.
   * @returns {Promise<void>} A promise that resolves after the specified duration.
   */
  // eslint-disable-next-line class-methods-use-this,require-jsdoc
  sleep(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  /**
   * Get player initialisation status
   * // TODO in MAEV env add this.media.canvasOverlay check
   * @returns {*|boolean}
   */
  isInitializedCorrectly() {
    this.isInitCorrectly = this.media
      && ((this.mediaType === MEDIA_TYPES.IMAGE && this.media.current && this.media.current.canvas)
        || (this.mediaType === MEDIA_TYPES.VIDEO && this.media.video))
      && (this.mediaType !== MEDIA_TYPES.UNKNOWN && this.mediaType !== MEDIA_TYPES.AUDIO);

    return this.isInitCorrectly;
  }

  /** ***********************************************************
   * Global stuff
   *********************************************************** */

  /**
   * Return MEDIA_TYPE (so fat Image, Video, Audio
   * @returns {*}
   */
  getMediaType() {
    return this.mediaType;
  }

  /** *******************
   * Get all canvases
   * @returns {*}
   */
  getCanvases() {
    return this.canvases;
  }

  /** *****************
   * Get audioElement linked
   * @returns {HTMLAudioElement}
   */
  getAudioElement() {
    if (this.mediaType === MEDIA_TYPES.AUDIO) {
      return document.querySelector('audio');
    }
    console.error('Something is wrong with audio ressource');
    return null;
  }

  /**
   * Get windowId
   * @returns {*}
   */
  getWindowId() {
    return this.windowId;
  }

  /** ***********************************************************
   * Spatial stuff
   *********************************************************** */
  /**
   * Get IIIF Canvas Height
   * @returns {*}
   */
  getCanvasHeight() {
    return this.overlay.canvasHeight;
  }

  /**
   * Get IIIF Canvas Width
   * @returns {*}
   */
  getCanvasWidth() {
    return this.overlay.canvasWidth;
  }

  /**
   * Get container aka the player
   * @returns {HTMLElement|*|null}
   */
  getContainer() {
    if (this.mediaType === MEDIA_TYPES.IMAGE) {
      return this.media.current.container;
    }
    return null;
  }

  /**
   * Get container height aka player height
   * @returns {*}
   */
  getContainerHeight() {
    return this.overlay.containerHeight;
  }

  /**
   * Get container width aka player width
   * @returns {*}
   */
  getContainerWidth() {
    return this.overlay.containerWidth;
  }

  /**
   * Get displayed height of the media. It include zoom and scale stuff
   * @returns {undefined|*|number}
   */
  getDisplayedMediaHeight() {
    return this.getOverlayGeometry()?.height;
  }

  /**
   * Get displayed width of the media. It include zoom and scale stuff
   * @returns {undefined|*|number}
   */
  getDisplayedMediaWidth() {
    return this.getOverlayGeometry()?.width;
  }

  /**
   * Get media height as described in manifest
   * @returns {undefined|*}
   */
  getMediaTrueHeight() {
    if (this.mediaType === MEDIA_TYPES.IMAGE) {
      // eslint-disable-next-line no-underscore-dangle
      return this.canvases[0].__jsonld.height;
    }
    console.error('Unknown media type');
    return undefined;
  }

  /**
   * Get true width of the media
   * @returns {undefined|*}
   */
  getMediaTrueWidth() {
    if (this.mediaType === MEDIA_TYPES.IMAGE) {
      // eslint-disable-next-line no-underscore-dangle
      return this.canvases[0].__jsonld.width;
    }
    return undefined;
  }

  /**
   * Get scale between true size of media and size displayed
   * @returns {number}
   */
  getScale() {
    if (this.isInitializedCorrectly()) {
      return this.getDisplayedMediaWidth() / this.getMediaTrueWidth();
    }

    return null;
  }

  /**
   * Some players allow zoom/unzoom
   * @returns {undefined|number}
   */
  getZoom() {
    if (this.mediaType === MEDIA_TYPES.IMAGE) {
      const currentZoom = this.media.current.viewport.getZoom();
      const maxZoom = this.media.current.viewport.getMaxZoom();
      let zoom = currentZoom / maxZoom;
      zoom = Math.round(zoom * 100) / 100;
      return zoom;
    }
    return undefined;
  }

  /**
   * Some players allow to move on the image
   * @returns {undefined|{x: number, y: number}}
   */
  getImagePosition() {
    const geometry = this.getOverlayGeometry();
    return geometry && { x: geometry.x, y: geometry.y };
  }

  /**
   * Where the drawing area goes, in pixels of the viewer element: the first visible canvas.
   *
   * Annotation targets are in canvas coordinates, so the drawing area covers the canvas, not the
   * image painted on it: the image can be smaller than the canvas (other aspect ratio, several
   * images, or an image painted on a `#xywh` fragment). The canvas is placed where Mirador's
   * CanvasWorld puts it in OpenSeadragon's world (offset and scaled in book view), then
   * converted to viewer pixels, which follows zoom, pan and window size.
   * Width and height are the lengths of the canvas edges on screen, so they don't depend on a
   * rotation of the viewer (the drawing area itself isn't rotated).
   * @returns {undefined|{x: number, y: number, width: number, height: number}}
   */
  getOverlayGeometry() {
    if (this.mediaType !== MEDIA_TYPES.IMAGE) {
      return undefined;
    }
    const viewer = this.media?.current;
    if (!viewer?.viewport || !viewer.world || viewer.world.getItemCount() <= 0) {
      return undefined;
    }
    const [x, y, width, height] = this.getCanvasWorldBounds() || [];
    if (!width || !height) return undefined;

    // Build OpenSeadragon Points from one it returns: MAE doesn't depend on openseadragon directly
    const origin = viewer.viewport.getCenter(true).times(0);
    /** World point to viewer element pixels */
    const toPixels = (px, py) => viewer.viewport.viewportToViewerElementCoordinates(
      origin.plus({ x: px, y: py }),
    );
    const topLeft = toPixels(x, y);
    const topRight = toPixels(x + width, y);
    const bottomLeft = toPixels(x, y + height);
    if (!topLeft || !topRight || !bottomLeft) return undefined;

    return {
      height: Math.round(Math.hypot(bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y)),
      width: Math.round(Math.hypot(topRight.x - topLeft.x, topRight.y - topLeft.y)),
      x: Math.round(topLeft.x),
      y: Math.round(topLeft.y),
    };
  }

  /**
   * Bounds of the first visible canvas in OpenSeadragon's world coordinates, as [x, y, w, h].
   * Falls back to the canvas at the origin, one world unit per canvas pixel (single view).
   * @returns {undefined|number[]}
   */
  getCanvasWorldBounds() {
    const canvas = this.canvases?.[0];
    if (!canvas) return undefined;
    if (this.canvasWorld?.hasDimensions?.()) {
      try {
        const bounds = this.canvasWorld.canvasToWorldCoordinates(canvas.id);
        if (bounds?.length === 4) return bounds;
      } catch {
        // Canvas not in the world: use the fallback below
      }
    }
    return [0, 0, this.getMediaTrueWidth(), this.getMediaTrueHeight()];
  }

  /**
   * Get reasonable stroke width for target sha
   * @returns {number}
   */
  getTargetStrokeWidth() {
    return Math.max((this.getDisplayedMediaWidth() || 0) / 500, 3);
    // TODO DAxid
  }
}

// Looks for the laptop screen away from the page's own thread, so drawing never waits for it.
import { Tracker } from './pose.js';               // the build puts aruco.js in front of this file
const tracker = new Tracker(); let cv, x, cs, y;
onmessage = async ({ data: { bmp, part, tiny } }) => {
  if (!cv || cv.width < bmp.width || cv.height < bmp.height) { cv = new OffscreenCanvas(bmp.width, bmp.height); x = cv.getContext('2d', { willReadFrequently: true }); }
  const a = performance.now();
  x.drawImage(bmp, 0, 0); const w = bmp.width, h = bmp.height; bmp.close();
  if (!cs || cs.width !== tiny.width || cs.height !== tiny.height) { cs = new OffscreenCanvas(tiny.width, tiny.height); y = cs.getContext('2d', { willReadFrequently: true }); }
  y.drawImage(tiny, 0, 0); tiny.close();
  const hit = tracker.find(x.getImageData(0, 0, w, h), part, y.getImageData(0, 0, cs.width, cs.height));
  postMessage({ hit, ms: performance.now() - a, f: tracker.fRatio, px: tracker.px });
};

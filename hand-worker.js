// Classic worker because MediaPipe's WASM bootstrap calls importScripts().
let detector;
onmessage = async ({ data }) => {
  try {
    if (data.root) {
      const { FilesetResolver, HandLandmarker, FaceLandmarker } =
        await import('./vision/vision_bundle.mjs');
      detector = await (data.face ? FaceLandmarker : HandLandmarker).createFromOptions(
        await FilesetResolver.forVisionTasks(data.root),
        data.options,
      );
      postMessage({ ready: true });
    } else {
      const { landmarks, handedness, faceLandmarks } = detector.detectForVideo(data.bitmap, data.time);
      postMessage({ landmarks, handedness, faceLandmarks });
    }
  } catch (error) {
    postMessage({ error: String(error) });
  } finally {
    data.bitmap?.close();
  }
};

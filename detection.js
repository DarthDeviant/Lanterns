// One request at a time. Discard intermediate frames instead of accumulating latency.
export async function createTracker(face = false) {
  const root = new URL('./vision', location.href).href;
  const options = face
    ? {
        baseOptions: { modelAssetPath: root + '/face_landmarker.task', delegate: 'CPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.48,
        minFacePresenceConfidence: 0.49,
        minTrackingConfidence: 0.5,
      }
    : {
        baseOptions: { modelAssetPath: root + '/hand_landmarker.task', delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.54,
        minHandPresenceConfidence: 0.49,
        minTrackingConfidence: 0.52,
      };
  let worker, main;
  function request(data, transfer = []) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Hand tracker timed out')),
        data.root ? 18000 : 3500,
      );
      worker.onmessage = ({ data }) => {
        clearTimeout(timer);
        if (data.error) reject(new Error(data.error));
        else resolve(data);
      };
      worker.onerror = (error) => {
        clearTimeout(timer);
        reject(new Error(error.message));
      };
      worker.postMessage(data, transfer);
    });
  }
  async function local() {
    worker?.terminate();
    worker = null;
    const { FilesetResolver, HandLandmarker, FaceLandmarker } =
      await import('./vision/vision_bundle.mjs');
    main = await (face ? FaceLandmarker : HandLandmarker).createFromOptions(
      await FilesetResolver.forVisionTasks(root),
      options,
    );
  }
  if (window.OffscreenCanvas && window.Worker && window.createImageBitmap) {
    try {
      worker = new Worker(new URL('./hand-worker.js?v=13', import.meta.url));
      await request({ root, options, face });
    } catch {
      await local();
    }
  } else await local();
  return {
    async detect(image, time) {
      if (worker) {
        try {
          const bitmap = await createImageBitmap(image);
          return await request({ bitmap, time }, [bitmap]);
        } catch {
          await local();
        }
      }
      return main.detectForVideo(image, time);
    },
    dispose() {
      worker?.terminate();
      main?.close();
    },
  };
}

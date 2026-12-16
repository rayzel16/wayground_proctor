/*
  FRONTEND CONFIGURATION
  ------------------------------------------
  Cloud Name and unsigned Upload Preset are safe to reference in the browser.
  DO NOT put the Cloudinary API Secret here.
*/
window.PROCTOR_CONFIG = {
  cloudName: "dbvcvxbwt",
  uploadPreset: "final_exam_proctor",

  waygroundUrl: "https://wayground.com/join?gc=26130971",

  // Random capture interval: 30–90 seconds.
  minCaptureMs: 30000,
  maxCaptureMs: 90000,

  // Tag used by the Netlify Function when retrieving a student's captures.
  examTag: "exam_cybersecurity_mysql"
};

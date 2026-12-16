# Wayground Proctor V4 — Netlify + Cloudinary

Web-only exam monitoring for the Cybersecurity and MySQL Assessment.

## Features
- No browser extension or app installation.
- Webcam permission and random snapshots every 30–90 seconds.
- Direct unsigned browser uploads to Cloudinary.
- Student ID tag added to each new capture.
- View My Captures gallery using a Student ID.
- Cloudinary API Secret stays server-side in a Netlify Function.
- Wayground remains the main quiz/anti-cheating platform.

## Cloudinary frontend configuration
`config.js` contains the Cloud Name and unsigned Upload Preset. Do not put the API Secret in this file.

## Netlify Function configuration
In Netlify, add these environment variables with the **Functions** scope:

- `CLOUDINARY_CLOUD_NAME` = your Cloudinary Cloud Name
- `CLOUDINARY_API_KEY` = your Cloudinary API Key
- `CLOUDINARY_API_SECRET` = your Cloudinary API Secret

These are used only by `netlify/functions/get-captures.js` to search Cloudinary.

## Important privacy/security note
The Student ID lookup is a basic lookup, not full authentication. Anyone who knows another student's ID could potentially request that student's gallery. For a production deployment, add a per-student access code/login before exposing captures.

## Existing captures
The new gallery searches the student tag added by V4. Captures uploaded before V4 may not have the student tag and therefore may not appear until a new V4 capture is uploaded.

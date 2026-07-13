# Trained Model

Students never train a model in this project — a model is already trained
and only *used*.

We use **face-api.js** (a TensorFlow.js wrapper) with its pretrained,
open-license weights:

- `tiny_face_detector` — locates a face in the camera frame / uploaded image
- `face_expression` — classifies the face into all 7 classes it was trained
  on: happy, sad, angry, surprised, fearful (shown as "Scared"), disgusted,
  and neutral. `face-api.js` does not ship a distinct "crying" class —
  "Sad" is the closest built-in category. Adding a genuinely new class
  would mean training a custom model, which is out of scope by design
  (students only *use* a pretrained model here, they don't train one).

These weight files are loaded client-side straight from a CDN in
`frontend/emotion.js` — there is nothing to download or train here. This
keeps the project lightweight and avoids shipping large binary model files.

If you want to vendor the weights locally (e.g. for an offline classroom):

1. Download the `weights/` folder from
   https://github.com/justadudewhohacks/face-api.js/tree/master/weights
2. Place the files in `model/weights/`
3. In `frontend/emotion.js`, change `MODEL_URL` to `"/model/weights"`

No backend training code exists in this project by design — emotion
detection is entirely a "use a pretrained model" exercise for students,
while the *Python* they write is the real, from-scratch learning content.

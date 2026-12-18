# V0.16 Adam direction package

Open preview.html in Chrome. Drag from the middle, hold, reverse and release. The preview uses a wider gesture range for inspection. The game still uses 44 CSS pixels. Contact sheet columns run left to right, time runs down. The transparent atlas and contact sheet are review exports of the illustrated rider and projected board in directional.js. The game draws continuous angles directly to avoid blending duplicate faces or boards.

## Artwork requirements

The V0.14 ride loop shows a broadside board even when steering is released. Both turn loops lack a distinct light edge, a common binding pivot and matching neutral transitions. All five replacement directions below have six frames built from the uploaded straight-downhill upper body and articulated legs. No additional files are needed for this version to run. These designs still need visual approval on Android.

| Column | Board heading before projection | Pose |
| --- | --- | --- |
| Hard left | −72° | Low knees, strong left lean |
| Light left | −36° | Partial flex, eyes left |
| Downhill | 0° | Nose down screen, feet across deck, head looking downhill |
| Light right | +36° | Partial flex, eyes right |
| Hard right | +72° | Low knees, strong right lean |

For an illustrated replacement, supply 30 transparent cells using manifest.json. Keep the same six breathing phases across columns, board center (96,132), 0.65 snow-plane depth scale, and clear margins. Keep the can in the same hand, readable backward SD cap, green puffer and yellow deck. No mirrored text, baked shadows or spray. Match the first neutral crouch to takeoff and the last recovery frame to upright neutral. Optional matching spin, flip and recovery bridge poses would reduce the style change to V0.14 trick art. Those drawings are not included.

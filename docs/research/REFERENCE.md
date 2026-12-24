# Reference: https://thebrain.aquest.it/

What was confirmed on the reference site, how this project answers it, and what differs on purpose.
Everything was seen in the owner's own Brave tab, except where noted.

## Screens

| Reference | This project | Where |
| --- | --- | --- |
| Intro: two lines type out over 4.4 s, then a 0.7 s hold | The same, with the owner's text. Any key or click skips it | `components/stage/intro-text.tsx` |
| Choice: two 255 x 262 px glass cards, facial or classic navigation | The same | `components/stage/method-card.tsx` |
| Hero: line grid, side labels, full-width wordmark, particle head | The same, with the owner's name and a licensed head scan | `components/portrait/` |
| Facial navigation: the visitor's face in particles, head turns choose | The same. Runs on the device. Left opens the case study, right the archive | `lib/face/`, `components/stage/face-controls.tsx` |
| Case study: a 16:9 video in a dialog | The messaging engine as text, because no video exists | `components/story/` |
| Brainverse: particle sculptures made from pictures, with labels, circles, tour, guide and music | The archive: ten sculptures built in code, with the same controls | `components/archive/`, `lib/sculptures.ts` |
| Technology page: five rows of picture and text | The same layout, about the owner's own skills. Each row links to a project | `app/technology/`, `content/technology.ts` |

## Details that were matched

- Hero at 1440 x 900: logo at left 98 px, labels 12 px condensed capitals, links bold italic condensed capitals. The wordmark is cut by the bottom edge and mixes a thin italic serif with a heavy sans.
- Head: turned 18 degrees. The pointer adds up to 0.14 rad of turn and 5 degrees of tilt, and pushes the picture like liquid.
- Brainverse at 1440 x 819: picture 457 px wide on the left, large italic serif title with an indented second line, boxed labels 47 px apart on the right, a 52 px pill at the bottom, black bars during the tour.
- The visitor stands in the middle of the Brainverse and the sculptures stand all around. Scrolling, dragging and the circles turn the view, with a time constant of about 0.2 s. The sculpture left behind bursts, and the next one gathers from dust in about 2 s. Here: `lib/look.ts` and `components/archive/room.tsx`.
- Dragging looks anywhere, up to 66 degrees up or down, and the view stays where it is let go. A sculpture only draws the view in gently from close by. Between sculptures there is only dust. The browser holds the mouse during a drag, so it does not end at the edge of the screen. Theirs turns 0.0045 rad per pixel with a 55 degree lens. Ours turns 0.004 with a 38 degree lens.
- Resting head: a complete head leaning back, dense and bright at the front of the face, sparse on the skull. Thin threads leave from single points on the outline, to the upper left from the skull and to the upper right from the face, and the wind turns slowly.
- Pointer on the head: the picture bends by a few pixels with a slight colour split and heals in about two seconds. The particles themselves do not move.
- Brainverse sculptures: opaque white dots with lavender in the shade, billowing off the surface, with a strong soft glow. The first one gathers after the guide closes. Rings appear only where another sculpture is really in view.
- Brainverse cursor: an 8 px dot that inverts what is under it. The target in the centre inverts too.
- Camera portrait: only the face, large soft dots, dark eye sockets, one light from the right, specks leaving the lit edge.
- Music fades over 700 ms.
- Easings: `cubic-bezier(0.16, 1, 0.3, 1)` and `cubic-bezier(0.65, 0, 0.35, 1)`.

## Different on purpose

- Their logo, wordmark, pictures, head model, music and code belong to AQuest. None of them is used here.
- No language menu. The reference has nine languages, and this site only has English text.
- A plain text page (`/text/`) holds everything for screen readers, search engines and browsers without JavaScript.

## Limits

- The reference answers automated browsers with 403. That was not worked around.
- Its facial mode was seen in the owner's own screenshot, not run here.
- The current camera portrait was tested with a recorded head. The owner rejected the look of an earlier version.

## Stack

Reference: Next.js App Router, React Three Fiber, Three.js r182, GSAP. This project uses the same, plus MediaPipe 0.10.21 for the face. That version is pinned because later ones report usage to Google.

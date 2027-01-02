# How to use: short videos in the app (branch `v2/how-to-use`)
- `PageHeader` takes `help={TUTORIALS.admin.stock}` and shows a **How to use** button beside the title. It opens the normal dialog (a sheet on phones) with the video and the steps.
- `components/HowToUse.tsx` takes one tutorial (title, video, steps) and an optional trigger. `TutorialList` shows all tutorials of a role on the account page; managers don't see the owner-only ones.
- `constant/tutorials.ts` holds them per role: 5 for the office, 3 for agents, 3 for customers.
- Videos are at `https://hiteshmourya21.github.io/cylinderkhata-tutorials/<en|hi>/<video>.mp4`. If the repository gets another name, change `TUTORIAL_VIDEOS_URL`.
- The video is only loaded when the dialog opens. It has no sound and starts by itself. If it can't load (offline, missing), a line says so and the steps stay.
- Full screen uses the browser's own button. The Android app needs `allowsFullscreenVideo` (added in `App/`), so full screen works there from the **next app release**. Until then the video plays in the sheet.
- The videos show the demo agency only. They are not in this repository.

## A new tutorial
Add it to `constant/tutorials.ts`, its texts to `hi.ts`, pass it to `PageHeader`, and put `en/` and `hi/` videos (phone shape, under 1 MB) in the tutorials repository. When a screen changes, its video needs recording again.

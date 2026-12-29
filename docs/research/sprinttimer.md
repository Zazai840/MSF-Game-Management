# SprintTimer - Photo Finish: how times are read and exported

Research for issue #3, a child of #2 in the Running Zone app v1 spec. Researched 2026-10-11.

Question: How does a finish-line volunteer read each place's time in SprintTimer - Photo Finish for iOS? Can the volunteer export results? Can another app or web page receive times automatically?

## Short answer

- Volunteers read times by hand. After the race, the timer scrolls the photo-finish image and taps **Mark** when a runner's torso reaches the line. Each mark stores a time. [Photo Finish guide]
- Without a start list, the marks form a sequence of times in finishing order. A start list is required to attach names, numbers, or lanes. Start lists and results features in the Results Manager require **SprintTimer Pro**. [Results guide], [App Store]
- The app can export **CSV, LIF (Lynx result file), or PDF** for one race from the finish view. Pro can export several races as one CSV. The file opens in the iOS share sheet, which can email it, save it to Files, copy it, AirDrop it, open it in another app, or send it to iCloud, Dropbox, Google Drive, or OneDrive. [Results guide], [Q&A], [App Store release notes]
- No documented API, webhook, or live-results push exists. Start Sender's cloud mode sends the start signal, not results. A person must share or paste a CSV, or type times into a web app. [Start Sender guide]
- Times display to **0.01 seconds**. The app can display 1/1000 seconds, but the developer says to publish only hundredths. [Photo Finish guide], [Q&A], [Accuracy]

## 1. Reading times after a race

The developer's Photo Finish guide says:

- Before the race, set the race direction and the slice width in finish setup. You can enable 1/1000-second display.
- After the race, scroll the rendered image and read the time when the front of the runner's body reaches the white line. Rotate the phone to landscape for faster scrolling or portrait for a closer view. While you swipe, the current time appears at the top right. [Tutorial]
- Tap **Mark** to add a vertical line with the time for a competitor. Marks appear as vertical timelines on the image. Press and hold Mark to reset all marks. [Photo Finish guide], [Results guide]
- Each mark saves its result directly. [Results guide]
- With a Pro start list, you can add names and numbers to the image. You can sort the start list by lane while marking (release 17.4). Start-list CSV columns are `Start-number, Lane, First name, Last name, Team`. You can import start lists from a file, AirDrop, or paste from a spreadsheet. Pasting requires Pro. [Results guide], [App Store release notes]
- Marked start lists appear in Results under Result Lists. You can sort by start number, name, or time. [Results guide]
- **Save** stores the image in the SprintTimer album in Photos and saves the base video. [Photo Finish guide]

Video Finish uses frame-by-frame playback. Browse the frames and mark each competitor as they cross. [Developer site]

The timer taps Mark once per finisher. SprintTimer then has an ordered list of times for each race. The timer's work is reading the image, not entering the times separately.

## 2. Export and sharing

- **Formats:** CSV export has configurable separators and, since release 17.9, a time-format setting. The app can also export LIF (Lynx result file) and PDF. [Results guide], [App Store release notes 17.9]
- **Where:** Export a race from the Results list with the Export button, or choose CSV or LIF in the Save dialog after marking. The finish view's Results lets you export the current race as CSV, LIF, or PDF. [Results guide], [Photo Finish guide]
- **How:** After you choose a format, the app offers ways to share the file, such as email, saving, copying, uploading, or opening it in another app. The iOS share sheet can use Files, iCloud, Dropbox, Google Drive, or OneDrive. [Results guide], [Q&A]
- **Per race or per session:** Export one race by default. Since release 15.3, the app can export several races as one CSV. The Q&A says multi-race export requires Pro. Emailing from Results bundles all results from the same day. Since release 15.6, Results groups races by day. [App Store release notes], [Q&A]
- **Images:** SprintTimer saves the photo-finish image to Photos, where it can be shared like any photo. Pro can share images with the online SprintTimer viewer. [Photo Finish guide], [Q&A]

### Tiers

App Store in-app purchases include SprintTimer Pro subscription for $4.99 per year with a two-week free trial, SprintTimer Pro unlimited for a one-time $19.99, and a $4.99 Pro upgrade. The Results Manager is part of SprintTimer Pro. You can mark a finish and record times without it. [App Store], [Results guide]

## 3. Automatic hand-off to another app or web page

The Start Sender's cloud mode uses private iCloud or a public cloud with a Start Sender ID. It sends the start signal and syncs time through online time servers. Its guide says nothing about results. No API, webhook, URL scheme, or live-results feed is documented.

Realistic ways to get times into the PWA:

1. Type times by finishing position. This does not need Pro.
2. Export a race's CSV and paste or import it into the PWA. Start lists and multi-race export require Pro. Single-race CSV export from the finish view appears available, but this is unverified.
3. Import LIF, a structured per-race format used by meet software, instead of CSV.

## 4. Precision and display

- The developer claims 0.01-second accuracy. Pendulum tests on newer devices were "well within the 0.01 s accuracy". Clock drift appears in one-hour tests, which are not relevant to sprints. [Accuracy]
- The app can display 1/1000 seconds. The developer says track and field rules call for results in 1/100 seconds. [Q&A]
- The source does not document the exact rounding rule. World Athletics rounds up to the next hundredth, but the app's rounding direction is unknown.

## Unverified / gaps

- The exact CSV columns and time formats, such as `12.34` or `0:12.34`, are not documented. A sample export would answer this.
- The guides do not say whether finish-view CSV, LIF, and PDF exports are available on the free tier. They say Results Manager requires Pro and marking is free.
- The guides do not say whether marks without a start list show position numbers or only times.
- The rounding direction (truncate, round, or round up) is unknown.
- It is not clear whether the online SprintTimer viewer exposes results data or images only.
- The fetched App Store page shows version 18.0. Dates in its release summary looked inconsistent, so treat them as approximate.

Before the event, run a test race on the volunteer's phone and export a CSV. Confirm the columns, time format, and tier requirements.

## Sources

- [App Store] App Store listing, description, in-app purchases, version history: https://apps.apple.com/us/app/sprinttimer-photo-finish/id430807521
- [Developer site] https://appmaker.se/home/sprinttimer/ (sprinttimer.app redirects here)
- [Tutorial] https://appmaker.se/guide/sprinttimer/web.php?fil=tutorial
- [Photo Finish guide] https://appmaker.se/guide/sprinttimer/web.php?fil=guide_photo
- [Results guide] https://appmaker.se/guide/sprinttimer/web.php?fil=guide_results
- [Start Sender guide] https://appmaker.se/guide/sprinttimer/web.php?fil=guide_startsend
- [Q&A] https://appmaker.se/guide/sprinttimer/web.php?fil=QA
- [Accuracy] https://appmaker.se/sprinttimer-accuracy/

# Share a Metal Build manual or video

## Product trailers and announcements

Add a row to [sources/videos.json](sources/videos.json) for the exact edition shown in the video. Prefer the manufacturer's channel and credit the actual uploader. Check that the video plays publicly. Use the last part of the release page URL for `release`. Provide either `youtube` with the 11 characters after `watch?v=` or `bilibili` with the BV identifier after `/video/` (e.g. `"bilibili": "BV15s4y1F7ES"`). The first video for each release opens directly from the [Product videos filter](https://mechenable.com/metal-build/?manual=product-video).

```json
{
  "release": "gundam-kyrios",
  "youtube": "DzICFCgUDTs",
  "kind": "trailer",
  "channel": "Bandai Spirits",
  "duration": "1:12"
}
```

Choose the video kind that best describes what viewers will see.

| Kind | Content |
| --- | --- |
| `trailer` | Promotional film |
| `announcement` | Product reveal |
| `demo` | Product demonstration |
| `event` | Footage filmed at a show or exhibition |
| `preview` | Independent release preview |
| `photo-preview` | Preview assembled from product photos |
| `unboxing` | Opening the packaging and showing what comes in the box |
| `hands-on` | A collector handling or reviewing the actual release |

Give the full runtime in minutes and seconds. For longer programs add an optional `at` such as `"12:35"` to start at the product segment. A video featuring several releases can have one row per edition. In the pull request, mention where the edition is identified. For option sets, look for the separate package or a demonstration of the included parts.

Keep contemporary launch and preorder articles in [sources/announcements.json](sources/announcements.json) alongside videos. Add one row per article with `release` and `url`. The publisher and language come from the domain list in [tools/product-videos.mjs](tools/product-videos.mjs). For Bandai press releases syndicated by @Press, verify the company named on the page and include `"issuer": "Bandai"`.

If the only videos are collector reviews or unboxings, use `"featured": true` on one official announcement to show it above the videos. Other articles follow the videos. The Product videos filter always opens the first video. When linking a shared promo, check the title and closing cards for each product name and credit the channel that uploaded the copy.

## Revealed Chronicle subtitles

For a translation or timing correction, edit [GN Arms](sources/revealed-chronicle/gn-arms.json) or [Astraea II](sources/revealed-chronicle/astraea-ii.json). Each row contains the start and end in seconds, an English line, and a Japanese line. Mark selected readings with hiragana, as in `[戦闘:せんとう]`. Keep the dialogue in order and leave gaps where the characters fall silent.

Use the Chinese captions in AE Media’s [chapter 2](https://www.aemedia.org/2022/11/gundam-00-revealed-chronicle-ep2-gn-arms.html) and [chapter 3](https://www.aemedia.org/2023/06/gundam-00-revealed-chronicle-ep3-astraea2.html) players as timing references. Other uploads may cut the introductions or include different promotional footage. Include the timestamp in your pull request and mention if you verified the Japanese against the audio.

Run `make pages` and `make check`. Commit the updated source, reader and WebVTT files together.

## Manuals and assembly footage

Start with the [missing manuals](https://mechenable.com/metal-build/?manual=missing). Open the release and expand **Have a manual or video to share?** The GitHub issue link fills in the figure and edition. Add the public link, creator, page or timestamp, and how you recognized the edition.

For video, look for a moment when the open sheet is steady enough to pause. A cover can help identify the booklet. The [Manual clips filter](https://mechenable.com/metal-build/?manual=video) is for visible instructions. A brief shot of one diagram is useful even if the rest of the booklet stays off camera.

## Open a pull request

1. [Edit the source index](https://github.com/MisterFunable/gundam/edit/main/sources/manuals.json) on GitHub. Use the last part of the release URL for `release`. For example, the URL ending in `/metal-build/strike-gundam/` gives you `strike-gundam`.
2. Copy an entry, change its values, and separate entries with commas. Use a separate entry for each useful moment. Check the [existing links](sources/manuals.json) for duplicates.
3. Propose your changes on a branch or fork. In the pull request, describe what identifies the edition, such as the box name, release year or product code.

You can submit just the JSON file. The [GitHub web editor](https://docs.github.com/en/repositories/working-with-files/managing-files/editing-files) works without a local checkout.

### Video example

```json
{
  "release": "strike-gundam",
  "credit": "クロウの不苦労日記-Hobby!",
  "url": "https://www.youtube.com/watch?v=T3b4oIXQbP4",
  "at": "12:50",
  "label": "Parts list and body assembly"
}
```

Use a YouTube watch URL or a Bilibili video URL such as `https://www.bilibili.com/video/BV1kXdcYQEnS/`. For a multipart Bilibili post, keep the part number, for example `?p=2`. Put minutes and two digits of seconds in `at`. The site adds the start time to the link.

### Photo or reference example

```json
{
  "release": "00-gundam-seven-sword",
  "credit": "Gundam Guy",
  "url": "https://gundamguy.blogspot.com/2011/04/metal-build-1100-00-gundam-seven-sword_18.html",
  "label": "Seven Sword instruction scans"
}
```

For articles, photos or PDFs, leave out `at`. Link to the original public HTTPS source and credit the creator. Leave the media on the creator’s site. If you found a complete manual, mention that in your submission so the maintainer can verify every page and update the manual count.

For a partial manual in a public photo gallery, you can also include `photo` to open the diagram directly. Keep the original listing in `url` so readers can verify the edition. Include the photo number and mention any obscured areas. List each useful photo separately, with the same credit for photos from the same listing.

```json
{
  "release": "00-gundam-trans-am-raiser",
  "credit": "お宝創庫 on Mercari (photo 5)",
  "url": "https://jp.mercari.com/shops/product/rJdTZaBBUDxcC9yatpJW38",
  "photo": "https://assets.mercari-shops-static.com/-/large/plain/czLx5koEiSGPBrFcmVpS7S.jpg@jpg",
  "label": "2011 manual cover"
}
```

## Review and publish

Run `make check-sources` to validate the index locally. Reviewers should open each link, confirm the edition and check the diagrams at the stated time. For a data-only submission, the maintainer runs `make pages` and `make check` and commits the regenerated files before publishing. The index alone never changes whether a release has a complete manual.

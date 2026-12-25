---
title: "SubSnap App: Translated Subtitles for Short Videos"
date: 2026-12-22
description: "SubSnap App is my web project that adds translated subtitles to short videos from TikTok, Instagram Reels and Facebook. What works today, how to try it for free, and where it is going."
tags: ["Subtitles"]
categories: ["my-road-to-ph"]
type: build-log
draft: false
comments: true
share_image: "/images/subsnap-home-cover.webp"
aliases:
  - /build-log/my-road-to-ph/subsnap-short-video-translator-beta/
  - /build-log/my-road-to-ph/subsnap-veb-beta/
---

I keep running into short videos that look interesting, but I can't understand the language. Watching someone talk without catching a word and scrolling past is frustrating. That's how [**SubSnap App**](https://subsnap.cloud) started — a web service that adds translated subtitles to short videos.

<p align="center">{{< img src="/images/subsnap-home-cover.webp" alt="SubSnap homepage: paste a video link and choose the subtitle language" style="max-width: 100%;" >}}</p>

## What [SubSnap App](https://subsnap.cloud) does

Paste a public **TikTok**, **Instagram Reels** or **Facebook** video link, pick the subtitle language, and watch the video with translated subtitles on top. The original audio stays, and [SubSnap App](https://subsnap.cloud) detects the spoken language and translates it for you.

- Up to 3 minutes per video without an account, 5 minutes with a free account.
- Public videos with clear speech.
- 37 subtitle languages.
- Adjustable subtitle size, color and position.
- Download the result as MP4 or share a link.

Files are temporary: finished videos are stored for 24 hours and then deleted.

## Try it for free

Open [subsnap.cloud](https://subsnap.cloud), paste a link, choose a language and click **Get subtitles**.

- **1 video** — no signup, no credit card.
- After signing up — **3 free translations in total**.
- Payments are off right now, and there are no paid subscriptions.

Before pasting, open the video in a private browser window: if the clip requires a login or an age check, [SubSnap](https://subsnap.cloud) won't be able to process it. That's a platform restriction, not a [SubSnap](https://subsnap.cloud) bug.

## What you can do today

[SubSnap App](https://subsnap.cloud) 2.4 is live. We're continuing to improve video imports, clearer errors and translation quality, so feedback still matters: tell me what worked, and what broke.

Things you can test right now:

- TikTok, Instagram Reels and Facebook clips up to 3 minutes as a guest or 5 minutes with a free account;
- different subtitle languages and styling options;
- MP4 downloads and sharing links;
- errors and unusual links — if something fails, use **Report this problem** next to the error, or email [support@subsnap.cloud](mailto:support@subsnap.cloud).

More details are in the [FAQ](https://subsnap.cloud/faq) and [Updates](https://subsnap.cloud/updates), including what has shipped and what's planned (for example, a one-time pack of 5 translations for €1.99 — announced, but payments aren't open yet).

## Where it's going

The goal is to validate the scenario on the web first, then build a proper **mobile app**. The web version is the testing ground: we want to see whether translating short videos from a link is genuinely useful.

The plan: fix real-world issues on the web app → Android app built with React Native + Expo → iOS. There's no separate mobile backend — the app will use the same [SubSnap](https://subsnap.cloud) API.

If you're curious, try it at [subsnap.cloud](https://subsnap.cloud) and tell me what worked. Quick links:

- [TikTok Video Translator](https://subsnap.cloud/tiktok-video-translator)
- [Instagram Reels Translator](https://subsnap.cloud/instagram-reels-translator)
- [Facebook Video Translator](https://subsnap.cloud/facebook-video-translator)
- [SubSnap Updates](https://subsnap.cloud/updates)
- [FAQ](https://subsnap.cloud/faq)

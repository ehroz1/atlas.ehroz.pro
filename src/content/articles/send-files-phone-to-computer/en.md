---
title: "Send files from phone to computer without WhatsApp Web"
description: "Five ways to move photos and documents from a phone to a computer without WhatsApp Web: in the browser, over Wi-Fi, Quick Share, AirDrop and Telegram."
type: howto
primaryKeyword: "send files from phone to computer"
secondaryKeywords: ["transfer photos from phone to pc", "android to pc file transfer", "without whatsapp web", "pairdrop"]
tools: ["pairdrop", "convertio", "ilovepdf"]
categories: ["utilities", "file-converters"]
published: 2026-11-29T11:30:00+05:00
updated: 2026-11-29
trendSource: "Google Trends, Kazakhstan, 12 months: WhatsApp Web among the top queries, Telegram Web +40%"
sources: ["https://github.com/schlagmichdoch/PairDrop", "https://github.com/localsend/localsend", "https://support.google.com/android/answer/13801258", "https://www.android.com/quick-share/with-windows-pc/", "https://telegram.org/blog/700-million-and-premium"]
cover: "./cover.jpg"
coverAlt: "A risograph-style collage: a phone and a laptop cut from cream paper with a paper plane carrying a folder and a photo between them, blue Wi-Fi waves on black"
---

A QR scanner on the laptop screen, the phone in your hand, "Connecting…", all to send yourself one photo of a passport. That's how a lot of people use WhatsApp Web, and search data shows it: in Kazakhstan, WhatsApp Web is among the most searched queries of the past year.

There are easier ways to move a file. The quickest with nothing to install is [PairDrop](/tool/pairdrop/): open the site on the phone and on the computer, and they see each other. Here it is with four other options, limits and catches included.

## The options side by side

| Method | What you need | Install | Size limit |
|---|---|---|---|
| [PairDrop](/tool/pairdrop/) | A browser on both devices | None | Not stated |
| LocalSend | The same Wi-Fi network | App on both devices | Not stated |
| Quick Share | Android 6+ and 64-bit Windows 10/11 | App on the PC | Not stated |
| AirDrop | iPhone and Mac | Built in | Not stated |
| Telegram, Saved Messages | An account and internet | App | 2 GB per file, 4 GB with Premium |

## 1. PairDrop: in the browser, nothing to install

Open pairdrop.net on the phone and on the computer. If they're on the same Wi-Fi, they show up on each other's screen in a couple of seconds. Tap the device, pick the files, accept on the other side.

![PairDrop: two devices on one network find each other](shot:pairdrop)

Files go straight between the devices over WebRTC; the server doesn't keep them. When the network blocks a direct connection, PairDrop falls back to its TURN server and the transfer still goes through.

What helps in practice:

- **Pairing.** If the phone and laptop are both yours, pair them once with a six-digit code or a QR code. After that they find each other even on different networks.
- **Public room.** Need to send a file to someone else's device on another network? Open a room with a five-letter code and they type it in. The room closes with the tab.
- **Text.** You can send a link or a piece of text, not just files. Quicker than messaging yourself.

## 2. LocalSend: an app that doesn't need the internet

LocalSend is a free, open-source app for Windows, macOS, Linux, Android and iOS. It works inside your local network with no external servers. Handy when the internet is slow or down but the Wi-Fi router is on.

If the devices can't see each other, check the router. Guest and office networks often have client isolation (AP isolation) turned on, so devices on the same network can't talk directly. There, PairDrop's pairing or a hotspot from your phone will help.

## 3. Quick Share: Android and Windows

Google's Quick Share is built into Android, and there's an app for Windows. You need Android 6.0 or newer and 64-bit Windows 10 or 11. Bluetooth has to be on for both, and the devices within about five metres.

The Windows app comes from android.com, not the Microsoft Store. Samsung laptops need a different one, Quick Share from Samsung, which is in the Microsoft Store. And don't run it as administrator: Google asks you not to.

## 4. AirDrop: if both are Apple

Between an iPhone and a Mac, AirDrop is the simplest: Share → AirDrop → your Mac. It doesn't work with Windows; there, PairDrop and LocalSend both run on an iPhone.

## 5. Telegram Saved Messages: when the devices are far apart

If the laptop is at home and you're out, local methods won't help. Use Saved Messages in Telegram: send the file to yourself and open it on the computer. The limit is 2 GB per file, 4 GB with Telegram Premium.

Send photos as files rather than as pictures, or Telegram compresses them.

## If the file won't open on the computer

iPhone photos arrive as HEIC, which Windows doesn't always open. [Convertio](/tool/convertio/) turns them into JPG in the browser, free for small files.

![Convertio: converts documents, images, audio and video](shot:convertio)

For scanned documents, merge them into one PDF with [iLovePDF](/tool/ilovepdf/), and compress it there to fit an upload limit.

## Which one to use

- **Once, right now:** PairDrop. Open, send, close.
- **Every day, no internet:** LocalSend.
- **Android and Windows:** Quick Share, if Bluetooth behaves.
- **iPhone and Mac:** AirDrop.
- **Devices far apart:** Telegram Saved Messages.

WhatsApp Web isn't going anywhere, and it's fine for chatting. You just won't need it to send yourself a passport photo.

More small useful tools are in the [Utilities](/category/utilities/) category.

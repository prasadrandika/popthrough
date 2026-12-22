# Popthrough

A tiny dancer lives in your computer screen. Point your phone at it and she jumps out through the glass, dances on your keyboard, and jumps back in. Touch her to pick her up, carry her to another room, then throw her back into the computer.

**Try it:** open **https://prasadrandika.github.io/popthrough/** on a computer and scan the code with your phone. No app, no account.

![Popthrough](docs/preview.jpg)

## How it works

Everything runs in two ordinary web pages.

1. **Finding the screen.** The computer shows four big marks. The phone finds them in each camera picture, works out where the screen is in 3D, and estimates its own lens along the way (`src/pose.js`).
2. **Drawing over it.** The phone paints a room *behind* the glass, clipped to the screen's outline, and the dancer in front of it. The picture you see is the same one that was measured, so she does not slide around.
3. **Surviving a shaky hand.** In a dark room a moving phone smears the marks until nobody could read them. When that happens, the phone compares tiny 56 x 100 copies of the whole picture to see how far it turned, and carries on from there.
4. **Sharing one clock.** A row of dots on the screen counts in Gray code. The phone reads the time from the picture, so both devices agree on where she is without any message.
5. **Picking her up.** Only this needs a connection. The QR code carries a random key; messages such as "she was thrown from here to there" are encrypted with it and passed on by public [Nostr](https://github.com/nostr-protocol/nips) relays.

## Privacy

The camera picture never leaves the phone. The relays see your IP address and small encrypted messages. There is no analytics and no server of ours. The page loads its font from Google Fonts.

## Limits

- Tested on one Android phone with Chrome and one laptop. iPhone should work but has not been tried.
- She only knows about the computer. She does not see your desk, so she stands where the keyboard of an open laptop would be.
- Good light helps: in the dark, phone cameras slow down.
- If the relays cannot be reached, everything still works on the phone, but the computer will not notice that you took her.

Add `?stats` to the address to see speed and tracking numbers.

## Working on it

```sh
npm install
npm run build     # src/ -> docs/
```

`test/` has the scripts used to check it: a fake phone camera with known positions, a dark room with fast hand movement, and a run with both devices and a local relay.

## Made by

Randika Prasad, with most of the code written by Claude (Anthropic). MIT licence. It uses [three.js](https://threejs.org), [js-aruco2](https://github.com/damianofalcioni/js-aruco2), [noble-curves](https://github.com/paulmillr/noble-curves) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator); see [THIRD_PARTY.md](THIRD_PARTY.md).

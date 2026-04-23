# latensee

Static site that measures HTTP round-trip time from your browser to every AWS commercial region and ranks them.

## Develop

    npm install
    npm run dev

## Test

    npm test

## Build

    npm run build

## Deploy to Cloudflare Pages

One-time: log in once with `npx wrangler login`.

    npm run deploy

This uploads `dist/` to the `latensee` Pages project (creating it on first run).

## Notes

Measurements are HTTP round-trip time to each region's DynamoDB `/ping` endpoint, not ICMP ping. Connection reuse is used to approximate warm RTT. Two-phase sampling: every region gets 5 quick samples, then the top 8 by median get 30 more.

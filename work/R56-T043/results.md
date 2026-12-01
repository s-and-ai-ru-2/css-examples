# R56-T043 browser check

- Node: v24.7.0
- Playwright: 1.65.1
- Browser: 159.0.8154.6

## Input

```json
{
  "page": "learn/backgrounds-borders/size.html",
  "failedAsset": "balloons.jpg",
  "recoveryAsset": "star.png",
  "fallbackColor": "rgb(238, 246, 255)"
}
```

## Baseline

```json
{
  "backgroundColorWhenAssetLoads": "rgba(0, 0, 0, 0)",
  "backgroundImage": "balloons.jpg",
  "missingAssetFallback": "none; background-color is transparent"
}
```

## Expected

```json
{
  "failedBackgroundAssetFallsBackToSolidColor": true,
  "pageErrorCount": 0,
  "validBackgroundAssetRecovers": true
}
```

## Actual

```json
{
  "browserVersion": "159.0.8154.6",
  "failureFixture": {
    "failedRequest": "net::ERR_FAILED",
    "backgroundColor": "rgb(238, 246, 255)",
    "backgroundImage": "url(\"http://127.0.0.1:51755/learn/backgrounds-borders/balloons.jpg\")"
  },
  "recoveredAsset": {
    "status": 200,
    "backgroundColor": "rgb(238, 246, 255)",
    "backgroundImage": "url(\"http://127.0.0.1:51755/learn/backgrounds-borders/star.png\")"
  }
}
```

## Unexpected page errors

None.

## Result

Passed.
